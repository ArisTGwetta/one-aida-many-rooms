import {empty,validate,check,sameRecord} from "./mind.mjs";


const equal=sameRecord;
export function authorizeWrite(current,next,prior){
  validate(current,next.room);validate(next,next.room);
  if(equal(current,next))return false;
  check(current.revision===prior&&next.revision===prior+1,"This room changed on another device. Reload before continuing.");
  check(current.log.length<=next.log.length&&current.log.every((t,i)=>equal(t,next.log[i])),"Existing exchanges must stay intact.");
  return true;
}
export function localStore(namespace){
  check(["awake05-aida-demo","awake05-felicity-demo","awake05-aida-live","awake05-felicity-live","awake04","awake01","rehearsal","personal","mobile-test-aida","mobile-test-felicity","foundation003-aida","foundation003-felicity"].includes(namespace));
  const db=new Promise((resolve,reject)=>{
    const req=indexedDB.open("aida-companion-"+namespace+"-1",1);
    req.onupgradeneeded=()=>req.result.createObjectStore("rooms");
    req.onsuccess=()=>resolve(req.result);
    req.onerror=()=>reject(Error("Local storage unavailable."));
  });
  async function transaction(key,next,prior){
    const conn=await db;
    return new Promise((resolve,reject)=>{
      const tx=conn.transaction("rooms",next?"readwrite":"readonly"),store=tx.objectStore("rooms");
      const req=store.get(key);
      tx.onabort=()=>reject(Error("Could not verify local storage."));
      req.onsuccess=()=>{
        try{
          const current=validate(req.result??empty(key),key);
          if(next&&authorizeWrite(current,next,prior))store.put(next,key);
        }catch(e){reject(e);tx.abort()}
      };
      tx.oncomplete=()=>resolve(req.result??empty(key));
    });
  }
  return {read:room=>transaction(room),async write(next,prior){
    await transaction(next.room,next,prior);
    return transaction(next.room);
  }};
}

// Separate v2 files. Never query or update v1 memory, credentials or folder properties.
// Intended for small pilots. Replace whole-file snapshots with pages before large archives.
export function driveStore(drive,folder){
  check(/^[\w-]+$/.test(folder));
  const marker="aida-companion-room-v2";
  const issued=new Map();
  const append=drive.appendOnly===true;
  async function locate(room) {
    const bytes=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(room));
    const key=Array.from(new Uint8Array(bytes),v=>v.toString(16).padStart(2,"0")).join("");
    const query=new URLSearchParams({q:"'"+folder+"' in parents and trashed = false and mimeType = 'application/json' and appProperties has { key='aidaMemory' and value='"+marker+"' } and appProperties has { key='room' and value='"+key+"' }",fields:"files(id,appProperties),incompleteSearch,nextPageToken",pageSize:append?"100":"2"});
    const page=await drive.list(query);
    check(!page.incompleteSearch&&!page.nextPageToken&&Array.isArray(page.files)&&(append||page.files.length<=1),"Ambiguous or incomplete room list. No write attempted.");
    if(append&&page.files.length){
      const files=new Map();
      const parents=new Set();
      for(const f of page.files){
        const props=f.appProperties;
        check(props?.room===key&&props.aidaMemory===marker&&!files.has(f.id),"Invalid room history.");
        files.set(f.id,f);
        if(props.previous)parents.add(props.previous);
      }
      const heads=page.files.filter(f=>!parents.has(f.id));
      check(heads.length===1,"Conflicting room revisions. Both copies preserved.");
      let f=heads[0],depth=0;
      while(f){
        check(++depth<=files.size,"Invalid room history.");
        if(!f.appProperties.previous)break;
        f=files.get(f.appProperties.previous);
        check(f,"Incomplete room history. Retry the save.");
      }
      check(depth===files.size,"Incomplete room history. Retry the save.");
      const head=heads[0];
      const {record}=await drive.readVersioned(head.id);
      check(!head.appProperties.previous||String(record.revision)===head.appProperties.rev,"Wrong revision.");
      return {key,id:head.id,record:validate(record,room)};
    }
    const file=page.files[0];
    if(!file)return {key,record:empty(room)};
    check(file.appProperties?.room===key&&file.appProperties.aidaMemory===marker,"Wrong room marker.");
    const {record,etag}=await drive.readVersioned(file.id);
    return {key,id:file.id,etag,record:validate(record,room)};
  }
  return {
    async read(room){return (await locate(room)).record},
    async write(next,prior){
      let stage="read current";
      try{
      const found=await locate(next.room);
      stage="compare history";
      if(!authorizeWrite(found.record,next,prior))return found.record;
      check(JSON.stringify(next).length<1000000,"Pilot room is full. Export and review before continuing.");
      if(found.id&&!append)await drive.replaceVersioned(found.id,next,found.etag);
      else{
        stage="reserve ID";
        const slot=found.key+"@"+prior;
        if(!issued.has(slot))issued.set(slot,await drive.generateId());
        const props={aidaMemory:marker,room:found.key};
        if(append&&found.id)Object.assign(props,{previous:found.id,rev:String(next.revision)});
        stage="upload revision";
        await drive.uploadJson(issued.get(slot),"aida-room-"+found.key+(append?"-r"+next.revision:"")+".json",props,next);
      }
      stage="read back";
      const saved=await locate(next.room);
      check(equal(next,saved.record),"Drive write unconfirmed. Retry the save.");
      return saved.record;
      }catch(error){
        if(error instanceof Error)error.saveStage=stage;
        throw error;
      }
    }
  };
}
