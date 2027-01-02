import {searchRows,rowsFor} from './register.mjs'
import {catalog,findPages,page} from './keepsakes.mjs'
import {rememberExcerpts} from './attention.mjs'
import {buildSet,lookup,planRoom,planDay,projectCard} from './tomorrow.mjs?v=refs2'
import {check} from './drive.mjs?v=morning'
import {hopper,plugins} from './skills.mjs?v=math1'
import {groups,prepare,restore,resolve} from './library.mjs?v=refs2'
import {inspectImage,chat,consolidate,reflect,memory,conversational,exclude} from './intelligence.mjs?v=math1'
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
  return {...rec.value.state,isHome:k==='home'}
 }
 async enter(k,note=''){
  check(!note.trim()||this.k==='home'||k==='home','Travel via Home to share a note.')
  const r=await this.state(k)
  if(this.scope)this.scope.open=false
  const from=this.k
  if(k==='home')this.home=r
  else if(!this.home)this.home=await this.state('home')
  this.visual=null;this.artifact=null;this.k=k;this.current=r;r.isHome=k==='home'
  this.carried=[]
  this.carried=await Promise.all(catalog(this).filter(p=>p.carry).map(p=>page(this,p.id)))
  this.scope={open:true,rows:async q=>searchRows(await rowsFor(this),q),see:q=>{
   check(this.visual?.room===this.k,'Choose a preview in this room.')
   return this.send(q,this.visual)
  },remember:q=>findPages(this,q),lookup:(kind,q)=>this.lookup(kind,q),search:term=>this.search(term)}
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
 lock(){this.visual=null;if(this.scope)this.scope.open=false;this.ask.lock?.();this.carried=[];this.traces.length=0;this.closed=true;this.current=this.home=this.data=this.tip=this.unsaved=this.artifact=null}
 async write(d){
  check(!this.closed,'Locked')
  delete d.general // Home has an authoritative pointer. No duplicate knowledge in the profile head.
  this.tip=await this.drive.append(this.channel,this.tip,d)
  this.checked=Date.now()
  this.data=d
 }
 async put(k,r,event){
  const key=this.channel+'-'+uuid()
  const rec=await this.drive.append(key,null,{owner:this.channel,k,prior:this.data.rooms[k].ref||null,state:r,event})
  return {title:r.title,card:projectCard(r),ref:rec.id,updated:now()}
 }
 async saveRoom(r,event){
  const d=copy(this.data),k=this.k
  if(event.tool)d.activeTools=[...new Set([...(d.activeTools||[]),event.tool.operation])]
  if(!d.dirty.length)d.firstDirty=localMinute(new Date(),d.zone)
  if(!d.dirty.includes(k))d.dirty.push(k)
  for(const ids of [d.sessions,r.sessions])if(!ids.includes(this.session))ids.push(this.session)
  d.rooms[k]=await this.put(k,r,{...event,session:this.session,at:now()})
  d.lastActive=now()
  await this.write(d);this.current=r;if(this.k==='home')this.home=r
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
 async ignorePending(id){
  const r=copy(this.current)
  check(r.pending.some(t=>t.id===id),'This turn was already reviewed.')
  exclude(r,[id],'Excluded by user')
  await this.saveRoom(r,{excluded:id})
 }
 async confirmDecision(id,reason){
  const r=prepare(copy(this.current))
  const source=[...r.facts,...r.proposals].find(x=>x.id===id)
  check(source&&reason.trim()&&!r.decisions.some(x=>x.confirmedFrom===id),'Choose an active choice and a reason.')
  const decision={id:uuid(),topic:source.topic,text:source.text,reason:reason.trim(),sources:copy(source.sources),
   confirmedFrom:id,commitment:'confirmed',basis:'user',confidence:'explicit',status:'established',observedAt:now()}
  r.decisions.push(decision)
  await this.saveRoom(r,{confirmedDecision:decision.id,from:id})
 }
 async previewRecovery(n){
  const k=this.k,r=this.current,target=r.count-n
  check(k!=='home'&&Number.isInteger(n)&&n>=1&&n<=r.recent.length&&target>=1,'Choose a recent project detour.')
  const meta=this.data.rooms[k],seen=new Set()
  let ref=meta.ref
  while(ref&&seen.size<48){
   check(!seen.has(ref),'Invalid archive chain');seen.add(ref)
   const rec=await this.drive.read(ref),v=rec.value
   check(rec.id===ref&&v.owner===this.channel&&v.k===k,'Archive scope mismatch')
   const old=v.state
   if(old.count===target&&old.reviewed===target&&!old.pending.length){
    check(old.title===r.title&&old.declaration===r.declaration,'Project definition changed. Manual review needed.')
    const skipped=r.recent.slice(-n)
    check(skipped.every(t=>t.id)&&skipped.at(-1).id===r.position?.exchange,'Recent turns are not contiguous.')
    check(!r.excluded?.some(x=>!old.excluded?.some(y=>y.id===x.id)),'A prior exclusion overlaps. Review the archive first.')
    const clean=copy(r)
    for(const key of ['originalIntent','scope','long','short','continuation','reviewExcerpts','threads','closedThreads','followUps','open','card','facts','proposals','decisions','insights','queue','history','unverified','recent','position','lastTool','handoff']){
     if(key in old)clean[key]=copy(old[key]);else delete clean[key]
    }
    clean.originalIntent ||= clean.declaration||old.scope?.current||old.long||old.title
    prepare(clean)
    for(const item of clean.insights){
     if(/\b(honesty|kindness|personal value|personal routine)\b/i.test(item.topic+' '+item.text)&&!clean.queue.some(x=>x.id===item.id))
      clean.queue.push({id:item.id,action:'suggest Home',text:item.text,sources:item.sources,reason:'This may apply across rooms. Review before sharing.'})
    }
    clean.logPosition=r.logPosition||r.position;clean.reviewPosition=clean.logPosition
    clean.pending=[];clean.reviewed=r.count
    clean.excluded=[...r.excluded||[],...skipped.map(t=>({id:t.id,reason:'User marked wrong-room detour'}))]
    clean.notes=clean.committed===r.count?[]:copy(old.notes||[])
    clean.correction={from:ref,through:target,at:now(),excluded:skipped.map(t=>t.id)}
    if(r.committed===r.count&&r.night){
     clean.night={at:now(),correction:clean.correction,
      journal:{...r.night.journal,bookmark:clean.logPosition,resume:clean.position,reviewedThrough:clean.reviewPosition,originalBookmark:r.position},
      entry:'Corrected room record · '+old.short,
      snapshot:copy({...memory(clean),recentRefs:clean.recent.map(t=>t.id)}),
      report:{questions:[],observations:['Wrong-room detour excluded. Prior diary retained in history.'],assessments:[]}}
    }else{
     check(target>=r.committed,'Cannot cross a Sleep boundary in an active session.')
     clean.night=copy(old.night)
    }
    clean.tomorrow=planRoom(clean,k)
    return {k,head:meta.ref,clean,skipped}
   }
   ref=v.prior
  }
  throw Error('No fully reviewed checkpoint at this boundary. Try a different turn count.')
 }
 async applyRecovery(preview){
  const {k,head,clean}=preview
  check(k===this.k&&this.data.rooms[k].ref===head&&(await this.drive.latest(this.channel))?.id===this.tip.id,'Room changed. Reopen the preview.')
  const d=copy(this.data)
  d.rooms[k]=await this.put(k,clean,{correction:clean.correction,night:clean.committed===clean.count?clean.night:undefined})
  d.tomorrow=planDay(d,this.menu)
  await this.write(d);this.current=clean
 }
 async resolveTicket(id,action,text){
  const r=copy(this.current),k=this.k
  const item=resolve(r,id,action)
  if(action!=='filed at Home'){
   if(action==='keep'){
    const pick=r.tomorrow?.picks?.find(x=>x.ref.endsWith('/'+id))
    if(pick)Object.assign(pick,{tier:'prompt',reason:'Confirmed by user'})
   }
   return this.saveRoom(r,{action,id})
  }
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
  d.lastActive=now()
  await this.write(d);this.current=r;this.home=home
 }
 workingSet(){return buildSet(this)}
 lookup(kind,q){return lookup(this.workingSet(),kind,q)}
 async pin(ref,tier,until=''){
  check(this.workingSet().some(row=>row.ref===ref),'Record unavailable')
  const d=copy(this.data)
  d.pins??={}
  if(tier==='auto')delete d.pins[ref]
  else{
   check(['prompt','handy','library'].includes(tier)&&(!until||/^\d{4}-\d{2}-\d{2}$/.test(until)),'Invalid selection')
   d.pins[ref]={tier,until}
  }
  await this.write(d)
 }
 async declare(value){
  const r=copy(this.current)
  if(value===r.declaration)return
  r.declarations=[...r.declarations||[],{before:r.declaration,after:value,at:now()}]
  r.declaration=value
  await this.saveRoom(r,{declaration:value})
 }
 packet(){
  const d=this.data,r=this.current,rows=this.workingSet()
  const selected=rows.filter(row=>row.tier==='prompt')
  const take=kind=>selected.filter(x=>x.kind===kind).map(x=>x.brief)
  function scoped(source,key){
   const {title,declaration,scope,long,short,continuation,open}=conversational(memory(source))
   const knowledge={}
   for(const group of groups){
    const values=selected.filter(x=>x.kind===group&&x.ref.startsWith(key+'/')).map(x=>x.brief)
    if(values.length)knowledge[group]=values
   }
   if(key==='home'&&thisRoom!=='home')return {title,facts:knowledge.facts,insights:knowledge.insights}
   return {title,declaration,originalIntent:source.originalIntent,scope,long,short,continuation,open,followUps:source.followUps,...knowledge}
  }
  const thisRoom=this.k,projects=take('project'),skills=take('skill')
  const last=r.lastTool
  return {activeRoom:r.title,localTime:new Date().toLocaleString(),sharedHistory:d.sharedHistory,personalPrinciples:d.principles,
   remembered:this.carried?.map(({title,text,reason,at})=>({title,text,reason,at})),
   displayName:d.displayName,identity:d.identity,relationship:d.relationship,home:this.k==='home'?undefined:scoped(this.home,'home'),
   catalog:this.k!=='home'?'Only this room and shared personal knowledge. Return to Home for project inventory.':'Search authorized project cards, skill descriptions or scoped knowledge on demand. Other inventories can exist beyond the highlighted entries.',
   ...(projects.length?{projects}:{}),room:scoped(r,this.k),handoff:r.handoff,receipts:r.receipts,
   recent:this.recent?r.recent.map(({user,aida})=>({user,aida:aida.replace(/^(Agreement|Suggestion):\s*/gmi,'')})):[],
   ...(skills.length?{skills}:{}),
   lastTool:last?.operation.startsWith('inventory_')?undefined:last,
   overnight:r.night?.report?.questions?.slice(0,2)}
 }
 async review(){
  const r=copy(this.current)
  if(!r.pending.length)return
  await consolidate(this.ask,r)
  r.notes=[...r.notes,{session:this.session,short:r.short}].slice(-12)
  await this.saveRoom(r,{review:r.reviewed})
 }
 async send(user,visual=null){
  user=user.trim()
  check(user&&!/sk-[\w-]{12,}|Bearer\s+\S+|^(\d{3}|\d{9})$/.test(user),'Keep credentials out of chat.')
  if(!this.checked||Date.now()-this.checked>90000){
   check((await this.drive.latest(this.channel))?.id===this.tip.id,'Another session saved. Reconnect before sending.')
   this.checked=Date.now()
  }
  if(this.current.pending.length>=3)await this.review()
  const r=copy(this.current),id=uuid()
  const mistaken=!visual&&this.k!=='home'&&/\b(?:wrong (?:room|project|chat|thread)|meant (?:the )?other (?:room|project))\b/i.test(user)
  const activeHub=this.hub
  const compute=async input=>{
   check(!this.closed&&activeHub===this.hub,'Room changed')
   const result=await activeHub.invoke('calculator_sympy@1',input,true)
   check(!this.closed&&activeHub===this.hub,'Room changed')
   return result
  }
  const answer=mistaken?{reply:'We’re still in '+r.title+'. Open Projects to switch. I’ll leave this detour out of the room summary.',emotion:'warm'}:this.unsaved?.user===user&&this.unsaved.k===this.k&&this.unsaved.imageId===visual?.id?this.unsaved.answer:visual?await inspectImage(this.ask,{...this.packet(),message:user,page:visual.page},visual.image):await chat(this.ask,{...this.packet(),message:user},(kind,q)=>kind==="remember"?findPages(this,q).then(items=>items.map(({title,text,reason,at})=>({title,text,reason,at}))):this.lookup(kind,q),compute)
  check(!this.closed&&activeHub===this.hub,'Room changed')
  this.unsaved={user,k:this.k,answer,imageId:visual?.id}
  check(answer.reply.trim(),'No reply')
  const turn={id,at:now(),session:this.session,user,aida:answer.reply,emotion:answer.emotion}
  if(answer.calculation){
   turn.calculation=answer.calculation.result.text
   r.lastTool={...answer.calculation,id:uuid(),origin:id,session:this.session}
   r.operations.calculator_sympy=(r.operations.calculator_sympy||0)+1
  }
  if(visual){
   turn.visual={page:visual.page,kind:'image'}
   r.operations.glasses_see=(r.operations.glasses_see||0)+1
  }
  if(!r.reviewPosition&&r.reviewed===r.count)r.reviewPosition=r.logPosition||r.position
  r.count++;r.position={exchange:id,at:turn.at,user:id+'/user',aida:id+'/aida'}
  r.logPosition=r.position
  if(!r.reviewExcerpts&&r.recent.length)rememberExcerpts(r,r.recent.filter(x=>!r.pending.some(p=>p.id===x.id)))
  r.recent=[...r.recent,turn].slice(-4);r.pending.push(turn)
  if(mistaken)exclude(r,[id],'Wrong room · navigation was not performed')
  const label=answer.emotion.toLowerCase().replace(/[^a-z]/g,'').slice(0,30)||'other'
  r.emotions[label]=(Object.hasOwn(r.emotions,label)?r.emotions[label]:0)+1
  await this.saveRoom(r,{turn})
  this.unsaved=null
  return turn
 }
 async invoke(key,input,approved,sourceId){
  const result=await this.hub.invoke(key,input,approved),r=copy(this.current)
  if(key==='glasses_see@1')return result
  if(key.startsWith('register_')||key.startsWith('inventory_')||key.startsWith('remember_')){this.artifact=result;return result}
  this.artifact=null
  r.lastTool={...result,id:uuid(),sourceId,origin:r.position?.exchange,session:this.session}
  r.operations[key]=(r.operations[key]||0)+1
  await this.saveRoom(r,{tool:r.lastTool})
 }
 async sleep(progress=()=>{}){
  const d=copy(this.data)
  check(d.dirty.length,'Nothing pending.')
  check((await this.drive.latest(this.channel))?.id===this.tip.id,'stale session. Reconnect before Sleep.')
  // Claims are single-writer. A newer working head always wins over an older night.
  let nextHome=this.home;const changed=[...d.dirty]
  const checkpoint=this.channel+'-checkpoint'
  let saved=await this.drive.latest(checkpoint)
  const done=saved?.value.base===this.tip.id?copy(saved.value.done):{}
  for(const k of d.dirty){
   progress('Reviewing '+d.rooms[k].title+'…')
   if(!done[k]){
    const r=copy(await this.state(k))
    r.isHome=k==='home'
    const night=await reflect(this.ask,r,d.identity,{name:d.displayName,diary:d.diaryName,principles:d.principles})
    r.tomorrow=planRoom(r,k)
    done[k]=await this.put(k,r,{night})
    saved=await this.drive.append(checkpoint,saved,{base:this.tip.id,done:copy(done)})
   }
   d.rooms[k]=done[k]
   if(k==='home'){
    const r=(await this.drive.read(done[k].ref)).value.state
    nextHome=r
   }
  }
  d.pages??=[]
  d.lastRooms=changed
  d.night++;d.lastBatch=d.sessions;d.sessions=[];d.dirty=[]
  const menu=this.hub?.menu||hopper({open:true},plugins).menu
  d.tomorrow=planDay(d,menu)
  d.activeTools=[]
  d.lastSleep=day(new Date(),d.zone)
  await this.write(d);this.home=nextHome
 }
}
