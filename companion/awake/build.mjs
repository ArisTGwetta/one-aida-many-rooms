import {pathToFileURL} from "node:url";
import {readFileSync,writeFileSync} from "node:fs";
const read=(p,enc="utf8")=>readFileSync(new URL(p,import.meta.url),enc);
export function build(key=""){
const source=["../mind","../store","../community","../foundation/returning","core","evolution","connected","app"]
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
return html.replace("/*bundle*/",()=>"const labKey="+JSON.stringify(key)+";const faces="+JSON.stringify(faces)+";\n"+source);
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)
  writeFileSync(process.argv[2],build(),{flag:"wx"});
