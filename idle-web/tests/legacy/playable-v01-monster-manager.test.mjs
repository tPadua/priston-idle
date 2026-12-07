import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile, writeFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {existsSync} from 'node:fs';
import {register, registerHooks} from 'node:module';
import * as THREE from 'three';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
registerHooks({resolve(specifier, context, nextResolve) {
  if (specifier.startsWith('.') && context.parentURL?.startsWith('file:') && !path.extname(specifier)) {
    const candidate = new URL(specifier, context.parentURL);
    for (const extension of ['.ts', '.js', '.mjs']) {
      const file = new URL(`${candidate.href}${extension}`);
      if (existsSync(file)) return nextResolve(file.href, context);
    }
  }
  return nextResolve(specifier, context);
}});
register(new URL('./pweb-typescript-extension-loader.mjs', import.meta.url), import.meta.url);
const catalog = await import('../lib/playable-v01/monster-catalog.ts');
const parser = await import('../lib/runtime-v2/pweb-monster-asset.ts');
const managerModule = await import('../lib/playable-v01/monster-manager.ts');
const resourceModule = await import('../lib/playable-v01/monster-resource-cache.ts');
const gpuSamplesModule = await import('../lib/playable-v01/monster-gpu-samples.ts');
const monsterRuntime = await import('../lib/runtime-v2/pweb-monster-runtime.ts');
const visualStateModule = await import('../lib/playable-v01/monster-visual-state-controller.ts');
const actionModule = await import('../lib/playable-v01/monster-action-controller.ts');
const gameplayBridge = await import('../lib/playable-v01/monster-v01-gameplay-bridge.ts');
const {monsterEntityIdFromRaycastObject} = await import('../lib/render/hover-qa.mjs');

const packageMap = new Map();
const loads = new Map();
const textureLoads = new Map();
const textureDisposals = new Map();

async function loadAsset(identity) {
  const key = `${identity.slug}/${identity.package}`;
  loads.set(key, (loads.get(key) ?? 0) + 1);
  if (!packageMap.has(key)) {
    const dir = path.join(root, 'MOBS', 'RAW', identity.package);
    const [json, bin] = await Promise.all([
      readFile(path.join(dir, `${identity.package}.model.json`)),
      readFile(path.join(dir, `${identity.package}.model.bin`)),
    ]);
    packageMap.set(key, parser.parsePWebMonsterPackage(identity, json, bin));
  }
  return packageMap.get(key);
}

function createCache() {
  return new resourceModule.MonsterResourceCache({
    assetLoader: loadAsset,
    async textureLoader(url) {
      textureLoads.set(url, (textureLoads.get(url) ?? 0) + 1);
      const texture = new THREE.Texture({width: 1, height: 1});
      texture.addEventListener('dispose', () => textureDisposals.set(url, (textureDisposals.get(url) ?? 0) + 1));
      return {texture, bytes: 4};
    },
  });
}

function pickedForStress() {
  const entries = catalog.getPlayableMonsterPackages();
  const select = target => [...entries].sort((a, b) => Math.abs(a.bones - target) - Math.abs(b.bones - target))[0];
  const priority = [select(1), select(15), select(40), select(59), select(101)];
  const identities = new Set(priority.map(row => `${row.slug}/${row.package}`));
  for (const row of entries) {
    if (identities.size >= 50) break;
    identities.add(`${row.slug}/${row.package}`);
  }
  return [...identities].map(value => {
    const [slug, packageName] = value.split('/');
    return entries.find(row => row.slug === slug && row.package === packageName);
  });
}

const spawn = (identity, index = 0) => ({...identity, x: index, y: 0, z: -index});

test('generic Monster manager preserves identity, targeting, animation, swap, and texture refcounts', async () => {
  const scene = new THREE.Scene();
  const cache = createCache();
  const manager = new managerModule.PlayableMonsterManager({scene, resourceCache: cache});
  try {
    const first = await manager.spawn(spawn({slug: 'bguardian', package: 'bguardian'}));
    const second = await manager.spawn(spawn({slug: 'bguardian', package: 'bguardian'}, 2));
    assert.notEqual(first.id, second.id);
    assert.equal(first.identity.slug, 'bguardian');
    assert.equal(loads.get('bguardian/bguardian'), 1, 'same slug/package shares one parsed model asset');
    assert.equal(first.entity.asset, second.entity.asset);
    assert.notEqual(first.entity.allocation.base, second.entity.allocation.base);
    assert.notEqual(first.entity.mesh.material[0], second.entity.mesh.material[0], 'materials remain owned by each visual instance');
    assert.equal(first.entity.mesh.material[0].uniforms.boneBase.value, first.entity.allocation.base);
    assert.equal(second.entity.mesh.material[0].uniforms.boneBase.value, second.entity.allocation.base);
    assert.equal(cache.stats.assetReferences, 2);
    assert.equal(first.animation.initialPoseClip, 'stand');
    assert.ok(first.animation.availableTechnicalClips.includes('stand'));
    assert.throws(() => first.animation.play('__not_declared__'), /does not declare/);

    const poseA = manager.pool.readPose(first.entity.allocation);
    const poseB = manager.pool.readPose(second.entity.allocation);
    first.animation.play('stand');
    first.update(0.25);
    assert.notDeepEqual(manager.pool.readPose(first.entity.allocation), poseA);
    assert.deepEqual(manager.pool.readPose(second.entity.allocation), poseB, 'one instance update does not contaminate another pose');

    first.setSelected(true);
    first.root.rotation.set(0.1, 0.2, 0.3);
    assert.equal(first.root.userData.playableMonsterId, first.id);
    assert.equal(first.root.userData.monsterEntityId, first.id);
    assert.equal(monsterEntityIdFromRaycastObject(first.entity.mesh), first.id);
    assert.equal(manager.nearestTargetable(new THREE.Vector3(0, 0, 0)), first);
    first.setAlive(false);
    assert.equal(manager.registry.targetable().some(record => record.id === first.id), false);
    assert.equal(first.root.visible, false);
    first.setAlive(true);
    assert.equal(first.root.visible, true);

    const oldRoot = first.root;
    const oldId = first.id;
    const oldPosition = first.root.position.clone();
    const oldRotation = first.root.rotation.clone();
    await manager.replace(first.id, {slug: 'ghost', package: 'ghost'});
    assert.equal(first.root, oldRoot, 'package swap retains the targetable Object3D root');
    assert.equal(first.id, oldId, 'package swap retains runtime id');
    assert.deepEqual(first.root.position.toArray(), oldPosition.toArray());
    assert.deepEqual(first.root.rotation.toArray(), oldRotation.toArray());
    assert.equal(first.selected, true);
    assert.equal(first.alive, true);
    assert.deepEqual(first.identity, {slug: 'ghost', package: 'ghost'});
    assert.equal(first.animation.availableTechnicalClips.length > 0, true);
    assert.ok(first.entity.mesh.material.every(material => material.blending === THREE.AdditiveBlending), 'blend=5 runtime regression remains covered');
    await manager.replace(first.id, {slug: 'monmudy', package: 'monmudyjel'});
    assert.equal(first.package, 'monmudyjel');
    assert.ok(first.entity.mesh.material.every(material => material.blending === THREE.AdditiveBlending));

    assert.equal(manager.remove(second.id), true);
    assert.equal(manager.remove(second.id), false);
    assert.equal(scene.children.length, 1);
    assert.equal(manager.metrics.activeBoneAllocations, 1);
    assert.equal(cache.stats.assetReferences, 1);
  } finally {
    manager.dispose();
  }
  assert.equal(scene.children.length, 0);
  assert.equal(cache.stats.assetReferences, 0);
  assert.equal(cache.stats.assetEntries, 0);
  assert.equal(cache.stats.textureReferences, 0);
  assert.equal(cache.stats.textureEntries, 0);
});

