import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const projectRoot=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const outputPath=path.join(projectRoot,'idle-web/game-data/pweb-slab-combat.json');
const sourceUrl='https://pweb.world/api/wiki';
const ids=['dn-monster-187','dn-monster-189','dn-monster-190','dn-monster-191','dn-monster-192','dn-monster-193'];
const response=await fetch(sourceUrl,{headers:{accept:'application/json'}});
if(!response.ok)throw new Error(`PWeb wiki request failed: HTTP ${response.status}`);
const source=await response.json();
if(source?.ok!==true||!Array.isArray(source?.wiki?.monsters))throw new Error('PWeb wiki response shape changed');
const monsters=ids.map(id=>{
  const row=source.wiki.monsters.find(item=>item.id===id);
  if(!row)throw new Error(`PWeb wiki is missing ${id}`);
  if(!row.maps?.includes(44))throw new Error(`${id} is no longer listed on PWeb map 44`);
  if(!Array.isArray(row.attack)||row.attack.length!==2||!row.attack.every(Number.isFinite))throw new Error(`${id} attack range is invalid`);
  for(const field of ['level','hp','defense','absorb','block'])if(!Number.isFinite(row[field]))throw new Error(`${id} ${field} is unavailable`);
  return {id:row.id,name:row.name,level:row.level,hp:row.hp,attack:row.attack,defense:row.defense,absorb:row.absorb,block:row.block,
    undead:row.undead,resist:row.resist,maps:row.maps,model:row.model};
});
const payload={schema:'PWEB_PUBLIC_SLAB_COMBAT_V1',capturedAt:new Date().toISOString(),sourceUrl,sourceHash:crypto.createHash('sha256').update(JSON.stringify(monsters)).digest('hex'),monsters};
fs.writeFileSync(outputPath,JSON.stringify(payload,null,2)+'\n');
console.log(JSON.stringify({outputPath,capturedAt:payload.capturedAt,sourceHash:payload.sourceHash,monsters:monsters.length},null,2));
