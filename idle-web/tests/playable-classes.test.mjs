import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import {getPWebClassProfile,resolveClassMotion,PWEB_CLASS_IDS} from '../lib/playable-v01/pweb-class-profiles.mjs';
import {classCombatProfile} from '../lib/gameplay/class-combat-profile.mjs';
import {computePlayerStats,SOURCE_JOBS} from '../lib/gameplay/player-stats-source.mjs';
const items=JSON.parse(fs.readFileSync('public/data/pweb-items-v1.json'));
const starter={fighter:'WA101',mechanician:'WH101',archer:'WS101',pikeman:'WS201',knight:'WS201',atalanta:'WT101',magician:'WM101',priestess:'WM101'};
for(const classId of PWEB_CLASS_IDS)test(`${classId}: real body, faces, family and all basic motions are available`,()=>{
  const profile=getPWebClassProfile(classId),root='../CHARACTERS/RAW/tmabcd/';
  for(const code of [profile.bodyPackage,...profile.faces]){
    const m=JSON.parse(fs.readFileSync(`${root}${code}/${code}.model.json`));assert.equal(m.skeleton,profile.skeleton);assert.equal(m.bones,profile.bones);assert.ok(fs.statSync(`${root}${code}/${code}.model.bin`).size>0);
  }
  const metadata=JSON.parse(fs.readFileSync(`${root}${profile.family.toLowerCase()}bip.skel.json`));
  for(const state of ['stand','walk','run','attack','damage','dead']){
    const result=resolveClassMotion(metadata,profile,state,starter[classId],2);assert.ok(result,`${classId}/${state}`);assert.ok(metadata.clips[result.clip]);assert.ok(!result.motion.jobs||(result.motion.jobs&profile.jobMask));
  }
  assert.equal(getPWebClassProfile(classId,4).face,3);
  const template=items.find(i=>i.code===starter[classId]),mode=classCombatProfile(classId,template);assert.ok(mode.range>0);
  const weapon=template.damage?{min:(template.damage[0]+template.damage[1])/2,max:(template.damage[2]+template.damage[3])/2}:null;
  const stats=computePlayerStats({classId,level:1,attributes:SOURCE_JOBS[classId].initialAttributes,equipment:{weapon,armorDefence:0,weaponClass:mode.mode==='magic'?3:mode.mode==='ranged'?2:1}});
  assert.ok(stats.damageRange.every(Number.isFinite));assert.ok(stats.maxLife>0);
});
test('range uses public item range; class does not silently force a bow into melee',()=>{
  assert.equal(classCombatProfile('archer',items.find(i=>i.code==='WS101')).range,190);
  assert.equal(classCombatProfile('magician',items.find(i=>i.code==='WM101')).mode,'magic');
  assert.equal(getPWebClassProfile('invalid'),null);
});
