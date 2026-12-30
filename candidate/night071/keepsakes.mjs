// For the things we could reconstruct, but would rather never lose.
import {check} from './drive.mjs?v=morning'
const stamp=()=>new Date().toISOString()
export function profile(d){
 return Object.fromEntries(['displayName','identity','relationship','sharedHistory','principles','diaryName'].map(k=>[k,d[k]||'']))
}
export async function revise(c,fields,reason){
 check(c.k==='home'&&fields.identity.trim()&&fields.relationship.trim()&&fields.displayName.trim(),'Complete the profile in Home.')
 const before=profile(c.data),after=profile(fields)
 if(JSON.stringify(before)===JSON.stringify(after))return
 const revision={at:stamp(),before,reason:reason||'Manual update'}
 await c.write({...c.data,...after,versions:[...c.data.versions||[],revision]})
}
export function catalog(c){
 return (c.data.pages||[]).filter(p=>p.room===c.k)
}
export async function page(c,id){
 const p=catalog(c).find(x=>x.id===id)
 check(p,'Unknown entry in this room.')
 const rec=await c.drive.read(p.ref)
 check(!c.closed&&rec.id===p.ref&&rec.value.owner===c.channel&&rec.value.k===c.k&&rec.value.page?.id===id,'Wrong memory scope.')
 return {...rec.value.page,...p}
}
export async function remember(c,{turn,side,title,reason='',text='',diary=true,carry=false,searchable=true,proposal=false,type='Keepsake'}){
 const owner=c.channel,k=c.k,d=c.data
 check(!c.closed&&title.trim()&&title.length<=160&&reason.length<=1000,'Give this memory a title.')
 if(turn){
  check(['user','aida'].includes(side)&&turn.id&&turn[side]?.trim(),'Choose an original message.')
  text=turn[side]
  const old=catalog(c).find(p=>p.source===turn.id&&p.side===side&&p.type===type)
  if(old)return page(c,old.id)
 }else check(text.trim()&&text.length<=16000,'Enter a personal entry of up to 16,000 characters.')
 const id=crypto.randomUUID(),at=stamp()
 const info={id,room:k,source:turn?.id,side,at:turn?.at||at,saved:at,title:title.trim(),type,diary,carry,searchable,proposal}
 const value={...info,reason,text}
 const rec=await c.drive.append(owner+'-'+id,null,{owner,k,page:value})
 check(!c.closed&&c.data===d&&c.k===k,'Room changed. Reopen this memory.')
 await c.write({...d,pages:[...d.pages||[],{...info,ref:rec.id}]})
 if(carry)c.carried=[...c.carried||[],value]
 return value
}
export async function findPages(c,term,diaryOnly=false){
 const q=term.toLowerCase().trim(),out=[]
 for(const p of catalog(c).reverse()){
  if(!p.searchable||diaryOnly&&!p.diary)continue
  const item=await page(c,p.id)
  if([item.title,item.reason,item.text].some(s=>s.toLowerCase().includes(q)))out.push(item)
  if(out.length===5)break
 }
 return out
}
export function reviewText(sections){
 const sensitive=/^(?:salt|verifier|credential|authorization|pin|passphrase|password|segments|token|apiKey|key|art|ref|frames|faces|access_token|refresh_token)$/i
 return JSON.stringify(sections,(k,v)=>sensitive.test(k)?undefined:v,2)
  .replace(/(?:sk-[\w-]{8,}|Bearer\s+[\w.-]+|ya29\.[\w.-]+|data:image\/[^"]+)/gi,'[redacted]')
  .replace(/\b(pin|passphrase|password|api key)\s*(?:is|:|=)\s*[^"\n]+/gi,'$1 [redacted]')
}