test('same package references survive nine removals and release textures after the final instance', async () => {
  const disposedBefore = [...textureDisposals.values()].reduce((sum, count) => sum + count, 0);
  const cache = createCache();
  const manager = new managerModule.PlayableMonsterManager({resourceCache: cache});
  try {
    const instances = await Promise.all(Array.from({length: 10}, (_, index) => manager.spawn(spawn({slug: 'bguardian', package: 'bguardian'}, index))));
    assert.equal(cache.stats.assetReferences, 10);
    assert.equal(cache.stats.assetEntries, 1);
    assert.equal(cache.stats.textureEntries, 5);
    assert.equal(cache.stats.textureReferences, 50);
    assert.equal(manager.metrics.activeBoneAllocations, 10);
    for (const instance of instances.slice(1)) manager.remove(instance.id);
    assert.equal(manager.size, 1);
    assert.equal(cache.stats.assetReferences, 1);
    assert.ok(cache.stats.textureReferences > 0);
    assert.equal([...textureDisposals.values()].reduce((sum, count) => sum + count, 0), disposedBefore, 'shared textures remain live for the last owner');
    manager.remove(instances[0].id);
    assert.equal(manager.size, 0);
    assert.equal(manager.metrics.activeBoneAllocations, 0);
    await new Promise(resolve => setImmediate(resolve));
    assert.ok([...textureDisposals.values()].reduce((sum, count) => sum + count, 0) > disposedBefore, 'last release disposes decoded texture resources');
  } finally {manager.dispose();}
});

