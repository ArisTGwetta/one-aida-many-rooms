// The file and code stay in the isolated offline checker. No storage, telemetry or API call.
export function assemble(config,pin){
  const fail=()=>{throw Error("No matching OpenAI route.")};
  if(typeof pin!=="string"||!/^\d{3}$/.test(pin))fail();
  const r=config?.routes?.[pin]??config?.openai;
  if(!r||r.provider&&r.provider!=="openai"||typeof r.prefix!=="string")fail();
  const parts=[...pin].map(d=>r.segments?.[d]);
  if(parts.some(x=>typeof x!=="string"||!x))fail();
  const key=r.prefix+parts.join("");
  if(!/^sk-[A-Za-z0-9_-]{12,}$/.test(key))fail();
  return key;
}
