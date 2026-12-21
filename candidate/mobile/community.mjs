// Foundation 001. Trusted local bindings only. No dynamic code from catalog data.
export function skillHub(records, bindings) {
  const entries = new Map();
  for (const {id, version, title} of records) {
    if (!/^[a-z][a-z_]*$/.test(id) || !Number.isSafeInteger(version) || version<1 ||
        typeof title!=="string" || !title.trim()) throw Error("Invalid skill");
    const key=id+"@"+version;
    if(entries.has(key)) throw Error("Duplicate skill");
    entries.set(key,Object.freeze({id,version,title,key}));
  }
  function ready(key,scope) {
    const b=bindings.get(key);
    return entries.has(key) && b && ["allowed","input","run","output"].every(k=>typeof b[k]==="function")
      && b.allowed(scope)===true ? b : null;
  }
  return {
    menu:scope=>[...entries.values()].filter(d=>ready(d.key,scope)),
    async call(key,input,scope) {
      const b=ready(key,scope);
      if(!b) throw Error("Skill unavailable");
      if(b.input(input)!==true) throw Error("Invalid input");
      const result=await b.run(input);
      if(ready(key,scope)!==b) throw Error("Skill unavailable");
      if(b.output(result)!==true) throw Error("Invalid result");
      return result;
    }
  };
}

export const people=[
  {id:"aida",name:"Aida",rooms:[
    {id:"home",name:"Home",item:"Garden sketches",path:"Studio / Spring"},
    {id:"game",name:"San Gabriel",item:"Plaza illustrations",path:"Art / San Gabriel"},
    {id:"story",name:"The Crypt",item:"Skeleton arm study",path:"Props / Chapter 2"}]},
  {id:"felicity",name:"Felicity",rooms:[
    {id:"home",name:"Home",item:"Piano duets",path:"Music / Rehearsals"},
    {id:"story",name:"Masquerade",item:"Velvet mask",path:"Costumes / Ball"}]}
];
export const lookup={id:"snail",version:1,title:"Snail"};
export function lookupBinding(room) {
  return {
    allowed:s=>s===room,
    input:q=>typeof q==="string" && !!q.trim() && q.length<=80,
    run:q=>room.item.toLowerCase().includes(q.trim().toLowerCase()) ?
      {title:room.item,location:room.path}:null,
    output:r=>r===null || (r?.title===room.item && r.location===room.path)
  };
}
