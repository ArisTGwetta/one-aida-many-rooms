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
function draw(){
  const s=mind.state,menu=hub.menu(scope);
  put("info",[s.long&&"Goal · "+s.long,s.short&&"Now · "+s.short].filter(Boolean).join(" / ")||"Set a goal or a next step to start this room.");
  const turns=s.log.map(t=>"Francisco · "+t.user+"\nAida · "+t.aida);
  lines("log",turns.slice(-4));$("log").scrollTop=$("log").scrollHeight;
  lines("archive",turns.map((t,i)=>s.log[i].at+" · "+t));
  put("inspect",JSON.stringify(packet(mind,menu,greeting,away),null,2));
  lines("catalog",["Project Alpha · Local room",...menu.map(x=>x.title+" · Add or subtract here"),
    ...Object.entries(placeholders).map(([name,description])=>name+" · "+description+" — unavailable in this rehearsal")]);
  put("status","Saved locally · "+s.log.length+" exchanges · Revision "+s.revision);
  $("body").hidden=false;
}
function clearRoom(){
  if(scope)scope.open=false;
  for(const d of document.querySelectorAll("details"))d.open=false;
  $("body").hidden=true;
  for(const id of ["log","archive","inspect","info","table","receipt","away","place","catalog","hello"])put(id,"");
  $("chat").reset();$("calc").reset();action=null;mind=null;
}
async function enter(next){
  if(mind)await mind.finish();
  clearRoom();room=next;
  scope={open:true};hub=calculator(scope);
  mind=await new Mind(store,rehearsalModel(hub,scope,()=>action),room).open();
  const home=room===everyday,h=new Date().getHours();
  greeting=home?"Good "+(h<12?"morning":h<18?"afternoon":"evening")+", handsome!":mind.state.log.length?"Back to Alpha, partner.":"What shall we build, partner?";
  away=home?welcomeBack(Date.now()-Date.parse(mind.state.log.at(-1)?.at)):null;
  $("face").src=faces.hello;
  put("hello",greeting);put("away",away||"");put("place",home?"Home":"Project Alpha");
  put("table","Ready for a calculation.");put("receipt","Whole numbers · On device · Free");
  $("home").setAttribute("aria-pressed",home);$("alpha").setAttribute("aria-pressed",!home);
  put("wake","Sleep");draw();
}
async function run(fn){
  if(busy)return;
  busy=true;const controls=document.querySelectorAll("button,input,select");
  controls.forEach(e=>e.disabled=true);
  try{await fn()}catch(e){put("status",e.message+" · No success confirmed.");}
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
  }else $("chat").reset();
}
$("retry").onclick=()=>run(async()=>{await mind.retry();saved()});
$("home").onclick=()=>run(()=>enter(everyday));
$("alpha").onclick=()=>run(()=>enter(project));
$("wake").onclick=()=>run(async()=>{
  if(!mind)return enter(room);
  await mind.finish();clearRoom();put("wake","Wake");put("hello","Until next time.");
  put("status","Local session closed. No overnight processing.");
});
$("chat").onsubmit=e=>{
  e.preventDefault();run(async()=>{
    action={kind:$("mode").value};
    const turn=await mind.send($("text").value.trim());
    if(turn.excluded){$("chat").reset();put("status",turn.aida);return}
    saved();
  });
};
$("calc").onsubmit=e=>{
  e.preventDefault();run(async()=>{
    const args={a:$("a").valueAsNumber,b:$("b").valueAsNumber,op:$("op").value};
    action={kind:"calculate",args};
    put("table","Checking calculation…");put("receipt","");
    try{await mind.send(args.a+(args.op==="add"?" + ":" − ")+args.b);saved()}
    catch(error){put("table","No verified result.");put("receipt","Use safe whole numbers and check save status.");throw error}
  });
};
run(()=>enter(everyday));
