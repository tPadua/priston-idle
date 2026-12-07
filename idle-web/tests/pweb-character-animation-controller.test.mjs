import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {registerHooks} from 'node:module';
import ts from 'typescript';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith('.') && context.parentURL?.startsWith('file:') && !path.extname(specifier)) {
      try {return nextResolve(`${specifier}.ts`, context);} catch {}
    }
    return nextResolve(specifier);
  },
  load(url, context, nextLoad) {
    if (url.endsWith('.ts')) {
      const source = fs.readFileSync(fileURLToPath(url), 'utf8');
      const output = ts.transpileModule(source, {compilerOptions: {module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022}}).outputText;
      return {format: 'module', source: output, shortCircuit: true};
    }
    return nextLoad(url, context);
  },
});

const {PWebCharacterAnimationController} = await import('../lib/playable-v01/pweb-character-animation-controller.ts');
const {createPlayableV02CharacterConfiguration} = await import('../lib/playable-v01/playable-v02-character.ts');
const {buildPWebCharacterCreationReplay, createPWebCharacterCreationDraft, updatePWebCharacterCreationDraft} = await import('../lib/playable-v01/playable-v02-character-creation.ts');
const {PWebM1EquipmentRuntime} = await import('../lib/runtime-v2/pweb-character-equipment.ts');
const THREE = await import('three');
const catalog = JSON.parse(fs.readFileSync(path.join(root, 'CHARACTERS/REPORTS/PWEB_CHARACTER_ANIMATION_CATALOG_V1.json'), 'utf8'));
const {getPWebClassProfile,resolveClassMotion}=await import('../lib/playable-v01/pweb-class-profiles.mjs');

test('all eight classes resolve their own starter weapon attack in town and field',()=>{
  const weapons={fighter:'WA101',mechanician:'WH101',archer:'WS101',pikeman:'WS201',knight:'WS201',atalanta:'WT101',priestess:'WM101',magician:'WM101'};
  for(const [id,weapon] of Object.entries(weapons)){
    const profile=getPWebClassProfile(id),metadata=JSON.parse(fs.readFileSync(path.join(root,'CHARACTERS/RAW/tmabcd',profile.family.toLowerCase()+'bip.skel.json')));
    const field=resolveClassMotion(metadata,profile,'attack',weapon,2),town=resolveClassMotion(metadata,profile,'attack',weapon,1);
    assert.ok(field&&town,id);assert.equal(town.clip,field.clip,id);assert.ok((town.motion.jobs&profile.jobMask)!==0,id);assert.ok(town.motion.items.includes(weapon),id);
    const idle=resolveClassMotion(metadata,profile,'stand',weapon,1),loaded=new Map([idle.clip,town.clip].map(clip=>[clip,{clip:metadata.clips[clip],bytes:new ArrayBuffer(0),rangeStart:metadata.clips[clip].offset}]));
    const controller=new PWebCharacterAnimationController(metadata,{updateLoaded(){}},loaded,idle.clip);
    controller.requestState('stand',idle.selectors,{preferredClip:idle.clip});
    const options={oneShot:true,interrupt:true,preferredClip:town.clip};
    controller.requestState('attack',town.selectors,options);controller.update(0.01);
    assert.ok(controller.currentSourceTick>metadata.clips[town.clip].startTick,id);
    controller.requestState('attack',town.selectors,options);
    assert.equal(controller.currentSourceTick,metadata.clips[town.clip].startTick,id+' accepted repeated attack restarts');
    controller.update(100);assert.equal(controller.currentState,'stand',id);
  }
});

test('real M1 duplicate stand rows cannot leave RUN active after an explicit idle request',()=>{
  const metadata=JSON.parse(fs.readFileSync(path.join(root,'CHARACTERS/RAW/tmabcd/m1bip.skel.json')));
  const loaded=new Map(['m10','m11','m16','m26'].map(id=>[id,{clip:metadata.clips[id],bytes:new ArrayBuffer(0),rangeStart:metadata.clips[id].offset}]));
  const controller=new PWebCharacterAnimationController(metadata,{updateLoaded(){}},loaded,'m10');
  assert.equal(controller.requestState('run',{map:3,jobs:35,item:'none'},{preferredClip:'m26'}).clip,'m26');
  assert.equal(controller.requestState('stand',{map:1,jobs:35,item:'none'}).clip,null,'unselected ambiguous metadata stays ambiguous');
  assert.equal(controller.currentState,'run','reproduces the original stale-running bug');
  assert.equal(controller.requestState('stand',{map:1,jobs:35,item:'none'},{preferredClip:'m10'}).clip,'m10');
  controller.update(10);assert.equal(controller.currentState,'stand');assert.equal(controller.currentClip,'m10');
  assert.equal(controller.requestState('stand',{map:1,jobs:35,item:'none'},{preferredClip:'m26'}).evidence,'PWEB_UNKNOWN','cannot select a run clip as idle');
});

