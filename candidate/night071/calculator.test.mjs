import test from 'node:test'
import assert from 'node:assert/strict'
import {chat} from './intelligence.mjs'
import {hopper,plugins} from './skills.mjs'
import {modes} from './calculator.mjs'

const planned={collection:'calculator',query:'calculate:(200+10+40-100)/(1+50%)',reply:'You can spend ${result}.',emotion:'warm'}
const receipt={operation:'calculator_sympy@1',result:{title:'100',text:'calculation receipt'}}
test('planner chooses syntax and the application supplies the answer',async()=>{
 let calls=0
 const result=await chat(async(task,instructions,packet,schema)=>{
  assert.equal(task,'conversation')
  assert(schema.properties.collection.enum.includes('calculator'))
  assert.match(instructions,/never guess/)
  return planned
 },{},assert.fail,async input=>{
  calls++
  assert.deepEqual(input,{mode:'calculate',expression:'(200+10+40-100)/(1+50%)'})
  return receipt
 })
 assert.equal(calls,1)
 assert.equal(result.reply,'You can spend $100.')
 assert.equal(result.calculation,receipt)
})
test('a permitted memory lookup can precede the calculation',async()=>{
 const result=await chat(async(task,_,data)=>{
  if(task==='conversation')return {collection:'remember',query:'totals'}
  assert.equal(data.lookup.matches[0].title,'totals')
  return planned
 },{},async()=>[{title:'totals'}],async()=>receipt)
 assert.equal(result.calculation,receipt)
})
test('reject a fabricated numeric answer, malformed plan or unavailable engine',async()=>{
 const wrong={...planned,reply:'42'}
 assert.equal((await chat(async()=>wrong,{},assert.fail,async()=>receipt)).reply,'100')
 for(const query of ['python:123','calculate:1/0']){
  const r=await chat(async()=>({...wrong,query}),{},assert.fail,async()=>{throw Error('Not available')})
  assert(!r.calculation)
  assert(!r.reply.includes('42'))
 }
})
test('ordinary conversation and unapproved operations do not start the worker',async()=>{
 const normal={collection:'none',reply:'A story about a calculator.'}
 assert.equal(await chat(async()=>normal,{},assert.fail,assert.fail),normal)
 const hub=hopper({open:true},plugins)
 for(const [mode,,expression] of modes)await assert.rejects(hub.invoke('calculator_sympy@1',{mode,expression},false))
 await assert.rejects(hub.invoke('calculator_sympy@1',{mode:'python',expression:'x'},true),/Invalid input/)
})
