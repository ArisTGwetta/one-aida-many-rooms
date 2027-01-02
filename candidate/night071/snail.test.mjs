import test from 'node:test'
import assert from 'node:assert/strict'
import {gzipSync} from 'node:zlib'
import {readMini,readSnapshot,findLocations} from './snail.mjs'
import {latestFromDrive} from './snail-drive.mjs'
import {digest} from './drive.mjs'
const shard=JSON.stringify({schema_version:1,documents:[{id:'snail-1',title:'Blue bird',aliases:['jay'],locations:[{provider:'windows',status:'stale',path:'C:/old'}]}]})
const definition={file:'aida_shard_0001.json',records:1,sha256:await digest(shard)}
const manifest=JSON.stringify({schema_version:1,private:true,kind:'snail_private_aida_bridge_candidate',records:1,shards:[definition]})
const name='snapshot_20270102T113001Z'
const folder=(body=shard)=>({name,kind:'directory',getFileHandle:file=>({getFile:()=>new Blob([file===definition.file?body:manifest])})})
test('use latest scan, verify bytes, preserve historical status',async()=>{
 const catalog=await readSnapshot({name:'scheduled_snapshots',values:()=>[folder(),{...folder('bad'),name:'snapshot_20261108T000000Z'}]})
 assert.equal(findLocations(catalog,'jay BLUE').hits[0].locations[0].status,'stale')
 assert.equal(findLocations(catalog,'missing').count,0)
 assert.throws(()=>findLocations(catalog,'...'))
 await assert.rejects(readSnapshot(folder('bad')),/Checksum/)
 await assert.rejects(readSnapshot(folder(),()=>false),/Closed/)
})
test('Mini accepts a compressed catalog and does not claim verification',async()=>{
 const data={version:1,sourceManifestDigest:'a'.repeat(64),rows:[['snail-2','Kite',null,['windows','C:/kite'],null]]}
 const catalog=await readMini(new Blob([gzipSync(JSON.stringify(data))]))
 assert.equal(findLocations(catalog,'kite').hits[0].locations[0].status,'unverified')
})
test('Drive uses newest complete snapshot, no writes or query disclosure, fails closed on shared shard',async t=>{
 const original=crypto.subtle.digest.bind(crypto.subtle)
 t.mock.method(crypto.subtle,'digest',(algorithm,bytes)=>new TextDecoder().decode(bytes)==='test@example.invalid'
  ? Buffer.from('7735c4dbd477f153149fc75eaa74f4dfffb5df2ecff478ab174c506dd8f49f1a','hex')
  : original(algorithm,bytes))
 let shared=false,duplicate=false
 const entry=(id,name,body)=>({id,name,ownedByMe:true,shared:id==='part'&&shared,size:body?.length})
 globalThis.google={accounts:{oauth2:{initTokenClient:o=>({requestAccessToken:()=>o.callback({access_token:'fake',scope:o.scope})})}}}
 t.after(()=>delete globalThis.google)
 t.mock.method(globalThis,'fetch',async(url,opts)=>{
  assert.equal(opts.method,undefined);assert(!url.includes('jay'))
  if(url.includes('/about?'))return Response.json({user:{emailAddress:'test@example.invalid'}})
  if(url.includes('?alt='))return new Response(url.includes('/part?')?shard:manifest)
  const q=new URL(url).searchParams.get('q')
  if(q.includes("'root' in parents")){
   assert(q.includes("name='Birds'"))
   return Response.json({files:duplicate?[entry('a','Birds'),entry('b','Birds')]:[entry('folder123','Birds')]})
  }
  const files=q.includes('SNAIL_INDEX_PRIVATE')?[entry('catalogFolder','catalogFolder')]:q.includes('scheduled_snapshots')?[entry('archive','archive')]:
   q.includes("'archive'")?[entry('old','snapshot_20261101T000000Z'),entry('latest',name)]:
   q.includes("'latest'")?[entry('manifest','manifest_PRIVATE.json',manifest),entry('part',definition.file,shard)]:[]
  return Response.json({files})
 })
 const result=await latestFromDrive(()=>true,readSnapshot)
 assert.equal(result.label,name)
 assert.equal(findLocations(result,'jay').count,1)
 assert.equal(await result.resolveFolder(['Birds']),'https://drive.google.com/drive/folders/folder123')
 duplicate=true
 await assert.rejects(result.resolveFolder(['Birds']))
 shared=true
 await assert.rejects(latestFromDrive(()=>true,readSnapshot))
})
test('Drive results do not get crowded out by local paths',()=>{
 const documents=Array.from({length:40},(_,i)=>({title:'Blue',locations:[{path:'C:/test'+i}]}))
 documents.push({title:'Blue',locations:[{path:'G:\\My Drive\\Birds\\blue.jpg'}]})
 assert.equal(findLocations({documents},'blue',true).count,1)
 assert.equal(findLocations({documents},'blue',false).count,41)
})