test('the technical catalog contains the five declared skeleton families without semantic package identities', () => {
  assert.equal(catalog.schema, 'PWEB_CHARACTER_ANIMATION_CATALOG_V1');
  assert.deepEqual(catalog.families.map(row => [row.family, row.bones, row.clipCount, row.motionCount]), [
    ['M1', 66, 162, 162], ['M2', 67, 98, 98], ['M3', 102, 66, 66], ['M4', 58, 93, 93], ['M5', 95, 66, 66],
  ]);
  assert.equal(catalog.families.reduce((sum, row) => sum + row.clipCount, 0), 485);
  for (const family of catalog.families) {
    assert.equal(new Set(family.clips.map(clip => clip.id)).size, family.clips.length);
    assert.ok(family.clips.every(clip => clip.motions.every(motion => motion.metadataEvidence === 'PWEB_DIRECT')));
    assert.ok(family.clips.every(clip => clip.endTickEvidence === 'DERIVED_FROM_PWEB_SAMPLE_LAYOUT'));
  }
});

test('an exact Metal Golem clip with unrestricted items is not blocked by unrelated item-restricted alternatives',()=>{
  const metadata=JSON.parse(fs.readFileSync(path.join(root,'CHARACTERS/RAW/tmabcd/m1bip.skel.json')));
  const loaded=new Map(['m10','m87'].map(id=>[id,{clip:metadata.clips[id],bytes:new ArrayBuffer(0),rangeStart:metadata.clips[id].offset}]));
  const controller=new PWebCharacterAnimationController(metadata,{updateLoaded(){}},loaded,'m10');
  assert.equal(controller.requestState('skill',{map:3,jobs:2,skill:'METALGOLEM'}).evidence,'PWEB_PARTIAL');
  assert.equal(controller.requestState('skill',{map:3,jobs:2,skill:'METALGOLEM'},{preferredClip:'m87',oneShot:true,interrupt:true}).clip,'m87');
  assert.equal(controller.requestState('skill',{map:3,jobs:2,skill:'METALGOLEM'},{preferredClip:'m120'}).clip,null,'restricted preferred clips still require their item selector');
});

test('V02 character configuration preserves package evidence without inventing identity fields', () => {
  const config = createPlayableV02CharacterConfiguration('b001');
  assert.deepEqual([config.modelPackage, config.skeleton, config.family, config.bones], ['b001', 'char/tmabcd/m1bip', 'M1', 66]);
  assert.equal(config.identityEvidence, 'PWEB_PARTIAL');
  assert.equal(config.name, null);
  assert.equal(config.jobCode, null);
  assert.equal(config.gender, null);
  assert.equal(config.serverCharacterId, null);
  assert.throws(() => createPlayableV02CharacterConfiguration('missing'), /Unknown PWeb character model package/);
});

test('DEV creation replay preserves observed request shape and remains auth-required without submitting', () => {
  let draft = createPWebCharacterCreationDraft();
  draft = updatePWebCharacterCreationDraft(draft, {tribe: 'tempskron', jobValue: 4, faceSelection: 1, name: 'Tester'});
  const replay = buildPWebCharacterCreationReplay(draft);
  assert.equal(replay.status, 'PWEB_AUTH_REQUIRED');
  assert.deepEqual(replay.requestPreview, {name: 'Tester', job: 4, face: 0});
  assert.equal(replay.submitted, false);
  assert.throws(() => updatePWebCharacterCreationDraft(draft, {name: 'two words'}), /no whitespace/);
  assert.throws(() => updatePWebCharacterCreationDraft(draft, {name: 'x'.repeat(18)}), /17 characters/);
});

