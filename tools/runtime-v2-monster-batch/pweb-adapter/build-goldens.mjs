import fs from 'node:fs';import path from 'node:path';import {fileURLToPath} from 'node:url';import {buildPwebMonster} from './adapter.mjs';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../../..'),out=path.join(root,'tools/asset-research/output/pweb-monster-contract');
const monsters=[
  ['bin-client-char-monster-bguardian-bguardian',12219,true,{5:1}],
  ['bin-client-char-monster-chimera-kimera-a',7878,false,{}],
  ['bin-client-char-monster-death-knight-death-knight',7404,false,{}],
  ['bin-client-char-monster-firegolem-firegolem',1518,true,{}],
  ['bin-client-char-monster-hellhound-hellhound',5334,false,{}],
  ['bin-client-char-monster-monshadow-monshadow',2517,true,{}],
  ['bin-client-char-monster-wolverin-wolverin-a',3102,true,{}],
];
const rows=monsters.map(([id,expectedVertexCount,highLodOnly,materialAliases])=>buildPwebMonster(id,{sampleEveryFrames:1,expectedVertexCount,highLodOnly,materialAliases}));const report={version:2,generatedAt:new Date().toISOString(),policy:'Isolated experimental adapter: source-validated V2 indexed mesh plus source INX/SMB full-frame palette to observed PWeb expanded model contract. No game runtime or main exporter changes.',models:rows};fs.writeFileSync(path.join(out,'PWEB_ADAPTER_OUTPUTS.json'),JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(rows.map(x=>({id:x.id,status:x.status,format:x.format,geometry:x.geometry,animation:{step:x.animation.stepSourceTicks,bytes:x.animation.bytes,clips:x.animation.clips.length},package:x.package,hashes:x.hashes})),null,2));
