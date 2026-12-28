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
