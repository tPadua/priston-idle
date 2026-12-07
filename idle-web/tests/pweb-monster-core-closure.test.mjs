import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {readFile} from 'node:fs/promises';
import {register, registerHooks} from 'node:module';
import path from 'node:path';
import * as THREE from 'three';

register(new URL('./pweb-typescript-extension-loader.mjs', import.meta.url), import.meta.url);
registerHooks({resolve(specifier, context, nextResolve) {
  if (specifier.startsWith('.') && context.parentURL?.startsWith('file:') && !/\.[cm]?[jt]sx?$/.test(specifier)) {
    const candidate = new URL(`${specifier}.ts`, context.parentURL);
    if (existsSync(candidate)) return nextResolve(candidate.href);
  }
  return nextResolve(specifier, context);
}});

const repoRoot = path.resolve(process.cwd(), '..');
const parser = await import('../lib/runtime-v2/pweb-monster-asset.ts');
const {MonsterResourceCache} = await import('../lib/playable-v01/monster-resource-cache.ts');
const {PlayableMonsterManager} = await import('../lib/playable-v01/monster-manager.ts');
const {PWebMonsterWorldVisualBridge} = await import('../lib/playable-v01/monster-world-visual-bridge.ts');
const {PWebMonsterV02Facade} = await import('../lib/playable-v01/monster-v02-facade.ts');
const {PWebMonsterTargetPicker} = await import('../lib/playable-v01/monster-target-picker.ts');
const {PWebMonsterLocalCombatAdapter} = await import('../lib/playable-v01/monster-local-combat-adapter.ts');
const {PWebMonsterReplaySource, connectPWebMonsterReplay} = await import('../lib/playable-v01/monster-world-replay.ts');
const {createPWebMonsterDamageVisual} = await import('../lib/playable-v01/monster-damage-presentation.ts');
const {getPlayableMonsterPackages} = await import('../lib/playable-v01/monster-catalog.ts');
const {PlayableSession} = await import('../lib/playable-v01/playable-session.ts');
const {V01_GOLDEN_SESSION_CONFIG} = await import('../lib/playable-v01/playable-session-config.ts');
const {createPlayerEntity} = await import('../lib/gameplay/player-entity.mjs');
const {decodePWebMonsterPose,selectPWebMonsterSample}=await import('../lib/runtime-v2/pweb-monster-runtime.ts');

function createWorld(scope = 'core-closure-test', bridgeOptions = {}) {
  const manager = new PlayableMonsterManager({resourceCache: new MonsterResourceCache({
    async assetLoader(identity) {
      const directory = path.join(repoRoot, 'MOBS', 'RAW', identity.package);
      const [json, bin] = await Promise.all([
        readFile(path.join(directory, `${identity.package}.model.json`)),
        readFile(path.join(directory, `${identity.package}.model.bin`)),
      ]);
      return parser.parsePWebMonsterPackage(identity, json, bin);
    },
    async textureLoader() {return {texture: new THREE.Texture({width: 1, height: 1}), bytes: 4};},
  })});
  const bridge = new PWebMonsterWorldVisualBridge(manager, {serverScope: scope, ...bridgeOptions});
  return {manager, bridge, facade: new PWebMonsterV02Facade(bridge)};
}

test('V02 facade exposes stable target object, runtime id, live world metadata, and shared presentation', async () => {
  const {manager, bridge, facade} = createWorld();
  try {
    const handle = await facade.spawn({worldId: 41, slug: 'bguardian', package: 'bguardian', x: 4, z: -7, hp: 90, name: 'BGuardian', level: 79});
    assert.equal(handle.slug, 'bguardian');
    assert.equal(handle.package, 'bguardian');
    assert.equal(handle.currentHp, 90);
    assert.equal(handle.name, 'BGuardian');
    assert.equal(handle.level, 79);
    assert.equal(handle.worldName, 'BGuardian');
    assert.equal(handle.elitePrefix, null);
    assert.equal(handle.elitePrefixEvidence, 'PWEB_UNKNOWN');
    assert.equal(handle.hpMaxDisplayEvidence, 'PWEB_DIRECT_CONSTRUCTOR_DEFAULT');
    assert.equal(handle.target.object, handle.object);
    assert.equal(handle.target.runtimeId, handle.runtimeId);
    assert.equal(facade.get(41)?.object, handle.object);
    assert.equal(bridge.resolveTarget(handle.object)?.instanceId, handle.runtimeId);
    assert.equal(facade.hover(41, true), true);
    assert.equal(facade.select(41, true), true);
    assert.equal(bridge.getPresentation(41)?.isHovered, true);
    assert.equal(bridge.getPresentation(41)?.isSelected, true);
    const relabeled = await bridge.applySafe({t: 'liveMonsters', list: [{ids: [41], name: 'BGuardian Live', level: 80}]});
    assert.equal(relabeled[0].accepted, true);
    assert.equal(facade.get(41)?.name, 'BGuardian Live');
    assert.equal(facade.get(41)?.level, 80);
    assert.equal(bridge.getPresentation(41), bridge.getPresentation(41), 'world presentation remains a single per-instance source');
    assert.equal(manager.get(handle.runtimeId)?.root, handle.object);
  } finally {bridge.dispose(); manager.dispose();}
});

