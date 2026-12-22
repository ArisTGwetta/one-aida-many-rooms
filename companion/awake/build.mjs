import {pathToFileURL} from "node:url";
import {readFileSync,writeFileSync} from "node:fs";
const read=(p,enc="utf8")=>readFileSync(new URL(p,import.meta.url),enc);
export function build(key="",modern=false){
let source=["../mind","../store","../community","../foundation/returning","core","evolution","connected","app"]
  .map(name=>read(name+".mjs").split(name==="../store"?"export function driveStore":name==="../community"?"export const people=":"/* end bundle */")[0]
    .replace(/^import .*$/gm,"").replace(/^export /gm,"")).join("\n");
const faces=Object.fromEntries(["hello","happy1"].map(n=>[n,"data:image/png;base64,"+read("../../portraits/"+n+".png","base64")]));
let html=read("template.html");
if(key)html=html.replace("default-src 'none';","default-src 'none'; connect-src 'self';")
 .replaceAll("Awake 03","Awake 04").replace("Scripted replies","Phi-4 on Sparks")
 .replace("Preview only. No model is connected.","Preview only. See the exact requests below.")
 .replace("Quoted lines are excerpts, not verified facts.","Model proposals may contain mistakes.")
 .replace("</nav>","</nav><p id=incoming></p><details><summary>Send a handoff &amp; switch</summary><small>Only the note is copied. It will be visible to Phi-4 in the destination room.</small><form id=transfer><input id=note maxlength=300 required aria-label=Note><button id=transferTo type=submit></button></form></details>")
 .replace("</dialog>","<details><summary>Last model requests &amp; receipts</summary><b>Last saved review and calculation</b><pre id=accepted></pre><b>Recent calls this visit</b><pre id=trace></pre></details></dialog>");
if(modern){
  const strip=text=>text.replace(/^import .*$/gm,"").replace(/^export /gm,"");
  const memory=read("../../memory.mjs").split("export function createRecord")[0];
  const credential=read("../../browser-credentials.mjs").split("// Read the existing provider-neutral")[0];
  const {google,drive}=JSON.parse(read("../../oauth.config.json"));
  source=[
    "const oauthConfig="+JSON.stringify({google,drive}),
    "const {authorize,validateConfig}=(()=>{"+strip(memory)+";return {authorize,validateConfig}})()",
    "const loadOpenAIKey=(()=>{"+strip(credential)+";return loadOpenAIKey})()",
    strip(read("../foundation/assemble.mjs")),strip(read("identity05.mjs")),
    strip(read("../provider.mjs").split("export const contract=")[0]),
    "async function localAnswer"+read("../sparks.mjs").split("export async function localAnswer")[1],
    strip(read("answer04.mjs")),strip(read("wake05.mjs")),source
  ].join(";\n");
  html=html.replace("connect-src 'self'","connect-src 'self' https://api.openai.com https://www.googleapis.com https://accounts.google.com; frame-src https://accounts.google.com")
    .replace("img-src data:","img-src 'self' data:").replace("script-src 'unsafe-inline'","script-src 'unsafe-inline' https://accounts.google.com")
    .replaceAll("Awake 04","Awake 05").replace("<main>",read("gate05.html")+"<main>")
    .replace('<div id="sky">','<div id="sky"><canvas width="360" height="432" id="cat" hidden></canvas>')
    .replace('<button id="openDesk">','<button id="lock">Lock</button><button id="openDesk">')
    .replace("Phi-4 on Sparks",'<span id="engine"></span>').replace("Phi-4 in","the selected provider in")
    .replace('<small id="status">','<div id="cost"></div><small id="status">');
}
return html.replace("/*bundle*/",()=>"const modern="+modern+";const labKey="+JSON.stringify(key)+";const faces="+JSON.stringify(faces)+";\n"+source);
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)
  writeFileSync(process.argv[2],build(),{flag:"wx"});
