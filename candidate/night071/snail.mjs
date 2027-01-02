import {latestFromDrive} from './snail-drive.mjs'
// Adapted from Aida_mobile Snail INDEX v0.1 and AIDA Source history Snail Mini v1. No network or model access.
  function normalize(s) {
    return String(s || '').normalize('NFKC').toLocaleLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  }
  function validateManifest(m) {
    if (!m || m.kind !== 'snail_private_aida_bridge_candidate' || m.schema_version !== 1 ||
        m.private !== true || !Number.isSafeInteger(m.records) || m.records < 1 || m.records > 250000 ||
        !Array.isArray(m.shards) || !m.shards.length || m.shards.length > 100) {
      throw new Error('Unexpected private Snail manifest.');
    }
    let sum = 0;
    const names = new Set();
    for (let i = 0; i < m.shards.length; i++) {
      const s = m.shards[i];
      const expected = `aida_shard_${String(i+1).padStart(4,'0')}.json`;
      if (!s || s.file !== expected || names.has(s.file) ||
          !Number.isSafeInteger(s.records) || s.records < 1 || s.records > 5000 ||
          typeof s.sha256 !== 'string' || !/^[0-9a-f]{64}$/i.test(s.sha256)) {
        throw new Error('Invalid private Snail shard definition.');
      }
      names.add(s.file);
      sum += s.records;
    }
    if (sum !== m.records) throw new Error('Manifest record counts disagree.');
    return m;
  }
  function validateShard(s, definition) {
    if (!s || s.schema_version !== 1 || !Array.isArray(s.documents) || s.documents.length !== definition.records)
      throw new Error('Shard schema or count mismatch.');
    for (const d of s.documents) {
      if (!d || typeof d.id !== 'string' || !/^snail-\d+$/.test(d.id) ||
          typeof d.title !== 'string' || !Array.isArray(d.locations) || d.locations.length > 50)
        throw new Error('Invalid Snail record.');
      for (const l of d.locations) {
        if (!l || typeof l.provider !== 'string' || !['verified','stale','unverified'].includes(l.status) ||
            (l.path != null && typeof l.path !== 'string') ||
            (l.url != null && (typeof l.url !== 'string' || !/^https:\/\//.test(l.url)))) {
          throw new Error('Invalid Snail location.');
        }
      }
    }
    return s;
  }
  function searchShard(shard, terms, limit=100) {
    const tokens = normalize(terms).split(' ').filter(Boolean);
    if (!tokens.length || tokens.length > 12 || terms.length > 180) throw new Error('Search requires 1–180 characters and at most 12 words.');
    const hits = [];
    let matches = 0;
    for (const d of shard.documents) {
      const title = normalize(d.title);
      const aliases = normalize(Array.isArray(d.aliases) ? d.aliases.join(' ') : '');
      const text = title + ' ' + aliases;
      if (!tokens.every(x=>text.includes(x))) continue;
      matches++;
      const verified = d.locations.some(l=>l.status === 'verified');
      const score = tokens.reduce((n,t)=>n+(title.includes(t)?10:0)+(aliases.includes(t)?3:0),0)+(verified?2:0);
      hits.push({ id:d.id, title:d.title, locations:d.locations, score });
    }
    hits.sort((a,b)=>b.score-a.score || a.title.localeCompare(b.title));
    return {count:matches,hits:hits.slice(0,limit)};
  }
const maxCompressed = 2 * 1024 * 1024;
const maxDecoded = 26 * 1024 * 1024;


export async function decodeSnailMini(blob) {
  if (!blob?.size || blob.size > maxCompressed || typeof DecompressionStream !== "function") {
    throw new Error("Snail Mini cannot read this compressed catalog.");
  }
  const reader = blob.stream().pipeThrough(new DecompressionStream("gzip")).getReader();
  const decoder = new TextDecoder("utf-8", { fatal: true });
  const chunks = [];
  let size = 0;
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxDecoded) throw new Error("Snail Mini exceeds the decoded size limit.");
      chunks.push(decoder.decode(value, { stream: true }));
    }
    chunks.push(decoder.decode());
  } finally {
    await reader.cancel().catch(() => {});
    reader.releaseLock();
  }
  const catalog = JSON.parse(chunks.join(""));
  if (catalog?.version !== 1 || !/^[a-f0-9]{64}$/.test(catalog.sourceManifestDigest) ||
      !Array.isArray(catalog.rows) || catalog.rows.length > 100000) throw new Error("Invalid Snail Mini schema.");
  const ids = new Set();
  for (const row of catalog.rows) {
    if (!Array.isArray(row) || row.length !== 5) throw new Error("Invalid Snail Mini row.");
    const [id, title, type, location, aliases] = row;
    if (!/^snail-\d+$/.test(id) || ids.has(id) || typeof title !== "string" || title.length > 1024 ||
        (type !== null && typeof type !== "string") ||
        (location !== null && (!Array.isArray(location) || location.length !== 2 ||
          typeof location[0] !== "string" || typeof location[1] !== "string" || location[1].length > 4096)) ||
        (aliases !== null && (!Array.isArray(aliases) || aliases.length > 128 ||
          aliases.some(alias => typeof alias !== "string" || alias.length > 1024)))) {
      throw new Error("Invalid Snail Mini record.");
    }
    ids.add(id);
  }
  return catalog;
}

