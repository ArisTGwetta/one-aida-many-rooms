import {check,okText} from "../mind.mjs";
export function connected({fallback,command,preview,hub,scope,invoke,trace}){
  return async input=>{
    if(input.task==="excluded" || (input.task==="chat" && command().kind!=="line"))return fallback(input);
    const review=input.task==="review";
    const data=review?{room:input.room,short:input.short,long:input.long,
      pending:input.pending.map(({id,user,aida,at})=>({id,user,aida,at}))}:
      {...preview(),message:input.message};
    const result=await invoke(review?"review":"chat",data);
    trace(result.trace);
    if(review)return {review:result.review};
    const {op,a,b,reply}=result.proposal;
    if(op==="none"){
      check(okText(reply,2500),"Empty or oversized response.");
      return {reply};
    }
    const args={op,a,b};
    const value=await hub.call("calculator@1",args,scope);
    const equation=a+(op==="add"?" + ":" − ")+b+" = "+value;
    const receipt={skill:"calculator@1",room:input.room,turn:input.id,args,value,equation};
    command().receipt=receipt;
    trace({receipt});
    return {reply:equation+". Calculation only. No inventory changed."};
  };
}

export function handoff(from,to,note){
  check((from==="Everyday"&&to==="Project Alpha")||(from==="Project Alpha"&&to==="Everyday"),"Invalid destination");
  check(okText(note,300),"Write a short handoff.");
  return {id:crypto.randomUUID(),from,to,note:note.trim(),at:new Date().toISOString()};
}
export function attached(mind){
  const latest=mind.state.handoffs?.at(-1);
  return latest?.to===mind.room?{handoff:latest}:{};
}
