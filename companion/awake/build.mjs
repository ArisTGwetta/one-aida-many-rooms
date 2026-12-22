import {readFileSync,writeFileSync} from "node:fs";
const read=(p,enc="utf8")=>readFileSync(new URL(p,import.meta.url),enc);
const source=["../mind","../store","../community","../foundation/returning","core","evolution","app"]
  .map(name=>read(name+".mjs").split(name==="../store"?"export function driveStore":name==="../community"?"export const people=":"/* end bundle */")[0]
    .replace(/^import .*$/gm,"").replace(/^export /gm,"")).join("\n");
const faces=Object.fromEntries(["hello","happy1"].map(n=>[n,"data:image/png;base64,"+read("../../portraits/"+n+".png","base64")]));
writeFileSync(process.argv[2],read("template.html").replace("/*bundle*/",()=>"const faces="+JSON.stringify(faces)+";\n"+source),{flag:"wx"});
