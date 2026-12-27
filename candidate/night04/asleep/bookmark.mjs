// Explicit annotations take precedence over the small demo language rules.
export function continuation(base,messages){
 let bookmark=base.bookmark??null
 let status=base.status??'active',change=base.change??null
 for(const e of messages){
  const c=e.claim,t=e.text.trim()
  const source={turnIds:[e.turn],event:e.id,at:e.at}
  if(c?.type==='status'&&['active','paused','completed','archived'].includes(c.value)){
   status=c.value
   if(status==='completed')bookmark=null
   continue
  }
  if(['decision','correction','done','goal','proposal','task'].includes(c?.type))
   change={...source,text:c.topic+' — '+c.value}
  if((c?.supersedes&&c.supersedes===bookmark?.event)||c?.type==='done'&&bookmark?.topic===c.topic)bookmark=null
  if(c?.type==='bookmark'&&c.clear){bookmark=null;continue}
  if(c?.type==='bookmark'||c?.type==='task'){
   bookmark={...source,text:c.next||c.value,topic:c.topic,actor:c.actor??null,condition:c.condition??null}
  }else if(/\b(night fell|nightfall|fell asleep|watch for|monitor|i['’]ll |i will |waiting for |will provide|will send)\b/i.test(t)){
   bookmark={...source,text:t,actor:/^i(?:['’]ll| will)/i.test(t)?e.speaker:null,condition:t.match(/\b(?:below|above|when|until|after)\b.+/i)?.[0]??null}
  }
 }
 return {bookmark,status,change}
}
