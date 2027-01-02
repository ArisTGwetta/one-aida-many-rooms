import {snailPanel} from './snail.mjs'
import {wakeAida} from './arrival.mjs'
import {authorize,check} from './drive.mjs?v=dev53'
import {fileOrder} from './file-order.mjs?v=17b'
import {assemble,verifyShortcut} from '../sleep03/unlock.mjs'
import {Cycle,initial,due} from './cycle.mjs?v=math1'
import {price,provider,ledger,totals,dollars,model} from './model.mjs?v=night08'
import {conversationInstructions,greet,prose} from './intelligence.mjs?v=math1'
import {space,privateStore,unpack,arrive} from './config.mjs'
let art=null,epoch=0
function configuration(show){
 $('configButton').disabled=!$('settings').checked
 $('configButton').setAttribute('aria-expanded',String(show))
 $('configPanel').hidden=!show
 if(show)$('keyword').focus()
 else{
  for(const id of ['keyword','repeat','bundle'])$(id).value=''
  $('install').hidden=true
 }
}
$('settings').onchange=()=>configuration(false)
$('configButton').onclick=()=>configuration($('configPanel').hidden)
let c,drive,busy=false,attempted=false
function $(id){return document.getElementById(id)}
const panel=$('panel'),tools=$('tools'),desk=$('desk')
function add(parent,tag,text){
 const el=document.createElement(tag);el.textContent=text;parent.append(el);return el
}
function button(p,text,fn){
 const b=add(p,'button',text);b.type='button';b.onclick=guard(fn);return b
}
function bind(id,fn){$(id).onclick=guard(fn)}
function show(title){
 panel.replaceChildren();$('heading').textContent=title
 if(!tools.open)tools.showModal()
 tools.scrollTop=0
}
function details(title,object){
 const d=add(panel,'details','');add(d,'summary',title);add(d,'pre',JSON.stringify(object,null,2))
}

function list(){
 show('Skills')
 add(panel,'small','Choose a skill to inspect its operations. Nothing runs on selection.')
 for(const s of c.menu){
  const box=add(panel,'section','')
  if(s.id==='calculator'){
   button(box,s.title,()=>calculatorPanel(s))
   add(box,'p',s.description)
   continue
  }
  if(s.id==='notes'){
   button(box,s.title,()=>postIts())
   add(box,'p','Create, find and update dated notes in this room.')
   continue
  }
  if(s.id==='snail'){
   button(box,s.title,()=>{
    show('Snail · Private search')
    button(panel,'‹ All skills',list)
    snailPanel(panel,add)
   })
   add(box,'p','Find recorded locations · Private search on this device')
   continue
  }
  button(box,s.title,()=>s.id==='glasses'?glasses():s.id==='register'?littleFacts():hopper(s,s.operations[0]))
  add(box,'p',s.description+' · '+(s.operations.some(o=>o.available)?'Available':'Offline'))
 }
}
import {modes,stopCalculator} from './calculator.mjs'
function calculatorPanel(skill){
 show('Calculator · SymPy')
 button(panel,'‹ All skills',list)
 add(panel,'p','Runs on this device. First use downloads the math engine. Manual calculations stay out of chat.')
 const form=add(panel,'form','')
 const menu=add(add(form,'label','Operation'),'select','')
 modes.forEach(([,label],i)=>{add(menu,'option',label).value=i})
 const input=add(add(form,'label','Expression'),'input','')
 input.maxLength=180;input.required=true;input.spellcheck=false;input.autocomplete='off'
 const example=add(form,'button','');example.type='button'
 example.onclick=()=>{input.value=modes[menu.value][2];reset();input.focus()}
 const hint=add(form,'p','')
 const submit=add(form,'button','Calculate');submit.type='submit'
 const result=add(form,'section','')
 result.setAttribute('aria-live','polite')
 function reset(){
  const [mode,,sample]=modes[menu.value]
  input.placeholder=sample
  example.textContent='Use example · '+sample
  hint.textContent=mode==='calculate'?'Use * to multiply, / to divide, ^ for powers and % after a number. Also available: sqrt(), abs(), pi.':mode==='solve'?'One linear or quadratic equation in x. Use * for multiplication. Real solutions only.':'Enter a polynomial in x. Use * for multiplication and ^ for powers.'
  result.replaceChildren()
 }
 menu.onchange=()=>{input.value='';reset()}
 input.oninput=reset
 reset()
 form.onsubmit=guard(async()=>{
  const hub=c.hub,mode=modes[menu.value][0],expression=input.value.trim()
  input.readOnly=menu.disabled=submit.disabled=example.disabled=true
  result.textContent='Calculating with SymPy…'
  try{
   const receipt=await hub.invoke('calculator_sympy@1',{mode,expression},true)
   if(c?.hub!==hub||!form.isConnected)return
   result.replaceChildren()
   add(result,'small','SymPy · '+expression)
   add(result,'h3',receipt.result.title)
   button(result,'Copy result',async()=>navigator.clipboard.writeText(receipt.result.title))
  }catch(err){result.textContent=err.message}
  finally{input.readOnly=menu.disabled=submit.disabled=example.disabled=false}
 })
 const more=add(panel,'details','')
 add(more,'summary','Original whole-number tools')
 for(const op of skill.operations.slice(1))button(more,op.label,()=>hopper(skill,op))
}
function hopper(s,op){
 show('Skill hopper · '+s.title)
 button(panel,'‹ All skills',list)
 const nav=add(panel,'nav','')
 for(const option of s.operations)button(nav,option.label,()=>option.key==='calculator_sympy@1'?calculatorPanel(s):hopper(s,option)).setAttribute('aria-pressed',option===op)
 add(panel,'b','What you’ll receive');add(panel,'p',op.returns)
 add(panel,'small',op.cost+' · '+op.approval+' · '+c.current.title)
 const form=add(panel,'form','')
 add(form,'b','Inputs')
 let sourceId=null
 const inputs=op.fields.map(f=>{
  const label=add(form,'label',f.label+(f.required?' · required':' · optional'))
  const field=add(label,'input','');field.type=f.type;field.required=f.required;field.name=f.id;field.maxLength=400
  if(f.from)field.value=({room:c.current.title,continuation:c.current.continuation})[f.from]||''
  if(f.from)add(form,'small',f.from==='room'?'From the room title':'From the current continuation')
  if(f.acceptResult){
   const prior=c.current.lastTool,id=prior?.id
   if(prior?.result.text&&prior.result.text.length<=400){
    const hint=add(form,'small','')
    button(form,'Use last result',()=>{
     field.value=prior.result.text;sourceId=id
     hint.textContent='Linked to '+prior.operation
    })
    field.oninput=()=>{sourceId=null;hint.textContent='Edited caption · independent copy'}
   }
  }
  field.disabled=!op.available
  return [f,field]
 })
 if(!op.available)add(form,'p',op.reason)
 const run=add(form,'button','Run '+op.label);run.type='submit';run.disabled=!op.available
 form.onsubmit=guard(async()=>{
  const values=Object.fromEntries(inputs.map(([f,x])=>[f.id,f.type==='number'?x.valueAsNumber:x.value.trim()]))
  await c.invoke(op.key,values,true,sourceId)
  tools.close();draw();table(op.size)
 })
}
function size(n){
 if(!n){desk.close();return}
 desk.dataset.size=n
 for(const b of $('sizes').children)b.setAttribute('aria-pressed',Number(b.value)===n)
 if(!desk.open)desk.show()
 desk.scrollTop=0
}
for(const [n,title] of ['0','¼','½','¾','Full'].entries()){
 const b=button($('sizes'),title,()=>size(n))
 b.value=n;b.title=n?'Use '+n*25+'% of screen':'Hide worktable'
}
function table(n=2){
 $('handy').hidden=!c.workingSet().some(x=>x.tier==='handy')
 const item=c.artifact||c.current.lastTool
 $('table').textContent=item?.result.title||'Your worktable is clear'
 $('artifact').textContent=item?item.result.text+'\n\n'+item.operation+' · '+item.at:'Choose a skill to create something here.'
 size(n)
}
bind('deskOpen',()=>table());bind('another',()=>{desk.close();list()})
bind('handy',()=>{desk.close();tomorrow('handy')})
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&desk.open&&!tools.open)desk.close()})