test('failed PWeb monster visual load is reported as rejected and leaves no phantom world record', async () => {
  const manager = new PlayableMonsterManager({resourceCache: new MonsterResourceCache({
    async assetLoader() {throw new Error('synthetic package read failure');},
    async textureLoader() {return {texture: new THREE.Texture({width: 1, height: 1}), bytes: 4};},
  })});
  const bridge = new PWebMonsterWorldVisualBridge(manager, {serverScope: 'failed-visual-load'});
  const facade = new PWebMonsterV02Facade(bridge);
  try {
    const result = await bridge.applySafe({t: 'monsters', add: [{id: 901, model: 'char/monster/bguardian/bguardian', x: 0, z: 0, angle: 0, motion: 'stand'}]});
    assert.equal(result[0].accepted, false);
    assert.equal(result[0].reason, 'EVENT_ERROR');
    assert.match(result[0].detail, /synthetic package read failure/);
    assert.equal(bridge.get(901), null);
    assert.equal(bridge.registry.size, 0);
    await assert.rejects(facade.spawn({worldId: 902, slug: 'bguardian', package: 'bguardian', x: 0, z: 0}), /EVENT_ERROR.*synthetic package read failure/);
    assert.equal(bridge.get(902), null);
  } finally {bridge.dispose(); manager.dispose();}
});

test('hover covers each package material, restores neutral tint, and death/remove clear hover', async () => {
  const {manager, bridge, facade} = createWorld('hover-material-lifecycle');
  try {
    const handle = await facade.spawn({worldId: 410, slug: 'bguardian', package: 'bguardian', x: 0, z: 0});
    const materials = manager.get(handle.runtimeId).entity.mesh.material;
    assert.ok(Array.isArray(materials) && materials.length > 0);
    assert.equal(facade.hover(410, true), true);
    assert.ok(materials.every(material => material.uniforms.tint.value.toArray().some(value => value !== 0)));
    assert.equal(facade.hover(410, false), true);
    assert.ok(materials.every(material => material.uniforms.tint.value.toArray().every(value => value === 0)));

    facade.hover(410, true);
    const swapped = await facade.replacePackage({worldId: 410, slug: 'iceserpent', package: 'iceserpent', x: 0, z: 0});
    assert.ok(materials.every(material => material.uniforms.tint.value.toArray().every(value => value === 0)), 'old package materials restore before release');
    const swappedMaterials = manager.get(swapped.runtimeId).entity.mesh.material;
    assert.ok(swappedMaterials.every(material => material.uniforms.tint.value.toArray().every(value => value === 0)), 'new package starts at neutral tint');
    facade.hover(410, true);
    await facade.death(410);
    assert.ok(swappedMaterials.every(material => material.uniforms.tint.value.toArray().every(value => value === 0)));
    await facade.remove(410);
    facade.update(2.4);
    assert.equal(manager.get(swapped.runtimeId), undefined, 'live hover tint state is released with the removed visual');
  } finally {bridge.dispose(); manager.dispose();}
});

