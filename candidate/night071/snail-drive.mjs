// Separate, opt-in authorization using the original Snail web client.
// Never send the search terms to Drive. Only read owned, unshared catalog files.
import {digest} from './drive.mjs?v=dev53'
const folder='application/vnd.google-apps.folder'
const scope='https://www.googleapis.com/auth/drive.readonly'
const requireOk=ok=>{if(!ok)throw Error('Snail connection failed')}
export async function latestFromDrive(active,readSnapshot){
 const token=await new Promise((resolve,reject)=>{
  google.accounts.oauth2.initTokenClient({
   client_id:'1054257858103-lu77u4rp49svk4q2j52mbta758toafim.apps.googleusercontent.com',
   scope,include_granted_scopes:false,error_callback:reject,
   callback:r=>r.access_token&&r.scope===scope?resolve(r.access_token):reject(Error('Denied'))
  }).requestAccessToken({prompt:''})
 })
 async function get(path){
  requireOk(active())
  const res=await fetch('https://www.googleapis.com/drive/v3/'+path,{
   headers:{Authorization:'Bearer '+token},cache:'no-store',redirect:'error',referrerPolicy:'no-referrer'
  })
  requireOk(res.ok&&active())
  return res
 }
 const {user}=await (await get('about?fields=user(emailAddress)')).json()
 requireOk(await digest(user.emailAddress.toLowerCase())==='7735c4dbd477f153149fc75eaa74f4dfffb5df2ecff478ab174c506dd8f49f1a')
 function verify(item){
  requireOk(item.ownedByMe===true&&item.shared===false&&/^[\w-]+$/.test(item.id))
  return item
 }
 async function list(parent,filter=''){
  const all=[]
  let pageToken=''
  do{
   const params=new URLSearchParams({q:"'"+parent+"' in parents and trashed=false"+filter,
    fields:'nextPageToken,incompleteSearch,files(id,name,mimeType,ownedByMe,shared,size)',pageSize:'1000'})
   if(pageToken)params.set('pageToken',pageToken)
   const page=await (await get('files?'+params)).json()
   requireOk(!page.incompleteSearch&&all.length<10000)
   all.push(...page.files)
   pageToken=page.nextPageToken
  }while(pageToken)
  return all
 }
 const unique=items=>{requireOk(items.length===1);return verify(items[0])}
 let parent='1s-VljHb0SCPLcXvNfQ-wRonIl43jwT7I'
 for(const name of ['SNAIL_INDEX_PRIVATE','scheduled_snapshots']){
  parent=unique(await list(parent," and name='"+name+"' and mimeType='"+folder+"'")).id
 }
 const scans=(await list(parent," and mimeType='"+folder+"'")).filter(f=>/^snapshot_\d{8}T\d{6}Z$/.test(f.name))
 scans.sort((a,b)=>b.name.localeCompare(a.name))
 const latest=unique(scans.filter(f=>f.name===scans[0]?.name))
 const files=await list(latest.id)
 const catalog=await readSnapshot({name:latest.name,async getFileHandle(name){
  const f=unique(files.filter(item=>item.name===name))
  const size=Number(f.size)
  requireOk(Number.isSafeInteger(size)&&size>0)
  return {async getFile(){return {size,async arrayBuffer(){
   const response=await get('files/'+f.id+'?alt=media')
   const reader=response.body.getReader(),bytes=new Uint8Array(size)
   let offset=0
   try{
    while(true){
     const {done,value}=await reader.read()
     if(done)break
     requireOk(active()&&offset+value.length<=size)
     bytes.set(value,offset);offset+=value.length
    }
   }finally{await reader.cancel()}
   requireOk(size===offset)
   return bytes.buffer
  }}}}
 }},active)
 // Resolve only the selected parent folders, never request the target document.
 catalog.resolveFolder=async parts=>{
  let id='root'
  for(const segment of parts){
   const escaped=segment.replaceAll("\\","\\\\").replaceAll("'","\\'")
   const hits=await list(id," and mimeType='"+folder+"' and name='"+escaped+"'")
   requireOk(hits.length===1&&/^[\w-]+$/.test(hits[0].id))
   id=hits[0].id
  }
  return id==='root'?'https://drive.google.com/drive/my-drive':'https://drive.google.com/drive/folders/'+id
 }
 return catalog
}
