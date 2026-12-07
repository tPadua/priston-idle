import fs from 'node:fs';
const p='tools/asset-research/output/pweb-monster-contract/pweb-live-bundle.js';const s=fs.readFileSync(p,'utf8');
for(const term of process.argv.slice(2)){let from=0,n=0;while((from=s.indexOf(term,from))>=0&&n<5){console.log(`\n--- ${term} @${from} ---\n${s.slice(Math.max(0,from-650),Math.min(s.length,from+1500))}`);from+=term.length;n++;}}