test('final movement controller consumes external stand/walk/run state with no AI and package replacement resets presentation', async () => {
  const {manager, bridge, facade} = createWorld('movement-final-controller');
  try {
    const initial = await facade.spawn({worldId: 46, slug: 'bguardian', package: 'bguardian', x: 0, z: 0});
    for (const motion of ['walk', 'run', 'stand']) {
      const result = await facade.setMovement({worldId: 46, x: motion === 'stand' ? 0 : 5, y: 0, z: 2, angle: 0, motion});
      assert.equal(result[0].accepted, true);
      assert.equal(bridge.registry.get('movement-final-controller', 46).state.motion, motion);
      assert.equal(bridge.getPresentation(46)?.object.userData.pwebWorldMonsterMotion, motion);
      assert.equal(manager.get(initial.runtimeId)?.animation.currentTechnicalClip, motion);
    }
    const swapped = await facade.replacePackage({worldId: 46, slug: 'iceserpent', package: 'iceserpent', x: 5, z: 2});
    assert.notEqual(swapped.runtimeId, initial.runtimeId);
    assert.equal(swapped.package, 'iceserpent');
    assert.equal(manager.get(swapped.runtimeId)?.animation.currentTechnicalClip, 'stand');
  } finally {bridge.dispose(); manager.dispose();}
});

test('projected-bounds click picking maps to root/runtime id and clears on death/remove', async () => {
  const {manager, bridge, facade} = createWorld('projected-target-picking');
  const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 500);
  camera.position.set(0, 30, 100); camera.lookAt(0, 20, 0); camera.updateProjectionMatrix(); camera.updateMatrixWorld(true);
  try {
    const handle = await facade.spawn({worldId: 47, slug: 'bguardian', package: 'bguardian', x: 0, y: 0, z: 0});
    const picker = new PWebMonsterTargetPicker(bridge);
    const projected = picker.project(camera, 512, 512);
    assert.equal(projected.length, 1);
    assert.equal(projected[0].runtimeId, handle.runtimeId);
    assert.equal(projected[0].object, handle.object);
    const x = (projected[0].left + projected[0].right) / 2;
    const y = (projected[0].top + projected[0].bottom) / 2;
    const hits = picker.hitTest(camera, 512, 512, x, y);
    assert.equal(hits[0].worldId, 47);
    assert.equal(bridge.resolveTarget(hits[0].instance.entity.mesh)?.instanceId, handle.runtimeId);

    await facade.death(47);
    assert.equal(picker.project(camera, 512, 512).length, 0);
    assert.equal(bridge.resolveTarget(handle.object), null);
    await facade.remove(47);
    assert.equal(facade.get(47), null);
    assert.equal(bridge.resolveTarget(handle.object), null);
    facade.update(2.4);
  } finally {bridge.dispose(); manager.dispose();}
});

test('local combat adapter routes only locally owned action/damage/death into the V2 facade', async () => {
  const {manager, bridge, facade} = createWorld('local-combat-adapter');
  const adapter = new PWebMonsterLocalCombatAdapter(facade);
  try {
    const handle = await facade.spawn({worldId: 48, slug: 'bguardian', package: 'bguardian', x: 0, z: 0, hp: 30});
    assert.equal((await adapter.apply({type: 'action', worldId: 48, kind: 'attack'}))[0].accepted, true);
    assert.equal((await adapter.apply({type: 'damage', from: 1, to: 48, amount: 4, kind: 'normal', hp: 26, mseq: 1}))[0].accepted, true);
    assert.equal(facade.get(48)?.currentHp, 26);
    assert.equal((await adapter.apply({type: 'death', worldId: 48}))[0].accepted, true);
    assert.equal(bridge.isTargetable(48), false);
    assert.equal(manager.get(handle.runtimeId)?.root, handle.object, 'dead presentation retains the managed visual until remove');
  } finally {bridge.dispose(); manager.dispose();}
});

