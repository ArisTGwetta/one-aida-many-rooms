import {check} from './drive.mjs?v=green17'
export const space='room-config'
const encode=new TextEncoder()
const bytes=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0))
function base64(buffer){
 const arr=new Uint8Array(buffer),parts=[]
 for(let i=0;i<arr.length;i+=16384)parts.push(String.fromCharCode(...arr.subarray(i,i+16384)))
 return btoa(parts.join(''))
}
export async function privateStore(drive,phrase){
 const record=await drive.latest(space)
 const salt=record?.value.salt??crypto.randomUUID()
 const material=await crypto.subtle.importKey('raw',encode.encode(phrase),'PBKDF2',false,['deriveKey'])
 const key=await crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt:encode.encode(salt),iterations:600000},material,{name:'AES-GCM',length:256},false,['encrypt','decrypt'])
 function params(channel,iv){
  check(channel===space||channel.startsWith(space+'-'),'Wrong record.')
  return {name:'AES-GCM',iv,additionalData:encode.encode(channel)}
 }
 async function open(rec){
  if(!rec)return null
  try{
   const plain=await crypto.subtle.decrypt(params(rec.channel,bytes(rec.value.iv)),key,bytes(rec.value.data))
   return {...rec,value:JSON.parse(new TextDecoder().decode(plain))}
  }catch{throw Error('Check configuration.')}
 }
 const storage={
  async read(id){return open(await drive.read(id))},
  async latest(channel){return open(await drive.latest(channel))},
  async append(channel,prior,value){
   const iv=crypto.getRandomValues(new Uint8Array(12))
   const data=base64(await crypto.subtle.encrypt(params(channel,iv),key,encode.encode(JSON.stringify(value))))
   const saved=await drive.append(channel,prior,{salt,iv:base64(iv),data})
   return {...saved,value}
  }
 }
 return {storage,tip:await open(record)}
}
export function unpack(pack){
 const image=s=>{
  check(typeof s==='string'&&/^iVBORw0KGgo[A-Za-z0-9+/]+=*$/.test(s),'Check configuration images.')
  return 'data:image/png;base64,'+s
 }
 check(pack?.frames?.length===7&&pack.faces?.hello,'Check configuration package.')
 return {frames:pack.frames.map(image),faces:Object.fromEntries(Object.entries(pack.faces).map(([k,v])=>[k,image(v)]))}
}
export async function arrive(stage,frames,active){
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
 const waits=[1550,980,830,900,950,1150,750]
 const pictures=frames.map(src=>{const im=new Image();im.src=src;return im})
 await Promise.all(pictures.map(im=>im.decode()))
 if(!active()||reduced)return
 stage.hidden=false
 try{
  for(const [i,im] of pictures.entries()){
   if(!active())return
   const previous=stage.firstElementChild
   stage.append(im)
   previous?.animate([{opacity:1},{opacity:0}],{duration:350,fill:'forwards'})
   im.animate([{opacity:0},{opacity:1}],{duration:i?350:800})
   await new Promise(resolve=>setTimeout(resolve,waits[i]))
   previous?.remove()
  }
 }finally{stage.replaceChildren();stage.hidden=true}
}
