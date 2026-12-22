import {AwakeMind,evolve} from "./evolution.mjs";
import {Mind,everyday} from "../mind.mjs";
import {localStore} from "../store.mjs";
import {welcomeBack} from "../foundation/returning.mjs";
import {calculator,packet,placeholders,project,rehearsalModel} from "./core.mjs";
const $=id=>document.getElementById(id);
const put=(id,text)=>$(id).textContent=text;
const store=localStore("awake01");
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
    for(const t of s.log)log.append(bubble("francisco","Francisco",t.user),bubble("aida","Aida",t.aida));
    log.append(bubble("aida","Aida",greeting,"hello"));
    if(away)log.append(bubble("aida","While you were away · scripted",away,"away"));
  }else{
    for(const t of s.log.slice(shown))log.append(bubble("francisco","Francisco",t.user),bubble("aida","Aida",t.aida));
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
    for(const t of s.log.slice(v.from,v.to))add("Francisco · "+t.user+"\nAida · "+t.aida);
    return card;
  });
  $("history").replaceChildren(...cards);
}
$("review").onclick=()=>run(async()=>{await mind.settle();draw()});
function draw(){
  const s=mind.state,menu=hub.menu(scope);
  put("info",[s.long&&"Goal · "+s.long,s.short&&"Now · "+s.short].filter(Boolean).join(" / ")||"Set a goal or a next step to start this room.");
  const turns=s.log.map(t=>"Francisco · "+t.user+"\nAida · "+t.aida);
  conversation(s);showMemory(s);
  lines("sources",[
    "Aida · identity comes from her shared voice and principles.",
    (room===everyday?"Home":room)+" · role, room, long (goal), short (next step and review), recent (up to four exchanges).",
    ...(mind.global?["Inherited from Home · home.short and home.long only. No Home transcript."]:["Home has no parent in this rehearsal."]),
    "This visit · greeting and scriptedReturn. Neither enters the original log.",
    "Rehearsal · skills, projects, unavailable and sleepInbox."
  ]);
  lines("archive",turns.map((t,i)=>s.log[i].at+" · "+t));
  put("inspect",JSON.stringify(packet(mind,menu,greeting,away),null,2));
  lines("catalog",["Project Alpha · Local room",...menu.map(x=>x.title+" · Add or subtract here"),
    ...Object.entries(placeholders).map(([name,description])=>name+" · "+description+" — unavailable in this rehearsal")]);
  put("status","Saved locally · "+s.log.length+" exchanges · Revision "+s.revision);
  $("body").hidden=false;
}
function clearRoom(){
  if(scope)scope.open=false;
  $("tools").close();$("desk").close();shown=0;
  $("mode").value="line";$("mode").onchange();
  for(const d of document.querySelectorAll("details"))d.open=false;
  $("body").hidden=true;
  for(const id of ["log","archive","inspect","info","table","receipt","current","parent","batch","scopeName","history","sources","place","catalog"])put(id,"");
  $("chat").reset();$("calc").reset();action=null;mind=null;
}
async function enter(next){
  if(mind)await mind.finish();
  clearRoom();room=next;
  scope={open:true};hub=calculator(scope);
  mind=await new AwakeMind(store,evolve(rehearsalModel(hub,scope,()=>action),()=>action),room).open();
  const home=room===everyday,h=new Date().getHours();
  greeting=home?"Good "+(h<12?"morning":h<18?"afternoon":"evening")+", handsome!":mind.state.log.length?"Back to Alpha, partner.":"What shall we build, partner?";
  away=home?welcomeBack(Date.now()-Date.parse(mind.state.log.at(-1)?.at)):null;
  $("face").src=faces.hello;
  $("rest").hidden=true;document.querySelector("header").hidden=false;put("place",home?"Home":"Project Alpha");
  put("table","Ready for a calculation.");put("receipt","Whole numbers · On device · Free");
  $("home").setAttribute("aria-pressed",home);$("alpha").setAttribute("aria-pressed",!home);
  put("wake","Sleep");draw();
}
async function run(fn){
  if(busy)return;
  put("notice","");busy=true;const controls=document.querySelectorAll("button,input,select");
  controls.forEach(e=>e.disabled=true);
  try{await fn()}catch(e){$("desk").close();$("tools").close();put("notice",e.message+" · No success confirmed.");}
  finally{
    busy=false;$("retry").hidden=!mind?.pending;
    controls.forEach(e=>e.disabled=!!mind?.pending && e.id!=="retry");
  }
}
function saved(){
  draw();
  if(action.kind==="calculate"){
    const t=mind.state.log.at(-1);
    put("table",t.aida);put("receipt","Calculator v1 · "+room+" · "+t.at+" · Verified locally");
    $("face").src=faces.happy1;
  }else {$("chat").reset();$("mode").onchange();}
}
$("retry").onclick=()=>run(async()=>{const turn=mind.pending.s.log.length>mind.state.log.length;await mind.retry();if(turn)saved();else draw()});
$("home").onclick=()=>run(()=>enter(everyday));
$("alpha").onclick=()=>run(()=>enter(project));
$("wake").onclick=()=>run(async()=>{
  if(!mind)return enter(room);
  await mind.finish();clearRoom();put("wake","Wake");$("rest").hidden=false;document.querySelector("header").hidden=true;
  put("status","Local session closed. No overnight processing.");
});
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
run(()=>enter(everyday));
