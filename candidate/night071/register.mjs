import {check} from './drive.mjs?v=morning'
export const columns=['Topic','Value','Keywords','Source']
export function searchRows(rows,term){
 if(!term.trim())return []
 const words=term.toLowerCase().trim().split(/\s+/)
 return rows.filter(row=>words.every(word=>row.join(' ').toLowerCase().includes(word)))
}
export function validate(rows){
 check(rows.length<=2000&&JSON.stringify(rows).length<=700000,'Split this table into smaller sets.')
 for(const row of rows)check(row.length===4&&row[0].trim()&&row[1].trim()&&row.every(x=>x.length<=2000),'Each row needs a topic and value. Maximum 2,000 characters per cell.')
 return rows
}
export function csv(rows){
 const cell=x=>'"'+(/^[\s]*[=+@-]/.test(x)?"'":'')+x.replaceAll('"','""')+'"'
 return '\uFEFF'+[columns,...rows].map(row=>row.map(cell).join(',')).join('\r\n')
}
export function fromCSV(s){
 const rows=[]
 let row=[],value='',quoted=false
 s=s.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n')
 for(let i=0;i<=s.length;i++){
  const ch=s[i]??'\n'
  if(ch==='"'){
   if(quoted&&s[i+1]==='"'){value+='"';i++}
   else quoted=!quoted
  }else if(!quoted&&(ch===','||ch==='\n')){
   row.push(value.replace(/^'(?=\s*[=+@-])/,''))
   value=''
   if(ch==='\n'){
    if(row.some(x=>x.trim()))rows.push(row)
    row=[]
   }
  }else value+=ch
 }
 check(!quoted&&rows.shift()?.map(x=>x.trim().toLowerCase()).join(',')==='topic,value,keywords,source','Use a UTF-8 CSV with columns Topic, Value, Keywords, Source.')
 return validate(rows)
}
export async function rowsFor(c){
 const key=c.k,ref=c.data.tables?.[key]
 if(!ref)return []
 const rec=await c.drive.read(ref)
 check(!c.closed&&c.k===key&&rec.id===ref&&rec.value.owner===c.channel&&rec.value.k===key,'Wrong table scope.')
 return structuredClone(rec.value.rows)
}
export async function saveRows(c,rows,base){
 const d=c.data,k=c.k,owner=c.channel
 check(!c.closed&&d===base,'Reopen the table to load newer changes.')
 const rec=await c.drive.append(owner+'-'+crypto.randomUUID(),null,{owner,k,rows:validate(rows)})
 check(!c.closed&&k===c.k&&c.data===d,'Room changed. Reopen the table.')
 await c.write({...d,tables:{...d.tables,[k]:rec.id}})
}
