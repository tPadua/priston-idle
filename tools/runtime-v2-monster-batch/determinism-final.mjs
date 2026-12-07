import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {convertOne,loadCatalog} from './export-monsters-v2.mjs';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const out=path.join(root,'tools/asset-research/output/runtime-v2-monster-batch');
const read=n=>JSON.parse(fs.readFileSync(path.join(out,n),'utf8'));
const sourceManifest=read('MONSTER_RUNTIME_V2_MANIFEST.json');
const chosen=read('DETERMINISM_AND_ANIMATION_AUDIT.json').rows;
const map19=read('MAP19_MONSTER_RUNTIME_SELECTION.json').monsters;
const entries=loadCatalog().entries;
function hashes(result){return result?.generatedHashes??null;}
function compare(a,b){return JSON.stringify(a)===JSON.stringify(b);}
const rows=[];
for(const old of chosen){
  const entry=entries.find(e=>e.candidateId===old.id);if(!entry)throw new Error(`Missing catalog entry ${old.id}`);
  const baseline=sourceManifest.monsters.find(m=>m.id===old.id)?.generatedHashes;
  const a=convertOne(entry,{write:false,sampleStep:4,parity:false}),b=convertOne(entry,{write:false,sampleStep:4,parity:false});
  rows.push({id:old.id,name:old.name??entry.displayName,step:4,pass:!!baseline&&compare(hashes(a),hashes(b))&&compare(hashes(a),baseline),baselineMatches:compare(hashes(a),baseline),firstMatchesSecond:compare(hashes(a),hashes(b)),hashes:hashes(a),blockers:a?.blockers??[]});
}
const mapRows=[];
for(const m of map19){const entry=entries.find(e=>e.candidateId===m.id);if(!entry)throw new Error(`Missing Map19 catalog entry ${m.id}`);const a=convertOne(entry,{write:false,sampleStep:4,parity:false}),b=convertOne(entry,{write:false,sampleStep:4,parity:false});const baseline=sourceManifest.monsters.find(x=>x.id===m.id)?.generatedHashes??null;mapRows.push({id:m.id,name:m.name,runtimePreferred:m.runtimePreferred,pass:m.runtimePreferred==='V1'?a.status==='BLOCKED'&&b.status==='BLOCKED'&&JSON.stringify(a.blockers)===JSON.stringify(b.blockers):!!baseline&&compare(hashes(a),hashes(b))&&compare(hashes(a),baseline),firstStatus:a.status,secondStatus:b.status,baselineMatches:baseline?compare(hashes(a),baseline):false,firstMatchesSecond:baseline?compare(hashes(a),hashes(b)):JSON.stringify(a.blockers)===JSON.stringify(b.blockers),hashes:hashes(a),blockers:a.blockers??[]});}
const report={version:1,generatedAt:new Date().toISOString(),variedSampleCount:rows.length,extraRerunsPerMonster:2,step:4,pass:rows.every(r=>r.pass),passCount:rows.filter(r=>r.pass).length,rows,map19Count:mapRows.length,map19Pass:mapRows.every(r=>r.pass),map19Rows:mapRows};
fs.writeFileSync(path.join(out,'DETERMINISM_FINAL.json'),JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({sampleCount:rows.length,passCount:report.passCount,pass:report.pass,map19:mapRows.length,map19Pass:report.map19Pass,map19Failures:mapRows.filter(r=>!r.pass)},null,2));