test('animation state requests require exact raw selectors and one loaded clip; one-shots report events and return', () => {
  const clips = {
    m10: {offset: 0, samples: 3, step: 1, loop: true, startTick: 0},
    m16: {offset: 144, samples: 3, step: 1, loop: true, startTick: 480},
    m49: {offset: 288, samples: 3, step: 1, loop: false, startTick: 960},
    m99: {offset: 360, samples: 3, step: 1, loop: true, startTick: 1440},
    m80: {offset: 432, samples: 3, step: 1, loop: false, startTick: 1920},
    m48: {offset: 504, samples: 3, step: 1, loop: false, startTick: 2400},
  };
  const metadata = {bones: 1, rotScale: 1, tScale: 1, clips, motions: [
    {clip: 'm10', state: 'stand', map: 1, jobs: 35, items: ['none']},
    {clip: 'm16', state: 'walk', map: 3, jobs: 35, items: ['none'], events: [1]},
    {clip: 'm49', state: 'attack', map: 2, jobs: 35, items: ['WA108'], events: [1]},
    {clip: 'm80', state: 'skill', map: 3, jobs: 1, items: ['WA108'], skills: ['Impact'], events: [1]},
    {clip: 'm48', state: 'dead', map: 2, jobs: 35, items: []},
  ]};
  const loaded = new Map(Object.entries(clips).filter(([id]) => id !== 'm99').map(([id, clip]) => [id, {clip, bytes: new ArrayBuffer(72), rangeStart: 0}]));
  const updates = [];
  const player = {updateLoaded(clip, tick) {updates.push({clip, tick});}};
  const controller = new PWebCharacterAnimationController(metadata, player, loaded, 'm10', 160);
  const incomplete = controller.requestState('walk');
  assert.equal(incomplete.evidence, 'PWEB_PARTIAL');
  assert.equal(incomplete.clip, null);

  assert.equal(controller.requestState('stand', {map: 1, jobs: 35, item: 'none'}).clip, 'm10');
  const attack = controller.requestState('attack', {map: 2, jobs: 35, item: 'WA108'}, {oneShot: true});
  assert.equal(attack.evidence, 'PWEB_DIRECT');
  assert.equal(controller.currentState, 'attack');
  const pendingWalk = controller.requestState('walk', {map: 3, jobs: 35, item: 'none'});
  assert.equal(pendingWalk.evidence, 'PWEB_PARTIAL');
  assert.match(pendingWalk.reason, /return target was updated/);
  assert.equal(controller.currentState, 'attack', 'the one-shot remains the active state while the latest request is queued');
  const events = controller.update(2);
  assert.deepEqual(events.map(event => event.eventFrame), [1]);
  assert.equal(controller.currentState, 'walk');
  assert.equal(controller.currentClip, 'm16');
  assert.equal(controller.setTechnicalClip('m16').evidence, 'PWEB_UNKNOWN');
  assert.equal(controller.currentState, null, 'technical playback clears semantic state');
  assert.deepEqual(controller.update(1).map(event => event.eventFrame), [1], 'technical playback exposes crossed raw events');
  controller.registerClip('m99', {clip: clips.m99, bytes: new ArrayBuffer(72), rangeStart: 360});
  assert.equal(controller.setTechnicalClip('m99').clip, 'm99');
  const incompleteSkill = controller.requestState('skill', {map: 3, jobs: 1, item: 'WA108'});
  assert.equal(incompleteSkill.evidence, 'PWEB_PARTIAL', 'skill identity is required to resolve a skill motion row');
  const skill = controller.requestState('skill', {map: 3, jobs: 1, item: 'WA108', skill: 'Impact'}, {oneShot: true});
  assert.deepEqual([skill.evidence, skill.clip, controller.currentState], ['PWEB_DIRECT', 'm80', 'skill']);
  assert.equal(controller.requestState('skill', {map: 3, jobs: 1, item: 'WA108', skill: 'Missing'}).evidence, 'PWEB_UNKNOWN');
  assert.throws(() => controller.registerClip('m99', {clip: {...clips.m99, samples: 4}, bytes: new ArrayBuffer(72), rangeStart: 360}), /differs from the declared metadata/);
  assert.equal(controller.requestState('attack', {map: 2, jobs: 35, item: 'WA108'}, {oneShot: true}).evidence, 'PWEB_DIRECT');
  const dead = controller.requestState('dead', {map: 2, jobs: 35});
  assert.deepEqual([dead.evidence, dead.clip, controller.currentState], ['PWEB_DIRECT', 'm48', 'dead'], 'the exact direct DEAD motion interrupts a pending one-shot');
  controller.update(2);
  assert.equal(controller.currentState, 'dead', 'DEAD remains locked after its direct visual clip completes');
  assert.ok(updates.length >= 4);
  assert.equal(controller.setTechnicalClip('unknown').evidence, 'PWEB_UNKNOWN');
});

test('M1 equipment runtime binds injected visuals to public bone/grip transforms and rejects other families', () => {
  const actor = new THREE.Group();
  const pose = new Float32Array(66 * 12);
  for (let bone = 0; bone < 66; bone++) {pose[bone * 12] = 1;pose[bone * 12 + 5] = 1;pose[bone * 12 + 10] = 1;}
  const runtime = new PWebM1EquipmentRuntime({
    family: 'M1', bones: 66, actorRoot: actor, getPose: () => pose,
    attachments: {'bip weapon01': {bone: 32}, 'bip01 l forearm': {bone: 12}},
  });
  const visual = new THREE.Group();
  const defaultRoot = new Float32Array([1, 0, 0, 0, 0, 0, 1, 0, 0, 0, -1, 0]);
  const result = runtime.equipVisual('main-hand', 'WA108', 'field', visual, defaultRoot);
  assert.equal(result.status, 'PWEB_MATCH');
  assert.equal(result.mountName, 'bip weapon01');
  assert.equal(result.bone, 32);
  assert.equal(visual.parent, actor);
  assert.equal(runtime.update()[0].bone, 32);
  assert.equal(runtime.equipment.length, 1);
  const body = new THREE.Group(), nextBody = new THREE.Group(), head = new THREE.Group();
  assert.equal(runtime.replaceBody(body), null);
  assert.equal(runtime.replaceBody(nextBody), body);
  assert.equal(runtime.replaceHead(head), null);
  assert.equal(nextBody.parent, actor);
  assert.equal(head.parent, actor);
  assert.equal(runtime.unequipVisual('main-hand'), true);
  assert.equal(visual.parent, null);
  runtime.dispose();
  assert.equal(nextBody.parent, null);
  assert.equal(head.parent, null);
  assert.throws(() => new PWebM1EquipmentRuntime({family: 'M2', bones: 67, actorRoot: actor, getPose: () => pose, attachments: {}}), /M1 \/ 66-bone/);
});
