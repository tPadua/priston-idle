import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

// A separate runnable snapshot lets gameplay be checked while the shared visual files are being authored.
// Never edits/removes a source file or replaces an existing snapshot.
const source = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const parent = path.dirname(source);
const target = path.join(parent, `idle-web-logic-playtest-${Date.now()}`);
if (path.dirname(target) !== parent || !path.basename(target).startsWith('idle-web-logic-playtest-')) throw new Error('Invalid snapshot destination');
if (fs.existsSync(target)) throw new Error('Snapshot already exists');
fs.mkdirSync(target);
for (const directory of ['app','components','lib','types','experimental']) {
  if (fs.existsSync(path.join(source,directory))) fs.cpSync(path.join(source,directory),path.join(target,directory),{recursive:true,errorOnExist:true,force:false});
}
for (const file of ['package.json','tsconfig.json','next-env.d.ts','next.config.ts']) fs.copyFileSync(path.join(source,file),path.join(target,file));
for (const directory of ['node_modules','game-data','generated-assets','public','.local-data','.pweb-stage-assets']) {
  fs.symlinkSync(path.join(source,directory),path.join(target,directory),'junction');
}
const view = path.join(target,'components/PlayableV01.tsx');
let code = fs.readFileSync(view,'utf8');
const pendingWorldMap = !fs.existsSync(path.join(source,'components/WorldMap.tsx'));
if (pendingWorldMap) {
  code=code.replace(/^import \{WorldMap\} from '\.\/WorldMap';\r?\n/m,'').replace('<WorldMap sessionRef={sessionRef} onTravel={onStageChange} />','');
  fs.writeFileSync(view,code);
}
const manifest={source,target,pendingVisualIntegrationOmittedInSnapshot:pendingWorldMap,sharedData:['public','game-data','.local-data'],port:3014};
fs.writeFileSync(path.join(target,'LOGIC-PLAYTEST-SNAPSHOT.json'),JSON.stringify(manifest,null,2)+'\n');
fs.writeFileSync(path.join(source,'../docs/gameplay/segunda-etapa-snapshot.json'),JSON.stringify(manifest,null,2)+'\n');
console.log(JSON.stringify(manifest,null,2));
