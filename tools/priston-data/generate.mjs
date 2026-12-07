import fs from 'node:fs';import path from 'node:path';import {execFileSync} from 'node:child_process';
import {root,out,hash,classes,monsters,maps,assetLab,validate} from './core.mjs';
import {items as importItems} from './items.mjs';import {spawns as importSpawns} from './spawns.mjs';import {drops as importDrops} from './drops.mjs';import {auditAssets} from './resolve-assets.mjs';
const itemImport=importItems();const data={classes:classes(),monsters:monsters(),maps:maps(),items:itemImport.records};
const spawnImport=importSpawns(data.monsters,data.maps),dropImport=importDrops(data.items,data.monsters);
const spawns=spawnImport.records,drops=dropImport.records;
for(const map of data.maps)map.monsters=[...new Set(spawns.filter(s=>s.mapId===map.id&&s.monsterId).map(s=>s.monsterId))];
for(const monster of data.monsters)monster.maps=[...new Set(spawns.filter(s=>s.monsterId===monster.id).map(s=>s.mapId))];
const messages=validate(data);const errors=messages.filter(x=>x.severity==='ERROR');if(errors.length){console.error(errors.slice(0,20));process.exit(1)}
const assets=assetLab(data.monsters,data.classes,data.maps,data.items),audit=auditAssets(data);
const dir=path.join(out,'game-data');fs.mkdirSync(dir,{recursive:true});const files=[];
for(const [kind,records] of Object.entries({...data,spawns,drops,assets})){const p=`${kind}.json`,body=JSON.stringify(records,null,2)+'\n';fs.writeFileSync(path.join(dir,p),body);files.push({path:p,recordCount:records.length,sha256:hash(body)})}
const sourceWarningCount=audit.records.filter(x=>x.ownerType!=='items'&&(x.classification==='EXTENSION_VARIANT'||x.status==='MISSING')).length;
const report={sourceWarningCount,counts:audit.counts,records:audit.records.filter(x=>x.classification!=='EXACT'),itemImportIssues:itemImport.issues,spawnIssues:spawnImport.issues,dropIssues:dropImport.issues};const reportBody=JSON.stringify(report,null,2)+'\n';fs.writeFileSync(path.join(dir,'asset-resolution-report.json'),reportBody);files.push({path:'asset-resolution-report.json',recordCount:report.records.length,sha256:hash(reportBody)});
let commit=null;try{commit=execFileSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8'}).trim()}catch{}
const manifest={pipelineVersion:'2.0.0',sourceGitCommit:commit,generatedAt:new Date().toISOString(),classCount:data.classes.length,monsterCount:data.monsters.length,mapCount:data.maps.length,itemCount:data.items.length,spawnCount:spawns.length,dropRelationCount:drops.length,assetResolution:audit.counts,files};fs.writeFileSync(path.join(dir,'manifest.json'),JSON.stringify(manifest,null,2)+'\n');
console.log(JSON.stringify({counts:{classes:data.classes.length,monsters:data.monsters.length,maps:data.maps.length,items:data.items.length,spawns:spawns.length,linkedSpawns:spawns.filter(x=>x.monsterId).length,drops:drops.length},assetResolution:audit.counts,warnings:messages.filter(x=>x.severity==='WARNING').length},null,2));
