import {welcomeBack} from "./returning.mjs";
import {pendingMessage} from "./pending.mjs?v=03d";
import {Mind} from "../mind.mjs";
import {localStore} from "../store.mjs?v=03d";
import {rehearsalStore} from "../mobile-scope.mjs";
import {skillHub} from "../community.mjs";
import {connect,scopes} from "./cloud.mjs?v=03d";
import {snailMiniBinding,uncleChattBinding,createGlassesState} from "./skills.mjs";

const el=id=>document.getElementById(id), say=s=>el("status").textContent=s;
let active,cloud,actor="aida",room="Everyday",busy=false,missing=false,phase="hello",hub;
const local=new Map();
const awake=()=>!!active&&!active.pending;
function paint(){
 const show=actor==="aida"&&el("faces").checked;
 el("initial").textContent=actor==="aida"?"A":"F";
 el("initial").hidden=show;el("face").hidden=!show;
 if(show)el("face").src="../portraits/"+phase+".png";
 else el("face").removeAttribute("src");
}
el("face").onerror=()=>{el("face").hidden=true;el("initial").hidden=false};
el("faces").onchange=paint;
function sync(){
 el("mode").textContent=cloud?"Secondary Drive":"On this device";
 el("name").textContent=actor==="aida"?"Aida":"Felicity";
 el("place").textContent=room==="Everyday"?"Home":room;
 el("person").value=actor;el("room").value=room;
 el("sleep").textContent=active?"Sleep":"Wake";
 el("sign").hidden=el("email").hidden=!!cloud;
 el("disconnect").hidden=!cloud;el("create").hidden=!missing;
 el("retry").hidden=!active?.pending;
 el("panel").hidden=el("tools").hidden=!awake();
 for(const n of document.querySelectorAll("button,input,select,textarea"))n.disabled=busy||!!active?.pending&&n.id!=="retry"&&n.id!=="disconnect";
 paint();
}
function clearWork(){
 el("result").textContent=el("draft").value="";
 el("photo").removeAttribute("src");el("photo").hidden=el("draft").hidden=true;
}
function wipe(){
 el("away").open=false;el("away").hidden=true;el("welcome").textContent="";
 clearWork();
 el("text").value=el("query").value=el("email").value="";
 el("reply").textContent=el("views").textContent="";
 el("skill").replaceChildren();
 el("tools").open=el("inspect").open=false;hub=null;
}
function failure(e){
 const text=e?.message??"";
 if(/^(Conflicting room|Incomplete room|Ambiguous or incomplete room|Invalid room history|Wrong revision)/.test(text))return "Room history incomplete or conflicting. No changes made.";
 return "Could not complete this step. Check the account, connection or selection and retry.";
}
async function run(fn){
 if(busy)return;
 busy=true;sync();
 try{await fn()}catch(e){
   say(active?.pending?pendingMessage(e):failure(e));
 }finally{busy=false;sync()}
}
// Explicit note operation only. No claim of general language understanding.
function noteModel(input){
 const value=input.message;
 return {reply:"Noted.",review:{short:value,long:null,sources:[input.id],reason:"User explicitly replaced the current rehearsal note."}};
}
function inspect(){
 const s=active.state;
 const recent=s.log.slice(-4),start=s.log.length-recent.length;
 const title=document.createElement("h3");
 title.textContent="Recent notes · "+recent.length+" of "+s.log.length;
 const list=document.createElement("ol");
 list.start=start+1;
 for(const t of recent){
   const item=document.createElement("li");
   item.textContent=t.user;
   list.append(item);
 }
 el("views").replaceChildren("SHORT · "+(s.short||"empty")+"\nLONG · "+(s.long||"unchanged"),title,list);
}
async function enter(person,next,create=false){
 if(active)await active.finish();
 active=null;wipe();actor=person;room=next;missing=false;phase="hello";
 say("Checking this room…");sync();
 if(!cloud&&!local.has(actor))local.set(actor,rehearsalStore(actor,localStore,"foundation003-"));
 const store=cloud?await cloud(actor,create):local.get(actor);
 if(!store){missing=true;el("cloud").open=true;say("No private lab folder found for "+el("name").textContent+". Create once, on one device.");return}
 active=await new Mind(store,noteModel,room).open();
 if(room==="Everyday"&&actor==="aida"){
   const sample=welcomeBack(Date.now()-Date.parse(active.state.log.at(-1)?.at));
   if(sample){el("welcome").textContent=sample;el("away").hidden=false}
 }
 inspect();setupTools();el("cloud").open=false;
 say("Ready · "+active.state.log.length+" recorded exchanges");
}
el("person").onchange=e=>{const p=e.target.value;run(()=>enter(p,"Everyday"))};
el("room").onchange=e=>{const r=e.target.value;run(()=>enter(actor,r))};
el("sleep").onclick=()=>run(async()=>{
 if(!active)return enter(actor,room);
 await active.finish();active=null;wipe();phase="goodbye";say("Asleep · handoff complete.");
});
function saved(){
 inspect();el("text").value="";phase="happy1";el("reply").textContent=active.state.short;
 say("Saved and read back · "+active.state.log.length+" exchanges");
}
el("note").onsubmit=e=>{
 e.preventDefault();const value=el("text").value.trim();
 if(value)run(async()=>{phase="focused1";paint();say("Saving…");await active.send(value);saved()});
};
el("retry").onclick=()=>run(async()=>{await active.retry();saved()});
el("ask").onclick=()=>{phase="curious";paint();el("reply").textContent=active.state.short||"No current note in this room."};
el("create").onclick=()=>run(()=>enter(actor,room,true));
el("disconnect").onclick=()=>location.reload();
el("sign").onclick=async()=>{
 if(!el("email").reportValidity())return;
 const expected=el("email").value.trim();
 if(!window.google?.accounts?.oauth2){
  const s=document.createElement("script");s.src="https://accounts.google.com/gsi/client";
  el("sign").disabled=true;say("Loading Google sign-in…");
  s.onload=()=>{el("sign").disabled=false;el("sign").textContent="Choose test account";say("Tap Choose test account to continue.")};
  s.onerror=()=>{say("Google sign-in unavailable.");el("sign").disabled=false};
  document.head.append(s);return;
 }
 const fail=()=>{busy=false;sync();say("Sign-in interrupted. Local records unchanged.")};
 busy=true;sync();
 try{
  google.accounts.oauth2.initTokenClient({
   client_id:"807959856347-ankivdi6ql1du0o18u4vtpe137nom5h7.apps.googleusercontent.com",
   scope:scopes.join(" "),include_granted_scopes:false,error_callback:fail,
   callback:async response=>{
    try{
      const next=await connect(response,expected,localStorage,fetch,step=>say("Drive · "+step+"…"));
      if(active)await active.finish();
      active=null;wipe();cloud=next;await enter(actor,room);
    }catch(e){say(cloud?failure(e):"Connection not verified. Check the secondary account and permissions.")}
    finally{busy=false;sync()}
   }
  }).requestAccessToken({prompt:"select_account"});
 }catch{fail()}
};
function setupTools(){
 const owner=actor,session=active,allowed=()=>active===session&&awake();
 const b=snailMiniBinding({authorized:allowed,getCatalog:async()=>{
  const row=owner==="aida"?["Garden plan","Studio / Garden.pdf"]:["Piano score","Music / Duets.pdf"];
  const blob=new Blob([JSON.stringify({version:1,sourceManifestDigest:"a".repeat(64),rows:[["snail-1",row[0],"pdf",["catalog",row[1]],["atlas"]]]})]);
  return new Response(blob.stream().pipeThrough(new CompressionStream("gzip"))).blob();
 }});
 const u=uncleChattBinding(allowed);
 const bindings=new Map(),records=[];
 function register(id,title,input,execute,output){
  records.push({id,title,version:1});bindings.set(id+"@1",{allowed,input,run:execute,output});
 }
 function adapt(binding,field,title){
  register(binding.descriptor.id,title,q=>binding.validate({[field]:q}),async q=>{
    if(!await binding.authorize())throw Error();
    return binding.run({[field]:q},{recent:[]});
  },binding.validateResult);
 }
 if(globalThis.CompressionStream&&globalThis.DecompressionStream)adapt(b,"query","Snail · sample locations");
 adapt(u,"question","Uncle Chatt · draft");
 register("glasses","Glasses · sample image",()=>true,async()=>{
   const canvas=document.createElement("canvas");canvas.width=420;canvas.height=120;
   const ctx=canvas.getContext("2d");ctx.fillStyle="#f5dfb9";ctx.fillRect(0,0,420,120);ctx.fillStyle="#193e40";ctx.font="34px Georgia";ctx.fillText(el("name").textContent+" · "+el("place").textContent,20,72);
   const file=new File([await new Promise(resolve=>canvas.toBlob(resolve))],"demo.png",{type:"image/png"});
   const g=createGlassesState();g.enter(null);await g.replace(file);
   const shot=g.snapshot();g.reset();return shot;
 },r=>r.image?.startsWith("data:image/png"));
 hub=skillHub(records,bindings);
 el("skill").replaceChildren(...hub.menu(session).map(s=>new Option(s.title,s.key)));
 el("skill").onchange();
}
el("skill").onchange=()=>{
 clearWork();el("query").hidden=el("skill").value==="glasses@1";
 el("query").value=el("skill").value.startsWith("search")?"atlas":"How can I check the scale of a map?";
};
el("use").onclick=()=>run(async()=>{
 clearWork();const r=await hub.call(el("skill").value,el("query").value,active);
 if(r.image){el("photo").src=r.image;el("photo").hidden=false}
 else if(r.status==="draft"){el("draft").value=r.brief;el("draft").hidden=false}
 else el("result").textContent=r.matches[0]?.location.address||"No match in this sample.";
});
window.addEventListener("pagehide",wipe);
window.addEventListener("pageshow",e=>{if(e.persisted)location.reload()});
run(()=>enter("aida","Everyday"));