function say(text){$(tools.open?'error':$('session').hidden?'status':'notice').textContent=text}
function refreshNeeded(){
 return drive&&Date.now()>=drive.refreshAt
}
function offerRenew(){
 tools.close();desk.close();$('renew').hidden=false
 say('Reconnect Drive here. Your draft stays in this tab. Check the last save before sending.')
}
bind('renew',async()=>{
 const fresh=await authorize()
 check(fresh.root===drive.root,'Wrong folder. Check account.')
 Object.assign(drive,fresh)
 const head=await c.drive.latest(c.channel)
 if(head?.id!==c.tip.id){
  const room=c.k
  check(head?.value.verifier===c.data.verifier,'Profile changed. Lock and unlock again.')
  const next=new Cycle(c.drive,c.channel,head,c.ask,c.session,c.recent)
  next.traces=c.traces;await next.enter(room)
  c=next
 }
 $('renew').hidden=true;draw()
 say('Reconnected. Check the last line, then send any missing draft or retry Sleep.')
})
for(const digit of '123456789×0⌫'){
 button($('pad'),digit,()=>{
  const pin=$('pin')
  pin.value=digit==='×'?'':digit==='⌫'?pin.value.slice(0,-1):(pin.value+digit).slice(0,9)
 })
}
const stages=['PIN format','Google and Drive','Profile lookup','Profile PIN','File selection','File access','Read fragments','Parse JSON','File structure','OpenAI route','Provider','Required segments','Key prefix','Assemble credential','OpenAI model access','Profile update','Restore Home']
let stage=0
function advance(n,label){
 if(n===1){
  $('checks').replaceChildren()
  for(const name of stages)add($('checks'),'li',name)
  $('audit').hidden=false
 }else{
  const prior=$('checks').children[n-2]
  prior.className=label?'skip':'pass'
  if(label)prior.textContent+=' · '+label
 }
 stage=n
 $('step').textContent=n<=17?'Check '+n+'/17 · '+stages[n-1]:'Entry complete'
}
function guard(fn){return async e=>{
 e?.preventDefault()
 if(busy)return
 busy=true
 document.body.setAttribute('aria-busy','true')
 const input=$('text');input.readOnly=true;chat.querySelector('button').disabled=true
 say('Working…')
 try{await fn();for(const id of ['status','notice','error'])if($(id).textContent==='Working…')$(id).textContent=''}
 catch(err){
  if(!c&&stage&&stage<=17){
   $('checks').children[stage-1].className='stop'
   $('step').textContent='Stopped at '+stage+'/17 · '+stages[stage-1]
   if(stage>=5&&stage<=14)$('source').hidden=false
   $('audit').scrollIntoView({block:'nearest'})
  }
  if(!c&&err.message.startsWith('Drive 401')){drive=null;say('Drive expired. Press Enter to reconnect.')}
  else if(c&&err.message.startsWith('Drive 401'))offerRenew()
  else{
   if(c&&/stale|reconnect|newer|another device|fetch/i.test(err.message))$('renew').hidden=false
   say(err instanceof SyntaxError?'Invalid data. Reconnect and check the last save.':err.message)
  }
 }
 finally{busy=false;input.readOnly=false;chat.querySelector('button').disabled=false;document.body.removeAttribute('aria-busy')}
}}
function clear(){
 removePreview()
 tools.close();desk.close()
 for(const id of ['panel','log','table','artifact','place','night','notice','error','heading'])$(id).replaceChildren()
 $('face').removeAttribute('src')
}
function lock(){
 stopCalculator()
 epoch++;art=null;$('arrival').classList.remove('aida')
 $('meter').hidden=true;$('meter').textContent=''
 $('arrival').replaceChildren();$('arrival').hidden=true
 $('sky').classList.remove('configured')
 $('settings').checked=false;configuration(false)
 stage=0;$('audit').hidden=true;$('checks').replaceChildren();$('step').textContent=''
 linked=null
 $('renew').hidden=true
 c?.lock();c=drive=null;clear();$('text').value=''
 $('session').hidden=true;$('gate').hidden=false;$('unlock').reset()
 $('setup').hidden=$('source').hidden=$('cancel').hidden=$('change').hidden=true
 $('sky').removeAttribute('data-initial')
 $('status').textContent='Locked. Saved sessions stay available for Sleep.'
}
function portrait(label){
 if(c.channel===space){
  const key=label?.toLowerCase(),alias={warm:'happy',playful:'mischievous',curious:'focused',relieved:'calm'}
  $('sky').classList.add('configured')
  const name=Object.hasOwn(art.faces,key)?key:alias[key]
  $('face').src=Object.hasOwn(art.faces,name)?art.faces[name]:art.faces.hello
  return
 }
 if(c.channel!=='room-a'){
  $('face').removeAttribute('src')
  $('sky').dataset.initial=displayName().trim().slice(0,1).toUpperCase()
  return
 }
 const faces={happy:'happy1',curious:'curious',playful:'mischievous1',calm:'calm1',sad:'sad1',concerned:'concerned1',surprised:'surprised1',warm:'happy1',excited:'excited1',focused:'focused1'}
 const key=label?.toLowerCase()
 $('face').src='../portraits/'+(Object.hasOwn(faces,key)?faces[key]:'hello')+'.png'
}
function bubble(label,line,turn,side){
 const a=add($('log'),'article','');if(label==='You')a.className='francisco'
 if(turn){
  a.tabIndex=0;a.title='Select message for Remember or copy'
  const select=()=>{if(!busy&&!tools.open)original(turn,side)}
  a.oncontextmenu=e=>{e.preventDefault();select()}
  a.onclick=()=>{if(!getSelection()?.toString())select()}
  a.onkeydown=e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();select()}}
 }
 add(a,'b',label);add(a,'span',line)
 $('log').scrollTop=$('log').scrollHeight
}
function displayName(){
 const raw=c.data.identity
 return c.data.displayName||raw.match(/^#\s*(.+?)(?:['’]s Operating Narrative|\n)/i)?.[1]?.slice(0,24)||raw.split(/[.,\n]/)[0].slice(0,24)
}
function draw(){
 const r=c.current
 $('session').hidden=false;$('gate').hidden=true
 $('place').textContent=displayName()+' · '+r.title
 $('night').textContent='Saved · '+c.data.sessions.length+' sessions pending'
 portrait(r.recent.at(-1)?.emotion)
 const log=$('log');log.replaceChildren()
 if(r.continuation)add(log,'small','NEXT · '+r.continuation)
 if(c.k==='home'&&c.data.lastRooms?.length)add(log,'small','Last Sleep · '+c.data.lastRooms.map(k=>c.data.rooms[k].title).join(' · '))
 if(r.night?.report.questions.length)add(log,'p','From Sleep · '+r.night.report.questions[0])
 for(const t of r.recent){
  bubble('You',t.user,t,'user');bubble('◆',t.aida,t,'aida')
  if(t.calculation){
   const receipt=add(log,'details','')
   add(receipt,'summary','Calculation · SymPy')
   add(receipt,'p',t.calculation).style.overflowWrap='anywhere'
  }
 }
 log.scrollTop=log.scrollHeight
}
let linked=location.hash.match(/^#source=([A-Za-z0-9_-]{10,160})$/)?.[1]
if(linked)history.replaceState(null,'',location.pathname+location.search)
bind('cancel',lock)
bind('choose',()=>{$('source').hidden=false;$('source').scrollIntoView({block:'nearest'})})
bind('clearFile',()=>{
 $('file').value=$('link').value='';$('probe').checked=false;$('source').hidden=true
 linked=null;$('audit').hidden=true;stage=0
})
$('unlock').onsubmit=guard(async()=>{
 const run=epoch,configured=$('settings').checked,phrase=$('keyword').value
 const probe=$('probe').checked
 advance(1)
 const digits=$('pin').value,file=$('file').files[0]
 check(/^(\d{3}|\d{9})$/.test(digits),'Check PIN.')
 if(configured)check(digits.length===3&&!$('configPanel').hidden&&phrase.trim()&&!probe,'Check configuration.')
 advance(2)
 if(!drive||Date.now()>=drive.refreshAt){
  say('Connecting to Google Drive…')
  drive=await authorize()
 }
 $('cancel').hidden=false
 advance(3)
 say('Opening private records…')
 const channel=configured?space:digits.length===3?'room-a':'room-b'
 let store=drive,tip,media
 if(configured){
  const primary=await drive.latest('room-a')
  advance(4)
  check(primary&&await verifyShortcut(digits,primary.value)===primary.value.verifier,'Check PIN.')
  const unlocked=await privateStore(drive,phrase)
  store=unlocked.storage;tip=unlocked.tip
  if(!tip){
   if($('install').hidden){
    $('install').hidden=false
    $('install').scrollIntoView({block:'nearest'})
    say('Complete configuration, then press Enter again.')
    return
   }
   check(phrase.trim().length>=12&&phrase===$('repeat').value,'Use a matching passphrase of at least 12 characters.')
   const bundle=$('bundle').files[0]
   check(bundle&&bundle.size<3000000,'Select the configuration file.')
   media=JSON.parse(await bundle.text())
   check(media.name?.trim()&&media.identity?.trim()&&media.relationship?.trim(),'Invalid configuration.')
   unpack(media)
  }
 }else{
  tip=await drive.latest(channel)
  advance(4)
 }
 const changing=!configured&&tip&&await verifyShortcut(digits,tip.value)!==tip.value.verifier
 if(changing){
  $('change').hidden=false
  const old=$('previous').value
  check(old.length===digits.length&&old.slice(0,-3)===digits.slice(0,-3)&&await verifyShortcut(old,tip.value)===tip.value.verifier,'Check PIN.')
 }
 advance(5,tip?'':'New profile')
 const saved=file?null:await drive.latest('source')
 const supplied=$('link').value.trim()
 const ref=supplied?supplied.match(/^https:\/\/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)(?:\/|$)/)?.[1]:linked||saved?.value.ref
 let config,raw
 if(!file){
  if(!ref){
   $('source').hidden=false;say('Paste the private Drive file link below Enter or choose a file, then press Enter again.');return
  }
  advance(6)
  try{raw=await drive.fragments(ref,()=>advance(7))}
  catch(err){
   $('source').hidden=false
   if(/^Drive (403|404)/.test(err.message))throw Error('Google has not made this file available to the app. Select the file from Drive for this session.')
   throw err
  }
 }else{
  advance(6)
  check(file.size>0&&file.size<65536,'Choose a nonempty fragments file under 64 KiB.')
  advance(7)
  try{raw=await file.text()}catch{throw Error('Could not read the selected file. Download a local copy and select it again.')}
 }
 advance(8)
 try{config=JSON.parse(raw.replace(/^\uFEFF/,''))}catch{throw Error('Invalid JSON. Choose the original UTF-8 fragments file.')}
 advance(9)
 check(config&&typeof (config.routes??config.openai)==='object'&&(config.routes||config.openai),'Missing routes or openai section. Check the file version.')
 advance(10)
 const order=fileOrder(config,digits),route=config.routes?.[order]??config.openai
 check(route,'No unique OpenAI route. Choose a file with one OpenAI route or a matching profile order.')
 if(order!==digits.slice(-3))$('checks').children[9].textContent='OpenAI route · selected from file'
 advance(11)
 check(!route.provider||route.provider==='openai','This route does not specify OpenAI.')
 advance(12)
 check([...order].every(d=>typeof route.segments?.[d]==='string'&&route.segments[d]),'A required segment is absent or empty. Check the file version.')
 advance(13)
 check(typeof route.prefix==='string','The prefix field is missing.')
 const start=route.prefix+route.segments[order[0]]
 check(start.startsWith('sk-')&&!/^sk-(?:proj-)?sk-|^sk-proj-proj-/.test(start),'The key prefix is missing or repeated.')
 advance(14)
 let key
 try{key=assemble(config,order)}catch{throw Error('Unexpected key length or characters. Check for spaces or line breaks in the fragments.')}
 advance(15)
 if(changing||probe||(configured&&!tip)){
  say('Checking OpenAI access…')
  const result=await fetch('https://api.openai.com/v1/models/'+model,{headers:{Authorization:'Bearer '+key},cache:'no-store',redirect:'error'})
  check(result.ok&&(await result.json()).id===model,'OpenAI model access check failed (HTTP '+result.status+'). PIN unchanged.')
  advance(16)
  if(probe){
   $('step').textContent='15/17 · OpenAI model access verified'
   say('Test passed. Uncheck Test and press Enter to continue, or choose another file to test.')
   $('status').scrollIntoView({block:'nearest'})
   return
  }
 }
 if(changing){
  check(confirm('Update the PIN for this profile on all devices? Your existing memories stay in place.'),'PIN unchanged.')
  const salt=crypto.randomUUID(),verifier=await verifyShortcut(digits,{salt})
  tip=await drive.append(channel,tip,{...tip.value,salt,verifier})
 }
 if(!changing)advance(16,'Skipped · no profile PIN change')
 if(configured&&!tip){
  check(run===epoch,'Locked.')
  const asset=await store.append(space+'-'+crypto.randomUUID(),null,{frames:media.frames,faces:media.faces})
  const profile=initial(media.identity,media.relationship,crypto.randomUUID(),crypto.randomUUID(),Intl.DateTimeFormat().resolvedOptions().timeZone)
  tip=await store.append(space,null,{...profile,displayName:media.name,art:asset.id})
 }
 if(!tip){
  if($('setup').hidden){$('setup').hidden=false;say('New route. Enter name, voice and relationship, then unlock again.');return}
  const identity=$('identity').value.trim(),relationship=$('relationship').value.trim()
  check(identity&&relationship,'Complete both fields.')
  const salt=crypto.randomUUID(),verifier=await verifyShortcut(digits,{salt})
  tip=await drive.append(channel,null,initial(identity,relationship,salt,verifier,Intl.DateTimeFormat().resolvedOptions().timeZone))
 }
 if(!configured&&!file&&ref!==saved?.value.ref)await drive.append('source',saved,{ref})
 advance(17)
 linked=null
 const id=crypto.randomUUID(),trace=[]
 const visuals=configured?unpack(media||(await store.read(tip.value.art)).value):null
 check(run===epoch,'Locked.')
 const next=new Cycle(store,channel,tip,provider(drive,key,id,trace),id,!location.search.includes('withoutRecent'))
 await next.enter('home')
 if(run!==epoch){next.lock();return}
 advance(18)
 c=next;art=visuals
 next.ask.onMeter=book=>{
  if(c!==next)return
  const today=totals(book,id)[1],tokens=book.sessions[id]?.tokens||0
  $('meter').textContent='API today ≈ '+dollars(today.cost)+' · '+dollars(today.held)+' held · '+tokens.toLocaleString()+' tokens this session'
  $('meter').hidden=false
 }
 drive.latest('meter').then(head=>{if(head&&c===next&&$('meter').hidden)next.ask.onMeter(head.value)}).catch(()=>{})
 const greeting=$('greet').checked
 c.traces=trace;attempted=false;$('unlock').reset();configuration(false)
 $('setup').hidden=$('source').hidden=$('cancel').hidden=$('change').hidden=true
 if(channel==='room-a'){
  await wakeAida($('arrival'),()=>c===next)
  if(c!==next)return
 }else if(configured){
  try{await arrive($('arrival'),art.frames,()=>c===next)}
  catch{lock();throw Error('Could not load configuration images.')}
  if(c!==next)return
 }
 draw()
 if(channel==='room-b')$('sky').animate?.([{opacity:0,filter:'blur(22px) brightness(3)'},{opacity:1,filter:'none'}],{duration:matchMedia('(prefers-reduced-motion: reduce)').matches?0:2300})
 if(due(c.data)&&!c.data.pages&&c.channel===space){
  attempted=true;say('Sleep pending. You can save a memory first, then run Sleep manually.')
 }else if(due(c.data)){
  attempted=true
  await c.sleep(say);await c.enter('home');draw();say('Missed night reviewed. Ready.')
 }
 if(greeting){
  say('Waking up…')
  const answer=await greet(c.ask,c.packet())
  portrait(answer.emotion);bubble('◆',answer.reply);say('')
 }
})
bind('lock',lock);bind('done',()=>tools.close());bind('back',()=>desk.close())
window.addEventListener('pagehide',lock)
$('chat').onsubmit=guard(async()=>{
 if(refreshNeeded()||!$('renew').hidden){offerRenew();return}
 const text=$('text').value
 say('Thinking…')
 const active=c
 active.ask.preview=answer=>{
  if(c!==active)return
  if(answer.collection==='calculator'){say('Calculating with SymPy…');return}
  if(!answer.reply||answer.collection&&answer.collection!=='none'){say('Checking the inventory…');return}
  bubble('You',text);bubble('◆',answer.reply);portrait(answer.emotion)
  $('night').textContent='Saving…';say('Reply received · saving to Drive…')
 }
 try{await active.send(text)}finally{active.ask.preview=null}
 $('text').value='';draw();attempted=false
 $('text').readOnly=false
 if(c.current.pending.length>=3){
  say('Saved · reviewing memory…');await c.review();draw()
 }
 say('')
})
$('text').onkeydown=e=>{if(e.key==='Enter'&&(e.ctrlKey||e.metaKey)){e.preventDefault();$('chat').requestSubmit()}}
bind('projects',()=>{
 show('Projects')
 const note=add(panel,'textarea','');note.placeholder='Optional purpose from Home or receipt back to Home';note.maxLength=240
 for(const [id,r] of Object.entries(c.data.rooms)){
  const box=add(panel,'section','')
  button(box,r.title,async()=>{await c.enter(id,note.value);clear();draw()}).disabled=id===c.k
  add(box,'p',r.card)
 }
 button(panel,'New project',async()=>{
  const title=prompt('Project title')?.trim().slice(0,80)
  if(!title)return
  const d=structuredClone(c.data),k=crypto.randomUUID()
  d.rooms[k]={title,card:'New project'}
  await c.write(d);await c.enter(k);clear();draw()
 })
 if(c.k!=='home'){
  const r=c.current,s=r.scope
  const block=add(panel,'section','')
  add(block,'h3','Purpose · '+r.title)
  add(block,'p',r.declaration||'No confirmed declaration yet.')
  if(r.originalIntent)add(block,'p','Initial direction · '+r.originalIntent)
  add(block,'b','Current scope')
  add(block,'p',s?.current||'Still taking shape.')
  if(s?.note)add(block,'p',s.change+' · '+s.note)
  if(r.continuation)add(block,'p','Next · '+r.continuation)
  const suggestion=r.night?.report?.declarationSuggestion
  if(suggestion)add(block,'p','Steward suggestion · '+suggestion)
  const input=add(block,'textarea','')
  input.maxLength=1500;input.value=r.declaration||''
  input.placeholder='Optional objective or world premise'
  if(suggestion)button(block,'Use suggestion as a draft',()=>{input.value=suggestion.slice(0,1500)})
  button(block,'Confirm declaration',async()=>{
   if(!confirm('Save this wording as the project declaration? Previous versions stay in history.'))return
   await c.declare(input.value.trim());clear();draw()
  })
  if(r.declarations?.length)details('Declaration history',r.declarations)
 }
})
function tomorrow(filter='all',query=''){
 show('Tomorrow · '+c.current.title)
 const rows=c.workingSet(),d=c.data
 add(panel,'small',d.tomorrow?'Prepared '+d.tomorrow.on+' · night '+d.tomorrow.night:'Preview · a plan is saved at Sleep')
 add(panel,'p','Prompt carries a brief. At hand keeps the full item in this unlocked session. Library stays searchable. A lookup may send a match to the model. Selections do not redact recent conversations or summaries.')
 const bar=add(panel,'div','');bar.className='tiers'
 const search=add(panel,'input','');search.type='search';search.placeholder='Find a fact, project or skill';search.value=query
 const box=add(panel,'div','')
 const labels={prompt:'Prompt',handy:'At hand',library:'Library'}
 const tabs=[]
 for(const tier of ['all',...Object.keys(labels)]){
  const b=button(bar,(labels[tier]||'All')+' · '+rows.filter(x=>tier==='all'||tier===x.tier).length,()=>{filter=tier;render()})
  b.value=tier;tabs.push(b)
 }
 function render(){
  for(const t of tabs)t.setAttribute('aria-pressed',String(t.value===filter))
  box.replaceChildren()
  for(const row of rows){
   if(filter!=='all'&&filter!==row.tier)continue
   if(!JSON.stringify([row.label,row.brief,row.detail]).toLowerCase().includes(search.value.toLowerCase()))continue
   const section=add(box,'section','')
   const origin=row.ref.startsWith('home/')?'Home':row.ref.startsWith(c.k+'/')?c.current.title:'Inventory'
   add(section,'small',origin+' · '+row.kind+' · '+labels[row.tier])
   add(section,'h3',row.label)
   add(section,'p',row.brief.text||row.brief.card||row.brief.description)
   add(section,'small',row.reason+(row.until?' through '+row.until:''))
   if(row.detail){
    const fold=add(section,'details','');add(fold,'summary','Full entry')
    for(const [k,v] of Object.entries(row.detail))add(fold,'p',k+' · '+(typeof v==='string'?v:JSON.stringify(v)))
   }
   if(row.blocked||row.unavailable)continue
   const controls=add(section,'div','');controls.className='selection'
   const tier=add(controls,'select','');tier.setAttribute('aria-label','Placement of '+row.label)
   for(const [value,label] of Object.entries({auto:'Automatic',...labels}))add(tier,'option',label).value=value
   tier.value=d.pins?.[row.ref]?.tier||'auto'
   const until=add(controls,'input','');until.type='date';until.value=d.pins?.[row.ref]?.until||'';until.setAttribute('aria-label','Optional last day')
   button(controls,'Apply',async()=>{await c.pin(row.ref,tier.value,until.value);tomorrow(filter,search.value)})
  }
  if(!box.children.length)add(box,'p','No matching items.')
 }
 search.oninput=render;render()
 details('References · current plan',{global:d.tomorrow,room:c.current.tomorrow,overrides:d.pins})
 details('Resolved conversation context',c.packet())
}
bind('inspect',()=>{
 show('Evidence · '+c.current.title)
 const audit=add(panel,'details','');add(audit,'summary','Entry checks · 17')
 const report=$('checks').cloneNode(true);report.removeAttribute('id');audit.append(report)
 const r=c.current
 button(panel,'Remember',()=>book())
 button(panel,bookName(),()=>book(true))
 button(panel,'Review with Cody',reviewWithCody)
 button(panel,'Little facts',littleFacts)
 button(panel,'Tomorrow · what I carry',()=>tomorrow())
 if(c.k==='home')button(panel,'Name, identity and relationship',()=>{
  show('Private profile')
  const name=add(panel,'input','');name.value=displayName();name.maxLength=48;name.setAttribute('aria-label','Display name')
  const edit=(label,value,max)=>{
   add(panel,'p',label)
   const input=add(panel,'textarea','');input.value=value;input.rows=7;input.maxLength=max;input.style.width='100%';return input
  }
  if(c.data.identity.length===300)add(panel,'p','The old setup limited identity to 300 characters. Check for missing text before saving.')
  const identity=edit('Identity and voice',c.data.identity,10000)
  const relationship=edit('Relationship',c.data.relationship,3000)
  const history=edit('Shared history',c.data.sharedHistory||'',5000)
  const principles=edit('Personal principles',c.data.principles||'',3000)
  const diary=lineField('Diary name',bookName());diary.maxLength=100
  const reason=lineField('Reason for change');reason.maxLength=300
  for(const p of catalog(c).filter(x=>x.proposal))button(panel,'Review · '+p.title,async()=>details(p.title,(await page(c,p.id)).text))
  button(panel,'Save profile',async()=>{
   check(name.value.trim()&&identity.value.trim()&&relationship.value.trim(),'Complete all three fields.')
   await revise(c,{displayName:name.value.trim(),identity:identity.value.trim(),relationship:relationship.value.trim(),sharedHistory:history.value.trim(),principles:principles.value.trim(),diaryName:diary.value.trim()},reason.value.trim())
   clear();draw()
  })
  for(const v of [...c.data.versions||[]].reverse()){
   const date=new Date(v.at).toLocaleString()
   details(date+' · '+v.reason,v.before)
   button(panel,'Restore · '+date,async()=>{
    if(!confirm('Restore these profile fields? Current wording stays in history.'))return
    await revise(c,{...v.before,displayName:v.before.displayName||displayName()},'Restore '+date)
    clear();draw()
   })
  }
 })
 if(c.k!=='home'){
  details('Original intent and current scope',{confirmed:r.declaration,original:r.originalIntent||'Unconfirmed',current:r.scope})
  if(r.recent.length&&r.count>1)button(panel,'Review a wrong-room detour',()=>{
   show('Restore a reviewed checkpoint')
   add(panel,'p','Choose the first misplaced exchange. Everything from there to the end stays searchable in history and leaves working memory. Preview before saving.')
   for(const [i,t] of r.recent.entries()){
    const n=r.recent.length-i
    if(n>=r.count)continue
    button(panel,'Exclude last '+n+' · '+t.user.slice(0,90),async()=>{
     const preview=await c.previewRecovery(n)
     show('Preview · '+r.title)
     add(panel,'p','Restore through exchange '+preview.clean.correction.through+'. Keep all '+r.count+' exchanges in history. Later reviewed knowledge and tool changes from this detour will leave active memory.')
     add(panel,'p',preview.clean.long);add(panel,'p',preview.clean.short)
     add(panel,'p','Next · '+preview.clean.continuation)
     details('Excluded exchanges',preview.skipped)
     button(panel,'Apply correction',async()=>{
      if(!confirm('Append this corrected state and preserve the old version in history?'))return
      await c.applyRecovery(preview);clear();draw();say('Corrected checkpoint saved.')
     })
    })
   }
  })
 }
 for(const t of r.pending)button(panel,'Ignore pending · '+t.user.slice(0,60),async()=>{
  if(confirm('Leave this exchange in the log but exclude it from current memory?')){await c.ignorePending(t.id);clear();draw()}
 })
 if(r.excluded?.length)details('Excluded from active memory',r.excluded)
 if(r.night?.report?.routing)details('Steward · where information belongs',r.night.report.routing)
 add(panel,'small','Live · GPT-5.4 mini · '+r.count+' exchanges · '+r.reviewed+' reviewed · '+r.committed+' committed')
 add(panel,'p','Long · '+prose(r.long));add(panel,'p','Short · '+prose(r.short))
 details('Decisions and proposals',{decisions:r.decisions,proposals:r.proposals})
 if(c.k!=='home'){
  const choices=add(panel,'details','')
  add(choices,'summary','Confirm a decision from an existing record')
  for(const item of [...r.facts,...r.proposals]){
   if(!item.id||item.status==='under review'||item.lifecycle==='historical'||r.decisions.some(x=>x.confirmedFrom===item.id))continue
   button(choices,'Confirm · '+item.text,async()=>{
    const reason=prompt('Why are we choosing this? Cancel to leave unchanged.')
    if(reason?.trim()){await c.confirmDecision(item.id,reason);clear();draw()}
   })
  }
 }
 details('Library · current records and sources',{facts:r.facts,insights:r.insights,history:r.history||[],unverified:r.unverified||[]})
 details('Steward · items for review',r.queue||[])
 for(const q of r.queue||[]){
  const box=add(panel,'section','')
  add(box,'b',q.action+' · '+q.text)
  add(box,'p',q.reason)
  button(box,'Keep here',async()=>{await c.resolveTicket(q.id,'keep');tools.close();draw()})
  button(box,'Retire',async()=>{if(confirm('Move this item to history?')){await c.resolveTicket(q.id,'retired');tools.close();draw()}})
  if(c.k!=='home'&&q.action==='suggest Home')button(box,'Review Home receipt',async()=>{
   const text=prompt('Only this text will travel to Home. Edit or cancel.',q.text)
   if(!text?.trim())return
   await c.resolveTicket(q.id,'filed at Home',text);clear();draw()
  })
 }
 button(panel,'Compare earlier nights in this room',async()=>{
  const old=await c.previousKnowledge()
  show('Earlier records · '+r.title)
  add(panel,'p',old.length?'These may be older wordings or outdated. Restore only if still relevant.':'No additional facts or insights found.')
  for(const {g,x,at} of old){
   const box=add(panel,'section','')
   add(box,'small',g+' · '+at);add(box,'p',x.text)
   const b=button(box,'Restore for review',async()=>{await c.recover(g,x);b.disabled=true;b.textContent='Restored'})
  }
 })
 details('Review cues · transcript excerpts',r.reviewExcerpts||[])
 details('Open work and resolutions',{open:r.open,optional:r.followUps,threads:r.threads,closed:r.closedThreads})
 details('Bookmark and last exchange',{recorded:r.logPosition||r.position,reviewed:r.reviewPosition||(r.reviewed===r.count?r.position:undefined),sleep:r.night?.journal?.bookmark,resume:r.position,turn:r.recent.at(-1)})
 const preview={instructions:conversationInstructions(),input:{...c.packet(),message:$('text').value.trim()}}
 const tokens=Math.ceil((preview.instructions.length+JSON.stringify(preview.input).length)/4)
 details('Next prompt · preview',preview)
 add(panel,'small','Draft chat ≈ '+tokens.toLocaleString()+' input tokens · '+dollars(price(tokens,0))+' input only. Rough text estimate before review, lookup, schema and reply. API usage is separate from developer credits.')
 if(r.night)details('Last night · Diary, Journal and Steward',r.night)
 if(r.lastTool)details('Latest tool receipt',r.lastTool)
 button(panel,'Search this diary',()=>book(true))
 button(panel,'Usage & expenses',usage)
 button(panel,'Review pending now',async()=>{await c.review();tools.close();draw()}).disabled=!r.pending.length
 for(const t of [...c.traces].reverse())details(t.task+' · '+dollars(t.receipt.cost),t)
})
async function usage(){
 const b=(await ledger(drive)).value
 show('Operating expenses')
 add(panel,'p','Estimated USD · all routes · '+b.zone+' · $2 daily app allowance. Held includes unresolved requests. Cached input counted at full price.')
 const rows=totals(b,c.session)
 add(panel,'h3',dollars(Math.max(0,2000000-rows[1].cost-rows[1].held))+' available today')
 for(const r of rows){
  const box=add(panel,'section','')
  add(box,'b',r.label+' · '+dollars(r.cost));add(box,'p',r.calls+' calls · '+dollars(r.held)+' held')
  if(r.label==='Last 30 days')add(box,'small','30-day average '+dollars(r.cost/30)+' · target '+dollars(20000000/31)+' per day. Days without records count as zero.')
  add(box,'small',Object.entries(r.byTask).map(([k,v])=>k+' '+dollars(v)).join(' · '))
 }
}
async function runSleep(){
 await c.sleep(say);lock();say('Sleep published. Your next wake will load the new state.')
}
async function auto(){
 if(!c?.current||attempted||!due(c.data)||$('text').value||tools.open||desk.open)return
 attempted=true;await runSleep()
}
setInterval(()=>{if(c?.current&&!busy&&refreshNeeded())$('renew').hidden=false},15000)
setInterval(()=>{if(c?.current&&!busy&&due(c.data)&&!attempted)guard(auto)()},60000)
bind('sleep',()=>{
 show('Sleep · '+c.data.sessions.length+' pending sessions')
 const d=c.data
 add(panel,'p',d.dirty.map(k=>d.rooms[k].title).join(' · ')||'Everything reviewed.')
 add(panel,'p','End session saves without running Sleep. Run Sleep reviews all pending sessions and locks.')
 button(panel,'End session',lock)
 button(panel,'Run Sleep now',runSleep).disabled=!d.dirty.length
 add(panel,'h3','Automatic Sleep')
 add(panel,'p','After 45 minutes idle. Requires an unlocked connected page or the Sparks runner. Missed nights catch up on unlock. '+d.zone)
 const hour=add(panel,'select','')
 for(let i=0;i<24;i++){const o=add(hour,'option',String(i).padStart(2,'0')+':00');o.value=i}
 hour.value=d.hour
 button(panel,'Enable / update',async()=>{await c.write({...d,hour:Number(hour.value),automatic:true});attempted=false;tools.close();say('Automatic Sleep enabled.')})
 button(panel,'Disable',async()=>{await c.write({...d,automatic:false});tools.close();say('Automatic Sleep off.')}).disabled=!d.automatic
 add(panel,'p',d.automatic?'Enabled · '+d.hour+':00':'Off')
 details('Pinned references',d.dirty.map(k=>d.rooms[k]))
})

import {catalog,remember,revise,profile,page,findPages,reviewText} from './keepsakes.mjs'
const bookName=()=>c.data.diaryName||'Dear Diary'
function lineField(label,value='',long=false){
 const field=add(add(panel,'label',label),long?'textarea':'input','')
 field.value=value
 return field
}
function tick(label,checked=false){
 const wrap=add(panel,'label','');wrap.className='toggle'
 const el=add(wrap,'input','');el.type='checkbox';el.checked=checked
 add(wrap,'span',label)
 return el
}
function original(turn,side){
 show('Selected message')
 add(panel,'small',c.current.title+' · '+new Date(turn.at).toLocaleString())
 add(panel,'pre',turn[side])
 button(panel,'Remember this',()=>compose(turn,side))
 button(panel,'Add to diary',()=>compose(turn,side,'Keepsake',true))
 button(panel,'Save as Post-it',()=>compose(turn,side,'Post-it'))
 if(c.k==='home')button(panel,'Propose identity update',()=>compose(turn,side,'Keepsake',true,true))
 button(panel,'Copy',async()=>{await navigator.clipboard.writeText(turn[side]);say('Copied.')})
}
function compose(turn,side,type='Keepsake',diary=type!=='Post-it',proposal=false){
 show(type==='Keepsake'?'Remember this':type)
 add(panel,'small',displayName()+' · '+c.current.title+' · '+new Date(turn?.at||Date.now()).toLocaleString())
 const title=lineField('Title');title.maxLength=160
 const body=turn?add(panel,'pre',turn[side]):lineField('Entry','',true)
 const reason=lineField('Why is this important?','',true);reason.maxLength=1000
 const include=tick('Include in '+bookName(),diary)
 const search=tick('Available to memory search and model lookup',type!=='Post-it')
 const carry=tick('Include full text in every prompt for this room')
 const suggest=c.k==='home'?tick('Propose for identity review',proposal):null
 add(panel,'small','Original wording is preserved. No profile edits or model call on save. Post-its here have no additional PIN.')
 button(panel,'Save memory',async()=>{
  const item=await remember(c,{turn,side,type,title:title.value,reason:reason.value,text:body.value,diary:include.checked,searchable:search.checked,carry:carry.checked,proposal:suggest?.checked||false})
  readPage(type==='Post-it'?{...item,ref:catalog(c).find(p=>p.id===item.id).ref}:item)
  say('Saved in this room.')
 })
}
import {notes,updateNote,earlierNote} from './postits.mjs'
async function postIts(term=''){
 show('Post-its')
 button(panel,'‹ All skills',list)
 add(panel,'small',displayName()+' · '+c.current.title+' · Searches all Post-its here, including ones hidden from model lookup. No extra PIN.')
 button(panel,'New Post-it',()=>compose(null,null,'Post-it'))
 const query=lineField('Search title, text or reason',term)
 const find=button(panel,'Find Post-its',()=>postIts(query.value))
 query.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();find.click()}}
 if(term.trim())button(panel,'Show all',()=>postIts())
 const holder=add(panel,'div','')
 const hits=await notes(c,term)
 if(!hits.length)add(holder,'p',term.trim()?'No matching Post-its here.':'No Post-its in this room yet.')
 for(const p of hits){
  const row=add(holder,'section','')
  button(row,p.title,async()=>readPage(await page(c,p.id)))
  add(row,'p',new Date(p.saved).toLocaleString()+' · '+(p.carry?'In every prompt':p.searchable?'Model lookup on':'Model lookup off')+(p.diary?' · Diary':''))
 }
}
function editNote(item){
 show('Update Post-it')
 add(panel,'small','Keeps previous versions and current visibility. Only the latest version appears in note searches.')
 const title=lineField('Title',item.title);title.maxLength=160
 const body=lineField('Entry',item.text,true);body.maxLength=16000
 const reason=lineField('Why is this important?',item.reason,true);reason.maxLength=1000
 button(panel,'Save update',async()=>readPage(await updateNote(c,item,title.value,body.value,reason.value)))
 button(panel,'Cancel',()=>readPage(item))
}
async function pastNote(current,item){
 const prior=await earlierNote(c,item)
 show('Earlier Post-it')
 add(panel,'small',new Date(prior.saved).toLocaleString())
 add(panel,'b',prior.title);add(panel,'pre',prior.text)
 if(prior.reason)add(panel,'p',prior.reason)
 if(prior.previous)button(panel,'Previous version',()=>pastNote(current,prior))
 button(panel,'Current version',()=>readPage(current))
}
function readPage(item){
 show(item.title)
 add(panel,'small',item.type+' · '+new Date(item.at).toLocaleString()+(item.diary?' · '+bookName():''))
 add(panel,'pre',item.text)
 if(item.reason)add(panel,'p',item.reason)
 if(item.type==='Post-it'){
  button(panel,'All Post-its',()=>postIts())
  if(!item.source)button(panel,'Update Post-it',()=>editNote(item))
  else add(panel,'small','Saved message · original wording preserved.')
  if(item.previous)button(panel,'Previous version',()=>pastNote(item,item))
 }
 const carry=tick('Include full text in every prompt for this room',item.carry)
 const searchable=tick('Available to memory search and model lookup',item.searchable)
 const included=tick('Include in '+bookName(),item.diary)
 button(panel,'Update visibility',async()=>{
  const pages=c.data.pages.map(x=>x.id===item.id&&x.room===c.k?{...x,carry:carry.checked,diary:included.checked,searchable:searchable.checked}:x)
  await c.write({...c.data,pages})
  c.carried=c.carried.filter(x=>x.id!==item.id)
  if(carry.checked)c.carried.push(item)
  readPage({...item,carry:carry.checked,diary:included.checked,searchable:searchable.checked});say('Visibility updated.')
 })
 if(item.source)add(panel,'small','Source · '+item.source+' / '+item.side)
 if(item.proposal)add(panel,'p','Proposed for profile review. No automatic identity change.')
 button(panel,'Copy text',()=>navigator.clipboard.writeText(item.text))
 button(panel,'All memories',()=>book())
}
function book(diary=false){
 show(diary?bookName():'Remember')
 add(panel,'small',displayName()+' · '+c.current.title)
 if(diary&&c.current.night)details('Latest reflection',c.current.night.entry)
 if(!diary)button(panel,'Post-its',()=>postIts())
 button(panel,'New personal entry',()=>compose(null,null,'Personal entry'))
 button(panel,'Find original exchange',async()=>{
  const term=prompt('A phrase from the exchange')
  if(!term?.trim())return
  const hits=await c.search(term.trim())
  show('Select an original message')
  if(!hits.length)add(panel,'p','No matching exchange here.')
  for(const t of hits)for(const side of ['user','aida'])button(panel,(side==='user'?'You':displayName())+' · '+t[side].slice(0,90),()=>original(t,side))
 })
 const query=lineField('Search this room')
 button(panel,'Search entries',async()=>{
  check(query.value.trim(),'Enter a phrase.')
  const hits=await findPages(c,query.value,diary)
  const nights=diary?await c.search(query.value,true):[]
  show('Search results')
  if(!hits.length&&!nights.length)add(panel,'p','No match here.')
  for(const p of hits)button(panel,p.title,()=>readPage(p))
  for(const n of nights)details(new Date(n.at).toLocaleDateString(),n.entry)
 })
 for(const p of catalog(c).filter(x=>!diary||x.diary)){
  const section=add(panel,'section','')
  add(section,'small',p.type+' · '+new Date(p.at).toLocaleDateString())
  button(section,p.title,async()=>readPage(await page(c,p.id)))
 }
}
function reviewWithCody(){
 show('Review with Cody')
 const r=c.current,options=[]
 add(panel,'p','Choose what to include for '+r.title+'. Nothing is sent automatically. Read the preview before sharing. Free text can contain private details.')
 const pick=(title,value)=>options.push([tick(title),title,value])
 pick('Working memory',{long:r.long,short:r.short,continuation:r.continuation})
 pick('Last Sleep review',r.night?.report)
 pick('Latest diary reflection',r.night?.entry)
 pick('Decisions and open work',{decisions:r.decisions,threads:r.threads})
 for(const t of r.recent)pick(new Date(t.at).toLocaleString()+' · '+t.user.slice(0,32),{at:t.at,user:t.user,reply:t.aida})
 pick('Identity and relationship',profile(c.data))
 pick('Next prompt preview · includes identity and recent messages',c.packet())
 const call=Object.values(c.data.rooms).filter(x=>x.title===r.title).length===1&&c.traces.filter(t=>t.task==='conversation'&&t.input.activeRoom===r.title&&r.recent.some(x=>x.user===t.input.message&&x.aida===t.output.reply)).at(-1)
 if(call)pick('Last matching conversation prompt · includes full context',{instructions:call.instructions,input:call.input})
 pick('Diagnostics',{recorded:r.count,reviewed:r.reviewed,committed:r.committed,emotions:r.night?.journal?.emotions})
 const preview=button(panel,'Preview selection',()=>{
  const selected=options.filter(([flag])=>flag.checked)
  check(selected.length,'Select at least one section.')
  const text=reviewText(selected.map(([,title,value])=>({title,value})))
  show('Preview · private')
  add(panel,'p','This is plain text. Remove anything you want to keep private before copying or downloading.')
  const field=lineField('Review text',text,true);field.rows=15
  button(panel,'Copy review',async()=>{await navigator.clipboard.writeText(field.value);say('Copied. Nothing sent.')})
  button(panel,'Download text',()=>{
   const url=URL.createObjectURL(new Blob([field.value],{type:'text/plain'}))
   const a=document.createElement('a');a.download='review.txt';a.href=url;a.click()
   setTimeout(()=>URL.revokeObjectURL(url),3000)
  })
 })
 preview.className='primary'
}
import {createGlassesState} from '../glasses.mjs'
import {columns,csv,fromCSV,rowsFor,searchRows,saveRows} from './register.mjs?v=search'
let viewer
function removePreview(){
 const image=panel.querySelector('img.preview')
 if(image){image.removeAttribute('src');image.remove()}
 viewer?.reset()
 viewer=null
 if(c)c.visual=null
}
tools.addEventListener('close',()=>{
 if(!tools.open){removePreview();panel.replaceChildren()}
})
function glasses(file){
 show('Glasses · '+c.current.title)
 removePreview()
 const current=c,view=viewer=createGlassesState()
 view.enter(c.k)
 add(panel,'p','Choose or paste a screenshot, photo or PDF. Up to 20 MiB and 60 PDF pages. Only the previewed image goes to OpenAI when you send. The exchange is logged, the image is not.')
 const pick=lineField('Screenshot or PDF');pick.type='file';pick.accept='image/png,image/jpeg,image/webp,application/pdf'
 const status=add(panel,'small','No image selected.')
 const preview=add(panel,'img','');preview.className='preview';preview.hidden=true;preview.onclick=()=>preview.classList.toggle('large')
 const nav=add(panel,'div','');nav.hidden=true
 const choose=async n=>{await view.navigate(n);render()}
 const prev=button(nav,'Previous',()=>choose(view.state.pageNumber-1))
 const number=add(nav,'input','');number.type='number';number.min=1;number.style.width='5em';number.setAttribute('aria-label','Page')
 button(nav,'Go',()=>{const n=Number(number.value);check(Number.isInteger(n)&&n>0&&n<=view.state.pageCount,'Choose a valid page.');return choose(n)})
 const next=button(nav,'Next',()=>choose(view.state.pageNumber+1))
 const q=lineField('Ask about this image','',true);q.maxLength=400
 const send=button(panel,'Send preview and question',async()=>{
  check(current===c&&viewer===view&&view.state.phase==='ready'&&q.value.trim(),'Choose an image and ask a question.')
  if(refreshNeeded())return offerRenew()
  const snap=view.snapshot()
  c.visual={room:c.k,image:snap.image,page:snap.evidence.page,id:snap.evidence.prepared.sha256}
  try{
   await c.invoke('glasses_see@1',{question:q.value.trim()},true)
   if(c===current){removePreview();tools.close();draw();say('Saved · image cleared.')}
  }finally{current.visual=null}
 })
 send.className='primary';send.disabled=true
 function render(){
  if(viewer!==view)return
  const s=view.state
  send.disabled=preview.hidden=!s.image
  if(s.image)preview.src=s.image.dataUrl
  else preview.removeAttribute('src')
  nav.hidden=!s.pageCount
  number.value=s.pageNumber||1;number.max=s.pageCount||1
  prev.disabled=s.pageNumber<=1;next.disabled=s.pageNumber>=s.pageCount
  status.textContent=s.error||(s.pageCount?'Page '+s.pageNumber+' of '+s.pageCount:s.image?'Ready for review':'No image selected.')
 }
 async function replace(f){
  if(!f)return
  status.textContent='Preparing preview…'
  await view.replace(f);render()
 }
 pick.onchange=guard(()=>replace(pick.files[0]))
 if(file)return replace(file)
}
document.addEventListener('paste',e=>{
 const f=Array.from(e.clipboardData?.files||[]).find(x=>x.type.startsWith('image/'))
 if(!f||busy||!c||tools.open&&!viewer)return
 e.preventDefault()
 if(desk.open)desk.close()
 guard(()=>glasses(f))()
})
async function littleFacts(){
 const current=c,base=c.data,k=c.k
 let rows=await rowsFor(c),offset=0
 if(current!==c||k!==c.k)return
 show('Little facts · '+c.current.title)
 add(panel,'small','Your own table in this room. Searches run locally. Links are plain text. Save after editing or importing. Closing discards unsaved edits.')
 const search=lineField('Search all columns')
 const status=add(panel,'p','')
 const list=add(panel,'div','')
 function render(){
  const matches=searchRows(rows,search.value)
  if(offset>=matches.length)offset=0
  status.textContent=search.value.trim()?matches.length+' matches · '+rows.length+' rows':rows.length+' rows · Search to show matching facts.'
  list.replaceChildren()
  if(matches.length>20){
   button(list,'Earlier',()=>{offset-=20;render()}).disabled=offset===0
   add(list,'span',' '+(offset+1)+'–'+Math.min(offset+20,matches.length)+' ')
   button(list,'Later',()=>{offset+=20;render()}).disabled=offset+20>=matches.length
  }
  for(const row of matches.slice(offset,offset+20)){
   const card=add(list,'section','')
   add(card,'strong',row[0]||'New row');add(card,'p',row[1])
   add(card,'small',row.slice(2).filter(Boolean).join(' · '))
   button(card,'Edit',()=>edit(row))
  }
 }
 function edit(row){
  list.replaceChildren()
  for(const [i,col] of columns.entries()){
   const cell=add(add(list,'label',col),i===1?'textarea':'input','')
   cell.value=row[i];cell.maxLength=2000;cell.oninput=()=>row[i]=cell.value
  }
  button(list,'Apply row',()=>{render();status.textContent+=' · save table to keep changes'})
  button(list,'Remove row',()=>{if(confirm('Remove this row from the draft?')){rows.splice(rows.indexOf(row),1);render()}})
 }
 search.oninput=()=>{offset=0;render()}
 button(panel,'Add row',()=>{search.value='';offset=0;rows.unshift(['','','','']);edit(rows[0])})
 button(panel,'Save table',async()=>{
  check(c===current&&c.k===k,'Reopen this room.')
  await saveRows(c,rows,base)
  await littleFacts()
  say('Table saved.')
 }).className='primary'
 button(panel,'Export CSV',()=>{
  const url=URL.createObjectURL(new Blob([csv(rows)],{type:'text/csv;charset=utf-8'}))
  const link=document.createElement('a');link.href=url;link.download='table.csv';link.click()
  setTimeout(()=>URL.revokeObjectURL(url),3000)
 })
 add(panel,'small','CSV downloads are unencrypted. Edit as text to preserve leading zeros. Import replaces the draft only. Review and save to publish.')
 const upload=lineField('Import edited CSV');upload.type='file';upload.accept='.csv'
 upload.onchange=guard(async()=>{
  const file=upload.files[0];if(!file)return
  check(file.size<=3000000,'Choose a smaller CSV.')
  const replacement=fromCSV(await file.text())
  if(!confirm('Replace the draft with '+replacement.length+' imported rows?'))return
  rows=replacement;search.value='';offset=0;render();status.textContent+=' Imported draft · Save table to keep changes.'
 })
 render()
}
