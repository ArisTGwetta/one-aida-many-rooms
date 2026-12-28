import {scopes} from '../../oauth-lab/lab.mjs'
export function check(ok,message='Invalid record'){if(!ok)throw Error(message)}
const enc=new TextEncoder()
export async function digest(text){
 return [...new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(text)))].map(x=>x.toString(16).padStart(2,'0')).join('')
}
export async function authorize(){
 check(globalThis.google?.accounts?.oauth2,'Google sign-in is still loading. Please retry.')
 const auth=await new Promise((resolve,reject)=>google.accounts.oauth2.initTokenClient({
 client_id:'807959856347-ankivdi6ql1du0o18u4vtpe137nom5h7.apps.googleusercontent.com',
 scope:scopes.join(' '),include_granted_scopes:false,callback:resolve,error_callback:()=>reject(Error('Sign-in cancelled'))
 }).requestAccessToken({prompt:'select_account'}))
 const granted=new Set((auth.scope||'').split(/\s+/).map(s=>s==='email'?scopes[1]:s))
 check(auth.access_token&&granted.size===3&&scopes.every(x=>granted.has(x)),'Check Google permissions')
 const drive=await connect(auth.access_token,true)
 drive.refreshAt=Date.now()+Math.max(0,Number(auth.expires_in||3600)-180)*1000
 return drive
}
export async function connect(token,interactive=false){
 const auth={access_token:token}
 const headers={Authorization:'Bearer '+auth.access_token}
 async function request(path,opts={}){
  const r=await fetch('https://www.googleapis.com/'+path,{cache:'no-store',redirect:'error',...opts,headers})
  check(r.ok,r.status===409?'Another device saved first. Wake and retry.':'Drive '+r.status+' · reconnect or Wake before retrying')
  return r.json()
 }
 const u=await request('oauth2/v3/userinfo')
 check(u.email_verified===true&&await digest(u.email.toLowerCase())==='7735c4dbd477f153149fc75eaa74f4dfffb5df2ecff478ab174c506dd8f49f1a','Wrong account. No storage opened.')
 const fields='id,name,shared,ownedByMe,trashed,parents,mimeType,permissions(type,role,emailAddress)'
 const api='drive/v3/files'
 function guard(f){
  check(f.ownedByMe&&!f.trashed&&f.shared===false&&f.permissions?.length===1&&f.permissions[0].role==='owner'&&f.permissions[0].emailAddress===u.email,'Owner-only Drive access required')
  return f.id
 }
 async function verify(id){return guard(await request(api+'/'+id+'?fields='+fields))}
 const about=await request('drive/v3/about?fields=user(emailAddress)')
 check(about.user.emailAddress===u.email,'Drive account mismatch')
 const folder='application/vnd.google-apps.folder'
 async function find(parent,query,latest=false){
  const params=new URLSearchParams({q:"'"+parent+"' in parents and trashed=false and "+query,fields:'incompleteSearch,nextPageToken,files('+fields+')',pageSize:latest?'1':'2',orderBy:'createdTime desc'})
  const data=await request(api+'?'+params)
  check(!data.incompleteSearch&&(latest||(!data.nextPageToken&&data.files.length<2)),'Ambiguous Drive location')
  return data.files[0]?guard(data.files[0]):null
 }
 let root='root'
 for(const name of ['Aida Night 05']){
  const existing=await find(root,"name='"+name+"' and mimeType='"+folder+"'")
  if(!existing){
   check(interactive&&confirm('Create private app folder '+name+'? Only folders visible to this app can be found.'),'Setup cancelled')
   if(root!=='root')await verify(root)
   const obj=await request(api+'?fields='+fields,{method:'POST',body:new Blob([JSON.stringify({name,mimeType:folder,parents:[root]})],{type:'application/json'})})
   check(guard(obj)===await find(root,"name='"+name+"'"),'Check folder in Drive')
  }
  root=existing||await find(root,"name='"+name+"'")
 }
 let verifiedUntil=0
 async function verifyRoot(){
  if(Date.now()<verifiedUntil)return
  await verify(root);verifiedUntil=Date.now()+30000
 }
 async function read(id,listed=false){
  check(/^[\w-]+$/.test(id),'Invalid record ID')
  if(!listed)await verify(id)
  return request(api+'/'+id+'?alt=media')
 }
 async function latest(channel){
  check(/^[a-z0-9-]+$/.test(channel))
  await verifyRoot()
  const id=await find(root,"name='"+channel+".json'",true)
  if(!id)return null
  const record=await read(id,true)
  check(record.channel===channel&&record.id===id&&/^[\w-]+$/.test(record.next))
  return record
 }
 const pool=[]
 async function append(channel,prior,value){
  // Every writer to a given head must create the same preallocated successor.
  // Drive rejects a second creation with 409, including a stale tab.
  if(prior)check(prior.channel===channel&&prior.next,'Invalid parent')
  else if(!channel.match(/^room-[ab]-[a-f0-9-]{36}$/))check(!await latest(channel),'Already created. Reconnect.')
  if(pool.length<2)pool.push(...(await request(api+'/generateIds?count=32&space=drive')).ids)
  const id=prior?.next||pool.pop()
  const record={channel,id,next:pool.pop(),parent:prior?.id??null,value}
  const boundary='part'+crypto.randomUUID()
  const part=x=>'--'+boundary+'\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n'+JSON.stringify(x)+'\r\n'
  const body=new Blob([part({id,name:channel+'.json',parents:[root],mimeType:'application/json'})+part(record)+'--'+boundary+'--'],{type:'multipart/related; boundary='+boundary})
  await verifyRoot()
  const created=await request('upload/'+api+'?uploadType=multipart&fields='+fields,{method:'POST',body})
  check(guard(created)===id&&created.parents?.includes(root),'Save unconfirmed. Wake to verify.')
  if(channel!=='meter'&&!value.owner)check(JSON.stringify(await read(id,true))===JSON.stringify(record),'Save unconfirmed. Wake to verify.')
  return record
 }
 async function fragments(){
  await verify(root)
  const id=await find(root,"name='fragments.json'")
  if(!id)return null
  const meta=await request(api+'/'+id+'?fields='+fields+',size')
  check(guard(meta)===id&&meta.parents?.includes(root)&&Number(meta.size)<65536,'Check private fragments in Drive.')
  return read(id,true)
 }
 async function saveSegments(config){
  check(!await fragments(),'Fragments already present. Cancel and retry.')
  const {prefix,segments}=config.openai||{}
  check(!config.routes&&typeof prefix==='string'&&segments&&typeof segments==='object'&&Object.values(segments).every(s=>s==null||typeof s==='string'),'Only shared OpenAI segments can be saved. Uncheck Save for session use.')
  const payload={openai:{prefix,segments:Object.fromEntries(Object.entries(segments).filter(([k,v])=>/^\d$/.test(k)&&v))}}
  const boundary='part'+crypto.randomUUID()
  const part=x=>'--'+boundary+'\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n'+JSON.stringify(x)+'\r\n'
  const body=new Blob([part({name:'fragments.json',parents:[root]})+part(payload)+'--'+boundary+'--'],{type:'multipart/related; boundary='+boundary})
  guard(await request('upload/'+api+'?uploadType=multipart&fields='+fields,{method:'POST',body}))
  check(JSON.stringify(await fragments())===JSON.stringify(payload),'Could not confirm saved fragments.')
 }
 return {latest,append,root,read,fragments,saveSegments,async previous(record){
  const prior=await read(record.parent)
  check(prior.id===record.parent&&prior.channel===record.channel&&prior.next===record.id)
  return prior
 }}
}
