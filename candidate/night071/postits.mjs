// Post-its use Remember's room catalog. Only the current revision is searchable.
import {catalog,page} from './keepsakes.mjs'
import {check} from './drive.mjs?v=morning'

export async function notes(c,term=''){
 const q=term.trim().toLocaleLowerCase(),scope=c.scope
 const list=catalog(c).filter(x=>x.type==='Post-it').sort((a,b)=>b.saved.localeCompare(a.saved))
 const matches=[]
 for(const p of list){
  check(!c.closed&&scope===c.scope,'Reopen Post-its in this room.')
  if(!q||p.title.toLocaleLowerCase().includes(q))matches.push(p)
  else{
   const item=await page(c,p.id)
   check(!c.closed&&scope===c.scope,'Reopen Post-its in this room.')
   if([item.text,item.reason].some(s=>s?.toLocaleLowerCase().includes(q)))matches.push(p)
  }
 }
 return matches
}

export async function updateNote(c,item,title,text,reason){
 const d=c.data,scope=c.scope,k=c.k,owner=c.channel
 const old=catalog(c).find(p=>p.id===item.id)
 check(!c.closed&&old?.type==='Post-it'&&!old.source&&old.ref===item.ref,'Reopen the current editable Post-it.')
 check(title.trim()&&title.length<=160&&text.trim()&&text.length<=16000&&reason.length<=1000,'Enter a title and up to 16,000 characters.')
 const saved=new Date().toISOString()
 const {ref,...info}=old
 const next={...info,title:title.trim(),at:saved,saved}
 const value={...next,text,reason,previous:ref}
 const record=await c.drive.append(owner+'-'+crypto.randomUUID(),null,{owner,k,page:value})
 check(!c.closed&&scope===c.scope&&d===c.data,'Room changed. Reopen Post-its.')
 const current={...next,ref:record.id}
 await c.write({...d,pages:d.pages.map(p=>p===old?current:p)})
 c.carried=c.carried.map(x=>x.id===old.id?value:x)
 return {...value,...current}
}

export async function earlierNote(c,item){
 const scope=c.scope
 check(!c.closed&&item.previous&&catalog(c).some(x=>x.id===item.id&&x.type==='Post-it'),'No earlier version here.')
 const rec=await c.drive.read(item.previous)
 const p=rec.value.page
 check(!c.closed&&c.scope===scope&&rec.id===item.previous&&rec.value.owner===c.channel&&rec.value.k===c.k&&p?.room===c.k&&p.type==='Post-it'&&p.id===item.id,'Wrong Post-it history.')
 return p
}
