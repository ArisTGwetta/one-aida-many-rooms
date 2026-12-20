import {readFileSync,writeFileSync} from "node:fs";
import {gzipSync} from "node:zlib";
const read=name=>readFileSync(new URL(name,import.meta.url),"utf8");
function section(name,from,to){
  const text=read(name), start=text.indexOf(from), end=to?text.indexOf(to,start):text.length;
  if(start<0||end<=start)throw Error("Review source boundary: "+name);
  return text.slice(start,end).replace(/^export /gm,"");
}
// Build offline from owned browser functions. Exclude Drive identifiers and hosted transports.
const source=[
 section("mind.mjs","// A room"),
 section("store.mjs","const equal","// Separate v2"),
 section("mobile-scope.mjs","export function rehearsalStore","// Test-only partition").trimEnd(),
 section("provider.mjs","export async function rehearsal"),
 section("../skill-registry.mjs","export function skillDescriptor"),
 "const snailMiniBinding=(()=>{"+section("../snail-mini.mjs","const maxCompressed","const privateArtifact")+";return snailMiniBinding})();",
 section("../uncle-chatt.mjs","const take =","const consultationContract"),
 section("../visual-preparation.mjs","export const maxImageBytes"),
 section("../glasses.mjs","export function createGlassesState","export function setupGlasses")
].join("\n");
const pack=(title,path)=>gzipSync(JSON.stringify({version:1,sourceManifestDigest:"a".repeat(64),
 rows:[["snail-1",title,"pdf",["catalog",path],["atlas"]]]})).toString("base64");
const samples={aida:pack("Garden plan","Studio / Spring / Garden.pdf"),felicity:pack("Piano collection","Music / Duets.pdf")};
writeFileSync(process.argv[2],read("mobile.template.html").replace("/*SOURCE*/",()=>source+"\nconst samples="+JSON.stringify(samples)+";"),{flag:"wx"});
