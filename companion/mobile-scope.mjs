// Only the isolated mobile rehearsal can select these separate stores.
export function rehearsalStore(person,open){
  if(!["aida","felicity"].includes(person))throw Error("Unknown rehearsal identity");
  return open("mobile-test-"+person);
}

// Test-only partition. Legacy proposal destinations are labels inside this
// partition, never global addresses. No Drive or canonical belief writes.
export function rehearsalSleepStore(person,room,partitions){
  const key=rehearsalStore(person,namespace=>JSON.stringify([namespace,room]));
  if(!partitions.has(key))partitions.set(key,new Map());
  const runs=partitions.get(key);
  return {
    findRun:async id=>structuredClone(runs.get(id)),
    findProposal:async id=>structuredClone([...runs.values()].flatMap(r=>r.proposals).find(p=>p.id===id)),
    saveRun:async run=>{
      if(!runs.has(run.id))runs.set(run.id,structuredClone(run));
      return structuredClone(runs.get(run.id));
    }
  };
}