test('Monster visual states use PWeb evidence, metadata variants, one-shot timing, and explicit unknowns', async () => {
  const manager = new managerModule.PlayableMonsterManager({resourceCache: createCache()});
  try {
    const bguardian = await manager.spawn(spawn({slug: 'bguardian', package: 'bguardian'}));
    const goblinchief = await manager.spawn(spawn({slug: 'goblinchief', package: 'goblinchief'}, 1));
    const iceserpent = await manager.spawn(spawn({slug: 'iceserpent', package: 'iceserpent'}, 2));

    assert.equal(bguardian.visualState.resolve('stand').status, 'PWEB_DIRECT_PACKAGE');
    assert.equal(bguardian.visualState.resolve('stand', 'STRICT_PWEB').playable, true);
    assert.equal(bguardian.getVisualStateEvidence('stand').classification, 'DIRECT_PACKAGE');
    assert.equal(visualStateModule.getVisualStateEvidence({slug: 'goblinchief', package: 'goblinchief'}, 'attack').classification, 'GENERIC_CONTRACT_COMPATIBLE');
    assert.equal(bguardian.visualState.resolve('attack').status, 'PWEB_DIRECT_PACKAGE');
    assert.deepEqual(bguardian.visualState.resolve('attack').availableClips, ['attack', 'attack2']);
    assert.equal(bguardian.visualState.resolve('damage').status, 'PWEB_DIRECT_PACKAGE');
    assert.equal(bguardian.visualState.resolve('skill').status, 'PWEB_DIRECT_PACKAGE');
    const attack = bguardian.visualState.play('attack', {motionIndex: 1});
    assert.deepEqual(attack.eventFrames, [18, 33]);
    assert.equal(attack.classification, 'DIRECT_PACKAGE');
    assert.equal(attack.nextStateKnown, true);
    assert.equal(attack.nextState, 'stand');
    assert.equal(attack.transitionApplied, true);
    assert.deepEqual(bguardian.getCurrentMotionEvents().events, [{frame: 18, seconds: 18 / 35}, {frame: 33, seconds: 33 / 35}]);
    assert.equal(bguardian.animation.currentTechnicalClip, 'attack2');
    assert.equal(bguardian.entity.currentFrame, 0, 'PWeb play resets the frame on clip change');
    bguardian.update(0.1);
    assert.ok(bguardian.entity.currentFrame > 0);
    assert.deepEqual(bguardian.getCurrentMotionEvents().eventsCrossedThisUpdate.map(event => event.frame), []);
    bguardian.update((18 / 35) - 0.1);
    assert.deepEqual(bguardian.getCurrentMotionEvents().eventsCrossedThisUpdate.map(event => event.frame), [18]);
    assert.equal(bguardian.getCurrentMotionEvents().currentTick, bguardian.entity.currentFrame);
    const interruptedDamage = bguardian.visualState.play('damage');
    assert.equal(interruptedDamage.classification, 'DIRECT_PACKAGE');
    assert.equal(interruptedDamage.transitionApplied, false);
    assert.match(interruptedDamage.reason, /PWEB_UNKNOWN interruption behavior/);
    assert.equal(bguardian.animation.currentTechnicalClip, 'attack2', 'unknown interruption is not given an invented priority');
    bguardian.update(attack.durationSeconds);
    assert.equal(bguardian.visualState.currentState, 'stand', 'PWeb Monster attack busy interval returns to stand');
    assert.equal(bguardian.animation.currentTechnicalClip, 'stand');
    assert.equal(bguardian.entity.currentFrame, 0);
    assert.deepEqual(bguardian.getCurrentMotionEvents().eventsCrossedThisUpdate.map(event => event.frame), [33], 'event coordinates from the update that completed the one-shot remain queryable');

    const damage = bguardian.visualState.play('damage');
    assert.equal(damage.clip, 'damage');
    bguardian.update(damage.durationSeconds + 0.01);
    assert.equal(bguardian.visualState.currentState, 'stand');

    const skill = bguardian.requestVisualState('skill', {policy: 'STRICT_PWEB'});
    assert.equal(skill.classification, 'DIRECT_PACKAGE');
    assert.equal(skill.transitionApplied, true);
    bguardian.update(skill.durationSeconds + 0.01);
    assert.equal(bguardian.visualState.currentState, 'stand', 'the public preview busy timer also returns skill to stand');

    const previousClip = bguardian.animation.currentTechnicalClip;
    assert.equal(bguardian.visualState.resolve('walk').status, 'PWEB_UNKNOWN');
    assert.equal(bguardian.visualState.resolve('walk').technicalClipPresent, true);
    assert.deepEqual(bguardian.visualState.resolve('walk').availableClips, []);
    assert.equal(bguardian.visualState.play('walk').playable, false);
    assert.equal(bguardian.visualState.resolve('dead').status, 'PWEB_UNKNOWN');
    assert.equal(bguardian.visualState.resolve('dead').technicalClipPresent, true);
    assert.equal(bguardian.visualState.play('dead').playable, false);
    assert.equal(bguardian.animation.currentTechnicalClip, previousClip, 'unknown semantic states do not change the selected technical clip');

    assert.equal(goblinchief.visualState.resolve('stand').status, 'PWEB_INFERRED');
    assert.equal(goblinchief.visualState.resolve('attack').status, 'PWEB_GENERIC_CONTRACT_COMPATIBLE');
    assert.equal(goblinchief.visualState.resolve('damage').status, 'PWEB_INFERRED');
    assert.equal(goblinchief.visualState.resolve('skill').status, 'PWEB_UNKNOWN');
    assert.equal(iceserpent.visualState.resolve('attack').status, 'PWEB_GENERIC_CONTRACT_COMPATIBLE');
    assert.equal(iceserpent.visualState.resolve('skill').status, 'PWEB_GENERIC_CONTRACT_COMPATIBLE');
    const strictGeneric = goblinchief.visualState.play('attack');
    assert.equal(strictGeneric.classification, 'GENERIC_CONTRACT_COMPATIBLE');
    assert.equal(strictGeneric.policy, 'STRICT_PWEB');
    assert.equal(strictGeneric.policyAllowed, true);
    assert.equal(strictGeneric.transitionApplied, true, 'strict policy accepts the observed generic consumer contract while preserving its distinct classification');
    goblinchief.setTechnicalClip('stand');
    const strictInferredDamage = goblinchief.visualState.play('damage');
    assert.equal(strictInferredDamage.classification, 'INFERRED_METADATA');
    assert.equal(strictInferredDamage.policy, 'STRICT_PWEB');
    assert.equal(strictInferredDamage.policyAllowed, false);
    assert.equal(strictInferredDamage.transitionApplied, false);
    const experimentalInferred = goblinchief.visualState.play('damage', {policy: 'V01_EXPERIMENTAL'});
    assert.equal(experimentalInferred.classification, 'INFERRED_METADATA');
    assert.equal(experimentalInferred.nextStateKnown, false, 'experimental metadata alone does not inherit the preview return rule');
    assert.equal(experimentalInferred.transitionApplied, true);
    assert.equal(iceserpent.visualState.play('skill', {policy: 'V01_EXPERIMENTAL'}).clip, 'skill');
    iceserpent.setTechnicalClip('walk');
    assert.equal(iceserpent.visualState.currentState, null, 'technical clip selection does not assign state semantics');
    assert.equal(iceserpent.technicalClipAvailable('walk'), true);

    const frameBeforeReplay = 4;
    bguardian.animation.play('stand');
    bguardian.update(frameBeforeReplay / 35);
    assert.ok(bguardian.entity.currentFrame > 0);
    bguardian.animation.play('stand');
    assert.equal(bguardian.entity.currentFrame, 0, 'replaying the same clip restarts at frame zero like PWeb');
  } finally {manager.dispose();}
});

test('generic PWeb action resolution, attack fallback, UNKNOWN kinds, and V01 gameplay bridge remain separate', async () => {
  const manager = new managerModule.PlayableMonsterManager({resourceCache: createCache()});
  try {
    const goblin = await manager.spawn(spawn({slug: 'goblinchief', package: 'goblinchief'}));
    const fallback = await manager.spawn(spawn({slug: 'armbeetle', package: 'armbeetle'}, 1));
    const noAttack = await manager.spawn(spawn({slug: 'bal_crystal', package: 'bal_crystal'}, 2));

    assert.deepEqual(actionModule.PWEB_MONSTER_ACTION_KIND_CATALOG.map(row => row.kind), ['attack', 'skill']);
    const genericAttack = actionModule.resolveMonsterActionClip(goblin.identity, 'attack');
    assert.equal(genericAttack.classification, 'GENERIC_CONTRACT_COMPATIBLE');
    assert.equal(genericAttack.supported, true);
    assert.equal(genericAttack.policyAllowed, true);
    assert.equal(genericAttack.fallbackUsed, false);
    assert.ok(goblin.entity.asset.metadata.clips[genericAttack.clip]);
    const started = goblin.requestAction('attack');
    assert.equal(started.transitionApplied, true);
    assert.equal(started.nextStateKnown, false, 'generic consumer does not prove an automatic return state');

    const skillFallback = fallback.requestAction('skill', {variantIndex: 3});
    assert.equal(skillFallback.supported, true);
    assert.equal(skillFallback.classification, 'GENERIC_CONTRACT_COMPATIBLE');
    assert.equal(skillFallback.fallbackUsed, true);
    assert.equal(skillFallback.selectedMotionState, 'attack');
    assert.equal(skillFallback.clip, 'attack');
    assert.equal(skillFallback.transitionApplied, true);
    assert.equal(skillFallback.nextStateKnown, false);

    const initialNoAttackClip = noAttack.animation.currentTechnicalClip;
    const unavailable = noAttack.requestAction('attack');
    assert.equal(unavailable.supported, false);
    assert.equal(unavailable.classification, 'UNKNOWN');
    assert.equal(unavailable.transitionApplied, false);
    assert.equal(noAttack.animation.currentTechnicalClip, initialNoAttackClip, 'missing generic motion leaves the previous pose selected');
    assert.equal(noAttack.technicalClipAvailable('attack'), true, 'a literal technical clip alone is not a generic action mapping');

    const unobservedDamageKind = goblin.requestAction('damage');
    assert.equal(unobservedDamageKind.supported, false, 'damage is a direct preview clip call, not an observed monsterAct event.kind');
    assert.equal(unobservedDamageKind.classification, 'UNKNOWN');
    const bridgeAttack = gameplayBridge.resolveV01GameplayMonsterVisual(goblin, 'attack_started');
    assert.equal(bridgeAttack.boundary, 'V01_GAMEPLAY_INFRA');
    assert.equal(bridgeAttack.allowed, true);
    assert.equal(bridgeAttack.classification, 'GENERIC_CONTRACT_COMPATIBLE');
    const death = gameplayBridge.resolveV01GameplayMonsterVisual(goblin, 'died');
    assert.equal(death.allowed, false);
    assert.equal(death.classification, 'UNKNOWN');
    assert.equal(death.clip, null);
    const localDamageStrict = gameplayBridge.resolveV01GameplayMonsterVisual(goblin, 'took_damage');
    assert.equal(localDamageStrict.allowed, false);
    const localDamageExperimental = gameplayBridge.resolveV01GameplayMonsterVisual(goblin, 'took_damage', 'V01_EXPERIMENTAL');
    assert.equal(localDamageExperimental.allowed, true);
    assert.equal(localDamageExperimental.classification, 'INFERRED_METADATA');
  } finally {manager.dispose();}
});

