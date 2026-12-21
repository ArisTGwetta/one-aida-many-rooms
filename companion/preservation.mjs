import {execFileSync} from "node:child_process";
import {fileURLToPath} from "node:url";

const baseline = "2f00d1811f932d5d7fb96fa52287ef69791cd9bd";
const cwd = fileURLToPath(new URL("../", import.meta.url));
function git(...args) {
  return execFileSync("git", args, {cwd,encoding:"utf8",maxBuffer:32*1024*1024});
}
git("merge-base","--is-ancestor",baseline,"HEAD");
const proof = /(?:^|\/)(?:tests?\/|[^/]*\.(?:test|spec)\.|verify[.-]|awake-v1\.md$|AGENTS\.md$|MODULES\.md$|CONTRACT\.md$|memory-contract-v1\.md$|aida-target\.md$)/i;
const flags = new Set();
for (const mode of [[],["--cached"]]) {
  const fields = git("diff", ...mode,"--no-renames","--name-status","-z",baseline,"--").split("\0");
  for(let i=0;i+1<fields.length;i+=2){
    const status=fields[i], path=fields[i+1];
    if(status!=="A" && (status!=="M" || proof.test(path)))
      flags.add(status+" "+JSON.stringify(path));
  }
}
console.log("Awake baseline",baseline,"· staged and working tree review");
for(const entry of flags)console.log(entry);
console.log("Review flagged changes against the ledger. Run behavior checks separately.");
if(flags.size) process.exitCode=1;