const stamp=/^snapshot_\d{8}T\d{6}Z$/
export async function readSnapshot(folder,active=()=>true){
 let latest
 if(folder.name==='scheduled_snapshots'){
  for await(const item of folder.values()){
   if(item.kind==='directory'&&stamp.test(item.name)&&(!latest||item.name>latest.name))latest=item
  }
  if(!latest)throw Error('No snapshot')
  folder=latest
 }
 let remaining=256*1024*1024
 async function read(name,hash){
  if(!active())throw Error('Closed')
  const file=await (await folder.getFileHandle(name)).getFile()
  if(file.size>(hash?32*1024*1024:1024*1024)||(remaining-=file.size)<0)throw Error('Size limit')
  const bytes=await file.arrayBuffer()
  if(hash){
   const sum=await crypto.subtle.digest('SHA-256',bytes)
   if(Array.from(new Uint8Array(sum),x=>x.toString(16).padStart(2,'0')).join('')!==hash.toLowerCase())throw Error('Checksum mismatch')
  }
  return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes))
 }
 const m=validateManifest(await read('manifest_PRIVATE.json'))
 const documents=[]
 for(const def of m.shards){
  const part=validateShard(await read(def.file,def.sha256),def)
  for(const {id,title,locations,aliases} of part.documents)documents.push({id,title,locations,aliases})
 }
 return {documents,label:stamp.test(folder.name)?folder.name:'Selected snapshot'}
}

export async function readMini(file){
 const {rows}=await decodeSnailMini(file)
 return {label:'Mini · scan date unknown',documents:rows.map(([id,title,,loc,aliases])=>({
  id,title,aliases,locations:loc?[{provider:loc[0],path:loc[1],status:'unverified'}]:[]
 }))}
}
export function driveParts(l){
 const parts=String(l.path||'').split(/[\\/]+/)
 if(/^[a-z]:$/i.test(parts[0]))parts.shift()
 if(parts.shift()?.toLowerCase()!=='my drive'||!parts.length||parts.length>100||parts.some(p=>!p||p==='..'||p==='.'))return null
 return parts
}
export function findLocations(catalog,query,driveOnly=false){
 if(driveOnly)catalog={documents:catalog.documents.filter(d=>d.locations.some(driveParts))}
 return searchShard(catalog,query,25)
}

