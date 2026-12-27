import {publish,scopeFor} from './night.mjs'
import {empty,everyday,voice,principles,check} from './donor/mind.mjs'
import {AwakeMind,evolve} from './donor/awake/evolution.mjs'
import {rehearsalModel} from './donor/awake/core.mjs'
import {hopper,plugins} from './skills.mjs'

const uuid=()=>crypto.randomUUID()
const room=(title,long,continuation)=>({title,long,short:continuation,continuation,
 revision:0,ids:[],reviewed:0,receipts:[],facts:[],insights:[],handoff:'',covered:[],tools:[]})
// for all the lovers and dreamers.... and you
export function priorNight(profile){
 const a=profile==='a'
 check(a||profile==='b')
 return {profile,version:0,night:1,identity:a?voice:'A meticulous, playful auditor. '+principles.join(' '),
  relationship:a?'User and Aida are longtime creative partners.':'User appreciates direct estimates and a little mischief.',
  homePreference:'',cards:{garden:'Plan the lunar garden.',watch:'Compare equipment before buying.'},
  rooms:{home:room('Home','Keep our projects and their reasons together.','Choose a project to resume.'),
   garden:room('Moon Garden',a?'Grow red roses on the far side.':'Grow blue roses facing Earth.',a?'Sketch the watering system.':'Sketch a purple border.'),
   watch:room('Price Watch',a?'Compare cameras under $750.':'Compare telescopes.','Check requirements before shopping.')},
  dirty:[],stage:null}
}
export function localModel(request){
 if(request.kind==='preference'&&request.task==='chat')return {reply:'I’ll include this preference when you enter a project.'}
 const command=()=>({kind:request.kind})
 const run=evolve(rehearsalModel(null,null,command),command)
 return run({...request,pending:request.task==='review'?request.pending:[]})
}
const summary=r=>({long:r.long,short:r.short,continuation:r.continuation})
const tag=(profile,id)=>'transplant1/'+profile+'/'+id
export class Controller {
 constructor(store,{model=localModel,skills=plugins,device=uuid(),recent=true}={}){
  this.store=store;this.device=device;this.recent=recent;this.model=model;this.skills=skills;this.lock()
 }
 lock(){
  if(this.scope)this.scope.open=false
  this.published=this.data=this.scope=this.hub=null;this.traces=[];this.k=null;this.raw=null
 }
 wake(profile){
  this.lock()
  const seed=priorNight(profile)
  this.raw=this.store.getItem(tag(profile,'head'))
  const head=JSON.parse(this.raw)
  check(!head||head.published,"Use a fresh synthetic store for this version.")
  this.published=head?.published??seed
  this.data=head?.working??structuredClone(this.published)
  this.session=uuid()
  check(this.data.profile===profile)
  this.select('home')
 }
 get current(){return this.data.rooms[this.k]}
 get menu(){return this.hub.menu}
 select(k){
  check(Object.hasOwn(this.data.rooms,k),'Unknown room')
  if(this.scope)this.scope.open=false
  this.k=k
  this.scope={open:true,search:q=>this.originals().filter(t=>(t.user+' '+t.aida).toLowerCase().includes(q.toLowerCase()))}
  this.hub=hopper(this.scope,this.skills)
 }
 read(id){
  const value=this.store.getItem(tag(this.data.profile,id))
  check(value,'Missing evidence. Keep this item pending.')
  return JSON.parse(value)
 }
 originals(n){return this.current.ids.slice(n?-n:0).map(id=>this.read(id))}
 commit(d,records=[],published=this.published){
  const head=tag(d.profile,'head')
  check(this.data&&this.data.profile===d.profile&&this.store.getItem(head)===this.raw,'Another tab changed this profile. Lock and reopen.')
  for(const [id,x] of records){
   const k=tag(d.profile,id),v=JSON.stringify(x)
   check(!this.store.getItem(k)||this.store.getItem(k)===v,'Conflicting evidence')
   this.store.setItem(k,v)
  }
  d.version++
  const raw=JSON.stringify({published,working:d.stage||d.dirty.length?d:null})
  this.store.setItem(head,raw);this.raw=raw;this.data=d
 }
 change(k,fn,records=[]){
  const d=structuredClone(this.data)
  fn(d.rooms[k],d)
  if(!d.dirty.includes(k))d.dirty.push(k)
  this.commit(d,records)
 }
 enter(k,note=''){
  check(Object.hasOwn(this.data.rooms,k)&&k!==this.k)
  const from=this.k
  if(note.trim()){
   check(note.length<=240&&(from==='home'||k==='home'),'Notes travel one level at a time.')
   this.change(k,(r,d)=>{
    if(k==='home'){
     r.receipts.push({from,text:note.trim()})
     d.cards[from]=note.trim()
    }else r.handoff=note.trim()
   })
  }
  this.select(k)
 }
 packet(){
  const d=this.data,r=this.current
  return {identity:d.identity||null,relationship:d.relationship,profile:d.profile,night:d.night,
   home:{preference:d.homePreference,receipts:d.rooms.home.receipts.slice(-3),
    ...(this.k==='home'?{}:{purpose:d.rooms.home.goal??d.rooms.home.long.split("\nEarlier quotes · ")[0]})},
   projects:Object.entries(d.cards).map(([id,card])=>({id,title:d.rooms[id].title,card})),
   room:{id:this.k,title:r.title,revision:r.revision,...summary(r),facts:r.facts,insights:r.insights,handoff:r.handoff},
   recent:this.recent?this.originals(4):[],skills:this.menu.map(s=>({id:s.id,operations:s.operations.filter(o=>o.available).map(o=>o.key)})).filter(s=>s.operations.length),
   lastTool:r.tools.length?this.toolContext(r.tools.at(-1)):null}
 }
 toolContext(id){
  const {operation,result,status}=this.read(id)
  return {id,operation,status,summary:result.title.slice(0,120)}
 }
 async send(text,kind='line'){
  check(['line','goal','next','milestone','preference'].includes(kind)&&text.trim()&&text.length<=400)
  check(kind!=='preference'||this.k==='home')
  const scope=this.scope,k=this.k,r=this.current,base=this.data
  const offset=Math.max(0,r.ids.length-4),name=k==='home'?everyday:r.title
  let s={...empty(name),long:r.long.split("\nEarlier quotes · ")[0],short:r.short.split("\nEarlier quotes · ")[0],revision:r.revision,log:this.originals(4),through:r.reviewed-offset}
  const store={read:room=>room===name?s:null,write:x=>(s=structuredClone(x))}
  const calls=[]
  const mind=await new AwakeMind(store,async input=>{
   if(input.task==='excluded')return {reply:'Off the record.'}
   const review=input.task==='review'
   const p={...this.packet(),kind,task:input.task,id:input.id,
    short:input.task==="chat"?r.short:input.short,long:input.task==="chat"?r.long:input.long,message:input.message,revision:input.revision}
   delete p.room.long;delete p.room.short
   if(review){delete p.recent;p.pending=input.pending}
   else p.recent=this.recent?input.recent:[]
   calls.push(structuredClone(p))
   return this.model(p)
  },name).open()
  if(kind!=='line')await mind.settle()
  const t=await mind.send(text.trim())
  if(t.excluded)return t
  if(s.log.length-s.through>=3)await mind.settle()
  check(scope.open&&base===this.data,'Session changed')
  const before=summary(r)
  this.change(k,(x,d)=>{
   x.priorShort??=x.short
   x.index??={}
   x.index[t.id]={stream:this.device,kind,session:this.session}
   x.ids.push(t.id);x.reviewed=offset+s.through;x.revision=s.revision
   // Keep donor reviews intact, with an independent, bounded window of retired quotes.
   const ledger=x.ledger??={short:[],long:[]}
   if(r.ids.length>=4){
    const outgoing=this.read(r.ids.at(-4))
    ledger.short.push({id:outgoing.id,quote:outgoing.user.slice(0,75)})
    if(ledger.short.length>4)ledger.long.push(ledger.short.shift())
    ledger.long=ledger.long.slice(-10)
   }
   const compose=(value,items,max)=>{
    const notes=items.length?'\nEarlier quotes · '+items.map(e=>e.quote).join(' / '):''
    return value.split('\nEarlier quotes · ')[0].slice(0,max-notes.length)+notes
   }
   x.long=compose(s.long,ledger.long,1800)
   x.short=compose(s.short.split('\nRecent lines · ')[0],ledger.short,1200)
   x.reviewSummary=s.short
   if(kind==='milestone')x.continuation='Choose the next step.'
   if(kind==='preference')d.homePreference=text.trim()
   if(kind==='next')x.continuation=text.trim()
   if(kind==='goal')x.continuation='Choose the next step.'
  },[[t.id,{...t,kind,entity:base.profile,roomId:k,stream:this.device,session:this.session,tool:r.tools.at(-1)}]])
  this.traces.push({scope:k,id:t.id,calls,before,after:summary(this.current),reviews:s.reviews,
   source:{identity:'profile',relationship:'profile',home:'home',room:k,recent:k,skills:'registry',projects:'authorized cards'},
   approximateTokens:calls.map(p=>Object.fromEntries(Object.entries(p).map(([k,v])=>[k,Math.ceil((JSON.stringify(v)||'').length/4)]))),
   retired:r.ids.length>=4?r.ids.at(-4):null})
  return t
 }
 async invoke(key,input,approved,sourceId=null){
  if(sourceId){
   check(this.current.tools.at(-1)===sourceId,'Result is no longer current')
   const op=this.menu.flatMap(s=>s.operations).find(o=>o.key===key)
   check(op?.fields.some(f=>f.acceptResult&&input[f.id]===this.read(sourceId).result.text))
  }
  const scope=this.scope
  const result=await this.hub.invoke(key,input,approved)
  if(sourceId)result.sourceId=sourceId
  check(scope.open)
  const id=uuid()
  this.change(this.k,x=>{
   x.tools.push(id)
   x.index??={}
   x.index[id]={stream:this.device,kind:'action',session:this.session}
  },[[id,{...result,id,origin:this.current.ids.at(-1),roomId:this.k,entity:this.data.profile,stream:this.device}]])
  return result
 }
 exists(id){
  const key=tag(this.data.profile,id)
  return this.store.has?.(key)??(this.store.getItem(key)!=null)
 }
 stage(){
  const d=structuredClone(this.data)
  if(d.stage)return this.read(d.stage)
  check(d.dirty.length,'No changes to stage.')
  const id=uuid(),records=[]
  const scopes=[...new Set(['home',...d.dirty])].map(k=>{
   const r=d.rooms[k],ref=uuid()
   const ids=r.ids.filter(i=>!r.covered.includes(i))
   const gaps=[],streams={}
   for(const i of [...ids,...r.tools]){
    if(!this.exists(i))gaps.push(i)
    streams[i]=r.index[i].stream
   }
   const {provenance,...state}=r
   records.push([ref,{...state,k,ref,priorShort:r.priorShort??r.short,
    ...(k==='home'?{cards:d.cards,preference:d.homePreference}:{})}])
   return {k,ref,scope:scopeFor(d.profile,k),revision:r.revision,ids,streams,gaps,bookmark:r.ids.at(-1)??null}
  })
  const manifest={version:2,profile:d.profile,id,base:d.night,device:this.device,session:this.session,
   scopes,emotionFeed:'unknown',sleepMenu:['reconcile','diary','library','steward']}
  d.stage=id;d.dirty=[]
  this.commit(d,[...records,[id,manifest]])
  return manifest
 }
 finish(id=this.data.stage){
  if(id&&this.published.publication===id)return id
  check(id&&id===this.data.stage)
  const d=structuredClone(this.data),m=this.read(d.stage)
  check(m.profile===d.profile&&m.id===d.stage&&m.base===d.night)
  const published=structuredClone(this.published)
  for(const pin of m.scopes){
   const {k,ref,ids}=pin,state=this.read(ref),r=d.rooms[k]
   check(r&&pin.revision===state.revision&&ids.every(id=>r.ids.includes(id)))
   check(JSON.stringify(ids)===JSON.stringify(state.ids.filter(id=>!state.covered.includes(id))))
   check([...ids,...state.tools].every(id=>this.exists(id)),'Missing evidence. Still pending.')
   const {room,card}=publish(m,pin,state,id=>this.read(id))
   if(k==='home'){
    published.homePreference=room.preference
    published.cards=room.cards
    delete room.cards;delete room.preference
   }else{
    published.cards[k]=card
   }
   delete room.priorShort
   published.rooms[k]=room
   if(!d.dirty.includes(k))d.rooms[k]=room
   else Object.assign(r,{covered:room.covered,bookmark:room.bookmark,position:room.position,
    insights:room.insights,sources:room.sources,goal:room.goal,priorShort:room.short,
    lastNight:ref,provenance:room.provenance})
  }
  if(!d.dirty.includes('home'))d.cards=published.cards
  d.night++;d.stage=null
  published.publication=id;published.night=d.night;published.version=d.version+1
  this.commit(d,[],published)
  this.lock()
  return id
 }
}
