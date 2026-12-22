import {execFileSync} from "node:child_process";
import {writeFileSync,mkdirSync} from "node:fs";
import {join} from "node:path";
import {build} from "./build.mjs";
import assert from "node:assert/strict";

const out=process.argv[2];
mkdirSync(out,{recursive:true});
const old=execFileSync("git",["show","722e1bf:candidate/mobile/index.html"],{encoding:"utf8"});
const markup=old.slice(old.indexOf("<main>"),old.indexOf("<script type="));
assert(markup.includes("FOUNDATION 03E")&&!markup.includes("<script"));
const legacy=`
document.title="Home · Aida";
document.head.querySelectorAll("style").forEach(s=>s.remove());
const style=document.createElement("link");
style.rel="stylesheet";style.href="./style.css?v=03e";document.head.append(style);
document.body.innerHTML=${JSON.stringify(markup)};
await import("./app.mjs?v=03e");
`;
writeFileSync(join(out,"foundation.mjs"),legacy);
let html=build("browser",true);
function region(a,b,replacement){
  const start=html.indexOf(a),end=html.indexOf(b,start+1);
  assert(start>=0&&end>start,a);
  html=html.slice(0,start)+replacement+html.slice(end);
}
region('function actor05(id){','function route05(',`
function actor05(id){
  check(["aida","devtests"].includes(id),"Invalid profile.");
  if(id==="aida")return {id,name:"Aida",identity:voice};
  const profile=JSON.parse(localStorage.getItem("ac37e2.prefs")||"{}");
  const name=profile.name||"DevTests";
  return {id,name,identity:["You are "+name+", a friendly precise project collaborator. Keep this workspace separate. No invented memories or actions.",profile.role||"",...principles].join(" ")};
}
`);
region("    else if(sheet.naturalWidth)", "  function show(happy",`
    else{c.fillStyle="#d4ecee";c.font="82px Georgia";c.fillText("DT",112,235)}
  }
`);
region('        if(current.id==="felicity")sheet.src=',"      });",`
        if(current.id==="aida")await blue.decode().catch(()=>{});
        if(panel.disabled)scene=assembleScene();
`);
region('    const limit=await fetch("/reserve"', '    put("cost"',`
    check(location.origin===oauthConfig.google.javascriptOrigin&&navigator.locks,"Use the registered site in a supported browser.");
    const reserved=await navigator.locks.request("mvp-05",()=>{
      const name="mvp-05-reserved";
      const n=Number(localStorage.getItem(name)||"0");
      check(Number.isSafeInteger(n)&&n>=0&&n<20,"Phone allowance exhausted.");
      localStorage.setItem(name,String(n+1));
      return (n+1)*.025;
    });
`);
region('  check(["awake05-aida-demo"', '  const db=new Promise',`
  const mapping=new Map([["awake05-aida-demo","r48b1f"],["awake05-aida-live","b173ea"],["awake05-devtests-demo","f529cc"],["awake05-devtests-live","ac37e2"]]);
  check(mapping.has(namespace),"Unknown local store.");
  namespace=mapping.get(namespace);
`);
html=html.replace('const sheet=new Image(),blue=', 'const blue=')
 .replaceAll('felicity','devtests').replace(/\bcat\b/g,"badge")
 .replace("Hello, Francisco. Shall we audit your alibi?","Hello! Ready to test?")
 .replace("Felicity","DevTests")

 .replace('<select id="routeMode"', '<section id="prefs" hidden><input id="nick" maxlength="32" autocomplete="off" placeholder="Device-only label (optional)"><textarea id="roleText" style="width:100%" maxlength="480" autocomplete="off" placeholder="Optional role for the provider. No secrets."></textarea></section><select id="routeMode"')
 .replace('let first="",verified=false,covered=false;', 'let first="",verified=false,covered=false;function preferences(){const values=JSON.parse(localStorage.getItem("ac37e2.prefs")||"{}");$("prefs").hidden=false;$("nick").value=values.name||"";$("roleText").value=values.role||"";}')
 .replace('if(localStorage.getItem(pref))put("setup"', 'if(!localStorage.getItem(pref))preferences();else put("setup"')
 .replace('put("problem",verified?', 'if(verified)preferences();put("problem",verified?')
 .replace('first="";localStorage.setItem(pref,','first="";localStorage.setItem("ac37e2.prefs",JSON.stringify({name:$("nick").value.trim(),role:$("roleText").value.trim()}));localStorage.setItem(pref,')
 .replace("style-src 'unsafe-inline'","style-src 'self' 'unsafe-inline' https://accounts.google.com")
 .replace('https://www.googleapis.com https://accounts.google.com','https://www.googleapis.com https://openidconnect.googleapis.com https://accounts.google.com')
 .replaceAll("MVP reserved","Phone reserved").replaceAll(' / $2',' / $0.50')
 .replace('$2 shared MVP ceiling. Only use fictional data.','20 calls max in this browser. Use one phone profile and fictional data only.')
 .replace("script-src 'unsafe-inline'","script-src 'self' 'unsafe-inline'")

 .replace('<meta charset="utf-8">','<meta charset="utf-8"><meta name="referrer" content="no-referrer">')
 .replace('<script type="module">',`<script type="module">
const params=new URLSearchParams(location.search);
if(params.has("foundation")||/^03[a-e]$/i.test(params.get("v")||"")){
  await import("./foundation.mjs");
}else{
`)
 .replace("</script></html>","\n}</script></html>");
assert(!/felicity|rias anime|papercraft|alibi|cat-eared|accountant|auditor|\/portrait|\/reserve|\b[A-Z]:[\\/]|sk-[a-zA-Z0-9_-]{15,}/i.test(html.replaceAll(/data:image\/png;base64,[a-z0-9+/=]+/gi,"")));
assert(html.includes("await import")&&html.includes("mvp-05-reserved"));
writeFileSync(join(out,"index.html"),html);
