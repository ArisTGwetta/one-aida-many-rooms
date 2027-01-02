import test from 'node:test'
import assert from 'node:assert/strict'
import {Cycle,initial,due} from './cycle.mjs'
import {provider,totals} from './model.mjs'
const id=()=>crypto.randomUUID()
export function fixture(){
 const heads=new Map(),records=new Map()
 return {heads,records,async latest(k){return heads.get(k)},async read(k){return structuredClone(records.get(k))},
 async append(k,prior,value){
  if(heads.get(k)?.id!==prior?.id)throw Error('stale')
  const rec={channel:k,id:id(),value:structuredClone(value)}
  heads.set(k,rec);records.set(rec.id,rec);return rec
 }}
}
const fake=async(task,_,p)=>{
 if(task==='scope_check')return {verdict:'accept',exclude:[],reason:''}
 if(task==='conversation')return {reply:'Acknowledged',emotion:'happy'}
 if(task==='review')return {...p.previousContext,long:'Roses',developments:[p.newExchanges.at(-1).user],situation:'',card:'Lunar roses',continuation:'Sketch',decisions:[{topic:'test',text:p.newExchanges[0].user,sources:[p.newExchanges[0].id]}]}
 if(task==='diary')return {entry:'A day.'}
 return {questions:['Why?'],observations:[],investigations:[],declarationSuggestion:''}
}
const create=async()=>{
 const d=fixture()
 await d.append('test',null,initial('A','B','s','v','UTC'))
 return async ()=>{
  const c=new Cycle(d,'test',await d.latest('test'),fake)
  await c.enter('home');return c
 }
}
test('two independent sessions, one publication, clean wake, archive and stale writer',async()=>{
 const open=await create(),a=await open()
 await a.invoke('calculator_add@1',{a:37,b:5},true)
 assert.equal(a.current.lastTool.result.title,'42')
 await a.send('42');a.lock()
 const b=await open(),late=await open()
 await b.send('48')
 await assert.rejects(late.sleep(),/stale/)
 assert.equal(b.data.sessions.length,2)
 await b.sleep()
 const morning=await open()
 assert.equal(morning.current.night.journal.sessions.length,2)
 assert.equal(morning.current.short,'48')
 assert.equal(morning.current.committed,2)
 assert.equal(morning.data.dirty.length,0)
 assert.equal((await morning.search('42'))[0].user,'42')
 await assert.rejects(morning.sleep(),/Nothing/)
})
test('failed reflection leaves work pending',async()=>{
 const open=await create(),a=await open();await a.send('one')
 a.ask=async()=>{throw Error('budget')}
 await assert.rejects(a.sleep(),/budget/)
 assert.equal((await open()).current.pending.length,1)
})
test('idle schedule, catchup and disabled mode',()=>{
 const d={automatic:true,dirty:['home'],firstDirty:'2026-03-01T23:00',zone:'UTC',hour:3,lastActive:'2026-03-01T23:00Z'}
 const at=s=>new Date('2026-03-02T'+s+'Z')
 assert.equal(due(d,at('02:59')),false)
 assert.equal(due(d,at('03:00')),true)
 assert.equal(due(d,at('10:00')),true)
 assert.equal(due({...d,lastActive:at('02:45')},at('03:00')),false)
 assert.equal(due({...d,automatic:false},at('03:00')),false)
})
test('usage booked, failed request retained, cap checked before network',async()=>{
 const d=fixture()
 let calls=0
 const ask=provider(d,'test','abc',[],async()=>{
  calls++;if(calls>1)throw Error('offline')
  return Response.json({status:'completed',usage:{input_tokens:100,output_tokens:100},output:[{content:[{type:'output_text',text:'{}'}]}]})
 })
 await ask('review','',{},{});await assert.rejects(ask('review','',{},{}),/offline/)
 const b=d.heads.get('meter').value
 assert.equal(totals(b,'abc')[0].cost,525)
 assert.ok(totals(b,'abc')[0].held>0)
 Object.values(b.days)[0].cost=2000000
 await assert.rejects(ask('review','',{},{}),/allowance/)
 assert.equal(calls,2)
})
test('a partially finished night reuses completed rooms, without publishing a partial morning',async()=>{
 const open=await create(),a=await open()
 await a.send('hello')
 await a.write({...a.data,rooms:{...a.data.rooms,garden:{title:'Garden'}}})
 await a.enter('garden')
 await a.send('new room')
 let diaries=0
 a.ask=async(...args)=>{
  if(args[0]==='diary'&&++diaries===2)throw Error('offline')
  return fake(...args)
 }
 await assert.rejects(a.sleep(),/offline/)
 const b=await open()
 assert.equal(b.data.night,0)
 assert.equal(b.current.night,undefined)
 b.ask=a.ask
 await b.sleep()
 assert.equal(diaries,3)
 const morning=await open()
 assert.equal(morning.data.night,1)
 assert.equal(morning.current.night.entry,'A day.')
 await morning.enter('garden')
 assert.equal(morning.current.night.journal.turns,1)
})
test('period boundaries and independent route cost summaries',()=>{
 const row={calls:1,cost:1,held:0,byTask:{review:1}}
 const book={zone:'America/New_York',sessions:{},days:{'2025-12-31':row,'2026-01-01':row,'2026-01-07':row}}
 const r=totals(book,'abc',new Date('2026-01-08T02:00Z'))
 assert.deepEqual(r.map(x=>x.cost),[0,1,2,3,1,2,1,2,3])
})
import {acceptBatch,stewardReview,prepare} from './library.mjs'
import {room} from './cycle.mjs'
const fact=(text,id,replaces='')=>({topic:'example',text,sources:[id],replaces,reason:'Explicit statement'})
const changes=(facts=[])=>({facts,insights:[],proposals:[],decisions:[],long:'Origin',short:'Recent events',card:'Overview',open:[],continuation:''})
test('omissions keep legacy records, explicit corrections preserve originals, invalid IDs fail atomically',()=>{
 const r=room('Home')
 r.facts=[fact('Silver fox','old'),fact('42 roses','first')]
 r.pending=[{id:'t1'}]
 acceptBatch(r,changes())
 assert.equal(r.facts.length,2)
 const target=r.facts[1].id
 r.pending=[{id:'t2'}]
 const prior=structuredClone(r)
 assert.throws(()=>acceptBatch(r,changes([fact('48 roses','unknown',target)])))
 assert.deepEqual(r,prior)
 acceptBatch(r,changes([fact('48 roses','t2',target)]))
 assert.deepEqual(r.facts.map(x=>x.text),['Silver fox','48 roses'])
 assert.equal(r.history[0].text,'42 roses')
 assert.equal(r.history[0].by,r.facts[1].id)
})
test('Steward flags scope, preserves evidence and cannot auto-promote a personal observation',()=>{
 const r=room('Garden')
 r.pending=[{id:'1'}]
 acceptBatch(r,changes([fact('Morning habit','1')]))
 const update={id:r.facts[0].id,lifecycle:'provisional',action:'suggest Home',reason:'Personal'}
 stewardReview(r,{assessments:[update,update]})
 assert.equal(r.queue.length,1)
 assert.equal(r.receipts.length,0)
 assert.equal(r.facts[0].status,'under review')
})
test('recover an omitted fact from the same room only, after explicit selection',async()=>{
 const open=await create(),a=await open()
 a.current.facts=[fact('Silver fox','old')]
 await a.saveRoom(a.current,{})
 await a.sleep()
 const b=await open()
 b.current.facts=[]
 await b.saveRoom(b.current,{})
 const [item]=await b.previousKnowledge()
 assert.equal(item.x.text,'Silver fox')
 assert.equal(b.current.facts.length,0)
 await b.recover(item.g,item.x)
 assert.equal((await open()).current.facts[0].text,'Silver fox')
})
test('owner-approved Home receipt files the edited observation and no garden details',async()=>{
 const open=await create(),c=await open()
 await c.write({...c.data,rooms:{...c.data.rooms,garden:{title:'Garden'}}})
 await c.enter('garden')
 const r=c.current
 r.pending=[{id:'1'}]
 acceptBatch(r,changes([fact('Hello with secret details','1'),fact('Hidden budget','1')]))
 const id=r.facts[0].id
 stewardReview(r,{assessments:[{id,action:'suggest Home',reason:'Personal'}]})
 await c.saveRoom(r,{})
 assert.equal(JSON.stringify((await open()).packet()).includes('secret'),false)
 await c.resolveTicket(id,'filed at Home','Likes morning greetings')
 const morning=await open()
 assert.equal(morning.current.insights[0].text,'Likes morning greetings')
 assert.doesNotMatch(JSON.stringify(morning.packet()),/secret|Hidden budget/)
 await morning.enter('garden')
 assert.equal(morning.current.history[0].status,'filed at Home')
 assert.equal(morning.current.queue.length,0)
})
test('Short combines ordered events and current situation while stale additions stay out of active knowledge',async()=>{
 const c=await (await create())()
 const r=c.current
 r.facts=[fact('Fox','old')]
 r.pending=[{id:'new'}]
 c.ask=async()=>({...changes([fact('Unsupported reinterpretation','old')]),developments:['First gift offered.','An alternative proposed.'],situation:'Neither selected.'})
 await c.review()
 assert.equal(c.current.short,'First gift offered. An alternative proposed. Neither selected.')
 assert.deepEqual(c.current.facts.map(x=>x.text),['Fox'])
 assert.equal(c.current.unverified.length,1)
})
import {planDay,planRoom,select,projectCard,knowledge} from './tomorrow.mjs?v=refs2'
test('confirmed declaration survives scope changes and only changes by explicit confirmation',async()=>{
 const open=await create(),c=await open()
 await c.write({...c.data,rooms:{...c.data.rooms,garden:{title:'Garden'}}})
 await c.enter('garden')
 await c.declare('A gift to lovers')
 const r=c.current
 r.pending=[{id:'t1'}]
 acceptBatch(r,{...changes(),scope:{current:'Grow local flowers',change:'expanded',note:'Added Earth nursery'},declaration:'Replace the goal'})
 assert.equal(r.declaration,'A gift to lovers')
 await c.saveRoom(r,{})
 const fresh=await open()
 const card=fresh.packet().projects[0].card
 assert.match(card,/gift to lovers/)
 assert.match(card,/Added Earth nursery/)
 await fresh.enter('garden')
 await fresh.declare('A second goal')
 assert.equal(fresh.current.declarations.at(-1).before,'A gift to lovers')
})
test('reference plans, twelve pins, temporary overrides and no mutation',async()=>{
 const c=await (await create())(),r=c.current
 r.facts=Array.from({length:15},(_,i)=>({...fact('Value '+i,'t'+i),id:'item'+i,quick:'Quick '+i}))
 r.tomorrow=planRoom(r,c.k)
 assert.doesNotMatch(JSON.stringify(r.tomorrow),/Value|Quick/)
 await c.saveRoom(r,{})
 const ref=c.data.rooms.home.ref,before=structuredClone(r)
 const rows=c.workingSet().filter(x=>x.kind==='facts')
 for(const x of rows)await c.pin(x.ref,'library')
 assert.equal(c.packet().room.facts,undefined)
 for(const x of rows.slice(0,12))await c.pin(x.ref,'prompt')
 assert.equal(c.packet().room.facts.length,12)
 assert.equal(c.packet().room.facts[0].text,'Quick 0')
 assert.equal(c.data.rooms.home.ref,ref)
 assert.deepEqual(r,before)
 assert.equal(select(rows,r.tomorrow,{[rows[0].ref]:{tier:'handy',until:'2026-07-31'}},'2026-07-31')[0].tier,'handy')
 assert.equal(select(rows,r.tomorrow,{[rows[0].ref]:{tier:'handy',until:'2026-07-31'}},'2026-08-01')[0].tier,'library')
})
test('upcoming dates, year rollover and stale reference removal',()=>{
 const entry={ref:'home/facts/one',detail:{date:'--01-02'}}
 const plan={picks:[{ref:entry.ref,tier:'library'}]}
 assert.equal(select([entry],plan,{},'2026-12-27')[0].tier,'prompt')
 assert.equal(select([entry],plan,{},'2026-08-01')[0].tier,'library')
 assert.deepEqual(select([],plan,{},'2026-12-27'),[])
})
test('hotel address is handy, resolved only for a requested lookup, no project secrets',async()=>{
 const c=await (await create())()
 const r=c.current
 r.facts=[{...fact('Hotel address','t1'),id:'hotel',where:'9 Example Plaza',quick:'Hotel booking'}]
 await c.saveRoom(r,{})
 await c.pin('home/facts/hotel','handy')
 const calls=[]
 c.ask=async(task,_,packet)=>{
  calls.push(task)
  if(task==='conversation'){
   assert.doesNotMatch(JSON.stringify(packet),/Example Plaza/)
   return {collection:'knowledge',query:'hotel',reply:''}
  }
  assert.equal(packet.lookup.matches[0].where,'9 Example Plaza')
  return {reply:'9 Example Plaza',emotion:'happy'}
 }
 await c.send('Where are we staying?')
 assert.deepEqual(calls,['conversation','recall'])
 assert.equal(c.current.recent[0].aida,'9 Example Plaza')
})
test('Sleep publishes plans and re-resolves skills without executing them',async()=>{
 const open=await create(),c=await open()
 await c.invoke('calculator_add@1',{a:2,b:3},true)
 await c.sleep()
 const fresh=await open()
 assert.ok(fresh.data.tomorrow.picks.find(x=>x.ref==='skill/calculator'&&x.tier==='prompt'))
 assert.equal(fresh.data.general,undefined)
 assert.ok(fresh.current.tomorrow)
 const before=fresh.tip.id
 await fresh.invoke('inventory_skill@1',{term:'calculator'},true)
 assert.match(fresh.artifact.result.text,/calculator_add/)
 assert.equal(fresh.tip.id,before)
 assert.equal(fresh.lookup('skill','Theater')[0].available,false)
 assert.equal(fresh.lookup('knowledge','unknown-vacation').length,0)
})
test('same subject and attribute with two values triggers clarification without erasure',()=>{
 const r=room('Home')
 r.facts=[{...fact('Birthday August 2','1'),who:'Example',topic:'birthday',value:'Aug 2'}]
 r.pending=[{id:'2'}]
 acceptBatch(r,changes([{...fact('Birthday May 2','2'),who:'Example',topic:'birthday',value:'May 2'}]))
 assert.equal(r.queue.length,2)
 assert.ok(knowledge(r,'home').every(x=>x.blocked))
 stewardReview(r,{assessments:r.facts.map(x=>({id:x.id,action:'retain'}))})
 assert.equal(r.queue.length,2)
})
test('child prompts and lookups never load sibling cards or Home work summaries',async()=>{
 const c=await (await create())()
 c.current.long='sibling work 5200'
 await c.saveRoom(c.current,{})
 await c.write({...c.data,rooms:{...c.data.rooms,g:{title:'Garden'},b:{title:'Cafe',card:'5200'}}})
 assert.match(JSON.stringify(c.packet()),/5200/)
 await c.enter('g')
 assert.doesNotMatch(JSON.stringify(c.packet()),/5200|Cafe/)
 assert.deepEqual(c.lookup('project','Cafe'),[])
 await assert.rejects(c.enter('b','copy this'),/Home/)
 assert.equal(c.k,'g')
 await c.send('oops, wrong project!')
 assert.equal(c.current.pending.length,0)
 assert.equal((await c.search('oops')).length,1)
 assert.equal(c.k,'g')
})
test('a silent tangent cannot overwrite a project when the reviewer flags it',async()=>{
 const c=await (await create())()
 await c.write({...c.data,rooms:{...c.data.rooms,g:{title:'Garden'}}})
 await c.enter('g')
 await c.send('Roses');await c.review()
 const anchor=c.current.originalIntent
 await c.send('eight benches')
 c.ask=async(task,ins,p)=>task==='scope_check'?{verdict:'hold',reason:'unrelated',exclude:[]}:task==='review'?{...changes(),long:'Coffee',short:'Coffee'}:fake(task,ins,p)
 await c.sleep()
 await c.enter('g')
 assert.equal(c.current.long,'Roses')
 assert.equal(c.current.originalIntent,anchor)
 assert.equal(c.current.excluded.length,1)
 assert.doesNotMatch(JSON.stringify(c.packet()),/eight benches/)
 assert.equal((await c.search('eight benches')).length,1)
})
test('repair last two committed turns without losing history or changing session counts',async()=>{
 const open=await create(),c=await open()
 await c.write({...c.data,rooms:{...c.data.rooms,g:{title:'Garden'}}})
 await c.enter('g');await c.send('Roses');await c.review()
 await c.send('benches');await c.send('cafe')
 await c.sleep();await c.enter('g')
 const lastLogged=c.current.position.exchange
 const preview=await c.previewRecovery(2)
 await c.applyRecovery(preview)
 const morning=await open();await morning.enter('g')
 assert.equal(morning.current.committed,3)
 assert.equal(morning.current.count,3)
 assert.equal(morning.data.sessions.length,0)
 assert.equal(morning.current.recent.length,1)
 assert.equal(morning.current.night.journal.bookmark.exchange,lastLogged)
 assert.equal(morning.current.night.journal.resume.exchange,morning.current.recent[0].id)
 assert.equal((await morning.search('benches')).length,1)
 assert.doesNotMatch(JSON.stringify(morning.packet()),/benches|cafe/)
 await assert.rejects(c.applyRecovery(preview),/changed/)
})
test('shared voice, diary attribution and independent filing assessment survive',async()=>{
 const c=await (await create())()
 let heard=0
 c.ask=async(task,ins,p,s)=>{
  if(task==='conversation'){assert.match(ins,/Protect life and dignity/);assert.match(ins,/Never claim to remember/);heard++}
  if(task==='diary'){assert.match(ins,/genuinely shared/);heard++}
  if(task==='steward'){assert(s.required.includes('routing'));heard++}
  return fake(task,ins,p)
 }
 await c.send('hello');await c.sleep();assert.equal(heard,3)
})
test('assistant-only claims stay out, decisions retain uncertainty, enduring facts need counterevidence',()=>{
 const r=room('Home');r.pending=[{id:'t'}]
 const choice={...fact('8 benches','t'),commitment:'preliminary',basis:'user'}
 acceptBatch(r,{...changes([{...fact('Batman','t'),basis:'assistant'},{...fact('Francisco','t'),confidence:'explicit',lifecycle:'enduring'}]),decisions:[choice]})
 stewardReview(r,{assessments:[{id:r.facts[0].id,action:'clarify',lifecycle:'provisional'},{id:r.decisions[0].id,action:'retain'}]})
 assert.equal(r.facts.length,1);assert.equal(r.facts[0].lifecycle,'enduring')
 assert.equal(r.decisions[0].commitment,'preliminary')
 r.pending=[{id:'u'}]
 acceptBatch(r,{...changes(),decisions:[{...choice,commitment:'confirmed',sources:['u']}]})
 assert.equal(r.decisions[0].commitment,'confirmed')
})
import {advance,settle} from './threads.mjs'
const quest=()=>({...room('Garden'),open:['Rescue the gardener','Choose rose colors'],pending:[{id:'abc',user:'Please drop the rescue'}]})
const change=(overrides={})=>({voice:'user',id:'legacy-0',source:'abc',quote:'Please drop the rescue',action:'cancelled',text:'Rescue called off',kind:'work',...overrides})
const vote={voice:'user',id:'legacy-0',source:'abc',confirm:true,reason:'Explicit cancellation'}
test('legacy quest survives ten distractions and Sleep',()=>{
 const r=quest()
 for(let i=0;i<10;i++)advance(r,{threadChanges:[]})
 settle(r,{})
 assert.deepEqual(r.open,quest().open)
 assert.equal(r.continuation,'Rescue the gardener')
})
test('optional follow-up never displaces project work',()=>{
 const r=quest()
 advance(r,{priority:'legacy-1',threadChanges:[change({id:'',action:'add',kind:'follow-up',text:'Found benches?'})]})
 assert.deepEqual(r.followUps,['Found benches?'])
 assert.equal(r.continuation,'Choose rose colors')
 assert.equal(r.open.length,2)
})
test('forged quote, wrong source or foreign thread cannot close work',()=>{
 for(const bad of [{quote:'done'},{source:'wrong'},{id:'other'},{quote:''}]){
  const r=quest()
  advance(r,{threadChanges:[change(bad)]})
  settle(r,{closures:[vote]})
  assert.deepEqual(r.open,quest().open)
 }
})
test('only Sleep archives approved resolution with evidence once',()=>{
 const r=quest()
 advance(r,{threadChanges:[change()]})
 assert.equal(r.threads.length,2)
 assert.equal(r.closedThreads,undefined)
 assert.equal(r.continuation,'Choose rose colors')
 settle(r,{closures:[vote]})
 settle(r,{closures:[vote]})
 assert.equal(r.closedThreads.length,1)
 assert.equal(r.closedThreads[0].resolution.quote,r.pending[0].user)
 assert.deepEqual(r.open,['Choose rose colors'])
})
test('unconfirmed and contradictory votes restore pending work',()=>{
 for(const closures of [[],[vote,vote],[{...vote,confirm:false}],[{...vote,source:'unrelated'}]]){
  const r=quest()
  advance(r,{threadChanges:[change()]})
  settle(r,{closures})
  assert.deepEqual(r.open,quest().open)
 }
})
test('later reversal survives even a stale approval',()=>{
 const r=quest()
 advance(r,{threadChanges:[change()]})
 r.pending=[{id:'new',user:'Keep looking'}]
 advance(r,{threadChanges:[change({action:'continue',source:'new',quote:'Keep looking',text:'Search the tower'})]})
 settle(r,{closures:[vote]})
 assert.match(r.continuation,/Rescue the gardener.*tower/)
})
test('conversation voice handles compliments without dropping honesty',async()=>{
 const c=await (await create())()
 c.ask=async(task,instructions,p)=>{
  assert.match(instructions,/compliments naturally/)
  assert.match(instructions,/Admit missing memories/)
  return fake(task,instructions,p)
 }
 await c.send('My favorite cyber girl')
})
test('review cursor stays behind unreviewed exchange',async()=>{
 const c=await (await create())()
 await c.send('Roses');await c.review()
 const first=c.current.position.exchange
 await c.send('More roses')
 assert.equal(c.current.reviewPosition.exchange,first)
 assert.notEqual(c.current.logPosition.exchange,first)
})
test('Awake proposal to Sleep to new wake preserves the garden',async()=>{
 const open=await create(),c=await open()
 await c.write({...c.data,rooms:{...c.data.rooms,g:{title:'Garden'}}})
 await c.enter('g')
 c.current.open=['Locate benches','Choose rose colors']
 c.ask=async(task,s,p)=>{
  if(task==='review')return {...changes(),long:'Roses',short:'Found benches',card:'Heart garden',scope:{current:'Garden',change:'unchanged',note:''},threadChanges:[change({source:p.newExchanges[0].id,quote:'Found benches',action:'resolved',text:'Found'})]}
  if(task==='steward')return {...await fake(task,s,p),closures:[{...vote,source:p.snapshot.threads[0].pending.source}]}
  return fake(task,s,p)
 }
 await c.send('Found benches');await c.review()
 await c.sleep()
 const fresh=await open()
 assert.match(fresh.data.rooms.g.card,/Next · Choose rose colors/)
 await fresh.enter('g')
 assert.deepEqual(fresh.packet().room.open,['Choose rose colors'])
 assert.equal(fresh.current.night.journal.resolutions.length,1)
 assert.equal(fresh.current.closedThreads.length,1)
})
import {signals,rememberExcerpts} from './attention.mjs'
test('phrases and incomplete series highlight but never act',()=>{
 for(const phrase of ['put a pin in that','make a post-it','ask me again','save that for later','part 3 or 8','night 4 of 13','3 out of 8']){
  const r=room('Story')
  r.pending=[{id:'t',user:phrase}]
  advance(r,{threadChanges:[],continuation:'Keep this open'})
  assert.ok(r.reviewExcerpts[0].hints.length,phrase)
  assert.deepEqual(r.open,[])
  assert.equal(r.continuation,'')
 }
 assert.deepEqual(signals('8 out of 8'),[])
})
test('character lines never close the underlying quest',()=>{
 for(const [line,voice] of [['The villain cries “This is the end!”','user'],['This is the end!','character'],['This is the end!','uncertain']]){
  const r=quest()
  r.pending[0].user=line
  advance(r,{threadChanges:[change({quote:'This is the end!',voice})]})
  settle(r,{closures:[vote]})
  assert.deepEqual(r.open,quest().open)
 }
})
test('a recap alone creates no standing duty',()=>{
 const r=room('Home')
 r.pending=[{id:'t',user:'Which projects are open?'}]
 acceptBatch(r,{...changes(),threadChanges:[],continuation:'Maintain overview'})
 assert.equal(r.threads.length,0)
 assert.equal(r.continuation,'')
})
test('steward can discover a missing deferral after a long distraction',()=>{
 const r=room('Garden')
 rememberExcerpts(r,[{id:'q',user:'Do we want a partner?'},{id:'p',user:'Put a pin in that'}])
 for(let i=0;i<38;i++)rememberExcerpts(r,[{id:String(i),user:'A different thought'}])
 assert.equal(r.reviewExcerpts.length,24)
 assert.equal(r.reviewExcerpts[0].id,'q')
 const discovery={voice:'user',source:'p',quote:'Put a pin',text:'Revisit partnership',kind:'work',reason:'Deferred'}
 assert.equal(settle(r,{discoveries:[discovery,discovery]}).length,1)
 assert.deepEqual(r.open,['Revisit partnership'])
})
test('missing, fabricated, excluded and fictional evidence rejected',()=>{
 const r=room('Garden')
 r.excluded=[{id:'bad'}]
 rememberExcerpts(r,[{id:'bad',user:'Save for later'},{id:'a',user:'Save for later'}])
 const item={voice:'user',source:'a',quote:'Save for later',text:'Do this',kind:'work',reason:'Deferred'}
 const discoveries=[{source:'bad'},{quote:'Different'},{source:'other'},{voice:'character'}].map(x=>({...item,...x}))
 assert.deepEqual(settle(r,{discoveries}),[])
})
test('night 4 survives ten detours and advances in place',()=>{
 const r=room('Journey')
 r.pending=[{id:'4',user:'We finished night 4 of 13'}]
 advance(r,{threadChanges:[change({id:'',action:'add',source:'4',quote:'night 4 of 13',text:'Complete the 13 nights',kind:'work'})]})
 const id=r.threads[0].id
 for(let i=0;i<10;i++)advance(r,{threadChanges:[]})
 r.pending=[{id:'5',user:'Night 5 complete'}]
 advance(r,{threadChanges:[change({id,source:'5',quote:'Night 5 complete',text:'Next night 6 of 13',action:'continue'})]})
 assert.equal(r.threads.length,1)
 assert.match(r.open[0],/Next night 6/)
})
test('long cards use complete sentences or the intact task',()=>{
 const huge='word '.repeat(70)
 const r={scope:{current:'Garden'},card:'A flower in a heart. '+huge,originalIntent:huge,threads:[{kind:'work',text:'Choose a color.'}],continuation:huge}
 assert.equal(projectCard(r),'Now · A flower in a heart.\nNext · Choose a color.')
})
test('Sleep recovers missed numbered work from transcript after multiple reviews and restores it on wake',async()=>{
 const open=await create(),c=await open()
 const phrase='Finished night 4 of 13'
 c.ask=async(task,s,p,schema)=>{
  if(task==='review')return {...changes(),short:'A detour',threadChanges:[]}
  if(task==='steward'){
   assert.ok(schema.required.includes('discoveries'))
   const turn=p.transcriptExcerpts.find(t=>t.user===phrase)
   assert.ok(turn.hints.length)
   assert.ok(!p.latestUserWords.some(t=>t.id===turn.id))
   return {...await fake(task,s,p),discoveries:[{voice:'user',quote:phrase,source:turn.id,kind:'work',text:'Resume with night 5 of 13',reason:'The sequence continues'}]}
  }
  return fake(task,s,p)
 }
 await c.send(phrase)
 for(let i=0;i<7;i++)await c.send('Tangential thought '+i)
 await c.sleep()
 const next=await open()
 assert.deepEqual(next.packet().room.open,['Resume with night 5 of 13'])
 assert.equal(next.current.night.journal.recoveredThreads.length,1)
 assert.deepEqual(next.current.reviewExcerpts,[])
})
test('real user intent survives a quoted character in the same exchange',()=>{
 const r=quest()
 r.pending[0].user='The king says, “This is the end!” Please drop the rescue.'
 advance(r,{threadChanges:[change()]})
 settle(r,{closures:[vote]})
 assert.deepEqual(r.open,['Choose rose colors'])
})
test('a cue late in a long turn remains available for review',()=>{
 const r=room('Story')
 rememberExcerpts(r,[{id:'t',user:'A long discussion. '.repeat(120)+'Ask me again tomorrow.'}])
 assert.match(r.reviewExcerpts[0].user,/Ask me again/)
 assert.equal(r.reviewExcerpts[0].user.length,900)
})
import {reviewFormat} from './intelligence.mjs?v=refs2'
test('a review can cite only its pending turns, including after a detour is excluded',()=>{
 const before=reviewFormat([{id:'one'},{id:'two'}])
 const after=reviewFormat([{id:'two'}])
 for(const k of ['facts','decisions','proposals','insights']){
  const fields=after.properties[k].items.properties
  assert.deepEqual(fields.sources.items.enum,['two'])
  assert.equal(fields.sources.minItems,1)
  assert.ok(!new RegExp(fields.text.pattern).test('   '))
  assert.deepEqual(before.properties[k].items.properties.sources.items.enum,['one','two'])
 }
 assert.deepEqual(after.properties.threadChanges.items.properties.source.enum,['two'])
 assert.deepEqual(after.properties.reviewSources.items.enum,['two'])
})
test('bad source leaves theatrical dialogue intact, then Sleep retries once without replaying chat',async()=>{
 const open=await create(),c=await open()
 await c.send('A clock stops on Tuesdays.')
 await c.send('She whispers "<this is the end>"')
 const original=c.current.pending.map(t=>t.id)
 let bad=true
 c.ask=async(task,ins,p,s)=>{
  const out=await fake(task,ins,p)
  if(task==='review'){
   assert.deepEqual(s.properties.facts.items.properties.sources.items.enum,original)
   out.facts=[fact('Clock stops Tuesdays',bad?'old-id':original[0])]
  }
  return out
 }
 await assert.rejects(c.sleep(),/facts, unknown exchange/)
 const fresh=await open()
 assert.deepEqual(fresh.current.pending.map(t=>t.id),original)
 bad=false
 fresh.ask=c.ask
 await fresh.sleep()
 const final=await open()
 assert.equal(final.current.committed,2)
 assert.equal(final.current.pending.length,0)
 assert.equal(final.current.recent[1].user,'She whispers "<this is the end>"')
})
import {privateStore,space,unpack} from './config.mjs'
test('configuration profile, rooms and checkpoints remain separate across fresh opens',async()=>{
 const drive=fixture()
 const a=await drive.append('room-a',null,{identity:'main'})
 const {storage}=await privateStore(drive,'synthetic configuration example')
 const head=await storage.append(space,null,{identity:'separate example'})
 const room=await storage.append(space+'-'+id(),null,{text:'separate conversation'})
 await storage.append(space+'-checkpoint',null,{notes:'separate checkpoint'})
 assert.doesNotMatch(JSON.stringify([...drive.records.values()]),/separate|synthetic/)
 const fresh=await privateStore(drive,'synthetic configuration example')
 assert.deepEqual(fresh.tip,head)
 assert.deepEqual(await fresh.storage.read(room.id),room)
 assert.equal((await fresh.storage.latest(space+'-checkpoint')).value.notes,'separate checkpoint')
 assert.deepEqual(await drive.latest('room-a'),a)
})
test('incorrect configuration leaves both heads unchanged',async()=>{
 const drive=fixture()
 await drive.append('room-a',null,{identity:'main'})
 const {storage}=await privateStore(drive,'test phrase number one')
 await storage.append(space,null,{identity:'independent'})
 const original=structuredClone(drive.heads)
 await assert.rejects(privateStore(drive,'test phrase number two'),/Check configuration/)
 assert.deepEqual(drive.heads,original)
})
test('configured store cannot publish into the primary channel',async()=>{
 const drive=fixture()
 const {storage}=await privateStore(drive,'example only phrase')
 await assert.rejects(storage.append('room-a',null,{}),/Wrong record/)
 assert.equal(drive.heads.size,0)
})
test('private image package rejects external URLs',()=>{
 assert.throws(()=>unpack({frames:Array(7).fill('https://example.invalid'),faces:{hello:'image'}}))
})
import {series} from './drive.mjs?v=dev53'
test('configured heads, checkpoints and immutable records have distinct numbered families',()=>{
 assert.deepEqual([space,space+'-checkpoint',space+'-'+id()].map(series),['000001-','000002-','000003-'])
})
test('shared billing, source and existing primary channels retain original names',()=>{
 for(const k of ['meter','source','room-a','room-a-checkpoint','room-a-'+id(),'room-b'])assert.equal(series(k),'')
})
import {nextFilename} from './drive.mjs?v=dev53'
test('numbering starts at one in an empty folder',()=>{
 assert.equal(nextFilename('000001-',null),'000001-0000000001.json')
})
test('numbering advances across digit boundaries',()=>{
 assert.equal(nextFilename('000002-','000002-0000000099.json'),'000002-0000000100.json')
})
test('wrong series cannot supply a file counter',()=>{
 assert.throws(()=>nextFilename('000003-','000002-0000000007.json'))
})
test('malformed or full counters fail without wrapping',()=>{
 for(const name of ['000003-foo.json','000003-9999999999.json'])assert.throws(()=>nextFilename('000003-',name))
})
import {remember,catalog,findPages,revise,profile,reviewText,page} from './keepsakes.mjs'
test('original reply survives Sleep and fresh wake verbatim without automatic prompt carry',async()=>{
 const open=await create(),c=await open()
 c.ask=async(task,s,p)=>task==='conversation'?{reply:'Exact words.\n\nA second line.',emotion:'happy'}:fake(task,s,p)
 await c.send('A note')
 const turn=c.current.recent[0]
 await remember(c,{turn,side:'aida',title:'First page'})
 await c.sleep()
 const fresh=await open()
 assert.equal((await findPages(fresh,'second line',true))[0].text,turn.aida)
 assert.equal(fresh.packet().remembered.length,0)
 assert.equal(fresh.data.sessions.length,0)
})
test('repeat preservation is idempotent and never advances the transcript',async()=>{
 const open=await create(),c=await open()
 await c.send('Keep this')
 const ref=c.data.rooms.home.ref
 const args={turn:c.current.recent[0],side:'user',title:'Story'}
 await remember(c,args);await remember(c,args)
 assert.equal(catalog(c).length,1)
 assert.equal(c.data.rooms.home.ref,ref)
 assert.equal(c.current.pending.length,1)
})
test('deliberate prompt carry and search stay inside a room',async()=>{
 const c=await (await create())()
 await c.write({...c.data,rooms:{...c.data.rooms,g:{title:'Garden'}}})
 const item=await remember(c,{title:'Home',text:'test-only passage',carry:true})
 assert.equal(c.packet().remembered[0].text,item.text)
 await c.enter('g')
 assert.equal((await findPages(c,'test-only')).length,0)
 assert.doesNotMatch(JSON.stringify(c.packet()),/test-only passage/)
 await assert.rejects(page(c,item.id))
 await c.enter('home')
 assert.equal(c.packet().remembered[0].text,item.text)
})
test('post-it stays outside search and diary by default when marked private',async()=>{
 const c=await (await create())()
 await remember(c,{title:'Private',text:'Secret',type:'Post-it',diary:false,searchable:false})
 assert.equal((await findPages(c,'Secret')).length,0)
 assert.equal(c.packet().remembered.length,0)
})
test('profile history restores prior wording and retains memories',async()=>{
 const c=await (await create())()
 const before={...profile(c.data),displayName:'A'}
 await remember(c,{title:'Saved',text:'Already saved'})
 await revise(c,{...before,identity:'Edited'},'test')
 await revise(c,{...c.data.versions[0].before,displayName:'A'},'restore')
 assert.equal(c.data.identity,before.identity)
 assert.equal(c.data.versions.length,2)
 assert.equal(catalog(c).length,1)
})
test('review removes credential fields and common token patterns',()=>{
 const out=reviewText({salt:'example',verifier:'example',key:'example',reply:'Bearer example sk-example123456',label:'preserved'})
 assert.doesNotMatch(out,/example/)
 assert.match(out,/preserved/)
})
test('search tool returns saved text without storing a new transcript or tool echo',async()=>{
 const c=await (await create())()
 await remember(c,{title:'Spring',text:'A private flower.'})
 await c.invoke('remember_find@1',{term:'spring'},true)
 assert.match(c.artifact.result.text,/private flower/)
 assert.equal(c.current.lastTool,undefined)
 assert.equal(c.current.count,0)
})
test('memory lookup only provides the selected matching passages',async()=>{
 const c=await (await create())()
 await remember(c,{title:'Story',text:'The garden'})
 await remember(c,{title:'Elsewhere',text:'Another room'})
 c.ask=async(task,s,p)=>{
  if(task==='conversation')return {collection:'remember',query:'garden'}
  assert.equal(task,'recall')
  assert.equal(p.lookup.matches.length,1)
  assert.equal(p.lookup.matches[0].text,'The garden')
  return {reply:'garden',emotion:'happy'}
 }
 await c.send('Find it')
})
import {csv,fromCSV,searchRows,rowsFor,saveRows} from './register.mjs'
const sample=[['Certification','1998','audit CIA','Binder 4'],['Clock','04:17','watch','Book']]
test('keyword search spans cells without opening references',()=>{
 assert.deepEqual(searchRows(sample,''),[])
 assert.deepEqual(searchRows(sample,'   '),[])
 assert.deepEqual(searchRows(sample,'cia 1998'),[sample[0]])
 assert.deepEqual(searchRows(sample,'1998 watch'),[])
})
test('spreadsheet round trip handles quotes, commas and newlines',()=>{
 const data=[['one','two, "three"','four\nfive','café']]
 assert.deepEqual(fromCSV(csv(data)),data)
})
test('formula cells stay inert in CSV',()=>{
 const rows=[['topic','=2+2','-10','@source']]
 assert.match(csv(rows),/"'=2/)
 assert.deepEqual(fromCSV(csv(rows)),rows)
})
test('reject malformed table before changing the saved reference',async()=>{
 const c=await (await create())()
 await assert.rejects(saveRows(c,[['','1','','']],c.data))
 assert.equal(c.data.tables,undefined)
 assert.throws(()=>fromCSV('bad,columns'))
})
test('user table survives wake, isolated from other rooms and automatic facts',async()=>{
 const open=await create(),c=await open()
 await c.write({...c.data,rooms:{...c.data.rooms,x:{title:'Second'}}})
 await saveRows(c,sample,c.data)
 const next=await open()
 assert.deepEqual(await rowsFor(next),sample)
 assert.doesNotMatch(JSON.stringify(next.packet()),/Binder 4/)
 await next.enter('x')
 assert.deepEqual(await rowsFor(next),[])
})
test('stale table edits cannot overwrite a second device',async()=>{
 const open=await create(),a=await open(),b=await open()
 await saveRows(a,sample,a.data)
 await assert.rejects(saveRows(b,[],b.data),/stale/)
 assert.deepEqual(await rowsFor(await open()),sample)
})
test('Glasses needs an explicit preview and approval',async()=>{
 const c=await (await create())()
 await assert.rejects(c.invoke('glasses_see@1',{question:'What?'},true),/preview/)
 await assert.rejects(c.invoke('glasses_see@1',{question:'What?'},false),/approved/)
})
test('Glasses logs a turn and page reference without storing image bytes',async()=>{
 const open=await create(),c=await open()
 c.visual={room:'home',id:'photo',page:{number:2,total:3},image:'data:image/png;base64,ABCD'}
 c.ask=async(task,s,p,schema,max,image)=>{
  assert.equal(task,'glasses')
  assert.equal(image,c.visual.image)
  return {reply:'A picture',emotion:'happy'}
 }
 await c.invoke('glasses_see@1',{question:'What?'},true)
 const next=await open()
 assert.equal(next.current.operations.glasses_see,1)
 assert.equal(next.current.recent[0].visual.page.number,2)
 assert.doesNotMatch(JSON.stringify(next.current),/base64/)
})
test('only visual requests send image data, traces omit bytes',async()=>{
 const d=fixture(),trace=[],bodies=[]
 const ask=provider(d,'test','session',trace,async(url,opts)=>{
  bodies.push(JSON.parse(opts.body))
  return Response.json({status:'completed',usage:{input_tokens:50,output_tokens:20},output:[{content:[{type:'output_text',text:'{}'}]}]})
 })
 await ask('glasses','see',{}, {},1500,'data:image/png;base64,ABCD')
 await ask('conversation','talk',{}, {})
 assert.equal(bodies[0].input[0].content[1].type,'input_image')
 assert.equal(typeof bodies[1].input,'string')
 assert.doesNotMatch(JSON.stringify(trace),/base64/)
})
test('changing preview room clears the attachment',async()=>{
 const c=await (await create())()
 c.visual={room:'home',image:'test'}
 await c.write({...c.data,rooms:{...c.data.rooms,x:{title:'Other'}}})
 await c.enter('x')
 assert.equal(c.visual,null)
})