test('world replay binder applies add/update/action/damage/dead/remove/teleport through the existing bridge', async () => {
  const {manager, bridge} = createWorld('replay-binder');
  const source = new PWebMonsterReplaySource([
    {t: 'monsters', add: [{id: 49, model: 'char/monster/bguardian/bguardian', x: 0, z: 0, angle: 0, motion: 'stand'}]},
    {t: 'monsters', update: [{id: 49, x: 4, z: 2, angle: 0, motion: 'walk', seq: 2}]},
    {t: 'monsterAct', id: 49, kind: 'attack', v: 0, seq: 3},
    {t: 'damage', from: 0, to: 49, amount: 2, kind: 'normal', hp: 8, mseq: 4},
    {t: 'monsters', update: [{id: 49, motion: 'dead', seq: 5}]},
    {t: 'monsters', remove: [49]},
    {t: 'teleport', fieldId: 1, x: 0, z: 0},
  ]);
  const seen = [];
  const unsubscribe = connectPWebMonsterReplay(source, bridge, (results, index) => seen.push([index, results[0]?.reason]));
  try {
    for (let index = 0; index < source.total; index++) {
      assert.equal(await source.step(), true);
      if (index === 0) {
        for (let attempt = 0; attempt < 100 && !bridge.get(49); attempt++) await new Promise(resolve => setTimeout(resolve, 0));
        assert.ok(bridge.get(49), 'the replay add resolves a local visual before the next action event');
      }
    }
    bridge.update(2.4);
    assert.equal(seen.length, source.total);
    assert.deepEqual(seen.map(([, reason]) => reason), ['APPLIED', 'APPLIED', 'APPLIED', 'APPLIED', 'APPLIED', 'APPLIED', 'CLEARED']);
    assert.equal(bridge.registry.size, 0);
    assert.equal(bridge.list().length, 0);
    assert.equal(manager.size, 0);
    assert.equal(manager.pool.activeAllocationCount, 0);
    assert.equal(manager.resources.stats.assetReferences, 0);
    assert.equal(manager.resources.stats.textureReferences, 0);
  } finally {unsubscribe();bridge.dispose();manager.dispose();}
});

test('V02 facade routes action, damage, dead, and removal through the existing bridge lifecycle', async () => {
  const {manager, bridge, facade} = createWorld('core-closure-lifecycle');
  try {
    const handle = await facade.spawn({worldId: 42, slug: 'bguardian', package: 'bguardian', x: 0, z: 0, hp: 100});
    const action = await facade.action(42, 'attack');
    assert.equal(action[0].accepted, true);
    const hit = await facade.damage({from: 1, to: 42, amount: 2, kind: 'normal', hp: 98, mseq: 500});
    assert.equal(hit[0].accepted, true);
    assert.equal(facade.get(42)?.currentHp, 98);
    const dead = await facade.death(42);
    assert.equal(dead[0].accepted, true);
    assert.equal(bridge.isTargetable(42), false);
    const removed = await facade.remove(42);
    assert.equal(removed[0].accepted, true);
    assert.equal(facade.get(42), null, 'world target clears at remove, before retained corpse disposal');
    facade.update(2.4);
    assert.equal(manager.size, 0);
    assert.equal(manager.pool.activeAllocationCount, 0);
    assert.equal(manager.registry.get(handle.runtimeId), undefined);
    assert.equal(manager.resources.stats.assetReferences, 0);
    assert.equal(manager.resources.stats.textureReferences, 0);
    assert.equal(handle.object.parent, null);
  } finally {bridge.dispose(); manager.dispose();}
});

test('newer world action sequences restart the active clip and stale sequences are rejected', async () => {
  const {manager, bridge, facade} = createWorld('world-action-sequence-restart');
  try {
    const handle = await facade.spawn({worldId: 420, slug: 'bguardian', package: 'bguardian', x: 0, z: 0, hp: 100});
    const first = await bridge.applySafe({t: 'monsterAct', id: 420, kind: 'attack', v: 0, seq: 10});
    assert.equal(first[0].accepted, true);
    const firstAction = bridge.getPresentation(420).currentAction;
    assert.equal(firstAction.sequence, 10);
    const current = manager.get(handle.runtimeId);
    const firstClip = current.animation.currentTechnicalClip;

    const newer = await bridge.applySafe({t: 'monsterAct', id: 420, kind: 'skill', v: 0, seq: 11});
    assert.equal(newer[0].accepted, true, 'a newer sequence is accepted while a one-shot is active');
    assert.match(newer[0].detail ?? '', /interruption parity remains PWEB_UNKNOWN/);
    const restarted = bridge.getPresentation(420).currentAction;
    assert.equal(restarted.sequence, 11);
    assert.equal(restarted.kind, 'skill');
    assert.notEqual(current.animation.currentTechnicalClip, null);
    assert.notEqual(current.animation.currentTechnicalClip, firstClip);

    const stale = await bridge.applySafe({t: 'monsterAct', id: 420, kind: 'attack', v: 1, seq: 10});
    assert.equal(stale[0].accepted, false);
    assert.equal(bridge.getPresentation(420).currentAction.sequence, 11);
    await facade.death(420);
    const afterDead = await bridge.applySafe({t: 'monsterAct', id: 420, kind: 'attack', v: 0, seq: 12});
    assert.equal(afterDead[0].accepted, false);
  } finally {bridge.dispose(); manager.dispose();}
});

