import {AwakeMind,evolve} from "./evolution.mjs";
import {Mind,everyday} from "../mind.mjs";
import {localStore} from "../store.mjs";
import {welcomeBack} from "../foundation/returning.mjs";
import {calculator,packet,placeholders,project,rehearsalModel} from "./core.mjs";
const $=id=>document.getElementById(id);
const put=(id,text)=>$(id).textContent=text;
const session05=modern?companion05():null;
const speaker=()=>session05?.actor.name??"Aida";
let store=modern?null:localStore(labKey?"awake04":"awake01");
let mind,scope,hub,action,busy=false,room=everyday,greeting,away;
function lines(id,values){
  $(id).replaceChildren(...values.map(text=>Object.assign(document.createElement("p"),{textContent:text})));
}
function bubble(role,name,text,id){
  const card=document.createElement("article"),label=document.createElement("b");
  card.className=role;
  if(id)card.id=id;
  label.textContent=name;
  card.append(label,document.createTextNode(text));
  return card;
}
let shown=0;
function conversation(s){
  const log=$("log");
  if(!log.childElementCount){
    for(const t of s.log)log.append(bubble("francisco","Francisco",t.user),bubble("aida",speaker(),t.aida));
    log.append(bubble("aida",speaker(),greeting,"hello"));
    if(away)log.append(bubble("aida","While you were away · scripted",away,"away"));
  }else{
    for(const t of s.log.slice(shown))log.append(bubble("francisco","Francisco",t.user),bubble("aida",speaker(),t.aida));
  }
  shown=s.log.length;
  requestAnimationFrame(()=>{log.scrollTop=log.scrollHeight});
}
for(const [open,dialog,close] of [["openTools","tools","done"],["openDesk","desk","back"]]){
  $(open).onclick=()=>{$(dialog).showModal();$(dialog).scrollTop=0};
  $(close).onclick=()=>$(dialog).close();
  $(dialog).onclick=e=>{
    if(e.target!==$(dialog))return;
    const r=$(dialog).getBoundingClientRect();
    if(e.clientX<r.left||e.clientY<r.top||e.clientX>r.right||e.clientY>r.bottom)$(dialog).close();
  };
}
$("mode").onchange=()=>{$("text").placeholder=({goal:"What’s our goal?",next:"What’s next?",milestone:"What did we achieve?",line:"Say something…"})[$("mode").value]};
$("resume").onclick=()=>run(()=>enter(room));
function showMemory(s){
  put("scopeName",room===everyday?"Home":room);
  const display=x=>x||"∅";
  lines("current",["Local LONG · "+display(s.long),"Local SHORT · "+display(s.short),
    "RECENT · "+Math.min(4,s.log.length)+" of "+s.log.length+" original exchanges"]);
  lines("parent",mind.global?["Inherited from Home · read only",
    "home.long · "+display(mind.global.long),"home.short · "+display(mind.global.short)]:
    ["You’re at Home. There is no parent room."]);
  const count=s.log.length-s.through;
  put("batch",count+" pending · Lines reviewed every 3, before another operation or on exit.");
  $("review").hidden=count===0;
  const cards=s.reviews.slice().reverse().map(r=>{
    const card=document.createElement("section"),v=r.evolution;
    const add=t=>card.append(Object.assign(document.createElement("p"),{textContent:t}));
    if(!v){add("Earlier review · no snapshot available");return card}
    add("Turns "+(v.from+1)+"–"+v.to+" · "+new Date(r.at).toLocaleString());
    for(const field of ["short","long"]){
      const before=v.before[field],after=v.after[field];
      add(field.toUpperCase()+" · "+(before===after?"unchanged":display(before)+" → "+display(after)));
    }
    add(r.reason);
    for(const t of s.log.slice(v.from,v.to))add("Francisco · "+t.user+"\n"+speaker()+" · "+t.aida);
    return card;
  });
  $("history").replaceChildren(...cards);
}
$("review").onclick=()=>run(async()=>{await mind.settle();draw()});
function currentPacket(){
  const value={...packet(mind,hub.menu(scope),greeting,away),...(labKey?attached(mind):{})};
  return modern?session05.wrap(value):value;
}
function draw(){
  if(labKey){
    const incoming=attached(mind).handoff;
    put("incoming",incoming?"Last approved note from "+incoming.from+" · "+incoming.note:"No incoming handoff.");
    put("transferTo",room===everyday?"Send to Alpha":"Send to Home");
    put("accepted",JSON.stringify({revision:mind.state.revision,through:mind.state.through,
      lastReview:mind.state.reviews.at(-1),lastCalculation:mind.state.calculations?.at(-1)},null,2));
  }
  const s=mind.state,menu=hub.menu(scope);
  put("info",[s.long&&"Goal · "+s.long,s.short&&"Now · "+s.short].filter(Boolean).join(" / ")||"Set a goal or a next step to start this room.");
  const turns=s.log.map(t=>"Francisco · "+t.user+"\n"+speaker()+" · "+t.aida);
  conversation(s);showMemory(s);
  lines("sources",[
    speaker()+" · identity and principles.",
    (room===everyday?"Home":room)+" · role, room, long (goal), short (next step and review), recent (up to four exchanges).",
    ...(mind.global?["Inherited from Home · home.short and home.long only. No Home transcript."]:["Home has no parent in this rehearsal."]),
    "This visit · greeting and scriptedReturn. Neither enters the original log.",
    "Rehearsal · skills, projects, unavailable and sleepInbox."
  ]);
  lines("archive",turns.map((t,i)=>s.log[i].at+" · "+t));
  put("inspect",JSON.stringify(currentPacket(),null,2));
  lines("catalog",["Project Alpha · Local room",...menu.map(x=>x.title+" · Add or subtract here"),
    ...Object.entries(placeholders).filter(([name])=>!session05?.paid||name!=="OpenAI").map(([name,description])=>name+" · "+description+" — unavailable in this rehearsal")]);
  put("status","Saved locally · "+s.log.length+" exchanges · Revision "+s.revision);
  $("body").hidden=false;
  if(modern){put("engine",session05.label);$("text").placeholder=session05.label}
  else if(labKey)$("text").placeholder="Phi-4 · Fictional data only";
}
function clearRoom(){
  if(labKey){put("trace","");put("accepted","");put("incoming","");$("note").value=""}
  if(scope)scope.open=false;
  $("tools").close();$("desk").close();shown=0;
  $("mode").value="line";$("mode").onchange();
  for(const d of document.querySelectorAll("details"))d.open=false;
  $("body").hidden=true;
  for(const id of ["log","archive","inspect","info","table","receipt","current","parent","batch","scopeName","history","sources","place","catalog"])put(id,"");
  $("chat").reset();$("calc").reset();action=null;mind=null;
}
async function enter(next,transfer){
  if(mind)await mind.finish();
  clearRoom();room=next;
  scope={open:true};hub=calculator(scope);
  const command=()=>action;
  const fallback=evolve(rehearsalModel(hub,scope,command),command);
  const traces=[];
  const model=(modern?session05.paid:labKey)?connected({command,hub,scope,fallback,
    preview:currentPacket,
    trace(value){traces.push(value);if(traces.length>4)traces.shift();put("trace",JSON.stringify(traces,null,2))},
    async invoke(kind,data){
      put("notice",kind==="review"?"Reviewing this room…":modern?"Thinking…":"Thinking on Sparks…");
      try{
        if(modern)return await session05.invoke(kind,data);
        const r=await fetch("/"+kind,{method:"POST",headers:{"X-Awake":labKey,"Content-Type":"application/json"},
          body:JSON.stringify(data),redirect:"error",signal:AbortSignal.timeout(190000)});
        if(!r.ok)throw Error("Sparks unavailable or busy. Check the local service and retry.");
        return await r.json();
      }finally{put("notice","")}
    }
  }):fallback;
  mind=await new AwakeMind(store,model,room).open();
  if(labKey)mind.receiptForTurn=id=>action?.receipt?.turn===id?action.receipt:null;
  const home=room===everyday,h=new Date().getHours();
  greeting=home?"Good "+(h<12?"morning":h<18?"afternoon":"evening")+", handsome!":mind.state.log.length?"Back to Alpha, partner.":"What shall we build, partner?";
  away=home?welcomeBack(Date.now()-Date.parse(mind.state.log.at(-1)?.at)):null;
  $("face").src=faces.hello;
  if(modern){
    session05.begin();session05.show();
    if(session05.actor.id==="felicity"&&home)greeting="Hello, Francisco. Shall we audit your alibi?";
    if(session05.actor.id==="felicity"&&away)away=away.split("I’m")[0];
  }
  $("rest").hidden=true;document.querySelector("header").hidden=false;put("place",home?"Home":"Project Alpha");
  put("table","Ready for a calculation.");put("receipt","Whole numbers · On device · Free");
  $("home").setAttribute("aria-pressed",home);$("alpha").setAttribute("aria-pressed",!home);
  put("wake","Sleep");draw();
  if(transfer){
    const s=structuredClone(mind.state);
    (s.handoffs??=[]).push(transfer);
    await mind.commit(s);draw();put("notice","Approved note delivered.");
  }
}
async function run(fn){
  if(busy)return;
  put("notice","");busy=true;const controls=document.querySelectorAll("button,input,textarea,select");
  controls.forEach(e=>e.disabled=true);
  try{await fn()}catch(e){$("desk").close();$("tools").close();put("notice",e.message+" · No success confirmed.");}
  finally{
    busy=false;$("retry").hidden=!mind?.pending;
    controls.forEach(e=>e.disabled=!!mind?.pending && e.id!=="retry" && !e.closest("#gate"));
  }
}
function saved(){
  draw();
  if(action.receipt){
    put("table",action.receipt.equation);put("receipt","Calculator v1 · "+room+" · Saved locally");
    $("face").src=faces.happy1;session05?.show(true);$("chat").reset();$("mode").onchange();if(!document.querySelector("main").hidden)$("desk").showModal();
  }else if(action.kind==="calculate"){
    const t=mind.state.log.at(-1);
    put("table",t.aida);put("receipt","Calculator v1 · "+room+" · "+t.at+" · Verified locally");
    $("face").src=faces.happy1;session05?.show(true);
  }else {$("chat").reset();$("mode").onchange();}
}
$("retry").onclick=()=>run(async()=>{const turn=mind.pending.s.log.length>mind.state.log.length;await mind.retry();if(turn)saved();else draw()});
$("home").onclick=()=>run(()=>enter(everyday));
$("alpha").onclick=()=>run(()=>enter(project));
$("wake").onclick=()=>run(async()=>{
  if(!mind)return enter(room);
  if(modern){
    await mind.settle();
    const s=structuredClone(mind.state);
    (s.closings??=[]).push(closing05(session05.actor.id,s));
    await mind.commit(s);await mind.finish();clearRoom();session05.reset();put("progress","Saved locally. You can close now.");return;
  }
  await mind.finish();clearRoom();put("wake","Wake");$("rest").hidden=false;document.querySelector("header").hidden=true;
  put("status","Local session closed. No overnight processing.");
});
$("text").onkeydown=e=>{
  if(e.key==="Enter" && (e.ctrlKey||e.metaKey) && !e.isComposing && !e.repeat){
    e.preventDefault();
    $("chat").requestSubmit();
  }
};
$("chat").onsubmit=e=>{
  e.preventDefault();run(async()=>{
    action={kind:$("mode").value};
    if(action.kind!=="line"||mind.state.log.length-mind.state.through>=3)await mind.settle();
    const turn=await mind.send($("text").value.trim());
    if(!turn.excluded && mind.state.log.length-mind.state.through>=3){
      saved();await mind.settle();draw();return;
    }
    if(turn.excluded){$("chat").reset();put("notice",turn.aida);return}
    saved();
  });
};
$("calc").onsubmit=e=>{
  e.preventDefault();run(async()=>{
    await mind.settle();
    const args={a:$("a").valueAsNumber,b:$("b").valueAsNumber,op:$("op").value};
    action={kind:"calculate",args};
    put("table","Checking calculation…");put("receipt","");
    try{await mind.send(args.a+(args.op==="add"?" + ":" − ")+args.b);saved()}
    catch(error){put("table","No verified result.");put("receipt","Use safe whole numbers and check save status.");throw error}
  });
};
if(!modern)run(()=>enter(everyday));
if(labKey)$("transfer").onsubmit=e=>{
  e.preventDefault();run(()=>{
    const to=room===everyday?project:everyday;
    return enter(to,handoff(room,to,$("note").value));
  });
};
