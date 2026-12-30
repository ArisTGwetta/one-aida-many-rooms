import {advance} from './threads.mjs'
import {check} from './drive.mjs?v=morning'
export const groups=['facts','decisions','proposals','insights']
const copy=structuredClone
const key=x=>x.text.trim().toLowerCase().replace(/\s+/g,' ')
export function prepare(r){
 for(const k of groups)r[k].forEach((x,i)=>{
  x.id??=k+'-'+i+'-'+x.sources[0]
  x.status??='established'
 })
 r.history??=[]
 r.queue??=[]
 return r
}
export function acceptBatch(r,next){
 const work=prepare(copy(r)),fresh=new Set(r.pending.map(t=>t.id))
 const all=new Set([...fresh,...groups.flatMap(k=>work[k].flatMap(x=>x.sources))])
 const old=new Set(groups.flatMap(k=>work[k].map(x=>x.id)))
 const replaced=new Set()
 for(const k of groups){
  for(const item of next[k]){
   const issue=!item.text?.trim()?'empty text':!item.sources?.length?'missing exchange':!item.sources.every(id=>all.has(id))?'unknown exchange':''
   check(!issue,'Unsupported memory reference ('+k+', '+issue+'). Review remains pending.')
   const same=work[k].find(x=>key(x)===key(item)&&(!x.value||!item.value||x.value===item.value))
   if(same){
    if(k==='decisions'&&item.commitment==='confirmed'&&item.basis==='user'&&item.sources.some(id=>fresh.has(id))){
     Object.assign(same,{commitment:'confirmed',basis:'user',reason:item.reason})
    }
    same.sources=[...new Set([...same.sources,...item.sources])]
    continue
   }
   if(!item.sources.some(id=>fresh.has(id))){
    work.unverified=[...(work.unverified||[]),{...item,group:k,issue:'No current exchange cited'}].slice(-30)
    continue
   }
   const x={...item,id:crypto.randomUUID(),status:'candidate',observedAt:new Date().toISOString()}
   if(k==='facts'&&x.basis==='assistant'){
    work.unverified=[...(work.unverified||[]),{...x,group:k,issue:'Only the assistant asserted this'}].slice(-30)
    continue
   }
   if(k==='facts'&&!item.replaces&&item.who?.trim()&&item.value?.trim()){
    const normalize=v=>v?.trim().toLowerCase()
    const conflict=work.facts.find(y=>normalize(y.who)===normalize(x.who)&&normalize(y.topic)===normalize(x.topic)&&y.value&&normalize(y.value)!==normalize(x.value))
    if(conflict){
     for(const z of [conflict,x]){
      z.status='under review'
      work.queue=work.queue.filter(q=>q.id!==z.id)
      work.queue.push({id:z.id,action:'conflict',text:z.text,sources:z.sources,reason:'Different values for '+x.who+' · '+x.topic+'. Confirm which applies.'})
     }
    }
   }
   if(item.replaces){
    const previous=work[k].find(v=>v.id===item.replaces)
    check(previous&&old.has(previous.id)&&!replaced.has(previous.id)&&item.reason.trim(),'Invalid correction. Review remains pending.')
    replaced.add(previous.id)
    work.queue=work.queue.filter(q=>q.id!==previous.id)
    work.history.push({...previous,status:'superseded',by:x.id})
    work[k]=work[k].filter(v=>v!==previous)
   }
   work[k].push(x)
  }
 }
 if(!work.isHome)work.originalIntent ||= work.declaration||work.scope?.current||work.long||next.origin||next.scope?.current||work.title
 if(next.scope&&!work.isHome)work.scope=copy(next.scope)
 const {long,short,card,continuation}=next
 Object.assign(work,{long,short,card,continuation,reviewed:r.count})
 advance(work,next)
 work.pending=[]
 work.reviewPosition=r.logPosition||r.position
 Object.assign(r,work)
}
export function stewardReview(r,report){
 prepare(r)
 for(const update of report.assessments||[]){
  const x=groups.flatMap(k=>r[k]).find(v=>v.id===update.id)
  if(!x)continue
  if(r.queue.some(q=>q.id===x.id&&q.action==='conflict'))continue
  if(update.action==='retain'&&(['preliminary','inferred'].includes(x.commitment)||x.basis==='assistant'))continue
  if(x.confidence==='explicit'&&x.lifecycle==='enduring'&&update.action!=='suggest Home'&&update.action!=='conflict'&&!update.conflictEvidence)continue
  x.lifecycle=update.lifecycle
  x.assessment=update.reason
  if(update.action==='retain'){
   x.status='established'
   r.queue=r.queue.filter(q=>q.id!==x.id)
  }else{
   x.status='under review'
   const ticket={...update,text:x.text,sources:x.sources}
   r.queue=r.queue.filter(q=>q.id!==x.id)
   r.queue.push(ticket)
  }
 }
}
export function resolve(r,id,action){
 prepare(r)
 const group=groups.find(k=>r[k].some(x=>x.id===id))
 check(group&&r.queue.some(q=>q.id===id),'Review no longer pending')
 const item=r[group].find(x=>x.id===id)
 if(action==='keep'){
  item.status='established';item.confidence='explicit'
  if(item.lifecycle==='provisional')item.lifecycle='enduring'
 }
 else{
  check(['retired','filed at Home'].includes(action),'Unknown review action')
  r.history.push({...item,status:action})
  r[group]=r[group].filter(x=>x!==item)
 }
 r.queue=r.queue.filter(x=>x.id!==id)
 return item
}
export function restore(r,k,record){
 check(groups.includes(k)&&record.sources.length,'Missing source')
 prepare(r)
 check(![...r[k],...r.history].some(x=>x.id===record.id||key(x)===key(record)),'Already active or superseded')
 r[k].push({...copy(record),status:'candidate',restored:true})
}
