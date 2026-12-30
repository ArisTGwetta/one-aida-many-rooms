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
import {planDay,planRoom,select,projectCard,knowledge} from './tomorrow.mjs?v=rooms1'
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
const change=(overrides={})=>({id:'legacy-0',source:'abc',quote:'Please drop the rescue',action:'cancelled',text:'Rescue called off',kind:'work',...overrides})
const vote={id:'legacy-0',source:'abc',confirm:true,reason:'Explicit cancellation'}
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