test('dead removal clears targeting immediately, retains the visible corpse for 2.4s, and honors disabled dissolve', async () => {
  const {manager, bridge, facade} = createWorld('core-closure-no-dissolve', {dissolveRemovedDeadModels: false});
  try {
    const handle = await facade.spawn({worldId: 43, slug: 'bguardian', package: 'bguardian', x: 2, y: 3, z: 4, hp: 10});
    const materials = Array.isArray(manager.get(handle.runtimeId)?.entity.mesh.material)
      ? manager.get(handle.runtimeId).entity.mesh.material
      : [manager.get(handle.runtimeId).entity.mesh.material];
    const beforeMaterials = materials.map(material => ({
      transparent: material.transparent,
      opacity: material.uniforms?.opacity?.value,
      alphaRef: material.uniforms?.alphaRef?.value,
    }));
    const initialY = handle.object.position.y;

    assert.equal((await facade.death(43))[0].accepted, true);
    assert.equal(bridge.isTargetable(43), false);
    assert.equal((await facade.remove(43))[0].accepted, true);
    assert.equal(facade.get(43), null);
    assert.equal(bridge.resolveTarget(handle.object), null);
    assert.equal(handle.object.visible, true);
    assert.equal(manager.get(handle.runtimeId)?.object, handle.object);

    bridge.update(1.2);
    assert.ok(handle.object.position.y < initialY, 'removed corpse follows the PWeb downward fade path');
    assert.deepEqual(materials.map(material => ({
      transparent: material.transparent,
      opacity: material.uniforms?.opacity?.value,
      alphaRef: material.uniforms?.alphaRef?.value,
    })), beforeMaterials, 'disabled dissolve leaves material alpha state untouched');
    assert.equal(manager.get(handle.runtimeId)?.object, handle.object, 'corpse remains owned before the 2.4s boundary');

    bridge.update(1.2);
    assert.equal(manager.get(handle.runtimeId), undefined, 'corpse is disposed at the 2.4s boundary');
    assert.equal(manager.pool.activeAllocationCount, 0);
    assert.equal(manager.resources.stats.assetReferences, 0);
    assert.equal(manager.resources.stats.textureReferences, 0);
  } finally {bridge.dispose(); manager.dispose();}
});

test('PWeb dead without a declared dead clip freezes the stand fallback until removal', async () => {
  const {manager, bridge, facade} = createWorld('core-closure-dead-fallback');
  try {
    const handle = await facade.spawn({worldId: 44, slug: 'cstone', package: 'cstone', x: 0, y: 0, z: 0, hp: 10});
    const instance = manager.get(handle.runtimeId);
    const presentation = bridge.getPresentation(44);
    assert.ok(instance && presentation);
    assert.equal(instance.technicalClipAvailable('dead'), false);

    assert.equal((await facade.death(44))[0].accepted, true);
    assert.equal(instance.animation.currentTechnicalClip, 'stand');
    assert.equal(instance.animation.isPlaying, false, 'PWeb dead-without-clip freezes the selected stand pose');
    const frame = instance.animation.currentFrame;
    const rotationX = instance.root.rotation.x;
    bridge.update(1);
    assert.equal(instance.animation.currentFrame, frame);
    assert.equal(instance.root.rotation.x, rotationX, 'the missing-dead fallback does not invent a falling animation');
    assert.equal(handle.object.visible, true, 'dead presentation remains visible before remove');
    assert.equal(bridge.isTargetable(44), false);

    await facade.remove(44);
    assert.equal(manager.get(handle.runtimeId), instance, 'removed corpse is retained through the PWeb fade');
    bridge.update(2.4);
    assert.equal(manager.get(handle.runtimeId), undefined);
    assert.equal(manager.pool.activeAllocationCount, 0);
  } finally {bridge.dispose(); manager.dispose();}
});

