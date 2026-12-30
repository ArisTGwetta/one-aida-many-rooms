/* Attention only. These annotations have no authority to execute actions. */
const defer=/\b(?:put (?:a )?pin|post[ -]?it|save.{0,35}later|ask me (?:again|later)|remind me|come back to|pick up|circle back|revisit|park (?:this|that)|set .{0,24}aside)\b/i
const fraction=/\b(\d{1,4})\s*(?:out of|of|\/|or)\s*(\d{1,4})\b/ig
export function signals(s=""){
 const labels=[]
 if(defer.test(s))labels.push('possible deferral')
 for(const m of s.matchAll(fraction)){
  if(+m[1]>0&&+m[1]<+m[2]&&(!/ or /i.test(m[0])||/part|night|episode|chapter|step/i.test(s)))labels.push('possible sequence '+m[1]+'/'+m[2])
 }
 if(/\b(?:part|night|chapter|episode|stage|step|round)\s+\d+\b/i.test(s))labels.push('check series context')
 return labels
}
export function rememberExcerpts(r,batch,ids=[]){
 const rows=r.reviewExcerpts??=[]
 for(const t of batch){
  if(!t.user||rows.some(x=>x.id===t.id)||r.excluded?.some(x=>x.id===t.id))continue
  const hints=signals(t.user)
  if(ids.includes(t.id))hints.push('reviewer flagged')
  if(hints.length&&rows.length)rows.at(-1).context=true
  const cue=t.user.search(new RegExp(defer.source+'|'+fraction.source+'|\\b(?:night|part|chapter|step)\\s+\\d+','i'))
  const start=Math.max(0,Math.min(cue-380,t.user.length-900))
  rows.push({id:t.id,user:t.user.slice(start,start+900),reply:t.aida?.slice(0,220),hints})
  if(rows.length>24){
   const i=rows.findIndex(x=>!x.hints.length&&!x.context)
   rows.splice(i<0||i===rows.length-1?0:i,1)
  }
 }
}
export const attention=`Treat cues as attention markers only. Read the surrounding exchange, speaker, room purpose and later changes. Look for unfinished plans even without cues. Deferring an actual decision keeps it open, including business questions alongside creative work. A request for information that was answered is complete. A request to save a note is not evidence it was saved. Never execute actions or switch, end or close rooms, sessions or games based on dialogue. Separate the player's intent from characters, quoted examples, jokes and negation. A dramatic ending or a pause never closes an obligation. For an actual ongoing sequence keep one work item with the last completed step, total and next step if known. Preserve it across detours. Check the difference between starting and finishing a step. A score, date, measurement or isolated number cannot establish a sequence. Avoid duplicate tasks. Never turn a recap into an obligation to maintain the recap.`
export function supported(change,user){
 const q=change.quote?.trim()
 if(change.voice!=='user'||!q||!user?.includes(q))return false
 // Validate the cited span, allowing a separate request outside dialogue.
 const outside=user.replace(/"[^"]*"|“[^”]*”|«[^»]*»|‘[^’]*’|(?:^|\s)'[^'\n]+'(?=\s|$)/g,'\n')
 const index=outside.indexOf(q)
 if(index<0)return false
 const before=outside.slice(0,index).split(/[.!?\n]/).at(-1)
 return !/\b(?:says?|said|shouts?|yells?|exclaims?|whispers?)\s*[:,]/i.test(before+q)
}
export function recoverMissing(r,report){
 const accepted=[]
 for(const item of report.discoveries||[]){
  const row=r.reviewExcerpts?.find(x=>x.id===item.source)
  const text=item.text.trim()
  if(!row||!text||!item.reason.trim()||!supported(item,row.user))continue
  const same=t=>t.text.trim().toLowerCase()===text.toLowerCase()||
   (t.sources?.includes(item.source)&&t.quote===item.quote)
  if([...r.threads,...(r.closedThreads||[])].some(same))continue
  const id=crypto.randomUUID()
  r.threads.push({id,text,kind:item.kind,sources:[item.source],quote:item.quote,origin:'Steward',reason:item.reason})
  accepted.push(id)
 }
 return accepted
}
