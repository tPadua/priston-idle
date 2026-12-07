import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import {fileURLToPath} from 'node:url';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const out=path.join(root,'tools/asset-research/output/runtime-v2-stage/map19');
const generated=path.join(root,'idle-web/generated-assets/game/stages/19');
const pweb=path.resolve(root,'../PWEB_MAP19');
const files={
  currentVisual:[path.join(generated,'stage.glb'),path.join(generated,'metadata.json')],
  currentGround:[path.join(root,'idle-web/game-data/map19-terrain.json')],
  pwebVisual:[path.join(pweb,'forever-fall-02.mesh.bin'),path.join(pweb,'forever-fall-02.mesh.json')],
  pwebCollision:[path.join(pweb,'forever-fall-02.collide.bin')],
  v2Visual:[path.join(out,'forever-fall-02.stage.bin'),path.join(out,'forever-fall-02.stage.json')],
  v2Ground:[path.join(out,'forever-fall-02.ground.bin'),path.join(out,'forever-fall-02.ground.json')],
};
const stats=Object.fromEntries(Object.entries(files).map(([key,paths])=>{const rows=paths.map(file=>{const bytes=fs.readFileSync(file);return {path:path.relative(root,file).replaceAll('\\','/'),bytes:bytes.length,gzipBytes:zlib.gzipSync(bytes,{level:6}).length,brotliBytes:zlib.brotliCompressSync(bytes,{params:{[zlib.constants.BROTLI_PARAM_QUALITY]:4}}).length}});return [key,{files:rows,bytes:rows.reduce((n,x)=>n+x.bytes,0),gzipBytes:rows.reduce((n,x)=>n+x.gzipBytes,0),brotliBytes:rows.reduce((n,x)=>n+x.brotliBytes,0)}]}));
const report={schemaVersion:1,method:'File byte counts; gzip level 6 and Brotli quality 4 compressed per file before summing (HTTP content encoding representative, not on-disk package archive).',stats,totals:{currentRuntime:stats.currentVisual.bytes+stats.currentGround.bytes,pwebRuntime:stats.pwebVisual.bytes+stats.pwebCollision.bytes,v2Runtime:stats.v2Visual.bytes+stats.v2Ground.bytes}};
fs.writeFileSync(path.join(out,'MAP19_PACKAGE_SIZE_AUDIT.json'),JSON.stringify(report,null,2));
console.log(JSON.stringify(report,null,2));
