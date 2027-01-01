import {check} from './drive.mjs?v=morning'
export const model='gpt-5.4-mini'
const json=JSON.stringify
// USD millionths per token. Cached input is conservatively counted at full price.
export const price=(i,o)=>Math.ceil(i*.75+o*4.5)
const limit=2000000
export function day(date,zone){
 const parts=new Intl.DateTimeFormat('sv-SE',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit'})
 return parts.format(date)
}
export function totals(book,session,now=new Date()){
 const today=day(now,book.zone),year=today.slice(0,4),month=today.slice(0,7)
 const d=new Date(today+'T12:00:00Z')
 const base=+d,ago=n=>new Date(base-n*86400000).toISOString().slice(0,10)
 d.setUTCDate(1);d.setUTCMonth(d.getUTCMonth()-1)
 const prev=d.toISOString().slice(0,7)
 const ranges={'This session':null,Today:today,'Last 7 days':ago(6),'Last 30 days':ago(29),'Last calendar month':prev,'Current calendar month':month,'Last year':String(+year-1),'Year to date':year,'All time':''}
 return Object.entries(ranges).map(([label,key])=>{
  const rolling=label.endsWith('days')
  const rows=key===null?[book.sessions[session]]:Object.entries(book.days).filter(([date])=>date<=today&&(rolling?date>=key:date.startsWith(key))).map(([,r])=>r)
  const sum={label,period:rolling?key+' – '+today:key,calls:0,cost:0,held:0,byTask:{}}
  for(const r of rows.filter(Boolean)){
   for(const k of ['calls','cost','held'])sum[k]+=r[k]
   for(const [k,v] of Object.entries(r.byTask))sum.byTask[k]=(sum.byTask[k]||0)+v
  }
  return sum
 })
}
export const dollars=n=>'$'+(n/1e6).toFixed(5)
export async function ledger(drive){
 let tip=await drive.latest('meter')
 if(!tip)tip=await drive.append('meter',null,{zone:Intl.DateTimeFormat().resolvedOptions().timeZone,days:{},sessions:{},holds:{}})
 return tip
}
export function provider(drive,key,session,trace=[],request=fetch){
 let enabled=true,waiting=null
 async function call(task,instructions,data,schema,max=1500,image=null){
  const input=json(data)
  const signature=json({...data,localTime:undefined})
  const imageHash=image?String(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(image)))):''
  if(waiting){
   const same=waiting.task===task&&waiting.signature===signature&&waiting.imageHash===imageHash
   const output=await waiting.finish()
   if(same)return output
  }
  const body={model,store:false,service_tier:'default',reasoning:{effort:'none'},instructions,input,max_output_tokens:max,
   text:{format:{type:'json_schema',name:task,strict:true,schema}}}
  const bound=new TextEncoder().encode(json(body)).length+2048
  check(bound<90000,'Context too large. Review this room before continuing.')
  if(image){
   check(task==='glasses'&&/^data:image\/(png|jpeg|webp);base64,/.test(image)&&image.length<2900000,'Choose a smaller image.')
   body.input=[{role:'user',content:[{type:'input_text',text:input},{type:'input_image',image_url:image,detail:'high'}]}]
  }
  const hold=price(bound+(image?16000:0),max),id=crypto.randomUUID()
  const head=await ledger(drive),b=structuredClone(head.value),date=day(new Date(),b.zone)
  const blank=()=>({calls:0,cost:0,held:0,byTask:{}})
  const daily=b.days[date]??=blank(),current=b.sessions[session]??=blank()
  check(daily.held+daily.cost+hold<=limit,'Daily $2 allowance reached or insufficient for this request. Work saved so far stays available.')
  for(const row of [daily,current]){row.held+=hold;row.calls++}
  const receipt={id,session,task,date,model,hold,at:new Date().toISOString()}
  b.holds[id]=receipt;b.last=receipt
  check(enabled,'Locked')
  await drive.append('meter',head,b)
  if(enabled)call.onMeter?.(b)
  check(enabled,'Locked')
  const response=await request('https://api.openai.com/v1/responses',{method:'POST',redirect:'error',cache:'no-store',
   headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},body:json(body),signal:AbortSignal.timeout(90000)})
  check(response.ok,'OpenAI HTTP '+response.status+' · reservation retained. Check unlock and allowance.')
  const result=await response.json(),{input_tokens:i,output_tokens:o}=result.usage||{}
  check(Number.isSafeInteger(i)&&Number.isSafeInteger(o)&&i>=0&&o>=0,'Usage unknown. Reservation retained.')
  const cost=price(i,o)
  const raw=result.output?.flatMap(x=>x.content||[]).find(x=>x.type==='output_text')?.text
  waiting={task,signature,imageHash,finish}
  if(enabled&&['conversation','recall'].includes(task)&&result.status==='completed'&&raw)call.preview?.(JSON.parse(raw))
  return finish()
  async function finish(){
  const tip=await ledger(drive),book=structuredClone(tip.value)
  if(book.holds[id]){
  for(const row of [book.days[date],book.sessions[session]]){
   row.tokens=(row.tokens||0)+i+o;row.held-=hold;row.cost+=cost;row.byTask[task]=(row.byTask[task]||0)+cost
  }
  delete book.holds[id]
  book.last={...receipt,cost,input:i,output:o,providerId:result.id}
  await drive.append('meter',tip,book)
  if(enabled)call.onMeter?.(book)
  }
  waiting=null
  check(enabled,'Locked')
  check(result.status==='completed','Incomplete response. Usage saved.')
  const output=JSON.parse(raw)
  trace.push({task,instructions,input:data,output,receipt:{...receipt,cost,input:i,output:o,providerId:result.id}})
  return output
  }
 }
 call.lock=()=>{enabled=false;key=null;call.onMeter=null;waiting=null;call.preview=null}
 return call
}
