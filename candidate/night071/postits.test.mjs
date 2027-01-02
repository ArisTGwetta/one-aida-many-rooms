import test from 'node:test'
import assert from 'node:assert/strict'
import {Cycle,initial} from './cycle.mjs'
import {privateStore,space} from './config.mjs'
import {remember,page,findPages} from './keepsakes.mjs'
import {notes,updateNote,earlierNote} from './postits.mjs'

function memory(){
 const heads=new Map(),records=new Map()
 return {records,async latest(k){return heads.get(k)},async read(id){return records.get(id)},
  async append(channel,prior,value){
   if(heads.get(channel)?.id!==prior?.id)throw Error('stale')
   const rec={channel,id:crypto.randomUUID(),value:structuredClone(value)}
   heads.set(channel,rec);records.set(rec.id,rec);return rec
  }}
}
async function open(store,key='one'){
 const tip=await store.latest(key)||await store.append(key,null,initial('A','B','s','v','UTC'))
 const c=new Cycle(store,key,tip,()=>{throw Error('Unexpected model request')})
 await c.enter('home');return c
}
async function save(c,options={}){
 const p=await remember(c,{type:'Post-it',title:'Checking',text:'balance 101',searchable:false,diary:false,...options})
 return page(c,p.id)
}
test('owner search finds private notes, edits preserve history across wake and reject stale writers',async()=>{
 const store=memory(),c=await open(store),first=await save(c)
 const other=await open(store)
 assert.equal((await notes(c,'BALANCE')).length,1)
 const next=await updateNote(c,first,'Checking','balance 203','reconciled')
 await assert.rejects(updateNote(other,first,'Checking','old',''),/stale/)
 await assert.rejects(updateNote(c,first,'Checking','old',''))
 const fresh=await open(store)
 const current=await page(fresh,next.id)
 assert.equal(current.text,'balance 203')
 assert.equal((await earlierNote(fresh,current)).text,'balance 101')
 assert.equal((await notes(fresh,'101')).length,0)
 assert.equal((await findPages(fresh,'balance')).length,0)
 assert(!JSON.stringify(fresh.packet()).includes('balance'))
 assert.equal((await notes(await open(store,'two'))).length,0)
 await fresh.write({...fresh.data,rooms:{...fresh.data.rooms,g:{title:'Garden'}}})
 await fresh.enter('g')
 assert.equal((await notes(fresh)).length,0)
 await assert.rejects(earlierNote(fresh,current))
 await assert.rejects(updateNote(fresh,current,'Oops','cross-room',''))
})
test('explicit carry and search follow the latest revision, original messages cannot be rewritten',async()=>{
 const c=await open(memory()),first=await save(c,{carry:true,searchable:true})
 await updateNote(c,first,'Checking','balance 303','')
 assert.equal(c.packet().remembered[0].text,'balance 303')
 assert.equal((await findPages(c,'balance'))[0].text,'balance 303')
 const original=await save(c,{turn:{id:'original',user:'exact'},side:'user'})
 await assert.rejects(updateNote(c,original,'title','rewrite',''))
})
test('encrypted configuration reopens note history without plaintext storage',async()=>{
 const store=memory(),unlock=async()=>open((await privateStore(store,'synthetic passphrase',space)).storage,space)
 const c=await unlock(),first=await save(c)
 await updateNote(c,first,'Checking','balance 404','')
 assert(!JSON.stringify([...store.records.values()]).includes('balance'))
 const next=await unlock()
 assert.equal((await earlierNote(next,await page(next,first.id))).text,'balance 101')
})
