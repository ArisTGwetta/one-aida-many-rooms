import {Mind,check} from "../mind.mjs";

// Keep implementation-specific review history out of the shared prompt and the log.
export class AwakeMind extends Mind {
  async commit(s,privateWrite=this.private){
    const prev=this.state;
    if(!privateWrite && s.log.length===prev.log.length+1){
      const receipt=this.receiptForTurn?.(s.log.at(-1).id);
      if(receipt)(s.calculations??=[]).push({...receipt,at:s.log.at(-1).at});
    }
    if(s.reviews.length===prev.reviews.length+1){
      const entry=s.reviews.at(-1);
      if(entry.sources)entry.evolution={
        room:s.room,from:prev.through,to:s.through,
        before:{short:prev.short,long:prev.long},after:{short:s.short,long:s.long}
      };
    }
    return super.commit(s,privateWrite);
  }
  async settle(){
    while(this.state.through<this.state.log.length)await this.review();
  }
  async finish(choice){
    if(!this.private)await this.settle();
    return super.finish(choice);
  }
}
// Bounded extractive rehearsal. Quotes are evidence, never a claim that a line is true.
export function evolve(base,command){
  return async input=>{
    if(input.task==="review"){
      const rows=input.pending;
      check(rows.length>0,"Missing evidence");
      const clip=t=>t.length>115?t.slice(0,114)+"…":t;
      const quotes=rows.map(t=>clip(t.user)).join(" / ");
      const plan=input.short.split("\nRecent lines · ")[0];
      const short=plan+"\nRecent lines · "+quotes;
      check(short.length<=1200,"Review too long. Keep the evidence pending.");
      return {review:{sources:rows.map(t=>t.id),short,long:null,
        reason:"Local extract · kept the current plan and refreshed quoted lines. No implied facts or new goal."}};
    }
    const kind=command().kind;
    if(input.task==="excluded")return base(input);
    if(kind==="milestone"){
      const long=[input.long,"Milestone · "+input.message].filter(Boolean).join("\n");
      check(long.length<=1800,"LONG is full. Review the goal before adding progress.");
      return {reply:"I’ll mark that as progress here.",review:{
        short:"Progress recorded at revision "+(input.revision+1)+". Choose the next step.",
        long,sources:[input.id],reason:"Explicit milestone. Retained the previous goal and progress."}};
    }
    const result=await base(input);
    if(kind==="line")return {reply:result.reply};
    return result;
  };
}
