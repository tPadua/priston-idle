import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import crypto from 'node:crypto';import {register}from'node:module';
import {CLASS_SKILLS} from '../lib/gameplay/class-skills.mjs';
import {skillMotionRequest} from '../lib/gameplay/skill-motion.mjs';
import {getPWebClassProfile} from '../lib/playable-v01/pweb-class-profiles.mjs';
register(new URL('./pweb-typescript-extension-loader.mjs',import.meta.url),import.meta.url);
const {parsePWebMonsterPackage}=await import('../lib/runtime-v2/pweb-monster-asset.ts');
test('every active skill maps to an original normal attack or an exact public skeleton skill label',()=>{
 for(const skill of CLASS_SKILLS.filter(s=>!s.passive)){
  const motion=skillMotionRequest(skill.skillCode);if(motion.type==='attack')continue;
  const profile=getPWebClassProfile(skill.classId),metadata=JSON.parse(fs.readFileSync('../CHARACTERS/RAW/tmabcd/'+profile.family.toLowerCase()+'bip.skel.json'));
  assert.ok(motion.label&&metadata.motions.some(m=>m.skills?.includes(motion.label)&&(!m.jobs||(m.jobs&profile.jobMask)!==0)),skill.skillCode+'/'+motion.label);
 }
});
test('Knight tier four labels follow identity and level, independent of original header row order',()=>{
 const justice=CLASS_SKILLS.find(s=>s.skillCode==='SKILL_SWORD_OF_JUSTICE'),piercing=CLASS_SKILLS.find(s=>s.skillCode==='SKILL_DIVINE_PIERCING');
 assert.equal(justice.name,'Espada da Justiça');assert.equal(justice.reqLevel,60);assert.equal(justice.rank,13);
 assert.equal(piercing.name,'Piercing Divino');assert.equal(piercing.reqLevel,70);assert.equal(piercing.rank,16);
});
const manifest=JSON.parse(fs.readFileSync('public/skill-models/manifest.json'));
for(const [key,record]of Object.entries(manifest))test(`summon package ${key}: genuine cached bytes, clips and all textures`,()=>{
 const root='public/skill-models/'+key+'/',json=fs.readFileSync(root+'model.json'),bin=fs.readFileSync(root+'model.bin'),asset=parsePWebMonsterPackage({slug:key,package:key},json,bin);
 assert.equal(crypto.createHash('sha256').update(bin).digest('hex'),record.modelSha256);assert.ok(asset.metadata.bones>0);assert.ok(Object.keys(asset.metadata.clips??{}).length>0);
 for(const ref of asset.textureRefs){assert.ok(record.textures[ref]);assert.ok(fs.statSync(root+record.textures[ref]).size>0);}
});