test('first-field monsters play their PWeb damage clip and return to stand in local combat', async () => {
  const {manager, bridge, facade} = createWorld('local-damage-first-field');
  try {
    const mobs = [['hopy','hopy'], ['mouse','mouse'], ['monmushroom','monmushroom'], ['monhobgoblin','monhobgoblin-a']];
    for (const [index, [slug, packageName]] of mobs.entries()) {
      const id = 100 + index;
      const handle = await facade.spawn({worldId:id, slug, package:packageName, x:index*30, y:0, z:0, hp:100});
      const instance = manager.get(handle.runtimeId), presentation = bridge.getPresentation(id);
      assert.ok(instance && presentation);
      assert.equal(presentation.playLocalDamage(), true, slug);
      assert.equal(instance.animation.currentTechnicalClip, 'damage', slug);
      presentation.update(10);
      assert.equal(instance.animation.currentTechnicalClip, 'stand', slug);
    }
  } finally {bridge.dispose(); manager.dispose();}
});

test('all available PWeb monster packages use their declared movement, attack, damage and death clips', async () => {
  const {manager, bridge, facade} = createWorld('all-monster-local-motion');
  const packages = getPlayableMonsterPackages().filter(row => row.runtimeStatus === 'RUNTIME_PASS');
  assert.ok(packages.length >= 184);
  try {
    for (const [index, row] of packages.entries()) {
      const id=1000+index;
      const handle=await facade.spawn({worldId:id,slug:row.slug,package:row.package,x:0,y:0,z:0,hp:100});
      const instance=manager.get(handle.runtimeId), presentation=bridge.getPresentation(id);
      assert.ok(instance && presentation, `${row.slug}/${row.package}`);
      const walking=instance.technicalClipAvailable('walk');
      assert.equal(presentation.playLocalWalk(),walking,`${row.slug}/${row.package} walk`);
      if(walking){assert.equal(instance.animation.currentTechnicalClip,'walk');presentation.update(0.4);assert.equal(instance.animation.currentTechnicalClip,'stand');}
      const attack=instance.resolveAction('attack',{policy:'STRICT_PWEB'});
      const played=presentation.requestAction('attack');
      if(attack.supported&&attack.policyAllowed){assert.equal(played.transitionApplied,true,`${row.slug}/${row.package} attack`);assert.equal(instance.animation.currentTechnicalClip,attack.clip);}
      const damage=instance.technicalClipAvailable('damage');
      assert.equal(presentation.playLocalDamage(),true,`${row.slug}/${row.package} damage`);
      assert.equal(instance.animation.currentTechnicalClip,damage?'damage':'stand',`${row.slug}/${row.package} fallback`);
      if(damage){presentation.update(120);assert.equal(instance.animation.currentTechnicalClip,'stand',`${row.slug}/${row.package} recovery`);}
      const dead=instance.technicalClipAvailable('dead'),rotationX=instance.root.rotation.x;
      presentation.beginDeathPresentation();
      assert.equal(instance.animation.currentTechnicalClip,dead?'dead':'stand',`${row.slug}/${row.package} death`);
      presentation.update(0.6);
      assert.equal(instance.root.rotation.x,rotationX,`${row.slug}/${row.package} rotation`);
      await facade.remove(id);
    }
  } finally {bridge.dispose();manager.dispose();}
});

