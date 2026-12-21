// Browser adapters for the secondary-account experiment. Only new lab-owned
// folders and versioned pilot records. Never use the original OAuth project.
import {driveStore} from "./store.mjs?v=03d";
import {check,sameRecord} from "./mind.mjs?v=03d";
import {verify,scopes} from "./identity.mjs";
export {scopes};
const api="https://www.googleapis.com/drive/v3/files";
const upload="https://www.googleapis.com/upload/drive/v3/files";
const json="application/json", folderType="application/vnd.google-apps.folder";
const valid=id=>{check(typeof id==="string"&&/^[\w-]+$/.test(id),"Invalid Drive identifier.");return id};
export async function connect(response,email,storage,request=fetch,progress=()=>{},timeout=15000){
  const verified=await verify(response,email,request);
  // Reuse the continuity lab's local account binding. pair alone performs no Drive I/O.
  await verified.pair(storage);
  const expiry=Date.now()+1000*Number(response.expires_in||3000);
  async function call(url,method="GET",body,extra={},label){
    check(Date.now()<expiry,"Session expired. Disconnect and sign in again.");
    const step=label??(url.includes("/generateIds")?"reserve ID":url.includes("/upload/")?"upload revision":url.includes("alt=media")?"read record":method==="POST"?"create folder":url.includes("labOwner")?"check folder":"list revisions");
    progress(step);
    const controller=new AbortController();
    const timer=setTimeout(()=>controller.abort(),timeout);
    try{
    const r=await request(url,{signal:controller.signal,method,body,cache:"no-store",credentials:"omit",redirect:"error",
      headers:{Authorization:"Bearer "+response.access_token,...extra}});
    check(r.ok,r.status===412?"A newer version exists. Reopen before continuing.":"Drive request failed ("+r.status+"). No save confirmed.");
    if(method==="GET"||method==="POST"){
      const data=await r.json();
      return {headers:r.headers,json:async()=>data};
    }
    return r;
    }catch(error){
      if(controller.signal.aborted)throw Error("Timeout at "+step);
      if(error instanceof Error)error.requestStep=step;
      throw error;
    }finally{clearTimeout(timer)}
  }
  const id=async()=>valid((await (await call(api+"/generateIds?count=1&space=drive")).json()).ids?.[0]);
  const list=async query=>(await call(api+"?"+query)).json();
  async function locate(person){
    check(["aida","felicity"].includes(person),"Unknown identity.");
    const marker="foundation003-"+person;
    const page=await list(new URLSearchParams({
      q:"trashed=false and 'me' in owners and appProperties has { key='labOwner' and value='"+marker+"' }",
      fields:"nextPageToken,incompleteSearch,files(id,mimeType,shared,appProperties)",pageSize:"2"}));
    check(!page.incompleteSearch&&!page.nextPageToken&&Array.isArray(page.files)&&page.files.length<=1,"Ambiguous folder. No write attempted.");
    const f=page.files[0];
    if(f)check(f.mimeType===folderType&&f.shared===false&&f.appProperties?.labOwner===marker,"Expected a private lab folder.");
    return {marker,folder:f?valid(f.id):null};
  }
  const created=new Map();
  return async function open(person,create=false){
    let {marker,folder}=await locate(person);
    if(!folder&&create){
      if(!created.has(person))created.set(person,await id());
      const issued=created.get(person);
      await call(api+"?fields=id","POST",JSON.stringify({id:issued,name:"Room Keys 003 - "+person,mimeType:folderType,
        appProperties:{labOwner:marker}}),{"Content-Type":json});
      folder=(await locate(person)).folder;
      check(folder===issued,"Could not verify created folder. Reopen.");
    }
    if(!folder)return null;
    const guard=async()=>check((await locate(person)).folder===folder,"Folder changed. Disconnect.");
    const attempts=new Set();
    const adapter={
      appendOnly:true,generateId:id,
      async list(query){
        await guard();
        query.set("fields","files(id,appProperties,shared,ownedByMe),incompleteSearch,nextPageToken");
        const page=await list(query);
        for(const f of page.files??[])check(f.shared===false&&f.ownedByMe===true,"Untrusted lab record.");
        return page;
      },
      async readVersioned(file){
        const r=await call(api+"/"+valid(file)+"?alt=media");
        return {etag:r.headers.get("etag"),record:await r.json()};
      },
      async uploadJson(file,name,appProperties,record){
        await guard();
        // Only a new, unlisted staging file can receive bytes. Never patch a saved record.
        const base=api+"/"+valid(file);
        const blob=data=>new Blob([JSON.stringify(data)],{type:json});
        const retry=attempts.has(file);
        attempts.add(file);
        try{
          await call(api+"?fields=id","POST",blob({id:file,name,parents:[folder],mimeType:json,
            appProperties:{labStage:file}}),{},"stage file");
        }catch(e){
          if(!retry||!e.message.includes("(409)"))throw e;
        }
        const meta=await (await call(base+"?fields=id,parents,trashed,shared,ownedByMe,appProperties,size","GET",undefined,{},"check stage")).json();
        check(meta.id===file&&meta.parents?.length===1&&meta.parents[0]===folder&&meta.ownedByMe===true&&meta.shared===false&&meta.trashed===false&&meta.appProperties?.labStage===file&&!meta.appProperties.aidaMemory,"Untrusted lab record.");
        if(String(meta.size)==="0"){
          await call(upload+"/"+file+"?uploadType=media","PATCH",blob(record),{},"send content");
        }
        const copy=await (await call(base+"?alt=media","GET",undefined,{},"verify content")).json();
        check(sameRecord(copy,record),"Readback mismatch.");
        await guard();
        await call(base+"?fields=id","PATCH",blob({appProperties}),{},"commit revision");
      }
    };
    return driveStore(adapter,folder);
  };
}
