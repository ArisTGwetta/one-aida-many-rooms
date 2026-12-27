const compact=(value,n)=>value?.replace(/\s+/g,' ').trim().replace(new RegExp('^(.{1,'+n+'})(?:\\s.*|$)'),'$1').slice(0,n)
export function library(states,prior={}){
 const index={...prior},cards={}
 for(const s of states){
  const next=s.status==='completed'?null:s.bookmark?.text??s.next
  const parts=[s.goal,s.change?.text,s.status,next].filter(Boolean)
  const compose=n=>[...new Set(parts.map(x=>compact(x,n)))].join(' · ')
  const summary=compose(134).length<=280?compose(134):compose(88)
  index[s.scopeId]={title:s.title,revision:s.revision,lastTouched:s.lastTouched,status:s.status,pointer:'rooms/'+s.scopeId+'.json',summary}
  cards['cards/'+s.scopeId+'.md']='# '+s.title+'\n\n'+summary
 }
 const active=Object.fromEntries(Object.entries(index).filter(([,v])=>v.status==='active'))
 return {index,active,cards}
}