export function snailPanel(panel,add){
 const root=add(panel,'section','')
 const active=()=>root.isConnected&&panel.closest('dialog')?.open
 add(root,'p','Search titles and aliases. Only you see the matches. Closing this panel clears the catalog and results.')
 const controls=add(root,'div','')
 const status=add(root,'p','My Drive locations first · choose a catalog to begin.')
 status.setAttribute('role','status')
 const form=add(root,'form','')
 form.hidden=true
 const query=add(add(form,'label','Keywords'),'input','')
 query.type='search';query.maxLength=180;query.autocomplete='off';query.spellcheck=false
 query.required=true
 const filter=add(form,'label','Include Sparks and other locations ')
 const other=add(filter,'input','')
 other.type='checkbox'
 other.onchange=()=>{results.replaceChildren();if(query.value)form.requestSubmit()}
 add(form,'button','Find locations').type='submit'
 const results=add(root,'div','')
 results.style.overflowWrap='anywhere'
 let catalog,source
 function action(parent,title,fn){
  const b=add(parent,'button',title);b.type='button';b.onclick=fn
  return b
 }
 async function load(get){
  const buttons=controls.querySelectorAll('button,input')
  buttons.forEach(b=>b.disabled=true)
  catalog=null;other.checked=false;results.replaceChildren();query.value='';form.hidden=true
  status.textContent='Checking catalog…'
  try{
   const next=await get()
   if(!active())return
   catalog=next
   status.textContent=next.label+' · '+next.documents.length.toLocaleString()+' entries'
   form.hidden=false;query.focus()
  }catch(e){
   status.textContent=e?.name==='AbortError'?'Selection canceled.':'Could not verify this catalog. Check sync or select a complete snapshot or Mini file.'
  }finally{buttons.forEach(b=>b.disabled=false)}
 }
 add(controls,'p','Connect with the original Snail account to load the latest scan. Google requests read access to all Drive files. Snail checks your account and reads its private index. Locate folder sends the selected folder names to Drive to find a link.')
 action(controls,'Connect Snail · latest scan',()=>load(()=>latestFromDrive(active,readSnapshot)))
 add(controls,'p','Or choose a local catalog without extra Google permissions.')
 if(typeof window.showDirectoryPicker==='function'){
  add(controls,'small','On Sparks choose scheduled_snapshots for the newest scan, or one snapshot folder. Reload after a new scan.')
  action(controls,'Choose snapshot folder',()=>load(async()=>{
   source=await window.showDirectoryPicker({mode:'read'})
   reload.hidden=false
   return readSnapshot(source,active)
  }))
  const reload=action(controls,'Reload folder',()=>load(()=>readSnapshot(source,active)))
  reload.hidden=true
 }
 const file=add(add(controls,'label','Snail Mini · .json.gz'),'input','')
 file.type='file';file.accept='.gz,application/gzip'
 file.onchange=()=>{
  const selected=file.files[0];file.value=''
  if(selected){source=null;for(const b of controls.querySelectorAll('button'))if(b.textContent==='Reload folder')b.hidden=true
   load(()=>readMini(selected))}
 }
 form.onsubmit=e=>{
  e.preventDefault()
  results.replaceChildren()
  if(!active()||!catalog)return
  let data
  try{data=findLocations(catalog,query.value)}
  catch{return add(results,'p','Enter 1–12 words, up to 180 characters.')}
  add(results,'p',data.count+' matches'+(data.count>25?' · showing the best 25':''))
  if(!data.count&&!other.checked)add(results,'p','No My Drive match in this scan. Include other locations to check local records.')
  for(const hit of data.hits){
   const card=add(results,'section','')
   add(card,'b',hit.title)
   if(!hit.locations.length)add(card,'p','No recorded location')
   for(const l of [...hit.locations].sort((a,b)=>Number(!!driveParts(b))-Number(!!driveParts(a)))){
    const parts=driveParts(l)
    if(!parts&&!other.checked)continue
    const address=parts?['My Drive',...parts].join(' / '):l.provider==='web_bookmark'?l.url||l.path:l.path||l.url
    if(!parts)add(card,'small',l.provider==='web_bookmark'?'Web bookmark':'Computer path · no Drive location confirmed')
    if(parts&&catalog.resolveFolder){
     action(card,'Locate folder in Drive',async e=>{
      const b=e.currentTarget
      b.disabled=true
      try{
       const href=await catalog.resolveFolder(parts.slice(0,-1))
       if(!active()||!b.isConnected)return
       const link=add(card,'a','Open containing folder in Drive')
       link.href=href;link.target='_blank';link.rel='noopener noreferrer'
       b.remove()
      }catch{b.textContent='Folder unavailable or ambiguous · reconnect or use the path'}
     })
    }
    add(card,'p',l.status==='verified'?'Seen in this scan':l.status==='stale'?'Historical · missing from this scan':'Unverified')
    add(card,'div',address||'No recorded address')
    if(address)action(card,'Copy location',async e=>{
     const b=e.currentTarget
     try{await navigator.clipboard.writeText(address);b.textContent='Copied'}
     catch{b.textContent='Select the address to copy manually'}
    })
   }
  }
 }
}
