import {verify,scopes} from './drive.mjs'
const el=id=>document.getElementById(id)
const say=text=>el('status').textContent=text
const connect=el('connect')
let session,file
function action(title,fn){
  const button=document.createElement('button')
  button.textContent=title
  button.className='primary'
  button.onclick=async()=>{
    el('actions').disabled=true
    el('disconnect').disabled=true
    say('Checking Google Drive…')
    try{await fn()}catch(e){say(e.message+' If sign-in expired, reconnect using the same code.')}
    finally{el('actions').disabled=el('disconnect').disabled=false}
  }
  el('actions').append(button)
}
const clear=()=>el('actions').replaceChildren()
function controls(){
  clear()
  action('Check for phone update',async()=>{
    if(await file.read()===2){
      say('Success. Desktop read the phone update. Delete the test file below.')
      clear()
      deletion()
    }else say('Desktop version still present. Finish the phone step and check again.')
  })
  deletion()
}
function deletion(){
  action('Delete test file',async()=>{
    if(!confirm('Permanently delete only '+file.name+'?')){say('File kept.');return}
    await file.remove()
    clear()
    say('Test file deleted. You can disconnect both devices.')
  })
}
async function start(){
  const role=el('role').value
  const code=el('code').value.trim()
  if(role!=='new'&&!code)throw Error('Enter the desktop code.')
  file=await session.pair(localStorage,role==='new'?'':code)
  el('pair').textContent=file.code
  el('filename').textContent=file.name
  el('options').hidden=true
  clear()
  if(role==='new'){
    controls()
    await file.create()
    say('Desktop write verified. On your phone open this page, choose Phone, and enter the code below.')
  }else if(role==='resume'){
    controls()
    say('Desktop resumed. Check for the phone update.')
  }else{
    action('Read desktop file',async()=>{
      const version=await file.read()
      clear()
      if(version===2){say('Phone version already present. Return to desktop.');return}
      say('Desktop version verified. Tap below to write the phone version.')
      action('Write phone update',async()=>{
        await file.update()
        clear()
        say('Phone update verified. On desktop, check for the phone update.')
      })
    })
    say('Pairing verified. Read the desktop file below.')
  }
}
el('role').onchange=()=>{
  el('code').hidden=el('role').value==='new'
  el('begin').textContent=el('code').hidden?'Create one disposable file':'Pair with desktop code'
}
el('disconnect').onclick=()=>location.reload()
if(location.origin==='https://aristgwetta.github.io'){
  const script=document.createElement('script')
  script.src='https://accounts.google.com/gsi/client'
  script.onload=()=>{connect.disabled=false;say('Ready to sign in.')}
  script.onerror=()=>say('Google sign-in could not load.')
  document.head.append(script)
}
connect.onclick=()=>{
  if(!el('address').reportValidity())return
  const expected=el('address').value.trim()
  el('address').disabled=connect.disabled=true
  const fail=()=>{say('Sign-in interrupted. Allow popups and retry.');connect.disabled=el('address').disabled=false}
  try{
    google.accounts.oauth2.initTokenClient({
      client_id:'807959856347-ankivdi6ql1du0o18u4vtpe137nom5h7.apps.googleusercontent.com',
      scope:scopes.join(' '),include_granted_scopes:false,error_callback:fail,
      async callback(response){
        try{
          session=await verify(response,expected)
          el('identity').textContent='Verified '+session.email
          el('login').hidden=false
          el('signin').hidden=true
          el('role').onchange()
          say('Choose this device’s role below.')
        }catch(e){say(e.message+' Disconnect and retry.')}
      }
    }).requestAccessToken({prompt:'select_account'})
  }catch{fail()}
}
el('begin').onclick=async()=>{
  el('options').disabled=true
  el('disconnect').disabled=true
  try{await start()}catch(e){say(e.message+' Keep the code for recovery.')}
  finally{el('options').disabled=false;el('disconnect').disabled=false}
}
if(matchMedia('(max-width: 680px)').matches)el('role').value='phone'
