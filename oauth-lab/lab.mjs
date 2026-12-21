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
    throw Error('Account mismatch or unverified email. No Drive request made.')
  const api='https://www.googleapis.com/drive/v3/files'
  let id, started=false
  const name='Aida OAuth test '+crypto.randomUUID()+'.txt'
  const blob=(value,type='text/plain')=>new Blob([value],{type})
  return {name, email:user.email,
    async run(report){
      if(started) throw Error('Test already started.')
      started=true
      const file=await (await call(api+'?fields=id','POST',blob(JSON.stringify({name,mimeType:'text/plain'}),'application/json'))).json()
      if(!/^[\w-]+$/.test(file.id || '')) throw Error('Missing file ID.')
      id=file.id
      report('Created')
      for(const version of [1,2]){
        const value=name+' version '+version
        await call('https://www.googleapis.com/upload/drive/v3/files/'+id+'?uploadType=media','PATCH',blob(value))
        const actual=await (await call(api+'/'+id+'?alt=media')).text()
        if(actual!==value) throw Error('Read-back mismatch.')
        report(version===1?'Write and read verified':'Update and read verified')
      }
    },
    async remove(){
      if(!id) throw Error('No test file identified.')
      await call(api+'/'+id,'DELETE')
      id=null
    },
    get pending(){return Boolean(id)}
  }
}
