import {voice,guestVoice,check} from "./mind.mjs";
const string={type:"string"};
const object=properties=>({type:"object",additionalProperties:false,properties,required:Object.keys(properties)});
const view={type:["string","null"]};
export const schema=object({reply:string,review:object({short:view,long:view,reason:string,sources:{type:"array",items:string}})});
export const contract={schema,maxTokens:900,instructions:voice+" "+
  "Return the reply and an independent review. For task review supply an empty reply. "+
  "For chat, review pending messages plus this exchange. For review, only pending. "+
  "Echo pending ids in order in sources followed by id for chat only. "+
  "Consider the new evidence with current SHORT (situation, open loops, next step), then evaluate LONG against that next SHORT (enduring purpose, relationships, major changes). "+
  "Each view is null for retain or a complete replacement, SHORT up to 1200 characters, LONG up to 1800. Preserve important unrelated context. "+
  "Explain both decisions briefly in reason. Don't treat questions as facts. Avoid putting raw secrets in summaries. "+
  "Task excluded means return only a conversational reply with empty review sources, null views. "+
  "For temporary mode do not promise later recall."};
export async function respond(invoke,input){
  const policy=input.mode==="Guest"?{...contract,instructions:guestVoice+contract.instructions.slice(voice.length)}:contract;
  const {raw}=await invoke({input,contract:policy});
  let result;
  try{result=JSON.parse(raw)}catch{throw Error("Unreadable model reply. Check the provider before sending again.")}
  check(result&&typeof result.reply==="string","No conversational reply.");
  return result;
}
// Explicitly labeled fixture. Never pass simulated memory to a live model.
export async function rehearsal(input){
  const {message,pending,id,recent,matches,task}=input;
  const evidence=[...recent].reverse().concat(matches);
  const number=evidence.find(x=>/\b\d{4,}\b/.test(x.user));
  const joke="Give me a six-digit beacon number, then ask for it after we change the subject.";
  const reply=/\d{4,}/.test(message)?"I see the digits. Try asking me for the beacon number again after a few more turns.":
    /number|digits|beacon/i.test(message)?number?"I found “"+number.user.match(/\b\d{4,}\b/)[0]+"” in this room’s exchanges.":"I can’t find the number here. "+joke:
    "This is the offline rehearsal. "+joke;
  return {reply,review:{short:null,long:null,reason:"Rehearsal keeps the original exchange without changing either view.",sources:[...pending.map(t=>t.id),...(task==="chat"?[id]:[])]}};
}
