const drive = 'https://www.googleapis.com/auth/drive.file'
export const scopes = ['openid','https://www.googleapis.com/auth/userinfo.email',drive]
export async function verify(response, expected, request=fetch) {
  const granted = new Set((response.scope || '').split(/\s+/).map(s=>s==='email'?scopes[1]:s))
  if (!expected || response.error || !response.access_token || granted.size!==3 || !scopes.every(s=>granted.has(s)))
    throw Error('Unexpected permissions or authorization declined. Disconnect and try again.')
  const headers = {Authorization:'Bearer '+response.access_token}
  const call = async (url,method='GET',body) => {
    const r=await request(url,{headers,method,body,cache:'no-store',redirect:'error',credentials:'omit'})
    if(!r.ok) throw Error('Google request failed (HTTP '+r.status+').')
    return r
  }
  const user=await (await call('https://openidconnect.googleapis.com/v1/userinfo')).json()
  if(!user.sub || user.email_verified!==true || user.email?.toLowerCase()!==expected.trim().toLowerCase())
    throw Error('Account mismatch. No Drive request made.')
  async function digest(value){
    const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode('Aida continuity v1:'+value))
    return Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('')
  }
  const binding=await digest(user.sub)
  return {email:user.email,async pair(storage,input=''){
    const key='aida.continuity.v1.binding'
    const saved=storage.getItem(key)
    if(saved!==null && saved!==binding)throw Error('Different account bound to this browser.')
    const raw=input.toLowerCase().replace(/[- ]/g,'')
    const nonce=raw.slice(0,8)||crypto.randomUUID().slice(0,8)
    const code=nonce+(await digest(binding+nonce)).slice(0,12)
    if(input && (!/^[0-9a-f]{20}$/.test(raw)||raw!==code))throw Error('Check pairing code and account.')
    storage.setItem(key,binding)
    const api='https://www.googleapis.com/drive/v3/files'
    const name='Aida continuity '+nonce+'.txt'
    const version=n=>name+' / '+(n===1?'desktop':'phone')
    const marker=await digest('file:'+binding+nonce)
    const blob=(s,type='text/plain')=>new Blob([s],{type})
    let id
    async function find(){
      const query="trashed=false and 'me' in owners and appProperties has { key='aidaContinuity' and value='"+marker+"' }"
      const data=await (await call(api+'?q='+encodeURIComponent(query)+'&fields=nextPageToken,incompleteSearch,files(id,name,mimeType)&pageSize=2')).json()
      const f=data.files?.[0]
      if(data.incompleteSearch||data.nextPageToken||data.files?.length!==1||f.name!==name||f.mimeType!=='text/plain'||!/^[-\w]+$/.test(f.id||'')||(id&&id!==f.id))
        throw Error('No unique matching file. Check the code or retry in a few seconds.')
      id=f.id
      return (await call(api+'/'+id+'?alt=media')).text()
    }
    async function write(n){
      await call('https://www.googleapis.com/upload/drive/v3/files/'+id+'?uploadType=media','PATCH',blob(version(n)))
      if(await (await call(api+'/'+id+'?alt=media')).text()!==version(n))throw Error('Read-back failed.')
    }
    let started=false
    return {name,code:code.match(/.{4}/g).join('-'),async create(){
      if(input||started)throw Error('Resume with the existing code.')
      started=true
      const metadata={name,mimeType:'text/plain',appProperties:{aidaContinuity:marker}}
      const f=await (await call(api+'?fields=id','POST',blob(JSON.stringify(metadata),'application/json'))).json()
      if(!/^[-\w]+$/.test(f.id||''))throw Error('Invalid file ID.')
      id=f.id
      await write(1)
    },async read(){
      const text=await find()
      if(text===version(1))return 1
      if(text===version(2))return 2
      throw Error('Unexpected contents. File left unchanged.')
    },async update(){
      if(!input||await this.read()!==1)throw Error('Expected desktop version.')
      await write(2)
    },async remove(){
      await this.read()
      await call(api+'/'+id,'DELETE')
    }}
  }}
}
