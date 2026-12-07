import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const appRoot=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const snapshotPath=path.resolve(appRoot,'../../PWEB_LIVE/2026-11-06/files/pweb.world/api/wiki.json');
const outputPath=path.join(appRoot,'game-data/pweb-monster-combat-traits.json');
const bytes=fs.readFileSync(snapshotPath);
const wiki=JSON.parse(bytes.toString('utf8')).wiki.monsters;
assert.ok(Array.isArray(wiki),'PWeb wiki snapshot has no monster list');

const monsters={};
for(const row of wiki){
  if(typeof row?.id!=='string'||typeof row.undead!=='boolean'||!row.resist||typeof row.resist!=='object')continue;
  const resist=Object.fromEntries(Object.entries(row.resist).filter(([,value])=>Number.isFinite(value)));
  monsters[row.id]={name:row.name,maps:row.maps,undead:row.undead,resist};
}
assert.ok(Object.keys(monsters).length>0,'PWeb combat traits are empty');
const output={
  schema:'PWEB_PUBLIC_MONSTER_COMBAT_TRAITS_V1',
  source:'PWEB public wiki snapshot; exact undead and resist fields, keyed by PWeb monster ID',
  snapshot:'PWEB_LIVE/2026-11-06/files/pweb.world/api/wiki.json',
  snapshotSha256:crypto.createHash('sha256').update(bytes).digest('hex'),
  monsters,
};
fs.writeFileSync(outputPath,`${JSON.stringify(output,null,2)}\n`,'utf8');
console.log(JSON.stringify({monsters:Object.keys(monsters).length,undead:Object.values(monsters).filter(row=>row.undead).length,output:path.relative(appRoot,outputPath)}));