test('PWeb timing equations are exact at known ticks, loop boundaries, and one-shot clamps', async () => {
  const manager = new managerModule.PlayableMonsterManager({resourceCache: createCache()});
  try {
    const instance = await manager.spawn(spawn({slug: 'bguardian', package: 'bguardian'}));
    const clip = instance.entity.asset.metadata.clips.stand;
    const end = (clip.samples - 1) * clip.step;
    assert.equal(monsterRuntime.PWEB_MONSTER_DEFAULT_SPEED, 35);
    assert.equal(monsterRuntime.advancePWebMonsterFrame(clip, 0, 1 / 35), 1, 'one source tick advances exactly one frame unit');
    assert.equal(monsterRuntime.advancePWebMonsterFrame(clip, 0, end / 35), 0, 'exact loop period wraps to source frame zero');
    assert.equal(monsterRuntime.advancePWebMonsterFrame(clip, end - 1, 2 / 35), 1, 'loop wraps the excess ticks at the clip extent');
    const oneShot = instance.entity.asset.metadata.clips.attack;
    const oneShotEnd = (oneShot.samples - 1) * oneShot.step;
    assert.equal(monsterRuntime.advancePWebMonsterFrame(oneShot, oneShotEnd - 1, 2 / 35), oneShotEnd, 'one-shot clamps at its final frame');
    assert.equal((oneShot.samples - 1) * oneShot.step / 35, (oneShot.samples - 1) * oneShot.step / monsterRuntime.PWEB_MONSTER_DEFAULT_SPEED);
    assert.throws(() => instance.update(-1), /finite and non-negative/);
  } finally {manager.dispose();}
});

test('heterogeneous 1/10/25/50 instance stress allocates distinct bone spans and clears on dispose', async () => {
  const candidates = pickedForStress();
  assert.equal(candidates.length, 50);
  const summary = [];
  for (const count of [1, 10, 25, 50]) {
    const cache = createCache();
    const manager = new managerModule.PlayableMonsterManager({resourceCache: cache});
    const started = performance.now();
    const selected = candidates.slice(0, count);
    const instances = await Promise.all(selected.map((entry, index) => manager.spawn(spawn(entry, index))));
    const allocations = instances.map(instance => instance.entity.allocation);
    assert.equal(new Set(allocations.map(value => value.base)).size, count);
    assert.equal(manager.metrics.activeBoneAllocations, count);
    assert.equal(manager.metrics.usedBoneSlots, selected.reduce((sum, entry) => sum + entry.bones, 0));
    const spans = allocations.map(({base, count: bones}) => [base, base + bones]).sort((a, b) => a[0] - b[0]);
    for (let index = 1; index < spans.length; index++) assert.ok(spans[index - 1][1] <= spans[index][0], 'bone-pool allocations never overlap');
    let semanticAnimations = 0;
    for (const instance of instances) {
      const child = new THREE.Group();
      instance.entity.mesh.add(child);
      assert.equal(monsterEntityIdFromRaycastObject(instance.entity.mesh), instance.id);
      assert.equal(monsterEntityIdFromRaycastObject(child), instance.id, 'raycast child resolves the stable Monster runtime ID');
      const pose = manager.pool.readPose(instance.entity.allocation);
      assert.equal(pose.length, instance.entity.asset.metadata.bones * 12);
      const requestedState = ['attack', 'damage', 'skill'][instance.id.charCodeAt(instance.id.length - 1) % 3];
      const stateResult = instance.requestVisualState(requestedState, {policy: 'V01_EXPERIMENTAL'});
      if (stateResult.transitionApplied) semanticAnimations++;
      else instance.setTechnicalClip(instance.animation.availableTechnicalClips.find(name => name !== 'stand') ?? 'stand');
      assert.equal(instance.animation.isPlaying, true);
    }
    manager.update(1 / 60);
    const isolatedPose = manager.pool.readPose(instances.at(-1).entity.allocation);
    instances[0].update(1 / 35);
    assert.deepEqual(manager.pool.readPose(instances.at(-1).entity.allocation), isolatedPose, 'a single active animation update does not mutate any other Monster palette');
    for (const instance of instances) assert.ok(manager.pool.readPose(instance.entity.allocation).every(Number.isFinite));
    if (count === 50) assert.equal(instances.filter(instance => instance.animation.isPlaying).length, 50);
    summary.push({count, activeAnimations: instances.filter(instance => instance.animation.isPlaying).length, semanticAnimations, elapsedMs: performance.now() - started, metrics: manager.metrics});
    manager.dispose();
    assert.equal(manager.pool.activeAllocationCount, 0);
  }
  assert.equal(summary.at(-1).count, 50);
  console.log(`MONSTER_STRESS_V1 ${JSON.stringify(summary)}`);
});

