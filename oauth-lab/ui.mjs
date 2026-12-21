import {verify,scopes} from './lab.mjs'
const [address,connect,status,test,run,log,retry,disconnect]=
  'address connect status test run log retry disconnect'.split(' ').map(id=>document.getElementById(id))
const say=s=>status.textContent=s
const report=s=>{const li=document.createElement('li');li.textContent=s;log.append(li)}
let session
disconnect.onclick=()=>location.reload()
if(location.origin==='https://aristgwetta.github.io'){
  const script=document.createElement('script')
  script.src='https://accounts.google.com/gsi/client'
  script.onload=()=>{connect.disabled=false;say('Ready to sign in.')}
  script.onerror=()=>say('Google sign-in failed to load. Reload to retry.')
  document.head.append(script)
}else say('Sign-in disabled outside the configured GitHub Pages origin.')
connect.onclick=()=>{
  if(!address.reportValidity())return
  const expected=address.value.trim()
  address.disabled=connect.disabled=true
  disconnect.hidden=false
  say('Waiting for Google…')
  const failed=()=>say('Sign-in interrupted. Disconnect and retry with popups enabled.')
  try{
    google.accounts.oauth2.initTokenClient({
      client_id:'807959856347-ankivdi6ql1du0o18u4vtpe137nom5h7.apps.googleusercontent.com',
      scope:scopes.join(' '),include_granted_scopes:false,error_callback:failed,
      async callback(response){
        try{
          session=await verify(response,expected)
          say('Verified '+session.email)
          test.hidden=false
        }catch(e){say(e.message)}
      }
    }).requestAccessToken({prompt:'select_account'})
  }catch{failed()}
}
async function cleanup(){
  retry.hidden=true
  disconnect.disabled=true
  try{await session.remove();report('Test file deleted.')}
  catch{report('Deletion unconfirmed. Retry or check Drive for the exact filename above.');retry.hidden=false}
  finally{disconnect.disabled=false}
}
retry.onclick=cleanup
run.onclick=async()=>{
  run.disabled=disconnect.disabled=true
  report(session.name)
  try{await session.run(report)}
  catch(e){report('Test failed. '+e.message);if(!session.pending) report('Check Drive for the exact filename above in case creation succeeded.')}
  finally{if(session.pending)await cleanup();disconnect.disabled=false}
}
