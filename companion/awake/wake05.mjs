function companion05(){
  let current=actor05("aida"),credential="",mode="demo",opened=0,estimated=0;
  const gate=$("gate"),panel=$("login"),canvas=$("scene"),ctx=canvas.getContext("2d");
  const sheet=new Image(),blue=new Image();
  blue.src=faces.hello;
  function portrait(c,happy=false){
    c.clearRect(0,0,360,432);
    if(current.id==="aida")c.drawImage(blue,18,0,324,432);
    else if(sheet.naturalWidth){
      const x=sheet.naturalWidth/1536,y=sheet.naturalHeight/1024;
      c.drawImage(sheet,(happy?1388:1239)*x,196*y,126*x,211*y,51,0,258,432);
    }else{c.fillStyle="#fff";c.font="100px Georgia";c.fillText("F",145,240)}
  }
  function show(happy=false){
    const cat=current.id==="felicity";
    $("face").alt=current.name;$("face").hidden=cat;$("cat").hidden=!cat;
    if(cat)portrait($("cat").getContext("2d"),happy);
  }
  function assembleScene(){
    const image=document.createElement("canvas");image.width=360;image.height=432;
    portrait(image.getContext("2d"));
    const cells=Array.from({length:1080},(_,i)=>({x:i%30*12,y:Math.floor(i/30)*12,delay:Math.random()*.66}));
    const start=performance.now(),reduce=matchMedia("(prefers-reduced-motion: reduce)").matches;
    let done=false,stop=false;
    const wait=new Promise(resolve=>{
      function frame(now){
        if(stop)return resolve();
        const t=reduce?1:Math.min(1,(now-start)/4800);
        ctx.clearRect(0,0,360,432);
        for(const {x,y,delay} of cells){
          const f=Math.min(1,Math.max(0,(t-delay)/.33));
          ctx.globalAlpha=f*(done?1:.76+.18*Math.sin(now/500));
          ctx.drawImage(image,x,y,12,12,x,y,12,12);
        }
        ctx.globalAlpha=1;
        if(t===1&&done)resolve();else requestAnimationFrame(frame);
      }
      requestAnimationFrame(frame);
    });
    return {finish(){done=true;return wait},cancel(){stop=true}};
  }
  const pref="awake05.shortcut",setup=location.hash==="#setup";
  const main=document.querySelector("main");
  main.inert=true;main.hidden=true;
  let first="",verified=false,covered=false;
  addEventListener("hashchange",()=>{if(location.hash==="#setup"&&gate.hidden&&!covered)location.reload()});
  if(setup){
    history.replaceState(null,"",location.pathname);$("setup").hidden=false;$("routeMode").hidden=true;
    put("unlock","Continue");put("explain","Saved in this browser only.");
    if(localStorage.getItem(pref))put("setup","Enter your existing shortcut to change it.");
  }
  async function configure(){
    const input=$("digits").value;$("digits").value="";
    if(!/^\d{6}$/.test(input)){put("problem","Use six digits.");return}
    const stored=localStorage.getItem(pref);
    if(stored&&!verified){
      panel.disabled=true;
      try{
        const record=JSON.parse(stored);
        verified=await verifyShortcut(input,record)===record.verifier;
        put("problem",verified?"Enter a new six-digit shortcut.":"Check your entry.");
      }finally{panel.disabled=false}
      return;
    }
    if(!first){first=input;put("problem","Repeat the six digits.");return}
    if(first!==input){first="";put("problem","Mismatch. Start again.");return}
    panel.disabled=true;
    const salt=crypto.randomUUID();
    verifyShortcut(input,{salt}).then(verifier=>{
      first="";localStorage.setItem(pref,JSON.stringify({salt,verifier}));location.reload();
    }).catch(()=>{first="";panel.disabled=false;put("problem","Local setup failed.")});
  }
  const googleOK=location.origin===oauthConfig.google.javascriptOrigin;
  $("routeMode").querySelector('[value="google"]').disabled=!googleOK;
  $("routeMode").onchange=()=>{
    mode=$("routeMode").value;$("digits").value="";$("fragments").value="";
    $("credentials").hidden=mode==="demo";$("fragments").hidden=mode!=="file";
    put("explain",mode==="demo"?"Local browser memory · Rehearsal PIN optional":googleOK?"Google reads the private fragment file only.":"Google sign-in requires the registered Pages origin.");
  };
  for(const digit of "123456789C0⌫"){
    const b=document.createElement("button");b.textContent=digit;
    b.onclick=()=>{const f=$("digits");f.value=digit==="C"?"":digit==="⌫"?f.value.slice(0,-1):(f.value+digit).slice(0,16)};
    $("keys").append(b);
  }
  $("digits").onkeydown=e=>{if(e.key==="Enter")$("unlock").click()};
  if(googleOK){
    const script=document.createElement("script");script.src="https://accounts.google.com/gsi/client";document.head.append(script);
  }
  async function unlock(code,file,access){
    if(mode==="demo")return "";
    if(mode==="file"){
      check(file&&file.size<=65536,"Choose the fragment file.");
      return assemble(JSON.parse(await file.text()),code);
    }
    const config=validateConfig(oauthConfig,location.origin);
    const token=await access;
    const folder=config.drive.initialMemoryFolderId;
    const result=await fetch("https://www.googleapis.com/drive/v3/files/"+folder+"?fields=id,name,mimeType,trashed",{headers:{Authorization:"Bearer "+token},cache:"no-store",redirect:"error"});
    const f=await result.json();
    check(result.ok&&f.id===folder&&f.name===config.drive.initialMemoryFolderName&&f.mimeType==="application/vnd.google-apps.folder"&&f.trashed===false,"Wrong folder.");
    return loadOpenAIKey(folder,code,token);
  }
  async function generate(request,sent){
    const [system,user]=request.messages;
    const body=JSON.stringify({model:"gpt-6-luna",service_tier:"default",store:false,max_output_tokens:600,
      instructions:system.content,input:user.content,reasoning:{effort:"none"},
      text:{format:{type:"json_schema",name:"awake",strict:true,schema:request.format}}});
    check(credential && new TextEncoder().encode(body).length<=19000,"Request too large or session locked.");
    const limit=await fetch("/reserve",{method:"POST",headers:{"X-Awake":labKey},redirect:"error"});
    check(limit.ok,"Budget exhausted or unavailable.");
    const {reserved}=await limit.json();
    put("cost","MVP reserved $"+reserved.toFixed(3)+" / $2");
    sent.push(JSON.parse(body));
    const r=await fetch("https://api.openai.com/v1/responses",{method:"POST",body,headers:{
      Authorization:"Bearer "+credential,"Content-Type":"application/json"},credentials:"omit",redirect:"error",signal:AbortSignal.timeout(90000)});
    check(r.ok,"OpenAI did not complete the request.");
    const result=await r.json();
    check(result.status==="completed"&&result.usage,"Incomplete reply.");
    estimated+=(result.usage.input_tokens*.1+result.usage.output_tokens*.5)/1e6;
    put("cost","MVP reserved $"+reserved.toFixed(3)+" / $2 · This visit ≈ $"+estimated.toFixed(5));
    return JSON.parse(result.output.find(i=>i.type==="message").content.find(i=>i.type==="output_text").text);
  }
  function wrap(packet){
    packet.identity=current.identity;packet.actor=current.id;
    if(mode!=="demo")packet.unavailable=packet.unavailable.filter(x=>x!=="OpenAI");
    if(mind.state.log.length>opened){delete packet.greeting;delete packet.scriptedReturn}
    return packet;
  }
  async function invoke(kind,data){
    const sent=[];
    const result=await answer04(kind,data,request=>generate(request,sent),current.identity);
    result.trace.forEach((item,i)=>{item.request=sent[i]});
    return result;
  }
  function reset(){
    current=actor05("aida");credential="";estimated=0;store=null;ctx.clearRect(0,0,360,432);put("cost","");
    covered=false;$("routeMode").hidden=false;
    $("digits").value="";$("fragments").value="";$("routeMode").value="demo";$("routeMode").onchange();
    $("face").removeAttribute("src");$("cat").getContext("2d").clearRect(0,0,360,432);
    main.hidden=true;main.inert=true;
    $("face").alt="Aida";$("face").hidden=false;$("cat").hidden=true;
    put("engine","");put("notice","");put("status","");
    gate.hidden=false;panel.hidden=false;panel.disabled=false;canvas.hidden=true;put("progress","");
  }
  $("unlock").onclick=async()=>{
    if(panel.disabled)return;
    if(covered){
      const code=$("digits").value;$("digits").value="";panel.disabled=true;
      try{
        const route=await chooseRoute(code,true,JSON.parse(localStorage.getItem(pref)));
        if(route.actor.id!==current.id)throw Error();
        covered=false;main.hidden=false;main.inert=false;gate.hidden=true;
        $("routeMode").hidden=false;put("problem","");
      }catch{put("problem","Check your entry.")}finally{panel.disabled=false}
      return;
    }
    if(setup)return configure();
    panel.disabled=true;put("problem","");put("progress","Opening…");
    let scene;
    try{
      const digits=$("digits").value;
      const file=$("fragments").files[0];$("fragments").value="";$("digits").value="";
      const access=mode==="google"?authorize(window.google.accounts.oauth2,validateConfig(oauthConfig,location.origin).google):null;
      const selected=chooseRoute(digits,mode==="demo",JSON.parse(localStorage.getItem(pref)));
      const auth=Promise.all([selected,access]).then(([r,token])=>unlock(r.code,file,token));
      const prepare=selected.then(async route=>{
        current=route.actor;
        if(current.id==="felicity")sheet.src="/portrait";
        await (current.id==="aida"?blue:sheet).decode().catch(()=>{});
        if(panel.disabled)scene=assembleScene();
      });
      panel.hidden=true;canvas.hidden=false;
      const [secret]=await Promise.all([auth,prepare]);
      credential=secret;
      store=localStore("awake05-"+current.id+"-"+(mode==="demo"?"demo":"live"));
      put("progress","Opening "+current.name+"’s Home…");
      await enter(everyday);
      if(credential){
        put("progress","Waiting for "+current.name+"…");
        const packet=currentPacket();delete packet.greeting;
        const result=await invoke("chat",{...packet,message:"Give a brief warm greeting for this time of day: "+new Date().toLocaleTimeString()+". No tool calls. Do not imply unseen work."});
        check(result.proposal.op==="none"&&okText(result.proposal.reply,500),"Greeting unavailable");
        greeting=result.proposal.reply;put("hello",greeting);draw();
      }
      await scene.finish();main.hidden=false;main.inert=false;gate.hidden=true;panel.disabled=false;$("log").scrollTop=$("log").scrollHeight;
    }catch(e){
      scene?.cancel();clearRoom();reset();
      put("problem","Could not wake. Check the file, route, budget and connection. No automatic retry.");
    }
  };
  $("lock").onclick=()=>location.reload();
  document.addEventListener("visibilitychange",()=>{
    if(document.hidden&&current.id!=="aida"&&gate.hidden){
      covered=true;
      $("tools").close();$("desk").close();main.hidden=true;main.inert=true;
      $("digits").value="";$("routeMode").hidden=true;$("credentials").hidden=true;
      canvas.hidden=true;panel.hidden=false;gate.hidden=false;put("progress","");put("problem","");
      put("explain","Local browser memory");
    }
  });
  addEventListener("pagehide",()=>{credential=""});
  addEventListener("pageshow",e=>{if(e.persisted)location.reload()});
  return {get actor(){return current},get paid(){return !!credential},show,wrap,invoke,reset,
    begin(){opened=mind.state.log.length},get label(){return mode==="demo"?"Scripted rehearsal":"OpenAI · Fictional data only"}};
}
