import {Controller} from './controller.mjs'

// One immutable delta per sync. A new device replays a validated parent chain.
export async function open(drive,channel,recent=true){
 let tip=await drive.latest(channel)
 const map=new Map(),dirty=new Map(),seen=new Set()
 for(let node=tip;node;node=node.parent?await drive.previous(node):null){
  if(seen.has(node.id)||node.channel!==channel)throw Error('Invalid revision chain')
  seen.add(node.id)
  for(const [key,value] of node.value){
   if(!key.startsWith('transplant1/a/'))throw Error('Invalid scope')
   if(!map.has(key))map.set(key,value)
  }
 }
 const store={getItem:key=>map.get(key)??null,has:key=>map.has(key),
  setItem(key,value){map.set(key,value);dirty.set(key,value)}}
 const c=new Controller(store,{recent})
 c.wake('a')
 return {c,changed:()=>dirty.size>0,async save(){
  if(!dirty.size)return
  tip=await drive.append(channel,tip,[...dirty])
  dirty.clear()
 }}
}
