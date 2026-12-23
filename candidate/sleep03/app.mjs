import {authorize,check,digest} from './drive.mjs'
import {assemble,verifyShortcut} from './unlock.mjs'
import {merge,awake,asleep,context,instructions,pending,consolidate,view,search} from './memory.mjs'
const $=id=>document.getElementById(id),say=t=>$('msg').textContent=t
const uuid=()=>crypto.randomUUID(),json=JSON.stringify,limit=24
let drive,channel,head,data,credential,room='home',demo=false,used=0,session=uuid()
const blank=title=>({title,turns:[],covered:[],diary:[],memory:null})
const initial=(identity,voice)=>({identity,voice,rooms:{home:blank('Home')},revision:0,packages:[],before:{},drafts:{}})
function button(id,fn){
 $(id).onclick=async()=>{
  $('panel').disabled=true
  try{await fn()}catch(e){say(e instanceof SyntaxError?'Unreadable JSON. Check the file or response.':e.message||'Interrupted. Wake to recover.')}
  finally{$('panel').disabled=false}
 }
}
function render(){
 $('gate').hidden=true;$('desk').hidden=false
 $('title').textContent=data.identity
 $('rooms').replaceChildren(...Object.entries(data.rooms).map(([k,r])=>new Option(r.title,k,false,k===room)))
 const r=data.rooms[room]
 $('log').replaceChildren(...r.turns.slice(-8).flatMap(t=>[t.user,t.reply].map(s=>{
  const row=document.createElement('article');row.textContent=s;return row
 })))
 $('log').scrollTop=$('log').scrollHeight
 $('stats').textContent=' · Revision '+data.revision+' · '+pending(r).length+' pending here'
 $('catalog').textContent=Object.values(data.rooms).map(x=>x.title+' · '+(x.memory?.status||'active')+'\n'+(x.memory?.card||pending(x).at(-1)?.bookmark||'No changes yet')).join('\n\n')
 $('before').textContent='Before · '+Math.max(0,data.revision-1)+'\n'+json(data.before[room]||{},null,2)
 $('after').textContent='Current · '+data.revision+'\n'+json(view(r),null,2)
 $('budget').textContent=demo?'Temporary · no network calls':used+' / '+limit+' call reservations across devices. This does not cap account spending.'
 $('query').value='';$('hits').textContent=''
 $('send').textContent=demo?'Send · scripted':'Send · paid'
 $('run').textContent=demo?'Run Asleep · free':'Run Asleep · paid'
}
$('rooms').onchange=()=>{room=$('rooms').value;$('text').value='';render()}
$('query').oninput=()=>{$('hits').textContent=$('query').value?search(data.rooms[room],$('query').value):''}
$('lock').onclick=()=>location.reload()
button('demo',()=>{demo=true;data=initial('Rehearsal','');data.rooms.one=blank('Project 1');data.rooms.two=blank('Project 2');render();say('Temporary rehearsal · lock to discard')})
button('signin',async()=>{
 say('Checking account and private storage…')
 drive=await authorize()
 $('folder').href='https://drive.google.com/drive/folders/'+drive.root;$('folder').hidden=false
 $('signin').hidden=true;$('entry').hidden=false
 say('Drive connected. Enter your route and choose the private file.')
})
const queueKey=()=> 'cycle03.'+drive.root+'.'+channel+'.'
function queued(){
 return Object.keys(localStorage).filter(k=>k.startsWith(queueKey())).map(k=>JSON.parse(localStorage.getItem(k)))
}
async function save(next){
 if(!demo)head=await drive.append(channel,head,next)
 data=next
}
async function sync(){
 if(demo)return
 check(credential,'Unlock required')
 const current=await drive.latest(channel)
 check(current&&current.value.owner===channel,'Missing profile')
 head=current;data=current.value
 const q=queued(),next=structuredClone(data)
 for(const t of q){
  const r=next.rooms[t.room];check(r,'Unknown room')
  r.turns=merge(r.turns,[t])
 }
 if(json(next)!==json(data))await save(next)
 for(const t of q)localStorage.removeItem(queueKey()+t.id)
 used=(await drive.latest('allowance'))?.value.used||0
}
button('open',async()=>{
 const digits=$('pin').value,file=$('file').files[0]
 check(/^\d{3}$|^\d{9}$/.test(digits)&&file&&file.size<65536,'Enter 3 or 9 digits and select the private JSON.')
 let key
 try{key=assemble(JSON.parse(await file.text()),digits.slice(-3))}catch{throw Error('Check the private file and route.')}
 const secondary=digits.length===9
 channel=secondary?'lab-b':'lab-a'
 head=await drive.latest(channel)
 if(!head&&$('setup').hidden){
  $('setup').hidden=false;say('Set the private name and voice for this route, then unlock again.');return
 }
 if(!head){
  const name=$('name').value.trim(),voice=$('voice').value.trim()
  check(name&&voice,'Enter a name and relationship.')
  const prior=secondary&&JSON.parse(localStorage.getItem('awake05.shortcut')||'null')
  if(prior)check(await verifyShortcut(digits.slice(0,6),prior)===prior.verifier,'Check your shortcut')
  check(confirm('Create a new private profile and check its Drive round trip?'),'Cancelled')
  const salt=uuid()
  await save({...initial(name,voice),owner:channel,salt,verifier:await verifyShortcut(digits,{salt})})
 }
 const valid=await verifyShortcut(digits,head.value)===head.value.verifier
 $('pin').value='';$('file').value=''
 check(valid,'Check your route')
 credential=key
 await sync();render();say('Private profile verified · synced')
})
button('wake',async()=>{await sync();render();say(demo?'Rehearsal resumed':'Synced from Drive')})
button('add',async()=>{
 const title=prompt('Name this project')?.trim()
 if(!title)return
 const k=uuid(),next=structuredClone(data)
 next.rooms[k]=blank(title.slice(0,80))
 await save(next);room=k;render();say('Project ready')
})
async function model(kind,input){
 const body=json({model:'gpt-6-luna',service_tier:'default',store:false,reasoning:{effort:'none'},instructions:instructions[kind],input:json(input),max_output_tokens:kind==='awake'?750:2600,
 text:{format:{type:'json_schema',name:kind,strict:true,schema:kind==='awake'?awake:asleep}}})
 const counter=await drive.latest('allowance'),count=counter?.value.used??0
 check(Number.isInteger(count)&&count>=0&&count<limit,'Shared allowance exhausted')
 check(confirm(kind+' · paid call '+(count+1)+' of '+limit+' · roughly '+Math.ceil(body.length/3)+' input tokens. Send to OpenAI?'),'Cancelled. No call sent.')
 await drive.append('allowance',counter,{used:count+1})
 used=count+1
 $('budget').textContent=used+' / '+limit+' reserved'
 const response=await fetch('https://api.openai.com/v1/responses',{method:'POST',headers:{Authorization:'Bearer '+credential,'Content-Type':'application/json'},body,redirect:'error',cache:'no-store'})
 check(response.ok,'Provider HTTP '+response.status+' · reservation retained. No automatic retry.')
 const result=await response.json()
 check(result.status==='completed','Incomplete answer. Reservation retained.')
 const text=result.output.flatMap(o=>o.content||[]).find(c=>c.type==='output_text')?.text
 check(text,'No structured reply')
 return JSON.parse(text)
}
button('send',async()=>{
 const user=$('text').value.trim()
 check(user&&!/sk-[\w-]{12,}|Bearer\s+\S+|^(\d{3}|\d{9})$/.test(user),'Check message. Keep credentials out of chat.')
 if(!demo)check(!queued().length,'Wake to sync the local outbox first')
 if(!demo){await sync();render()}
 const r=data.rooms[room],at=new Date().toISOString()
 say('Preparing reply…')
 const answer=demo?{reply:'Saved for rehearsal.',bookmark:user}:await model('awake',{...context(data,room),user})
 check(answer.reply?.trim()&&answer.bookmark?.trim(),'Empty response')
 if(/^(goodnight|good night|thanks|bye)\b/i.test(user)&&user.length<40)answer.bookmark=view(r).bookmark||answer.bookmark
 const t={id:uuid(),session,room,at,user,reply:answer.reply,bookmark:answer.bookmark}
 if(!demo)localStorage.setItem(queueKey()+t.id,json(t))
 $('text').value=''
 const next=structuredClone(data)
 next.rooms[room].turns=merge(r.turns,[t])
 try{await save(next)}catch{data=next;render();throw Error('Saved locally only. Use Wake to sync before continuing.')}
 if(!demo)localStorage.removeItem(queueKey()+t.id)
 render();say(demo?'Saved temporarily':'Original saved and verified in Drive')
})
button('stage',async()=>{
 await sync()
 const next=structuredClone(data)
 const scopes=Object.entries(next.rooms).filter(([k,r])=>k==='home'||pending(r).length).map(([k,r])=>({room:k,ids:pending(r).map(t=>t.id),latest:view(r)}))
 check(scopes.some(s=>s.ids.length),'No new evidence')
 if(!next.packages.some(p=>json(p.scopes)===json(scopes))){
  next.packages.push({id:uuid(),base:next.revision,at:new Date().toISOString(),scopes})
  await save(next)
 }
 render();say('Staged '+scopes.length+' scopes including Home · still pending')
})
button('run',async()=>{
 await sync()
 const frozen=structuredClone(data)
 const changed=Object.keys(frozen.rooms).filter(k=>pending(frozen.rooms[k]).length)
 check(changed.length,'No new evidence. Wake to resume.')
 for(const p of frozen.packages)for(const s of p.scopes)
  check(s.ids.every(id=>frozen.rooms[s.room].turns.some(t=>t.id===id)),'Missing original. Package remains pending.')
 const next=structuredClone(frozen)
 next.before=Object.fromEntries(Object.entries(frozen.rooms).map(([k,r])=>[k,view(r)]))
 for(const [i,k] of changed.entries()){
  const r=frozen.rooms[k],last=r.turns.at(-1)
  $('progress').textContent='Reviewing '+(i+1)+' / '+changed.length+' · '+r.title
  const signature=await digest(json([frozen.revision,r.turns]))
  let reading=frozen.drafts[signature]
  if(!reading){
   reading=demo?{long:last.user,short:last.user,card:last.user.slice(0,280),bookmark:{text:last.user,ids:[last.id]},diary:last.user,status:'active',claims:[]}:
     await model('asleep',{title:r.title,previous:r.memory,originals:r.turns})
   next.rooms[k]=consolidate(r,reading)
   await save({...data,drafts:{...data.drafts,[signature]:reading}})
  }else next.rooms[k]=consolidate(r,reading)
 }
 next.revision++;next.packages=[];next.drafts={}
 await save(next)
 $('progress').textContent='Committed revision '+data.revision
 render();$('inspect').open=true;say('Inspect the result, then Wake to refresh.')
})
