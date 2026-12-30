import {groups,prepare} from './library.mjs?v=rooms1'
import {day} from './model.mjs?v=morning'

const copy=structuredClone
function short(s,n){
 const text=String(s||'').trim()
 if(text.length<=n)return text
 const first=text.match(/^.*?[.!?](?=\s|$)/)?.[0]
 return first&&first.length<=n?first:''
}
export const fields=['who','what','value','when','where','why','how','quick','date']
export function projectCard(r){
 if(r.isHome||!r.scope)return r.card
 const aim=short(r.declaration||r.originalIntent,130)
 const current=short(r.threads?r.card:r.scope.current||r.card,180)||short(r.scope.current,180)||short(r.title,100)||'See project details'
 const change=r.scope.change
 const next=short(r.continuation,125)||short(r.threads?.find(t=>t.kind==='work'&&!t.pending)?.text,125)
 return [aim&&'Aim · '+aim,'Now · '+current,
  change&&change!=='unchanged'&&'Scope · '+[change,short(r.scope.note,90)].filter(Boolean).join(' — '),
  r.continuation&&'Next · '+(next||'Review open work in this room.')].filter(Boolean).join('\n')
}
export function knowledge(r,k){
 if(!r)return []
 const ready=prepare(copy(r))
 return groups.flatMap(group=>ready[group].map(x=>({
  ref:k+'/'+group+'/'+x.id,kind:group,label:x.topic||group,
  brief:{topic:x.topic,text:x.quick||x.text,status:x.status,lifecycle:x.lifecycle,confidence:x.confidence,basis:x.basis,commitment:x.commitment},
  detail:Object.fromEntries(['text',...fields,'reason','status','lifecycle'].filter(f=>x[f]).map(f=>[f,x[f]])),
  sources:x.sources,id:x.id,blocked:x.status==='under review'
 })))
}
export function inventory(d,menu){
 const projects=Object.entries(d.rooms).filter(([k])=>k!=='home').map(([id,r])=>({
  ref:'project/'+id,kind:'project',label:r.title,brief:{title:r.title,card:r.card},at:r.updated||''
 }))
 const tools=menu.map(s=>({ref:'skill/'+s.id,kind:'skill',label:s.title,
  brief:{title:s.title,description:s.description,operations:s.operations.filter(o=>o.available).map(o=>o.key)},
  detail:{operations:s.operations.map(({key,available,fields,returns})=>({key,available,inputs:fields.map(f=>f.label),returns}))},
  unavailable:!s.operations.some(o=>o.available)}))
 return [...projects,...tools]
}
// Plans contain references and placement decisions only. Never hydrate a private room by guessing its key.
export function planRoom(r,k){
 const advice=r.night?.report?.assessments||[]
 const items=knowledge(r,k)
 return {through:r.reviewed,picks:items.map((row,i)=>{
  const hint=advice.find(a=>a.id===row.id)?.carry||r.tomorrow?.picks?.find(x=>x.ref===row.ref)?.tier
  const tier=row.blocked?'library':hint||((row.kind==='decisions'||i>=items.length-6)?'prompt':'library')
  return {ref:row.ref,tier,reason:row.blocked?'Pending review':hint?'Steward':'Working set'}
 })}
}
export function planDay(d,menu,date=new Date()){
 const list=inventory(d,menu),picks=[]
 const projects=list.filter(x=>x.kind==='project').sort((a,b)=>b.at.localeCompare(a.at))
 for(const [i,x] of projects.entries())picks.push({ref:x.ref,tier:i<5?'prompt':'library',reason:'Project activity'})
 for(const x of list.filter(x=>x.kind==='skill')){
  const used=x.brief.operations.some(op=>d.activeTools?.includes(op))
  picks.push({ref:x.ref,tier:used||x.ref==='skill/inventory'?'prompt':'library',reason:used?'Used this cycle':'Tool inventory'})
 }
 return {night:d.night,on:day(date,d.zone),picks}
}
function upcoming(iso,today){
 if(!/^(?:\d{4}-|--)\d\d-\d\d$/.test(iso||''))return false
 const current=Date.parse(today+'T12:00Z')
 const dates=iso.startsWith('--')?[+today.slice(0,4),+today.slice(0,4)+1].map(y=>y+'-'+iso.slice(-5)):[iso]
 return dates.some(date=>{
  const t=Date.parse(date+'T12:00Z')
  return t>=current&&t-current<=31*86400000&&new Date(t).toISOString().startsWith(date)
 })
}
export function select(rows,plan,pins={},today,limit=12){
 const indexed=new Map(plan?.picks?.map(p=>[p.ref,p]))
 const resolved=rows.map(row=>{
  const pin=pins[row.ref],active=pin&&(!pin.until||pin.until>=today)
  const near=upcoming(row.detail?.date,today)
  let choice=indexed.get(row.ref)||{tier:'prompt',reason:'New or pre-upgrade'}
  if(near)choice={tier:'prompt',reason:'Due within 31 days'}
  if(active)choice={tier:pin.tier,reason:'Your choice',until:pin.until}
  if(row.blocked||row.unavailable)choice={tier:'library',reason:row.blocked?'Pending review':'Unavailable'}
  return {...row,...choice,priority:active?3:near?2:!indexed.has(row.ref)?1:0}
 })
 let count=0
 for(const x of [...resolved].reverse().sort((a,b)=>b.priority-a.priority)){
  if(x.tier==='prompt'&&++count>limit&&x.priority<2){x.tier='library';x.reason='Context limit'}
 }
 return resolved
}
export function buildSet(c,date=new Date()){
 const {data:d,current:r,k}=c,today=day(date,d.zone)
 const list=inventory(d,c.menu).filter(x=>k==='home'||x.kind!=='project')
 const take=(rows,plan,limit)=>select(rows,plan,d.pins,today,limit)
 return [...take(list.filter(x=>x.kind==='project'),d.tomorrow,5),
  ...take(list.filter(x=>x.kind==='skill'),d.tomorrow,6),
  ...take(knowledge(r,k),r.tomorrow,12),
  ...(k!=='home'?take(knowledge(c.home,'home'),c.home?.tomorrow,6):[])]
}
export function lookup(rows,collection,q){
 const tokens=q.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean)
 const eligible=rows.filter(x=>!x.blocked&&(collection==='knowledge'?!['project','skill'].includes(x.kind):x.kind===collection))
 return eligible.map(row=>{
  const text=JSON.stringify([row.label,row.brief,row.detail]).toLowerCase()
  return {row,score:tokens.filter(t=>text.includes(t)).length}
 }).filter(x=>x.score||!tokens.length).sort((a,b)=>b.score-a.score).slice(0,5).map(({row})=>({
  collection:row.kind,label:row.label,available:!row.unavailable,...row.brief,...row.detail
 }))
}
