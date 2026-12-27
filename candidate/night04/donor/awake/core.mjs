import {skillHub} from "../community.mjs";
import {context,voice,everyday} from "../mind.mjs";

export const project="Project Alpha";
export const placeholders={
  Theater:"META and character chat",Snail:"Recorded locations only",Glasses:"Inspect an image",
  "Post-its":"Open and locked cabinets",Remember:"Explicit saves",Library:"Collections and references",
  Diary:"Session clues",Crawler:"Original exchanges","Uncle Chatt":"Reviewed consultation",
  "AI Laboratory":"One gateway to the changing Sparks menu",Sleep:"Overnight handoff",
  "OpenAI":"Conversation",Drive:"Shared continuity",Insights:"Facts and reflection"
};
const operations=["add","subtract"];
const descriptor={id:"calculator",title:"Calculator",version:1};
export function calculator(scope){
  const valid=x=>x && operations.includes(x.op) && Number.isSafeInteger(x.a) && Number.isSafeInteger(x.b);
  const binding={
    allowed:s=>s===scope && scope.open,
    input:x=>!!valid(x),
    run:({op,a,b})=>op==="add"?a+b:a-b,
    output:Number.isSafeInteger
  };
  return skillHub([descriptor],new Map([["calculator@1",binding]]));
}
export function packet(mind,menu,greeting,away){
  const c=context(mind.state,"",mind.global);
  return {identity:voice,role:c.room===everyday?"Companion":"Project collaborator",
    room:c.room,short:c.short,long:c.long,recent:c.recent,home:c.everyday,
    greeting,scriptedReturn:away,skills:menu.map(x=>x.title),projects:[project],
    unavailable:Object.keys(placeholders),sleepInbox:"disconnected"};
}
// Explicit controls supply typed commands. Free text never grants execution authority.
export function rehearsalModel(hub,scope,command){
  return async input=>{
    const action=command();
    if(input.task==="excluded")return {reply:"Off the record. No action taken."};
    let reply="I can keep that line here. My conversation is scripted for now.";
    let short=null,long=null;
    if(action.kind==="goal" || action.kind==="next"){
      if(action.kind==="goal"){
        long=input.message;
        const next=input.short.split("\n")[0]||"Choose the next step.";
        short=next+"\nGoal reviewed at revision "+(input.revision+1);
      }else short=input.message;
      reply=action.kind==="goal"?"That’s our goal. Where shall we start?":"That’s where we’ll pick up.";
    }
    if(action.kind==="calculate"){
      const value=await hub.call("calculator@1",action.args,scope);
      reply=input.message+" = "+value;
    }
    return {reply,review:{sources:[...input.pending.map(t=>t.id),input.id],
      short,long,reason:"Explicit rehearsal control. No inferred beliefs."}};
  };
}
