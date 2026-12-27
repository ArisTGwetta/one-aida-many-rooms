import {makeReconcile} from './asleep/room-core.mjs'
import {makeReview} from './asleep/steward-core.mjs'
import {makeDiary} from './asleep/diary-core.mjs'
import {library} from './asleep/librarian.mjs'
import {check} from './donor/mind.mjs'

export const scopeFor=(entity,k)=>({entity,path:k==='home'?[]:[k],role:null})
export const messageId=(turn,speaker)=>turn+'/'+speaker

// Local publication IDs refer to immutable pins. Disk Asleep keeps its SHA-256 revisions.
export function publish(m,pin,s,read){
 const {k,ids,ref,scope}=pin
 check(JSON.stringify(scope)===JSON.stringify(scopeFor(m.profile,k))&&s.k===k&&s.ref===ref)
 check(pin.bookmark===(s.ids.at(-1)??null))
 const inspected=[],events=[]
 const verify=id=>{
  const t=read(id)
  check(t.id===id&&t.roomId===k&&t.entity===m.profile&&t.stream===pin.streams[id]&&t.kind===s.index[id].kind&&t.session===s.index[id].session,'Missing or misplaced evidence')
  inspected.push(id)
  return t
 }
 const decisions=['goal','next','milestone']
 const turns=ids.filter(id=>decisions.includes(s.index[id].kind)||id===pin.bookmark||pin.gaps.includes(id)).map(verify)
 const actions=s.tools.map(id=>{
  const a=read(id)
  check(a.id===id&&a.stream===pin.streams[id]&&a.roomId===k&&a.entity===m.profile&&(!a.origin||s.ids.includes(a.origin)))
  return a
 })
 for(const t of turns){
  const type={goal:'goal',next:'bookmark',milestone:'done'}[t.kind]
  if(!type)continue
  events.push({id:messageId(t.id,'user'),turn:t.id,kind:'message',speaker:'User',at:t.at,text:t.user,
   claim:{type,topic:type==='goal'?'goal':'next',value:t.user}})
 }
 const base={scope,title:s.title,long:s.long,short:s.priorShort,goal:s.goal??s.long.split("\nEarlier quotes · ")[0],
  boundary:[],recent:[],open:[],work:[],facts:s.facts,insights:s.insights}
 const reconcile=makeReconcile(()=>ref)
 // Restrict reconciliation to the current goal when it was explicitly corrected.
 const lastGoal=events.findLast(e=>e.claim.type==='goal')
 const active=events.filter(e=>e.claim.type!=='goal'||e===lastGoal)
 const state=reconcile(base,active)
 const latest=kind=>turns.findLast(t=>t.kind===kind)
 const next=latest('next')
 const sources={...s.sources}
 for(const t of turns){
  if(t.kind==='goal')sources.goal=messageId(t.id,'user')
  if(['goal','milestone'].includes(t.kind))delete sources.next
  if(t.kind==='next')sources.next=messageId(t.id,'user')
 }
 state.next=sources.next&&state.bookmark?state.bookmark.text:s.continuation
 state.bookmark=null // The librarian uses next. Literal position is stored separately.
 state.long=s.long
 state.short=s.short
 state.boundary=[...new Set([...Object.values(sources),...events.map(e=>e.id)])]
 if(next&&sources.next){
  const tool=actions.find(a=>a.id===next.tool)
  const action=actions.find(a=>a.id===(tool?.sourceId??next.tool)&&a.operation.startsWith('calculator_')&&a.status==='completed')
  if(action&&next.user.match(/-?\d+(?:\.\d+)?/g)?.includes(action.result.title)){
   state.insights.push({id:next.id,value:'The agreed next step uses the calculated result '+action.result.title+'.',
    evidence:[sources.next,action.id]})
  }
 }
 const journal={night:m.base,scope:k,previousShort:s.priorShort,goal:state.goal,next:state.next,
  log:ids,decisionEvidence:state.boundary,short:state.short,long:state.long,insights:state.insights}
 const card=library([state]).index[state.scopeId].summary
 const steward=makeReview(([room,topic])=>room+'/'+topic)(state)
 const decisionsDiary=makeDiary(reconcile)(base,active,{ids:state.boundary,session:m.session},[],actions.map(a=>a.id))
 const diary=[decisionsDiary,'Reviewed room notes',s.short,'Archive references',...ids].join('\n')
 const last=turns.at(-1)
 const position=last?{exchange:last.id,at:last.at,user:messageId(last.id,'user'),aida:messageId(last.id,'aida')}:s.position
 return {card,room:{...s,retired:s.ids.slice(0,-4),goal:state.goal,long:state.long,short:state.short,continuation:state.next,
  sources,position,bookmark:pin.bookmark,lastNight:ref,covered:s.ids,insights:state.insights,
  provenance:{publication:m.id,revision:ref,scope,streams:pin.streams,archived:s.ids.length,
   summarized:s.ids.slice(0,s.reviewed),inspected,committed:ids,diary,journal,librarian:card,steward,stewardInput:{long:state.long,short:state.short,next:state.next}}}}
}