test('game session advances the monster presentation after movement and damage', async () => {
  const {manager,bridge}=createWorld('session-motion-tick');
  const scene=new THREE.Scene();
  const session=new PlayableSession(scene,{
    playerPresentationProfile:'V02',monsterManager:manager,
    loadStage:async slug=>({id:3,slug,object:new THREE.Group().add(new THREE.Mesh(new THREE.BoxGeometry(2,2,2),new THREE.MeshBasicMaterial())),bounds:{minX:-1e6,maxX:1e6,minZ:-1e6,maxZ:1e6},getGroundHeight:()=>0,dispose(){}}),
    createPlayer:async()=>{const object=new THREE.Group();return {object,packageCode:'b001',family:'M1',skeleton:'m1bip',bones:66,setPosition(x,y,z){object.position.set(x,y,z);},setRotationY(y){object.rotation.y=y;},update(){},dispose(){}};},
  });
  try {
    const snapshot=await session.load({...V01_GOLDEN_SESSION_CONFIG,monsters:[{slug:'hopy',package:'hopy'}]});
    assert.equal(snapshot.state,'READY',JSON.stringify(snapshot.error));
    assert.equal(session.currentSlots.length,1,JSON.stringify(snapshot));
    const slot=session.currentSlots[0],instance=manager.get(slot.handle.id);
    assert.ok(instance);
    assert.equal(session.monsterAttackCycleMs(slot.id),Math.ceil((instance.entity.asset.metadata.clips.attack.samples-1)*instance.entity.asset.metadata.clips.attack.step/35*1000),'attack interval follows the declared PWeb clip duration');
    const asset=instance.entity.asset,clip=asset.metadata.clips.stand,pose=decodePWebMonsterPose(asset,clip,selectPWebMonsterSample(clip,0)),bytes=new DataView(asset.bytes);
    let foot=Infinity;
    for(let i=0;i<asset.metadata.vertexCount;i++){const at=i*24,bone=bytes.getUint8(at+23)*12;foot=Math.min(foot,pose[bone+4]*bytes.getFloat32(at,true)+pose[bone+5]*bytes.getFloat32(at+4,true)+pose[bone+6]*bytes.getFloat32(at+8,true)+pose[bone+7]);}
    assert.ok(Math.abs(instance.root.position.y+instance.entity.mesh.position.y+foot)<0.001,'animated idle feet rest on queried ground');
    assert.equal(session.moveMonsterLocal(slot.id,slot.position.x+5,slot.position.z),true);
    assert.ok(Math.abs(instance.root.rotation.y-Math.PI/2)<1e-8,'movement faces +X');
    session.faceMonsterLocal(slot.id,session.currentSlots[0].position.x,session.currentSlots[0].position.z-10);
    assert.ok(Math.abs(Math.abs(instance.root.rotation.y)-Math.PI)<1e-8,'attack faces -Z');
    assert.equal(instance.animation.currentTechnicalClip,'walk');
    session.update(0.4,100);
    assert.equal(instance.animation.currentTechnicalClip,'stand');
    assert.equal(session.requestMonsterAction(slot.id,'attack').transitionApplied,true);
    assert.equal(instance.animation.currentTechnicalClip,'attack');
    session.update(120,200);
    assert.equal(instance.animation.currentTechnicalClip,'stand','local attack finishes before another chase');
    session.setPlayerController(createPlayerEntity({id:'test',characterClass:'Fighter',mapId:3,worldPosition:session.currentSlots[0].position}));
    session.selectTarget(slot.id);
    assert.equal(session.attemptAttack(1000).status,'ATTACK_STARTED');
    assert.equal(instance.animation.currentTechnicalClip,'damage');
    session.update(10,1100);
    assert.equal(instance.animation.currentTechnicalClip,'stand');
  } finally {session.dispose();bridge.dispose();manager.dispose();}
});

test('default dead dissolve starts after 35 percent and updates alpha until corpse cleanup', async () => {
  const {manager, bridge, facade} = createWorld('core-closure-dissolve');
  try {
    const handle = await facade.spawn({worldId: 45, slug: 'bguardian', package: 'bguardian', x: 0, y: 0, z: 0, hp: 10});
    const instance = manager.get(handle.runtimeId);
    assert.ok(instance);
    const meshMaterial = instance.entity.mesh.material;
    const materials = Array.isArray(meshMaterial) ? meshMaterial : [meshMaterial];
    assert.ok(materials.length > 0);
    const before = materials.map(material => ({opacity: material.uniforms.opacity.value, alphaRef: material.uniforms.alphaRef.value}));

    assert.equal((await facade.death(45))[0].accepted, true);
    assert.equal((await facade.remove(45))[0].accepted, true);
    bridge.update(0.83);
    assert.deepEqual(materials.map(material => ({opacity: material.uniforms.opacity.value, alphaRef: material.uniforms.alphaRef.value})), before, 'dissolve has not started before 35 percent progress');

    bridge.update(0.37);
    for (let index = 0; index < materials.length; index++) {
      assert.equal(materials[index].uniforms.alphaRef.value, 0.01);
      assert.ok(materials[index].uniforms.opacity.value < before[index].opacity);
      assert.equal(materials[index].transparent, true);
    }
    bridge.update(1.2);
    assert.equal(manager.get(handle.runtimeId), undefined);
    assert.equal(manager.pool.activeAllocationCount, 0);
    assert.equal(manager.resources.stats.assetReferences, 0);
    assert.equal(manager.resources.stats.textureReferences, 0);
  } finally {bridge.dispose(); manager.dispose();}
});