test('one logical Monster survives 100 package swaps without identity, transform, raycast, or cache loss', async () => {
  const entries = [...catalog.getPlayableMonsterPackages()];
  const identities = entries.slice(1, 101);
  assert.equal(identities.length, 100);
  const scene = new THREE.Scene();
  const cache = createCache();
  const manager = new managerModule.PlayableMonsterManager({scene, resourceCache: cache});
  try {
    const instance = await manager.spawn({...spawn(entries[0], 4), rotation: [0.1, 0.2, 0.3]});
    const stableId = instance.id;
    const stableRoot = instance.root;
    const stablePosition = instance.root.position.toArray();
    const stableRotation = instance.root.rotation.toArray();
    instance.setSelected(true);
    for (const identity of identities) {
      await manager.replace(stableId, identity);
      assert.equal(instance.id, stableId);
      assert.equal(instance.root, stableRoot);
      assert.deepEqual(instance.root.position.toArray(), stablePosition);
      assert.deepEqual(instance.root.rotation.toArray(), stableRotation);
      assert.equal(instance.selected, true);
      assert.deepEqual(instance.identity, {slug: identity.slug, package: identity.package});
      assert.equal(monsterEntityIdFromRaycastObject(instance.entity.mesh), stableId);
      assert.equal(manager.metrics.activeBoneAllocations, 1);
      assert.equal(cache.stats.assetReferences, 1);
      assert.equal(cache.stats.textureReferences, instance.entity.asset.textureRefs.length);
    }
    assert.deepEqual(manager.list().map(value => value.id), [stableId]);
  } finally {manager.dispose();}
  assert.equal(scene.children.length, 0);
  assert.equal(cache.stats.assetReferences, 0);
  assert.equal(cache.stats.textureReferences, 0);
  assert.equal(manager.pool.activeAllocationCount, 0);
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(cache.stats.textureEntries, 0);
});

test('one logical Monster soaks all 184 slug/package relations and writes isolated swap results', async () => {
  const entries = [...catalog.getPlayableMonsterPackages()];
  const scene = new THREE.Scene();
  const cache = createCache();
  const manager = new managerModule.PlayableMonsterManager({scene, resourceCache: cache});
  const first = entries[0];
  const instance = await manager.spawn({...spawn(first, 7), rotation: [0.2, 0.4, 0.6]});
  const stableId = instance.id;
  const stableRoot = instance.root;
  const stablePosition = instance.root.position.toArray();
  const stableRotation = instance.root.rotation.toArray();
  instance.setSelected(true);
  const targetProxy = instance.createTargetHitProxy(new THREE.Vector3(24, 24, 24));
  const soakRows = [];

  for (const identity of entries) {
    let error = '';
    try {
      await manager.replace(stableId, identity);
      assert.equal(instance.id, stableId);
      assert.equal(instance.root, stableRoot);
      assert.deepEqual(instance.root.position.toArray(), stablePosition);
      assert.deepEqual(instance.root.rotation.toArray(), stableRotation);
      assert.equal(instance.selected, true);
      assert.deepEqual(instance.identity, {slug: identity.slug, package: identity.package});
      assert.equal(instance.entity.asset.metadata.bones, identity.bones);
      assert.equal(monsterEntityIdFromRaycastObject(targetProxy), stableId);
      assert.equal(manager.resolveRaycastTarget(targetProxy), instance);
      assert.equal(manager.metrics.activeBoneAllocations, 1);
      assert.equal(cache.stats.assetReferences, 1);
      assert.equal(cache.stats.textureReferences, instance.entity.asset.textureRefs.length);
    } catch (caught) {error = String(caught?.stack ?? caught);}
    soakRows.push({slug: identity.slug, package: identity.package, status: error ? 'FAIL' : 'PASS', preserved_id: instance.id === stableId, preserved_root: instance.root === stableRoot, preserved_position: JSON.stringify(instance.root.position.toArray()) === JSON.stringify(stablePosition), preserved_rotation: JSON.stringify(instance.root.rotation.toArray()) === JSON.stringify(stableRotation), bones: instance.entity.asset.metadata.bones, bone_allocations: manager.metrics.activeBoneAllocations, asset_references: cache.stats.assetReferences, texture_references: cache.stats.textureReferences, error});
  }

  const fields = Object.keys(soakRows[0]);
  const csvCell = value => `"${String(value ?? '').replaceAll('"', '""')}"`;
  const csv = [fields.join(','), ...soakRows.map(row => fields.map(field => csvCell(row[field])).join(','))].join('\r\n') + '\r\n';
  await writeFile(path.join(root, 'MOBS', 'REPORTS', 'PWEB_MONSTER_PACKAGE_SWAP_SOAK_V1.csv'), csv, 'utf8');
  assert.equal(soakRows.length, 184);
  assert.equal(new Set(soakRows.map(row => `${row.slug}/${row.package}`)).size, 184);
  assert.equal(soakRows.filter(row => row.status === 'PASS').length, 184, 'a failed relation is recorded but does not terminate the loop');
  manager.remove(stableId);
  assert.equal(manager.size, 0);
  assert.equal(manager.registry.allActive().length, 0);
  assert.equal(manager.resolveRaycastTarget(targetProxy), null);
  assert.equal(manager.metrics.activeBoneAllocations, 0);
  assert.equal(cache.stats.assetReferences, 0);
  assert.equal(cache.stats.textureReferences, 0);
  manager.dispose();
  assert.equal(scene.children.length, 0);
  console.log(`MONSTER_PACKAGE_SWAP_SOAK_V1 rows=${soakRows.length} pass=${soakRows.filter(row => row.status === 'PASS').length} fail=${soakRows.filter(row => row.status === 'FAIL').length}`);
});

