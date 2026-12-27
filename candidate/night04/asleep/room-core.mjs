import {continuation} from './bookmark.mjs'
import {key,unique} from './values.mjs'
export const makeReconcile = hash => function reconcile(base,history,branches=[],contributions=[]){
 const boundary=unique([...base.boundary,...history.map(e=>e.id)])
 const fresh=history.filter(e=>!base.boundary.includes(e.id))
 const messages=fresh.filter(e=>e.kind==='message')
 const exchanges=structuredClone(base.recent)
 for(const e of messages){
  let turn=exchanges.find(t=>t.turn===e.turn)
  if(!turn){turn={turn:e.turn,messages:[]};exchanges.push(turn)}
  turn.messages.push({id:e.id,speaker:e.speaker,text:e.text})
 }
 const claims=[...base.claims??[],...fresh.filter(e=>e.claim).map(e=>({...e.claim,id:e.id}))]
 const retained=c=>!claims.some(x=>x.supersedes===c.id&&['correction','retraction'].includes(x.type))
 const active=claims.filter(retained)
 const of=type=>active.filter(c=>c.type===type)
 const closed=[...base.closed??[],...of('done')],open=[...base.open.filter(retained),...of('task')].filter(t=>!closed.some(c=>c.topic===t.topic&&claims.indexOf(c)>=claims.indexOf(t)))
 const decisions=[...(base.decisions??[]).filter(retained)],questions=[]
 for(const topic of unique(active.map(c=>c.topic))){
  const options=active.filter(c=>c.topic===topic&&['proposal','decision','fact','correction'].includes(c.type))
  const chosen=options.filter(c=>c.type!=='proposal')
  const alternatives=unique((chosen.length?chosen:options).map(c=>c.value))
  if(alternatives.length>1){
   questions.push({topic,alternatives,evidence:options.map(c=>c.id)})
   if(chosen[0]?.type==='decision')decisions.push(chosen[0])
  }
  else if(chosen.length&&chosen[0].type!=='fact')decisions.push(chosen.at(-1))
 }
 const goal=of('goal')[0]?.value??base.goal??base.title
 const recent=exchanges.slice(-4)
 const short=[base.short,...messages.map(e=>e.text)].filter(Boolean).join(' ').slice(-500)
 const long=unique([base.long,base.short,goal,...decisions.map(c=>c.topic+' = '+c.value),...open.map(c=>c.value),...closed.map(c=>c.value)]).filter(Boolean).join(' · ')
 const snapshots=branches.map(b=>b.ending).filter(Boolean)
 const discrepancies=unique(snapshots.map(s=>s.short).filter(Boolean))
 const byTopic=new Map()
 for(const snapshot of snapshots)for(const item of snapshot.decisions??[]){
  const values=byTopic.get(item.topic)??new Set()
  for(const prior of decisions.filter(d=>d.topic===item.topic))values.add(prior.value)
  values.add(item.value)
  byTopic.set(item.topic,values)
 }
 for(const [topic,values] of byTopic)if(values.size>1&&!questions.some(q=>q.topic===topic))
  questions.push({topic,alternatives:[...values],evidence:boundary})
 if(discrepancies.length>1)questions.push({topic:'snapshot summary',alternatives:discrepancies,evidence:boundary})
 const derived=continuation(base,messages)
 const state={...base,...derived,scopeId:key(base.scope),boundary,goal,short,long,recent,lastExchange:recent.at(-1)??null,
 claims,proposals:of('proposal'),beliefs:of('belief'),decisions,questions,open,closed,work:[...base.work.filter(t=>!closed.some(c=>c.topic===t.topic)),...open],
 facts:[...base.facts.filter(retained),...of('fact').filter(c=>!questions.some(q=>q.topic===c.topic))],insights:[...base.insights.filter(retained),...of('insight')],
 next:derived.status==="completed"?null:derived.bookmark?.text??open[0]?.next??open[0]?.value??questions[0]?.topic??null,contributions,discrepancies,
 lastTouched:[base.lastTouched,...messages.map(e=>e.at)].filter(Boolean).sort().at(-1)??null}
 return {...state,revision:hash(state)}
}
