import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const crossref = JSON.parse(fs.readFileSync(path.join(root, 'SKILLS/REPORTS/PWEB_SKILL_CHARACTER_MOTION_CROSSREF_V1.json'), 'utf8'));
const runtimeCrossref = JSON.parse(fs.readFileSync(path.join(root, 'idle-web/public/data/pweb-skill-character-motion-crossref-v1.json'), 'utf8'));
const {resolvePWebSkillActionPreview} = await import('../lib/playable-v01/pweb-skill-action-preview.ts');

test('all 133 public skill visual mappings retain exact Character motion references or an explicit unknown', () => {
  assert.equal(crossref.totalSkills, 133);
  assert.equal(crossref.rows.length, 133);
  assert.equal(new Set(crossref.rows.map(row => row.code)).size, 133);
  assert.equal(crossref.exactRawLabelMatches, 98);
  assert.equal(crossref.noExactMatch, 35);
  assert.equal(crossref.characterMotionReferenceCount, crossref.rows.reduce((sum, row) => sum + row.character_motion_refs.length, 0));
  assert.ok(crossref.rows.every(row => row.character_motion_reference_status === (row.character_motion_refs.length ? 'PWEB_DIRECT_RAW_SKILL_LABEL' : 'PWEB_UNKNOWN')));
  assert.ok(crossref.rows.every(row => row.gameplay_action_status === 'PWEB_UNKNOWN'));
  assert.ok(crossref.rows.every(row => row.skill_request_status === 'PWEB_AUTH_REQUIRED'));
});

test('direct M1 Fighter motion variants preserve Ricarten, job and WA108 selectors without inferring actions', () => {
  const expected = new Map([
    ['SKILL_IMPACT','m80'],['SKILL_BRUTAL_SWING','m92'],['SKILL_RAGE_OF_ZECRAM','m95'],
    ['SKILL_AVANGING_CRASH','m139'],['SKILL_BONE_CRASH','m136'],['SKILL_DETORYER','m141'],
    ['SKILL_BERSERKER','m144'],['SKILL_CYCLONE_STRIKE','m147'],
  ]);
  for (const [code, clip] of expected) {
    const row = crossref.rows.find(entry => entry.code === code);
    const motion = row.character_motion_refs.find(ref => ref.family === 'M1' && ref.clip === clip);
    assert.ok(motion, `${code} must preserve its direct M1 clip reference`);
    assert.equal(motion.map, 3);
    assert.equal(motion.jobs, 1);
    assert.ok(motion.items.includes('WA108'));
    assert.equal(row.gameplay_action_status, 'PWEB_UNKNOWN');
  }
});

test('local skill preview resolves only an exact b001 M1 Ricarten job/item row and requires a target fixture', () => {
  assert.equal(runtimeCrossref.rows.length, 133);
  const context = {packageCode:'b001',family:'M1',skeleton:'m1bip',bones:66,mapId:3,jobCode:1,weaponCode:'WA108',targetSelected:false};
  const withoutTarget = resolvePWebSkillActionPreview(runtimeCrossref.rows,'SKILL_IMPACT',context);
  assert.deepEqual([withoutTarget.status,withoutTarget.reference?.clip,withoutTarget.previewAllowed],['PWEB_DIRECT','m80',false]);
  assert.deepEqual(withoutTarget.selectors,{map:3,jobs:1,item:'WA108',skill:'Impact'});
  const withTarget = resolvePWebSkillActionPreview(runtimeCrossref.rows,'SKILL_IMPACT',{...context,targetSelected:true});
  assert.equal(withTarget.previewAllowed,true);
  assert.equal(resolvePWebSkillActionPreview(runtimeCrossref.rows,'SKILL_IMPACT',{...context,mapId:2,targetSelected:true}).status,'PWEB_UNKNOWN');
  assert.equal(resolvePWebSkillActionPreview(runtimeCrossref.rows,'SKILL_IMPACT',{...context,weaponCode:'DS101',targetSelected:true}).status,'PWEB_UNKNOWN');
  assert.equal(resolvePWebSkillActionPreview(runtimeCrossref.rows,'SKILL_IMPACT',{...context,packageCode:'b002',targetSelected:true}).status,'PWEB_UNKNOWN');
  assert.equal(resolvePWebSkillActionPreview(runtimeCrossref.rows,'SKILL_STINGGER',{...context,targetSelected:true}).status,'PWEB_UNKNOWN');
});
