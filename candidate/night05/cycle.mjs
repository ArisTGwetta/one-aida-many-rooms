import {check} from './drive.mjs?v=morning'
import {hopper,plugins} from './skills.mjs'
import {groups,prepare,restore,resolve} from './library.mjs?v=library2'
import {chat,consolidate,reflect,memory,conversational} from './intelligence.mjs?v=library2'
import {day} from './model.mjs?v=morning'
const uuid=()=>crypto.randomUUID(),now=()=>new Date().toISOString(),copy=structuredClone
export function room(title){
 return {title,long:'',short:'',continuation:'',card:'New project',declaration:'',decisions:[],facts:[],proposals:[],insights:[],open:[],recent:[],pending:[],sessions:[],notes:[],count:0,reviewed:0,committed:0,operations:{},emotions:{},receipts:[]}
}
// for all the lovers and dreamers.... and you
export function initial(identity,relationship,salt,verifier,zone){
 return {identity,relationship,salt,verifier,zone,night:0,rooms:{home:{title:'Home',card:'General memory'}},dirty:[],sessions:[],hour:3,automatic:false,lastActive:now(),lastSleep:null}
}
export function due(d,date=new Date()){
 const local=day(date,d.zone),hour=Number(new Intl.DateTimeFormat('en-GB',{timeZone:d.zone,hour:'2-digit',hourCycle:'h23'}).format(date))
 const cutoff=new Date(local+'T12:00Z')
 if(hour<d.hour)cutoff.setUTCDate(cutoff.getUTCDate()-1)
 return !!(d.automatic&&d.dirty.length&&date-Date.parse(d.lastActive)>=45*60000&&d.firstDirty<cutoff.toISOString().slice(0,10)+'T'+String(d.hour).padStart(2,'0')&&d.lastSleep!==cutoff.toISOString().slice(0,10))
}
const localMinute=(time,zone)=>day(time,zone)+'T'+new Intl.DateTimeFormat('en-GB',{timeZone:zone,hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(time)
export class Cycle{
 constructor(drive,channel,tip,ask,session=uuid(),recent=true){
  this.drive=drive;this.channel=channel;this.tip=tip;this.ask=ask;this.session=session;this.recent=recent;this.traces=[];this.data=copy(tip.value)
 }
 async state(k){
  const meta=this.data.rooms[k]
  check(meta,'Unknown room')
  if(!meta.ref)return room(meta.title)
  const rec=await this.drive.read(meta.ref)
  check(rec.id===meta.ref&&rec.value.owner===this.channel&&rec.value.k===k,'Wrong room')
  return rec.value.state
 }
 async enter(k,note=''){
  const r=await this.state(k)
  if(this.scope)this.scope.open=false
  const from=this.k
  this.k=k;this.current=r;r.isHome=k==='home'
  this.scope={open:true,search:term=>this.search(term)}
  this.hub=hopper(this.scope,plugins)
  if(note.trim()){
   check(from==='home'||k==='home','Travel via Home to share a note.')
   const x=copy(r)
   if(k==='home')x.receipts=[...x.receipts,{from,text:note}].slice(-6)
   else x.handoff=note
   await this.saveRoom(x,{note})
  }
 }
 get menu(){return this.hub.menu}
 lock(){if(this.scope)this.scope.open=false;this.ask.lock?.();this.traces.length=0;this.closed=true}
 async write(d){
  check(!this.closed,'Locked')
  this.tip=await this.drive.append(this.channel,this.tip,d)
  this.checked=Date.now()
  this.data=d
 }
 async put(k,r,event){
  const key=this.channel+'-'+uuid()
  const rec=await this.drive.append(key,null,{owner:this.channel,k,prior:this.data.rooms[k].ref||null,state:r,event})
  return {title:r.title,card:r.card,ref:rec.id}
 }
 async saveRoom(r,event){
  const d=copy(this.data),k=this.k
  if(k==='home')d.general={...memory(r),receipts:r.receipts}
  if(!d.dirty.length)d.firstDirty=localMinute(new Date(),d.zone)
  if(!d.dirty.includes(k))d.dirty.push(k)
  for(const ids of [d.sessions,r.sessions])if(!ids.includes(this.session))ids.push(this.session)
  d.rooms[k]=await this.put(k,r,{...event,session:this.session,at:now()})
  d.lastActive=now()
  await this.write(d);this.current=r
 }
 async search(term,diaries=false){
  const hits=[],needle=term.toLowerCase(),k=this.k
  let ref=this.data.rooms[k].ref
  while(ref&&hits.length<5){
   const rec=await this.drive.read(ref),v=rec.value
   check(rec.id===ref&&v.owner===this.channel&&v.k===k,'Archive scope mismatch')
   const t=v.event.turn,n=v.event.night
   if(diaries&&n&&JSON.stringify(n).toLowerCase().includes(needle))hits.push(n)
   if(!diaries&&t&&(t.user+' '+t.aida).toLowerCase().includes(needle))hits.push(t)
   ref=v.prior
  }
  return hits.reverse()
 }
 async previousKnowledge(){
  const k=this.k,known=new Set(),found=[]
  for(const x of [...groups.flatMap(g=>this.current[g]),...this.current.history||[]])known.add(x.text.trim().toLowerCase())
  let ref=this.data.rooms[k].ref
  const seen=new Set()
  while(ref&&found.length<30){
   check(!seen.has(ref),'Invalid archive chain');seen.add(ref)
   const rec=await this.drive.read(ref),v=rec.value
   check(rec.id===ref&&v.owner===this.channel&&v.k===k,'Archive scope mismatch')
   if(v.event.night){
    const r=prepare(copy(v.state))
    for(const g of ['facts','insights'])for(const x of r[g]){
     const text=x.text.trim().toLowerCase()
     if(!known.has(text)){known.add(text);found.push({g,x,at:v.event.night.at})}
    }
   }
   ref=v.prior
  }
  return found
 }
 async recover(g,x){
  const r=copy(this.current)
  restore(r,g,x)
  await this.saveRoom(r,{recovered:x.id})
 }
 async resolveTicket(id,action,text){
  const r=copy(this.current),k=this.k
  const item=resolve(r,id,action)
  if(action!=='filed at Home')return this.saveRoom(r,{action,id})
  check(k!=='home'&&text?.trim(),'Missing Home receipt')
  const d=copy(this.data),home=copy(await this.state('home'))
  const receipt={from:k,text:text.trim()}
  home.receipts=[...home.receipts,receipt].slice(-6)
  home.insights.push({id:uuid(),topic:'Approved receipt',text:receipt.text,reason:'Approved for Home',sources:[id],status:'candidate',origin:k})
  if(!d.dirty.length)d.firstDirty=localMinute(new Date(),d.zone)
  for(const ids of [r.sessions,home.sessions,d.sessions])if(!ids.includes(this.session))ids.push(this.session)
  d.dirty=[...new Set([...d.dirty,k,'home'])]
  d.rooms[k]=await this.put(k,r,{action,id:item.id})
  d.rooms.home=await this.put('home',home,{receipt})
  d.general={...memory(home),receipts:home.receipts}
  d.lastActive=now()
  await this.write(d);this.current=r
 }
 packet(){
  const d=this.data,r=this.current
  return {identity:d.identity,relationship:d.relationship,home:this.k==='home'?undefined:conversational(d.general),
   projects:Object.entries(d.rooms).filter(([k])=>k!=='home').map(([,r])=>({title:r.title,card:r.card})),room:conversational(memory(r)),handoff:r.handoff,receipts:r.receipts,
   recent:this.recent?r.recent.map(({user,aida})=>({user,aida:aida.replace(/^(Agreement|Suggestion):\s*/gmi,'')})):[],skills:this.menu.flatMap(s=>s.operations.filter(o=>o.available).map(o=>o.key)),
   lastTool:r.lastTool,overnight:r.night?.report}
 }
 async review(){
  const r=copy(this.current)
  if(!r.pending.length)return
  await consolidate(this.ask,r)
  r.notes=[...r.notes,{session:this.session,short:r.short}].slice(-12)
  await this.saveRoom(r,{review:r.reviewed})
 }
 async send(user){
  user=user.trim()
  check(user&&!/sk-[\w-]{12,}|Bearer\s+\S+|^(\d{3}|\d{9})$/.test(user),'Keep credentials out of chat.')
  if(!this.checked||Date.now()-this.checked>90000){
   check((await this.drive.latest(this.channel))?.id===this.tip.id,'Another session saved. Reconnect before sending.')
   this.checked=Date.now()
  }
  if(this.current.pending.length>=3)await this.review()
  const r=copy(this.current),id=uuid()
  const answer=this.unsaved?.user===user&&this.unsaved.k===this.k?this.unsaved.answer:await chat(this.ask,{...this.packet(),message:user})
  this.unsaved={user,k:this.k,answer}
  check(answer.reply.trim(),'No reply')
  const turn={id,at:now(),session:this.session,user,aida:answer.reply,emotion:answer.emotion}
  r.count++;r.position={exchange:id,at:turn.at,user:id+'/user',aida:id+'/aida'}
  r.recent=[...r.recent,turn].slice(-4);r.pending.push(turn)
  const label=answer.emotion.toLowerCase().replace(/[^a-z]/g,'').slice(0,30)||'other'
  r.emotions[label]=(Object.hasOwn(r.emotions,label)?r.emotions[label]:0)+1
  await this.saveRoom(r,{turn})
  this.unsaved=null
  return turn
 }
 async invoke(key,input,approved,sourceId){
  const result=await this.hub.invoke(key,input,approved),r=copy(this.current)
  r.lastTool={...result,id:uuid(),sourceId,origin:r.position?.exchange,session:this.session}
  r.operations[key]=(r.operations[key]||0)+1
  await this.saveRoom(r,{tool:r.lastTool})
 }
 async sleep(progress=()=>{}){
  const d=copy(this.data)
  check(d.dirty.length,'Nothing pending.')
  check((await this.drive.latest(this.channel))?.id===this.tip.id,'stale session. Reconnect before Sleep.')
  // Claims are single-writer. A newer working head always wins over an older night.
  const changed=[...d.dirty]
  const checkpoint=this.channel+'-checkpoint'
  let saved=await this.drive.latest(checkpoint)
  const done=saved?.value.base===this.tip.id?copy(saved.value.done):{}
  for(const k of d.dirty){
   progress('Reviewing '+d.rooms[k].title+'…')
   if(!done[k]){
    const r=copy(await this.state(k))
    r.isHome=k==='home'
    const night=await reflect(this.ask,r,d.identity)
    done[k]=await this.put(k,r,{night})
    saved=await this.drive.append(checkpoint,saved,{base:this.tip.id,done:copy(done)})
   }
   d.rooms[k]=done[k]
   if(k==='home'){
    const r=(await this.drive.read(done[k].ref)).value.state
    d.general={...memory(r),receipts:r.receipts}
   }
  }
  d.lastRooms=changed
  d.night++;d.lastBatch=d.sessions;d.sessions=[];d.dirty=[]
  d.lastSleep=day(new Date(),d.zone)
  await this.write(d)
 }
}
