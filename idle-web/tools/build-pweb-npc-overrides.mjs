import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';
const app=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..'),root=path.dirname(app);
const snapshot=path.join(root,'docs/gameplay/pweb-live-20261106');
const mapBytes=fs.readFileSync(path.join(snapshot,'map-npcs.json')),wikiBytes=fs.readFileSync(path.join(snapshot,'wiki.json'));
const map=JSON.parse(mapBytes).stages.ricarten,wiki=JSON.parse(wikiBytes).wiki.npcs;
const originals=JSON.parse(fs.readFileSync(path.join(app,'game-data/npc-placements.json'))).stages.ricarten;
// Explicit bindings, reviewed by identity and model in PWeb's wiki, not fuzzy name matching.
const bindings={0:21211,1:21156,2:21212,3:21214,4:21210,5:21157,6:21158,7:21002,8:21213,12:21159,13:21265,15:21161,16:21246,17:21016,18:21244,19:21160,24:21248};
const rows=[...originals.placed,...originals.unmatched].map(original=>{
  const index=Number(original.source.split('#')[1]),id=bindings[index],live=map.find(n=>n.id===id),details=wiki.find(n=>n.id===id&&n.map===3);
  if(!live||!details?.model||live.x!==details.x||live.z!==details.z)throw new Error(`Missing/conflicting PWeb NPC ${id}`);
  return {originalSource:original.source,legacyNpcId:original.npcId,pwebNpcId:id,name:live.name,x:live.x,z:-live.z,model:details.model,
    yaw:original.yaw,orientationSource:'Original SPC; PWeb API does not publish heading',services:details.services??[],
    classification:'PWEB_PUBLIC_API_PLACEMENT_AND_MODEL'};
});
const hash=bytes=>crypto.createHash('sha256').update(bytes).digest('hex');
const output={schema:'PWEB_RICARTEN_NPC_OVERRIDES_V1',sources:[{url:'https://pweb.world/api/map-npcs',sha256:hash(mapBytes)},{url:'https://pweb.world/api/wiki',sha256:hash(wikiBytes)}],
  convention:'world x = API x; world z = -API z; backend npcId remains legacy until services are mapped',rows,
  unmapped:map.filter(n=>!rows.some(r=>r.pwebNpcId===n.id)).map(n=>({id:n.id,name:n.name,model:wiki.find(w=>w.id===n.id)?.model??null,reason:'Not instantiated by this 17-body migration'}))};
fs.writeFileSync(path.join(app,'game-data/pweb-npc-overrides.json'),JSON.stringify(output,null,2)+'\n');
const placements=map.map(live=>{
  const details=wiki.find(n=>n.id===live.id&&n.map===3),legacy=rows.find(n=>n.pwebNpcId===live.id);
  if(!details?.model)throw new Error(`PWeb model absent for ${live.id}`);
  return {publicId:live.id,legacyNpcId:legacy?.legacyNpcId??null,name:live.name,x:live.x,z:-live.z,
    model:details.model.replaceAll('\\','/').toLowerCase(),kind:live.kind??null,services:details.services??[],
    yaw:legacy?.yaw??null,orientationSource:legacy?.orientationSource??'UNKNOWN_NOT_PUBLISHED',
    originalSource:legacy?.originalSource??null,classification:'PWEB_PUBLIC_API_PLACEMENT_AND_MODEL'};
});
fs.writeFileSync(path.join(app,'game-data/pweb-npc-placements.json'),JSON.stringify({schema:'PWEB_NPC_PLACEMENTS_V1',stage:'ricarten',sources:output.sources,rows:placements},null,2)+'\n');
console.log(JSON.stringify({mapped:rows.length,unmapped:output.unmapped.length}));
