import {authorize} from './drive.mjs'
import {open} from './sync.mjs'
import {run} from './flow.mjs'
let c,session
const $=id=>document.getElementById(id)
const panel=$('panel'),tools=$('tools'),desk=$('desk')
function add(parent,tag,text){
 const el=document.createElement(tag);el.textContent=text;parent.append(el);return el
}
function button(p,text,fn){
 const b=add(p,'button',text);b.type='button';b.onclick=guard(fn);return b
}
let busy=false
function guard(fn){return async e=>{
 e?.preventDefault()
 if(busy){e?.preventDefault();return}
 busy=true;$('error').textContent=$('notice').textContent=''
 try{
  await fn()
  if(session?.changed()){
   $('night').textContent='Saving…'
   await session.save()
   $('night').textContent='Night '+c.data.night+' · Saved'
  }
 }catch(err){
  const message=err.message
  if(session?.changed()){
   lock()
   $('status').textContent='Save unconfirmed. Reconnect and check the last line before retrying. '+message
  }else $(tools.open?'error':$('session').hidden?'status':'notice').textContent=message
 }
 finally{busy=false}
}}
function bind(id,fn){$(id).onclick=guard(fn)}
function show(title){
 panel.replaceChildren();$('heading').textContent=title
 if(!tools.open)tools.showModal()
 tools.scrollTop=0
}
function details(title,object){
 const d=add(panel,'details','');add(d,'summary',title);add(d,'pre',JSON.stringify(object,null,2))
}
function clear(){
 $('text').value='';$('mode').value='line'
 for(const id of ['panel','log','table','artifact','place','night','notice','error','heading'])$(id).replaceChildren()
 $('face').removeAttribute('src')
 tools.close();desk.close()
}
function lock(){
 clear();c?.lock();session=c=null;$('session').hidden=true;$('gate').hidden=false
}
function draw(){
 const r=c.current,name=c.data.profile==='a'?'Aida':'DevTests'
 $('session').hidden=false;$('gate').hidden=true
 $('place').textContent=name+' · '+r.title
 $('night').textContent='Night '+c.data.night+' · '+(c.data.stage?'Staged':'Saved')
 $('pref').disabled=c.k!=='home'
 $('face').src='../portraits/hello.png'
 const log=$('log');log.replaceChildren()
 add(log,'small','NEXT · '+r.continuation)
 for(const t of c.originals(30)){
  for(const [label,line] of [['User',t.user],[name,t.aida]]){
   const a=add(log,'article','');if(label==='User')a.className='francisco'
   add(a,'b',label);add(a,'span',line)
  }
 }
 log.scrollTop=log.scrollHeight
}
const progress=text=>$('status').textContent=text
bind('a',async()=>{
 progress('Connecting to Drive…')
 const drive=await authorize()
 session=await open(drive,'practice',!location.search.includes('withoutRecent'))
 c=session.c
 progress('Ready to reconnect.')
 draw()
})
bind('trace',async()=>{
 progress('Connecting to Drive…')
 const drive=await authorize()
 const report=await run(drive,progress)
 progress('Verified 72 turns and 3 nights. Your practice history was left alone.')
 show('Three nights · verified')
 add(panel,'p','Each detail entered Recent at turn 3, Short at 7 and Long at 11. It left the bounded Long window at turn 21 and stayed searchable.')
 for(const [k,row] of Object.entries(report.rooms)){
  add(panel,'h3',k+' · '+row.marker)
  for(const n of report.nights){
   const r=n.rooms[k]
   add(panel,'p','Night '+n.night+' · '+r.coverage+' exchanges · '+r.next)
   details('Diary, journal, library and Steward · '+n.night,r)
  }
  details('All 24 turns',row.turns)
 }
})
bind('lock',lock);bind('done',()=>tools.close());bind('back',()=>desk.close())
window.addEventListener('pagehide',lock)
$('chat').onsubmit=guard(async()=>{
 const t=await c.send($('text').value,$('mode').value)
 $('text').value='';$('mode').value='line';draw()
 if(t.excluded)$('notice').textContent=t.aida
})
$('text').onkeydown=e=>{if(e.key==='Enter'&&(e.ctrlKey||e.metaKey)){e.preventDefault();$('chat').requestSubmit()}}
bind('projects',()=>{
 show('Projects')
 const label=add(panel,'label',c.k==='home'?'Optional handoff to the selected project':'Optional approved receipt for Home')
 const note=add(label,'textarea','');note.maxLength=240;note.placeholder='Leave blank to travel without a note'
 for(const [id,r] of Object.entries(c.data.rooms)){
  const box=add(panel,'section','')
  const b=button(box,r.title+(id===c.k?' · Here':''),()=>{c.enter(id,note.value);clear();draw()})
  b.disabled=id===c.k
  add(box,'p',id==='home'?'General context and approved receipts':c.data.cards[id])
 }
})
function list(){
 show('Skills')
 add(panel,'small','Choose a skill to inspect its operations. Nothing runs on selection.')
 for(const s of c.menu){
  const box=add(panel,'section','')
  button(box,s.title,()=>hopper(s,s.operations[0]))
  add(box,'p',s.description+' · '+(s.operations.some(o=>o.available)?'Available':'Offline'))
 }
}
function hopper(s,op){
 show('Skill hopper · '+s.title)
 button(panel,'‹ All skills',list)
 const nav=add(panel,'nav','')
 for(const option of s.operations)button(nav,option.label,()=>hopper(s,option)).setAttribute('aria-pressed',option===op)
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
   const id=c.current.tools.at(-1),prior=id&&c.read(id)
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
 const id=c.current.tools.at(-1),item=id&&c.read(id)
 $('table').textContent=item?.result.title||'Your worktable is clear'
 $('artifact').textContent=item?item.result.text+'\n\n'+item.operation+' · '+item.at:'Choose a skill to create something here.'
 size(n)
}
bind('deskOpen',()=>table());bind('another',()=>{desk.close();list()})
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&desk.open&&!tools.open)desk.close()})
bind('inspect',()=>{
 show('Evidence · '+c.current.title)
 const r=c.current
 add(panel,'p','Long · '+r.long);add(panel,'p','Short · '+r.short)
 add(panel,'p','Continuation · '+r.continuation)
 add(panel,'small',r.reviewed+' reviewed by Awake / '+r.ids.length+' original exchanges · '+r.covered.length+' committed by Sleep')
 details('Next prompt · preview',c.packet())
 if(r.position){
  const t=c.read(r.position.exchange)
  details('Last exchange · literal bookmark',{...r.position,User:t.user,Aida:t.aida})
 }
 if(r.provenance)details('Sleep publication · evidence and readers',{sources:r.sources,insights:r.insights,...r.provenance})
 for(const t of c.traces.filter(t=>t.scope===c.k).reverse())details('Turn '+t.id.slice(0,8)+' · inputs and changes',t)
 details('Original exchanges in this room',c.originals())
 details('Tool receipts',r.tools.map(id=>({id,...c.read(id)})))
})
function stage(){
 show('Sleep · private Drive')
 if(!c.data.stage){
  add(panel,'p','Changed rooms: '+(c.data.dirty.map(k=>c.data.rooms[k].title).join(', ')||'none'))
  add(panel,'p','Stage a snapshot and references. Originals stay in the archive.')
  button(panel,'Stage for Sleep',()=>{c.stage();draw();stage()}).disabled=!c.data.dirty.length
 }else{
  details('Manifest · no transcript',c.read(c.data.stage))
  add(panel,'p','Run Sleep and lock. Later changes stay pending.')
  button(panel,'Commit & lock',async()=>{c.finish();await session.save();lock();progress('Night saved. Connect on either device.')})
 }
}
bind('sleep',stage)