test('bind-pose bounds, opt-in invisible target helper, and spatial queries stay separate from visuals', async () => {
  const manager = new managerModule.PlayableMonsterManager({resourceCache: createCache()});
  try {
    const small = await manager.spawn({...spawn({slug: 'bguardian', package: 'bguardian'}, 0), scale: 1});
    const other = await manager.spawn(spawn({slug: 'goblinchief', package: 'goblinchief'}, 30));
    const visualScale = small.entity.mesh.scale.toArray();
    const originalBounds = small.boundsLocal;
    const proxy = small.createTargetHitProxy(new THREE.Vector3(28, 28, 28));
    const proxyBox = new THREE.Box3().setFromObject(proxy);
    assert.ok(proxyBox.getSize(new THREE.Vector3()).x >= 28);
    assert.ok(proxyBox.getSize(new THREE.Vector3()).y >= 28);
    assert.equal(proxy.material.colorWrite, false);
    assert.equal(proxy.material.depthWrite, false);
    assert.equal(proxy.material.depthTest, false);
    assert.deepEqual(small.entity.mesh.scale.toArray(), visualScale, 'selection helper never scales the visible model');
    assert.deepEqual(small.boundsLocal.min.toArray(), originalBounds.min.toArray(), 'reported geometry bounds exclude the V0.1 helper');
    assert.equal(small.boundsHeightWorld, small.boundsWorld.getSize(new THREE.Vector3()).y);
    const center = small.boundsCenterWorld;
    const raycaster = new THREE.Raycaster(new THREE.Vector3(center.x, center.y, center.z + 100), new THREE.Vector3(0, 0, -1));
    const hit = raycaster.intersectObject(proxy, false)[0];
    assert.ok(hit, 'invisible proxy remains raycastable');
    assert.equal(manager.resolveRaycastTarget(hit.object), small);
    assert.equal(manager.resolveRaycastTarget(small.entity.mesh), small);
    assert.equal(manager.allActive().length, 2);
    assert.equal(manager.targetable().length, 2);
    assert.equal(manager.nearestTargetable(new THREE.Vector3(0, 0, 0)), small);
    assert.deepEqual(manager.withinRadius(new THREE.Vector3(0, 0, 0), 2).map(item => item.id), [small.id]);

    small.setAlive(false);
    assert.equal(manager.targetable().some(item => item.id === small.id), false);
    assert.equal(manager.withinRadius(new THREE.Vector3(0, 0, 0), 2).some(item => item.id === small.id), false);
    assert.equal(manager.resolveRaycastTarget(proxy), null, 'dead local gameplay entity is rejected even if the ray intersects its proxy');
    assert.equal(manager.allActive().length, 2, 'all-active includes local-dead until disposal');
    small.setAlive(true);
    const previousPackageBounds = small.boundsLocal.getSize(new THREE.Vector3()).toArray();
    await manager.replace(small.id, {slug: 'itechnician', package: 'itechnician'});
    assert.notDeepEqual(small.boundsLocal.getSize(new THREE.Vector3()).toArray(), previousPackageBounds);
    assert.equal(manager.resolveRaycastTarget(proxy), small, 'proxy identity survives replacement and resizes to the current package');
  } finally {manager.dispose();}
});

test('10/25/50 Monster multi-instance soak mixes replacements, clips, states, selection, removal, and recreation', async () => {
  const candidates = pickedForStress();
  const results = [];
  for (const count of [10, 25, 50]) {
    const cache = createCache();
    const manager = new managerModule.PlayableMonsterManager({resourceCache: cache});
    let instances = await Promise.all(candidates.slice(0, count).map((entry, index) => manager.spawn(spawn(entry, index))));
    let requests = 0, applied = 0, replacements = 0, recreated = 0;
    try {
      for (let cycle = 0; cycle < 6; cycle++) {
        for (let index = 0; index < instances.length; index++) {
          const instance = instances[index];
          const identity = candidates[(index + cycle * 7) % candidates.length];
          const beforeId = instance.id;
          const beforePosition = instance.root.position.toArray();
          const beforeRotation = instance.root.rotation.toArray();
          await manager.replace(instance.id, identity);
          replacements++;
          assert.equal(instance.id, beforeId, 'package replacement retains logical ID');
          assert.deepEqual(instance.root.position.toArray(), beforePosition);
          assert.deepEqual(instance.root.rotation.toArray(), beforeRotation);
          instance.setSelected((cycle + index) % 2 === 0);
          const requested = instance.requestAction(cycle % 2 === 0 ? 'attack' : 'skill', {policy: 'STRICT_PWEB', variantIndex: cycle + index});
          requests++;
          if (requested.transitionApplied) applied++;
          if (!requested.transitionApplied) {
            const state = instance.requestVisualState(['attack', 'damage', 'skill'][cycle % 3], {policy: 'V01_EXPERIMENTAL'});
            requests++;
            if (state.transitionApplied) applied++;
          }
          const technical = instance.animation.availableTechnicalClips[(cycle + index) % instance.animation.availableTechnicalClips.length];
          if (technical) instance.setTechnicalClip(technical);
        }
        manager.update(1 / 60);
        for (const instance of instances) {
          assert.equal(instance.entity.allocation.count, instance.entity.asset.metadata.bones);
          assert.ok(manager.pool.readPose(instance.entity.allocation).every(Number.isFinite));
          assert.equal(manager.resolveRaycastTarget(instance.entity.mesh), instance.alive ? instance : null);
        }
        const removed = instances.pop();
        assert.ok(removed);
        manager.remove(removed.id);
        assert.equal(manager.resolveRaycastTarget(removed.root), null);
        const entry = candidates[(cycle * 11) % candidates.length];
        const newInstance = await manager.spawn(spawn(entry, count + cycle));
        instances.push(newInstance);
        recreated++;
        const toggled = instances[cycle % instances.length];
        toggled.setAlive(false);
        assert.equal(manager.resolveRaycastTarget(toggled.entity.mesh), null);
        toggled.setAlive(true);
      }
      assert.equal(instances.length, count);
      assert.equal(manager.metrics.activeBoneAllocations, count);
      assert.equal(cache.stats.assetReferences, count);
      assert.equal(manager.targetable().length, count);
      results.push({count, cycles: 6, replacements, requests, applied, recreated, activeBoneAllocations: manager.metrics.activeBoneAllocations, assetReferences: cache.stats.assetReferences, textureReferences: cache.stats.textureReferences});
    } finally {
      manager.dispose();
      assert.equal(manager.metrics.activeBoneAllocations, 0);
      assert.equal(cache.stats.assetReferences, 0);
      assert.equal(cache.stats.textureReferences, 0);
    }
  }
  console.log(`MONSTER_MULTI_INSTANCE_SOAK_V1 ${JSON.stringify(results)}`);
  assert.deepEqual(results.map(row => row.count), [10, 25, 50]);
});

test('dispose matrix covers pending clips, dead-local respawn, disposeAll, shared owners, and cache release', async () => {
  const cache = createCache();
  const manager = new managerModule.PlayableMonsterManager({resourceCache: cache});
  try {
    const first = await manager.spawn(spawn({slug: 'bguardian', package: 'bguardian'}));
    const second = await manager.spawn(spawn({slug: 'bguardian', package: 'bguardian'}, 1));
    const third = await manager.spawn(spawn({slug: 'death_knight', package: 'death_knight'}, 2));
    first.requestAction('attack');
    second.requestAction('attack');
    third.setAlive(false);
    assert.equal(manager.registry.targetable().length, 2);
    manager.disposeAll();
    assert.equal(manager.size, 0);
    assert.equal(manager.registry.allActive().length, 0);
    assert.equal(manager.metrics.activeBoneAllocations, 0);
    assert.equal(cache.stats.assetReferences, 0);
    assert.equal(cache.stats.textureReferences, 0);
    const respawned = await manager.spawn(spawn({slug: 'death_knight', package: 'death_knight'}));
    assert.equal(respawned.alive, true);
    assert.equal(manager.resolveRaycastTarget(respawned.entity.mesh), respawned);
    respawned.requestAction('attack');
    assert.equal(manager.remove(respawned.id), true, 'pending one-shot disposal releases its instance palette and leases');
    assert.equal(manager.resolveRaycastTarget(respawned.root), null);
    assert.equal(manager.metrics.activeBoneAllocations, 0);
    assert.equal(cache.stats.assetReferences, 0);
    assert.equal(cache.stats.textureReferences, 0);
    assert.throws(() => respawned.update(1 / 60), /disposed/);
  } finally {manager.dispose();}
});

