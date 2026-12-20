import {readFileSync,writeFileSync} from "node:fs";
const read=name=>readFileSync(new URL(name,import.meta.url),"utf8");
const source=["community.mjs","worktable.mjs"].map(name=>read(name).replace(/^export /gm,"")).join("\n");
writeFileSync(process.argv[2],read("community.template.html").replace("/*INCLUDE*/",()=>source),{flag:"wx"});
