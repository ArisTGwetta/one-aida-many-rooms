/* For all the lovers and dreamers… and you. */
import {supported,recoverMissing,rememberExcerpts} from './attention.mjs'
const key=s=>s.trim().toLowerCase().replace(/\s+/g,' ')
export function active(r){
 return r.threads??(r.open||[]).map((text,i)=>({id:'legacy-'+i,text,kind:'work',sources:[]}))
}
function refresh(r){
 r.open=r.threads.filter(t=>t.kind==='work'&&!t.pending).map(t=>t.update?t.text+' — '+t.update:t.text)
 r.followUps=r.threads.filter(t=>t.kind==='follow-up'&&!t.pending).map(t=>t.update?t.text+' — '+t.update:t.text)
 r.continuation=r.open[0]||''
}
export function advance(r,next){
 r.threads=active(r)
 rememberExcerpts(r,r.pending,next.reviewSources)
 const turns=new Map(r.pending.map(t=>[t.id,t]))
 for(const a of next.threadChanges||[]){
  const turn=turns.get(a.source)
  if(!supported(a,turn?.user)||!a.text.trim())continue
  const t=r.threads.find(x=>x.id===a.id)
  if(a.action==='add'){
   if(a.id||r.threads.some(x=>key(x.text)===key(a.text)))continue
   r.threads.push({id:crypto.randomUUID(),kind:a.kind,quote:a.quote,text:a.text.trim(),sources:[a.source]})
  }else if(t){
   const quote=a.quote.trim()
   if(!quote||!turn.user.includes(quote))continue
   if(a.action==='continue'){
    delete t.pending
    t.sources.push(a.source)
    t.update=a.text.trim()
    if(a.kind==="work")t.kind="work"
   }else if(['resolved','cancelled','superseded'].includes(a.action)){
    t.pending={action:a.action,source:a.source,quote,user:turn.user,reason:a.text}
   }
  }
 }
 if(next.priority){
  const i=r.threads.findIndex(t=>t.id===next.priority&&!t.pending)
  if(i>0)r.threads.unshift(...r.threads.splice(i,1))
 }
 refresh(r)
}
export function settle(r,report){
 r.threads=active(r)
 const kept=[]
 for(const t of r.threads){
  if(t.pending){
   const votes=(report.closures||[]).filter(v=>v.id===t.id)
   const v=votes[0]
   if(votes.length===1&&v.confirm&&v.voice==="user"&&supported({...t.pending,voice:v.voice},t.pending.user)&&v.source===t.pending.source&&v.reason.trim()){
    const {pending,...thread}=t
    r.closedThreads??=[]
    r.closedThreads.push({...thread,resolution:{...pending,review:v.reason},at:new Date().toISOString()})
    continue
   }
   delete t.pending
  }
  kept.push(t)
 }
 r.threads=kept
 const recovered=recoverMissing(r,report)
 refresh(r)
 return recovered
}