test('Monster update cost is sampled at 1/10/25/50 with and without animation uploads', async () => {
  const candidates = pickedForStress();
  const results = [];
  const frames = 60;
  for (const count of [1, 10, 25, 50]) {
    const manager = new managerModule.PlayableMonsterManager({resourceCache: createCache()});
    try {
      const instances = await Promise.all(candidates.slice(0, count).map((entry, index) => manager.spawn(spawn(entry, index))));
      for (const instance of instances) instance.animation.pause();
      for (let frame = 0; frame < 5; frame++) manager.update(1 / 60);
      let start = performance.now();
      for (let frame = 0; frame < frames; frame++) manager.update(1 / 60);
      const pausedMsPerFrame = (performance.now() - start) / frames;
      for (const instance of instances) instance.setTechnicalClip(instance.animation.availableTechnicalClips[0]);
      for (let frame = 0; frame < 5; frame++) manager.update(1 / 60);
      start = performance.now();
      for (let frame = 0; frame < frames; frame++) manager.update(1 / 60);
      const activeMsPerFrame = (performance.now() - start) / frames;
      results.push({count, frames, pausedMsPerFrame, pausedMsPerInstance: pausedMsPerFrame / count, activeMsPerFrame, activeMsPerInstance: activeMsPerFrame / count});
      assert.equal(manager.metrics.activeBoneAllocations, count);
    } finally {manager.dispose();}
  }
  console.log(`MONSTER_UPDATE_PERF_V1 ${JSON.stringify(results)}`);
  assert.deepEqual(results.map(row => row.count), [1, 10, 25, 50]);
});

test('performance soak records median/p95 CPU update cost for technical clips and evidence-aware transitions', async () => {
  const candidates = pickedForStress();
  const rows = [];
  const frames = 150;
  const percentile = (values, fraction) => [...values].sort((a, b) => a - b)[Math.min(values.length - 1, Math.ceil(values.length * fraction) - 1)];
  for (const count of [1, 10, 25, 50]) {
    const manager = new managerModule.PlayableMonsterManager({resourceCache: createCache()});
    try {
      const instances = await Promise.all(candidates.slice(0, count).map((entry, index) => manager.spawn(spawn(entry, index))));
      for (const instance of instances) {
        const technical = instance.animation.availableTechnicalClips.find(name => name !== 'stand') ?? 'stand';
        instance.setTechnicalClip(technical);
      }
      for (let warmup = 0; warmup < 20; warmup++) manager.update(1 / 60);
      const technicalSamples = [];
      for (let frame = 0; frame < frames; frame++) {
        const started = performance.now();
        manager.update(1 / 60);
        technicalSamples.push(performance.now() - started);
      }
      rows.push({count, mode: 'TECHNICAL_ANIMATION', frames, medianUpdateMs: percentile(technicalSamples, 0.5), p95UpdateMs: percentile(technicalSamples, 0.95), acceptedTransitions: 0, technicalFallbacks: 0});

      const transitionSamples = [];
      let acceptedTransitions = 0, technicalFallbacks = 0;
      const states = ['attack', 'skill', 'damage'];
      for (let frame = 0; frame < frames; frame++) {
        const started = performance.now();
        const state = states[frame % states.length];
        for (let index = 0; index < instances.length; index++) {
          const instance = instances[index];
          const request = state === 'attack' || state === 'skill'
            ? instance.requestAction(state, {policy: 'STRICT_PWEB', variantIndex: frame + index})
            : null;
          if (request?.transitionApplied) {acceptedTransitions++;continue;}
          const visual = instance.requestVisualState(state, {policy: 'V01_EXPERIMENTAL'});
          if (visual.transitionApplied) acceptedTransitions++;
          else {
            const clip = instance.animation.availableTechnicalClips.find(name => name !== 'stand') ?? 'stand';
            instance.setTechnicalClip(clip);
            technicalFallbacks++;
          }
        }
        manager.update(1 / 60);
        transitionSamples.push(performance.now() - started);
        // Complete one-shots between measured iterations; this call is not included in transition samples.
        manager.update(10);
      }
      rows.push({count, mode: 'VISUAL_STATE_TRANSITION_REQUEST_AND_UPDATE', frames, medianUpdateMs: percentile(transitionSamples, 0.5), p95UpdateMs: percentile(transitionSamples, 0.95), acceptedTransitions, technicalFallbacks});
      assert.equal(manager.metrics.activeBoneAllocations, count);
    } finally {manager.dispose();}
  }
  const fields = Object.keys(rows[0]);
  const csvCell = value => `"${String(value ?? '').replaceAll('"', '""')}"`;
  const csv = [fields.join(','), ...rows.map(row => fields.map(field => csvCell(row[field])).join(','))].join('\r\n') + '\r\n';
  await writeFile(path.join(root, 'MOBS', 'REPORTS', 'PWEB_MONSTER_PERFORMANCE_SOAK_V1.csv'), csv, 'utf8');
  console.log(`MONSTER_PERFORMANCE_SOAK_V1 ${JSON.stringify(rows)}`);
  assert.equal(rows.length, 8);
  assert.ok(rows.filter(row => row.mode === 'VISUAL_STATE_TRANSITION_REQUEST_AND_UPDATE').every(row => row.acceptedTransitions > 0));
});

test('duplicate BIN package identities remain independent runtime asset identities', async () => {
  const originalLoads = loads.get('coldeye/coldeye') ?? 0;
  const variantLoads = loads.get('coldeye/redeye') ?? 0;
  const cache = createCache();
  const manager = new managerModule.PlayableMonsterManager({resourceCache: cache});
  try {
    const original = await manager.spawn(spawn({slug: 'coldeye', package: 'coldeye'}));
    const variant = await manager.spawn(spawn({slug: 'coldeye', package: 'redeye'}, 1));
    assert.notEqual(original.entity.asset, variant.entity.asset);
    assert.deepEqual(original.identity, {slug: 'coldeye', package: 'coldeye'});
    assert.deepEqual(variant.identity, {slug: 'coldeye', package: 'redeye'});
    assert.equal(loads.get('coldeye/coldeye') - originalLoads, 1);
    assert.equal(loads.get('coldeye/redeye') - variantLoads, 1);
  } finally {manager.dispose();}
});

