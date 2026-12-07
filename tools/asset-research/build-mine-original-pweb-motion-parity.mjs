import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {parseMonsterInx} from './parse-monster-inx.mjs';

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const originalRoot = path.join(projectRoot, 'Priston Tale Brasil Reloaded (Beta)', 'char', 'monster');
const mobsRoot = path.join(projectRoot, 'MOBS');
const reportDir = path.join(mobsRoot, 'REPORTS');
const identities = [
  {slug:'sealcrasher', package:'sealcrasher', inx:'SealCrasher/SealCrasher.inx'},
  {slug:'iceworm', package:'iceworm', inx:'IceWorm/iceworm.inx'},
  {slug:'iceserpent', package:'iceserpent', inx:'IceSerpent/iceserpent.inx'},
  {slug:'minebat', package:'minebat', inx:'Minebat/minebat.inx'},
  {slug:'minegolem', package:'minegolem', inx:'Minegolem/Minegolem.inx'},
  {slug:'undeadminer', package:'undeadminer', inx:'UndeadMiner/undeadminer.inx'},
  {slug:'undeadmanager', package:'undeadmanager', inx:'UndeadManager/undeadmanager.inx'},
  {slug:'tarantulika', package:'tarantulika', inx:'Tarantulika/tarantulika.inx'},
];
const sha256 = bytes => crypto.createHash('sha256').update(bytes).digest('hex');
const pwebState = new Map([[0x40,'stand'],[0x50,'walk'],[0x60,'run'],[0x100,'attack'],[0x110,'damage'],[0x120,'dead'],[0x150,'skill']]);
const packages = [];

for (const identity of identities) {
  const inxPath = path.join(originalRoot, identity.inx);
  const inxBytes = await fs.readFile(inxPath);
  const motions = parseMonsterInx(inxPath);
  const modelJsonPath = path.join(mobsRoot, 'RAW', identity.package, `${identity.package}.model.json`);
  const modelBytes = await fs.readFile(modelJsonPath);
  const model = JSON.parse(modelBytes.toString('utf8'));
  const comparisons = [];
  for (const state of ['stand','walk','run','attack','damage','dead','skill']) {
    const sourceMotion = motions.find(motion => pwebState.get(Number.parseInt(motion.id, 16)) === state);
    const clip = model.clips?.[state];
    const pwebExtent = clip && Number.isSafeInteger(clip.samples) && Number.isFinite(clip.step)
      ? (clip.samples - 1) * clip.step
      : null;
    const originalExtent = sourceMotion ? sourceMotion.end - sourceMotion.start : null;
    comparisons.push({
      state,
      originalMotion: sourceMotion ? {id:sourceMotion.id,start:sourceMotion.start,end:sourceMotion.end,extent:originalExtent} : null,
      pwebClip: clip ? {clip:state,samples:clip.samples,step:clip.step,extent:pwebExtent} : null,
      classification: sourceMotion && clip && originalExtent === pwebExtent ? 'EXACT_FRAME_EXTENT' : 'UNRESOLVED',
    });
  }
  packages.push({
    slug:identity.slug,
    package:identity.package,
    originalInx:`Priston Tale Brasil Reloaded (Beta)/char/monster/${identity.inx}`,
    originalInxSha256:sha256(inxBytes),
    pwebModel:`MOBS/RAW/${identity.package}/${identity.package}.model.json`,
    pwebModelJsonSha256:sha256(modelBytes),
    comparisons,
  });
}

const report = {
  schema:'MINA_ORIGINAL_PWEB_MOTION_FRAME_PARITY_V1',
  generatedAt:new Date().toISOString(),
  basis:'Original INX semantic state and frame interval compared with the exact mapped PWeb package clip extent (samples - 1) * step.',
  limitation:'Exact extent correspondence supports an inferred cross-source state mapping; it does not prove equal per-frame poses, playback rate, action timing, or observed PWeb gameplay behavior.',
  packages,
};
await fs.mkdir(reportDir,{recursive:true});
await fs.writeFile(path.join(reportDir,'MINA_ORIGINAL_PWEB_MOTION_FRAME_PARITY_V1.json'),JSON.stringify(report,null,2)+'\n','utf8');
console.log(JSON.stringify({packages:packages.length,exact:packages.flatMap(row=>row.comparisons.filter(item=>item.classification==='EXACT_FRAME_EXTENT').map(item=>`${row.slug}/${item.state}`)),unresolved:packages.flatMap(row=>row.comparisons.filter(item=>item.classification!=='EXACT_FRAME_EXTENT').map(item=>`${row.slug}/${item.state}`))},null,2));