test('newer action sequences restart presentation while cross-action priority remains unknown', async () => {
  const {manager, bridge} = createWorld('core-closure-races');
  try {
    await bridge.applySafe({t: 'monsters', add: [{id: 53, model: 'char/monster/bguardian/bguardian', x: 0, z: 0, angle: 0, motion: 'stand', seq: 1, hp: 100}]});
    const target = bridge.get(53);
    const presentation = bridge.getPresentation(53);
    assert.ok(target && presentation);

    const attack = await bridge.applySafe({t: 'monsterAct', id: 53, kind: 'attack', v: 0, seq: 2});
    assert.equal(attack[0].accepted, true);
    const repeatedAttack = await bridge.applySafe({t: 'monsterAct', id: 53, kind: 'attack', v: 0, seq: 3});
    const skillDuringAttack = await bridge.applySafe({t: 'monsterAct', id: 53, kind: 'skill', v: 0, seq: 4});
    assert.equal(repeatedAttack[0].accepted, true, 'a newer sequence restarts the same action clip');
    assert.equal(skillDuringAttack[0].accepted, true, 'a newer sequence begins the supplied action clip');
    assert.equal(presentation.currentAction?.kind, 'skill');
    assert.equal(presentation.currentAction?.sequence, 4);
    assert.match(skillDuringAttack[0].detail, /PWEB_UNKNOWN/);

    const damageDuringAttack = await bridge.applySafe({t: 'damage', from: 1, to: 53, amount: 5, kind: 'normal', hp: 95, mseq: 10});
    assert.equal(damageDuringAttack[0].accepted, true);
    assert.equal(presentation.currentAction?.kind, 'damage', 'positive-HP damage sequence safely replaces the action pose');
    assert.equal(target.instance.root.userData.pwebWorldMonsterMotion, 'damage');

    const skillAfterDamage = await bridge.applySafe({t: 'monsterAct', id: 53, kind: 'skill', v: 0, seq: 11});
    assert.equal(skillAfterDamage[0].accepted, true, 'a later action can begin after the direct technical damage pose');
    assert.equal(presentation.currentAction?.kind, 'skill');
    const damageDuringSkill = await bridge.applySafe({t: 'damage', from: 1, to: 53, amount: 3, kind: 'critical', hp: 92, mseq: 12});
    assert.equal(damageDuringSkill[0].accepted, true, 'a new positive-HP damage sequence safely replaces a pending skill pose');
    assert.equal(presentation.currentAction?.kind, 'damage');
    assert.equal(presentation.currentAction?.sequence, 12);
    const newerDamage = await bridge.applySafe({t: 'damage', from: 1, to: 53, amount: 1, kind: 'normal', hp: 91, mseq: 13});
    assert.equal(newerDamage[0].accepted, true, 'a newer mseq replaces the previous damage presentation');
    assert.equal(presentation.currentAction?.sequence, 13);
    assert.equal(target.instance.root.userData.pwebWorldMonsterSeq, 13);
    assert.equal(Number.isFinite(manager.pool.readPose(target.instance.entity.allocation)[0]), true);
  } finally {bridge.dispose(); manager.dispose();}
});

test('PWeb Monster DOM damage fallback preserves direct projection and timing values', () => {
  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 100);
  camera.position.set(0, 0, 10);
  camera.lookAt(0, 0, 0);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld(true);
  const center = createPWebMonsterDamageVisual({position: new THREE.Vector3(), camera, viewportWidth: 800, viewportHeight: 600, kind: 'critical', amount: 123, worldYOffset: 0});
  assert.ok(center);
  assert.equal(center.text, '123!');
  assert.equal(center.color, '#ffd040');
  assert.equal(center.fontSize, 20);
  assert.equal(center.leftPx, 400);
  assert.equal(center.topPx, 300);
  assert.equal(center.durationMs, 1100);
  assert.equal(center.easing, 'ease-out');
  assert.equal(center.transformTo, 'translate(-50%, -250%)');
  const miss = createPWebMonsterDamageVisual({position: new THREE.Vector3(), camera, viewportWidth: 800, viewportHeight: 600, kind: 'miss', amount: 0, worldYOffset: 0});
  assert.equal(miss?.text, 'Miss');
  assert.equal(miss?.color, '#ccc');
  const behind = createPWebMonsterDamageVisual({position: new THREE.Vector3(0, 0, 20), camera, viewportWidth: 800, viewportHeight: 600, kind: 'normal', amount: 1, worldYOffset: 0});
  assert.equal(behind, null);
});
