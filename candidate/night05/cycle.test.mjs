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
 if(task==='review')return {...p.prior,long:'Roses',short:p.pending.at(-1).user,card:'Lunar roses',continuation:'Sketch',decisions:[{topic:'test',text:p.pending[0].user,sources:[p.pending[0].id]}]}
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
