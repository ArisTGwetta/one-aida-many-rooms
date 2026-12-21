import {readFileSync,writeFileSync,mkdirSync,copyFileSync} from "node:fs";
import {join} from "node:path";
const out=process.argv[2];
mkdirSync(out,{recursive:true});
const here=name=>new URL(name,import.meta.url);
const read=name=>readFileSync(here(name),"utf8");
const put=(name,text)=>writeFileSync(join(out,name),text);
put("route-check.html",read("route.template.html").replace("/*ASSEMBLE*/",()=>read("assemble.mjs").replace("export function","function")));
for(const name of ["mind","store","mobile-scope","community"])put(name+".mjs",read("../"+name+".mjs").replaceAll('./mind.mjs"','./mind.mjs?v=03d"'));
for(const name of ["app.mjs","pending.mjs","returning.mjs","cloud.mjs","identity.mjs","index.html","style.css"])
 put(name,read(name).replaceAll('mind.mjs"','mind.mjs?v=03d"').replaceAll('from "../','from "./'));
function section(file,a,b){
 const s=read("../../"+file),i=s.indexOf(a),j=b?s.indexOf(b,i):s.length;
 if(i<0||j<=i)throw Error("Check skill boundary in "+file);
 return s.slice(i,j);
}
put("skills.mjs",section("skill-registry.mjs","export function skillDescriptor")+"\n"+
 section("snail-mini.mjs","const maxCompressed","const privateArtifact")+"\n"+
 section("uncle-chatt.mjs","const take =","const consultationContract")+"\n"+
 section("visual-preparation.mjs","export const maxImageBytes")+"\n"+
 section("glasses.mjs","export function createGlassesState","export function setupGlasses"));
