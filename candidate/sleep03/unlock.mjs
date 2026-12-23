function assemble(config,pin){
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
async function verifyShortcut(digits,record){
  const enc=new TextEncoder();
  const source=await crypto.subtle.importKey("raw",enc.encode(digits),"PBKDF2",false,["deriveBits"]);
  const bits=await crypto.subtle.deriveBits({name:"PBKDF2",hash:"SHA-256",salt:enc.encode(record.salt),iterations:180000},source,256);
  return btoa(String.fromCharCode(...new Uint8Array(bits)));
}
export {assemble,verifyShortcut}