test('40-package GPU smoke sample and 184-relation literal clip coverage remain deterministic', async () => {
  const samples = gpuSamplesModule.getPWebMonsterGpuSamples(40);
  assert.equal(samples.length, 40);
  assert.equal(new Set(samples.map(row => `${row.slug}/${row.package}`)).size, 40);
  assert.ok(samples.some(row => row.slug === 'ghost' && row.package === 'ghost'));
  assert.ok(samples.some(row => row.slug === 'monmudy' && row.package === 'monmudyjel'));
  assert.ok(samples.some(row => row.bones === 1));
  assert.ok(samples.some(row => row.bones === 101));
  const gpuCsv = await readFile(path.join(root, 'MOBS', 'REPORTS', 'PWEB_MONSTER_GPU_SMOKE_V1.csv'), 'utf8');
  const gpuRows = gpuCsv.trim().split(/\r?\n/).slice(1);
  assert.equal(gpuRows.length, 40);
  assert.ok(gpuRows.every(line => line.split(',')[13] === '"PASS"' && line.split(',')[14] === '"PASS"'));
  assert.equal(new Set(gpuRows.map(line => line.split(',')[15]).filter(value => value !== '""')).size, 7);
  const coverageCsv = await readFile(path.join(root, 'MOBS', 'REPORTS', 'PWEB_MONSTER_CLIP_COVERAGE_V1.csv'), 'utf8');
  const coverageRows = coverageCsv.trim().split(/\r?\n/).slice(1);
  assert.equal(coverageRows.length, 184);
  assert.equal(new Set(coverageRows.map(line => line.split(',')[0])).size, 165);
  assert.ok(coverageRows.every(line => line.includes('"CLIP_NAMES_READ"')));
  const visualCoverage = JSON.parse(await readFile(path.join(root, 'MOBS', 'REPORTS', 'PWEB_MONSTER_VISUAL_STATE_COVERAGE_V1.json'), 'utf8'));
  assert.equal(visualCoverage.summary.relations, 184);
  assert.equal(visualCoverage.summary.uniqueSlugs, 165);
  assert.deepEqual(visualCoverage.summary.coverage.walk, {direct: 0, inferred: 0, unknown: 184, available: 0, missing: 184, percentAvailable: 0, literalClipPresent: 173});
  assert.deepEqual(visualCoverage.summary.coverage.dead, {direct: 0, inferred: 0, unknown: 184, available: 0, missing: 184, percentAvailable: 0, literalClipPresent: 148});
  assert.deepEqual(visualCoverage.summary.coverage.attack, {direct: 2, inferred: 165, unknown: 17, available: 167, missing: 17, percentAvailable: 90.76, literalClipPresent: 177});
  assert.equal(visualCoverage.source.bundleSha256, '3f0c8d5bc2da8f3e22c593192866ff22ae6b92e691932d7d93469cda11f09634');
  const stateSmoke = JSON.parse(await readFile(path.join(root, 'MOBS', 'REPORTS', 'PWEB_MONSTER_VISUAL_STATE_GPU_SMOKE_V1.json'), 'utf8'));
  assert.equal(stateSmoke.testedRelations, 33);
  assert.equal(stateSmoke.goldenRelations, 3);
  assert.equal(stateSmoke.additionalRelations, 30);
  assert.equal(stateSmoke.passed, 33);
  assert.deepEqual(stateSmoke.failures, []);
  assert.deepEqual(new Set(stateSmoke.rows.filter(row => row.sample_kind === 'V01_GOLDEN').map(row => `${row.slug}/${row.package}`)), new Set(['bguardian/bguardian', 'goblinchief/goblinchief', 'iceserpent/iceserpent']));
  assert.ok(stateSmoke.rows.filter(row => row.sample_kind === 'ADDITIONAL_PACKAGE').every(row => row.transition_count === 6 && row.gpu_status === 'PASS' && row.pose_status === 'PASS' && row.dispose_status === 'PASS'));
});

test('state evidence index, 184-relation matrix, and package bounds reports are complete', async () => {
  const reportRoot = path.join(root, 'MOBS', 'REPORTS');
  const [matrix, bounds, consumerIndex, gpuV1] = await Promise.all([
    readFile(path.join(reportRoot, 'PWEB_MONSTER_VISUAL_STATE_MATRIX_V2.json'), 'utf8').then(JSON.parse),
    readFile(path.join(reportRoot, 'PWEB_MONSTER_BOUNDS_V1.json'), 'utf8').then(JSON.parse),
    readFile(path.join(reportRoot, 'PWEB_MONSTER_STATE_CONSUMER_INDEX_V1.md'), 'utf8'),
    readFile(path.join(reportRoot, 'PWEB_MONSTER_VISUAL_STATE_GPU_SMOKE_V1.json'), 'utf8').then(JSON.parse),
  ]);
  assert.equal(matrix.summary.relations, 184);
  assert.equal(matrix.summary.uniqueSlugs, 165);
  assert.equal(matrix.summary.matrixRows, 1104);
  assert.equal(matrix.summary.technicalClipSamples, 1025);
  assert.equal(matrix.summary.technicalSamplesPassed, 945);
  assert.equal(matrix.summary.semanticTransitionsPassed, 614);
  assert.equal(matrix.summary.returnToStandPassed, 430);
  assert.deepEqual(matrix.summary.timingFailures, []);
  assert.deepEqual(matrix.summary.poseFailures, []);
  assert.deepEqual(matrix.summary.disposeFailures, []);
  assert.deepEqual(matrix.summary.errors, []);
  assert.equal(matrix.rows.some(row => row.clip_results.includes(':FAIL:')), false);
  assert.equal(bounds.summary.relations, 184);
  assert.equal(bounds.summary.passed, 184);
  assert.deepEqual(bounds.summary.failures, []);
  assert.match(consumerIndex, /index-DDYWfAAO\.js/);
  assert.match(consumerIndex, /pweb-live-bundle\.js/);
  assert.match(consumerIndex, /Direct Monster package\/state evidence remains limited/);
  assert.equal(gpuV1.testedRelations, 33);
  assert.equal(gpuV1.passed, 33);
  assert.deepEqual(gpuV1.failures, []);
});
