import {mkdir, readFile, writeFile} from 'node:fs/promises';
import {existsSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {createRequire, registerHooks} from 'node:module';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const webRoot = path.join(root, 'idle-web');
const require = createRequire(path.join(webRoot, 'package.json'));
const THREE = require('three');
registerHooks({resolve(specifier, context, nextResolve) {
  if (specifier.startsWith('.') && context.parentURL?.startsWith('file:') && !path.extname(specifier)) {
    const candidate = new URL(specifier, context.parentURL);
    for (const extension of ['.ts', '.js', '.mjs']) {
      const file = new URL(`${candidate.href}${extension}`);
      if (existsSync(file)) return nextResolve(file.href);
    }
  }
  return nextResolve(specifier);
}});

const catalog = await import(pathToFileURL(path.join(webRoot, 'lib/playable-v01/monster-catalog.ts')).href);
const parser = await import(pathToFileURL(path.join(webRoot, 'lib/runtime-v2/pweb-monster-asset.ts')).href);
const cacheModule = await import(pathToFileURL(path.join(webRoot, 'lib/playable-v01/monster-resource-cache.ts')).href);
const managerModule = await import(pathToFileURL(path.join(webRoot, 'lib/playable-v01/monster-manager.ts')).href);
const bridgeModule = await import(pathToFileURL(path.join(webRoot, 'lib/playable-v01/monster-world-visual-bridge.ts')).href);
const presentationModule = await import(pathToFileURL(path.join(webRoot, 'lib/playable-v01/monster-presentation-controller.ts')).href);
const {getPlayableMonsterPackages, V01_GOLDEN_MONSTERS} = catalog;
const states = ['stand', 'walk', 'run', 'attack', 'skill', 'damage', 'dead'];
const identities = [...getPlayableMonsterPackages()].sort((a, b) => `${a.slug}/${a.package}`.localeCompare(`${b.slug}/${b.package}`));
if (identities.length !== 184 || new Set(identities.map(row => row.slug)).size !== 165) throw new Error(`Expected 184 relations / 165 slugs, got ${identities.length} / ${new Set(identities.map(row => row.slug)).size}`);

async function assetLoader(identity) {
  const directory = path.join(root, 'MOBS', 'RAW', identity.package);
  const [json, bin] = await Promise.all([
    readFile(path.join(directory, `${identity.package}.model.json`)),
    readFile(path.join(directory, `${identity.package}.model.bin`)),
  ]);
  return parser.parsePWebMonsterPackage(identity, json, bin);
}
function createManager() {
  const cache = new cacheModule.MonsterResourceCache({
    assetLoader,
    async textureLoader() {return {texture: new THREE.Texture({width: 1, height: 1}), bytes: 4};},
  });
  return new managerModule.PlayableMonsterManager({resourceCache: cache});
}
function finitePose(manager, instance) {
  const pose = manager.pool.readPose(instance.entity.allocation);
  return {finite: pose.length === instance.entity.asset.metadata.bones * 12 && pose.every(Number.isFinite), components: pose.length, maxAbs: pose.reduce((m, x) => Math.max(m, Math.abs(x)), 0)};
}
function poseDelta(before, after) {
  if (before.length !== after.length) return {maxAbsDelta: null, changedComponents: null, status: 'LENGTH_MISMATCH'};
  let maxAbsDelta = 0, changedComponents = 0;
  for (let index = 0; index < before.length; index++) {
    const delta = Math.abs(after[index] - before[index]);
    if (delta > 1e-6) changedComponents++;
    maxAbsDelta = Math.max(maxAbsDelta, delta);
  }
  return {maxAbsDelta, changedComponents, status: 'MEASURED'};
}
function packageEvents(instance, clipName) {
  return (instance.entity.asset.metadata.motions ?? []).filter(motion => motion.clip === clipName).map(motion => ({state: motion.state, key: motion.key, events: motion.events ?? []}));
}
function csvCell(value) {const serialized = value !== null && typeof value === 'object' ? JSON.stringify(value) : String(value ?? '');return `"${serialized.replaceAll('"', '""')}"`;}
function percentile(values, fraction) {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.ceil(fraction * sorted.length) - 1)];
}
const summaryNow = () => new Date().toISOString();

// 184 relations × seven public World/action states. The same manager, runtime,
// and presentation controller used by the game are exercised; textures are 1×1
// placeholders because this is an offline CPU/runtime test, not GPU evidence.
const matrixManager = createManager();
const matrixRows = [];
const movementRows = [];
const hoverRows = [];
let sequence = 1;
for (let relationIndex = 0; relationIndex < identities.length; relationIndex++) {
  const identity = identities[relationIndex];
  let instance = null;
  let presentation = null;
  let loadError = '';
  try {
    instance = await matrixManager.spawn({...identity, x: 0, y: 0, z: 0});
    presentation = new presentationModule.PWebMonsterPresentationController(instance);
  } catch (error) {loadError = errorText(error);}
  if (instance && presentation) {
    try {
      const materialValue = instance.entity.mesh.material;
      const materials = Array.isArray(materialValue) ? materialValue : [materialValue];
      const expectedHover = [40 / 256, 60 / 256, 60 / 256];
      const readTints = () => materials.map(material => {
        const tint = material.uniforms?.tint?.value;
        return tint ? [tint.x, tint.y, tint.z] : null;
      });
      presentation.setHovered(true);
      const hoverTints = readTints();
      const hoverPass = hoverTints.length === materials.length && hoverTints.every(tint => !!tint && tint.every((value, index) => Math.abs(value - expectedHover[index]) < 1e-6));
      presentation.setHovered(false);
      const neutralTints = readTints();
      const neutralPass = neutralTints.every(tint => !!tint && tint.every(value => Math.abs(value) < 1e-7));
      hoverRows.push({slug: identity.slug, package: identity.package, materials: materials.length, hoveredTintPass: hoverPass, neutralRestorePass: neutralPass, status: hoverPass && neutralPass ? 'PASS' : 'FAIL'});
    } catch (error) {hoverRows.push({slug: identity.slug, package: identity.package, materials: 0, hoveredTintPass: false, neutralRestorePass: false, status: 'FAIL', error: errorText(error)});}
    const requestedTransitions = [
      {from: 'stand', to: 'walk'},
      {from: 'walk', to: 'run'},
      {from: 'run', to: 'walk'},
      {from: 'walk', to: 'stand', trigger: 'move-stop'},
    ];
    let previous = 'stand';
    for (const requested of requestedTransitions) {
      const result = presentation.applyWorldMotion(requested.to, sequence++, true);
      presentation.update(1 / 35);
      const expectedClip = instance.technicalClipAvailable(requested.to)
        ? requested.to
        : requested.to === 'run'
          ? (instance.technicalClipAvailable('walk') ? 'walk' : null)
          : (instance.technicalClipAvailable('stand') ? 'stand' : null);
      const resolvedAsObserved = result.selectedClip === expectedClip
        && result.applied === (expectedClip !== null)
        && (expectedClip !== null || result.classification === 'PWEB_UNKNOWN');
      const status = resolvedAsObserved ? expectedClip === null ? 'PWEB_UNKNOWN_EXPECTED' : 'PASS' : 'FAIL';
      movementRows.push({slug: identity.slug, package: identity.package, from: previous, to: requested.to, trigger: requested.trigger ?? 'world-motion', selected_clip: result.selectedClip, fallback: result.fallback, classification: result.classification, evidence: 'PWEB_MONSTER_WORLD_PLAYMOTION_CONSUMER', status});
      previous = requested.to;
    }
  } else {
    hoverRows.push({slug: identity.slug, package: identity.package, materials: 0, hoveredTintPass: false, neutralRestorePass: false, status: 'LOAD_FAIL', error: loadError});
    for (const [from, to, trigger] of [['stand','walk','world-motion'],['walk','run','world-motion'],['run','walk','world-motion'],['walk','stand','move-stop']]) movementRows.push({slug: identity.slug, package: identity.package, from, to, trigger, selected_clip: '', fallback: '', classification: 'PWEB_UNKNOWN', evidence: 'NONE', status: 'LOAD_FAIL'});
  }
  for (const state of states) {
    const row = {slug: identity.slug, package: identity.package, bones: instance?.entity.asset.metadata.bones ?? '', state, requested_clip: '', selected_clip: '', evidence: 'PWEB_UNKNOWN', evidence_source: 'NONE', fallback: '', loop: null, one_shot: 'UNKNOWN', resolution: 'PWEB_UNKNOWN', completion: 'UNKNOWN', next_state: null, events: {resolutionFrames: [], packageMotions: [], crossedThisUpdate: []}, pose_delta_max_abs: null, pose_delta_changed_components: null, hover_status: hoverRows.at(-1)?.status ?? 'LOAD_FAIL', hover_materials: hoverRows.at(-1)?.materials ?? 0, pose_status: instance ? 'NOT_RUN' : 'NOT_CREATED', dispose_status: '', error: loadError};
    if (instance && presentation) {
      try {
        const poseBefore = matrixManager.pool.readPose(instance.entity.allocation);
        const seq = sequence++;
        let resolved = null;
        let poseDeltaCaptured = false;
        if (state === 'attack' || state === 'skill') {
          presentation.applyWorldMotion('stand', seq, true);
          const result = presentation.requestWorldAction(state, sequence++, 0);
          resolved = result;
          row.requested_clip = result.clip ?? '';
          row.selected_clip = result.transitionApplied ? result.clip ?? '' : '';
          row.evidence = result.classification;
          row.evidence_source = result.evidenceSource;
          row.fallback = result.fallbackUsed ? `PWEB_${result.selectedMotionState}_FALLBACK` : 'NONE';
          row.resolution = result.transitionApplied ? result.classification : result.supported ? 'PWEB_UNKNOWN_NOT_APPLIED' : 'PWEB_UNKNOWN_UNRESOLVED';
          row.completion = result.nextStateKnown ? 'PWEB_DIRECT_STAND_RETURN' : result.transitionApplied ? 'PWEB_UNKNOWN' : 'NOT_STARTED';
          row.next_state = result.nextState;
          if (result.transitionApplied && result.nextStateKnown && result.clip) {
            const clip = instance.entity.asset.metadata.clips?.[result.clip];
            const seconds = clip ? Math.max(0, (clip.samples - 1) * clip.step / 35) + .05 : 0;
            const sampleDelta = 1 / 35;
            presentation.update(sampleDelta);
            const sampledPose = matrixManager.pool.readPose(instance.entity.allocation);
            const delta = poseDelta(poseBefore, sampledPose);
            row.pose_delta_max_abs = delta.maxAbsDelta;
            row.pose_delta_changed_components = delta.changedComponents;
            poseDeltaCaptured = true;
            presentation.update(Math.max(0, seconds - sampleDelta));
            if (presentation.currentAction?.completion !== 'COMPLETED') throw new Error(`${state} known completion did not return to stand`);
          }
        } else if (state === 'damage') {
          presentation.applyWorldMotion('stand', seq, true);
          const result = presentation.applyDamage({t: 'damage', from: 0, to: relationIndex + 1, amount: 1, kind: 'normal', hp: 99, mseq: sequence++});
          resolved = result;
          row.requested_clip = 'damage';
          row.selected_clip = result.flinchClip ?? '';
          row.evidence = 'PWEB_PARTIAL';
          row.evidence_source = 'PWEB_MONSTER_DAMAGE_CONSUMER';
          row.fallback = result.flinchClip === 'stand' ? 'DEFAULT_STAND' : result.flinchClip === 'damage' ? 'NONE' : 'UNRESOLVED';
          row.resolution = result.flinchRequested ? 'PWEB_DIRECT' : 'PWEB_UNKNOWN_NOT_APPLIED';
          row.completion = 'PWEB_UNKNOWN';
          row.next_state = null;
        } else {
          const result = presentation.applyWorldMotion(state, seq, true);
          resolved = result;
          row.requested_clip = state;
          row.selected_clip = result.selectedClip ?? '';
          row.evidence = result.classification;
          row.evidence_source = 'PWEB_MONSTER_WORLD_PLAYMOTION_CONSUMER';
          row.fallback = result.fallback;
          row.resolution = result.classification;
          row.completion = ['stand', 'walk', 'run'].includes(state) ? 'WORLD_OWNED_LOOP' : state === 'dead' ? 'WORLD_REMOVE_OR_RETENTION_OWNED' : 'PWEB_UNKNOWN';
          row.next_state = ['stand', 'walk', 'run'].includes(state) ? 'NEXT_WORLD_MOTION' : null;
        }
        if (!poseDeltaCaptured) presentation.update(1 / 35);
        const clipName = row.selected_clip;
        const clipMetadata = clipName ? instance.entity.asset.metadata.clips?.[clipName] : null;
        row.loop = clipMetadata?.loop ?? null;
        row.one_shot = clipMetadata ? (clipMetadata.loop ? 'NO' : 'YES') : 'UNKNOWN';
        row.events = {
          resolutionFrames: resolved?.eventFrames ?? [],
          packageMotions: clipName ? packageEvents(instance, clipName) : [],
          crossedThisUpdate: instance.getCurrentMotionEvents()?.eventsCrossedThisUpdate ?? [],
        };
        const pose = finitePose(matrixManager, instance);
        if (!poseDeltaCaptured) {
          const poseAfter = matrixManager.pool.readPose(instance.entity.allocation);
          const delta = poseDelta(poseBefore, poseAfter);
          row.pose_delta_max_abs = delta.maxAbsDelta;
          row.pose_delta_changed_components = delta.changedComponents;
        }
        row.pose_status = pose.finite ? 'PASS' : 'FAIL';
        if (!pose.finite) throw new Error(`non-finite pose (${pose.components} components)`);
      } catch (error) {
        row.pose_status = 'FAIL';
        row.resolution = 'FAIL';
        row.error ||= errorText(error);
      }
    } else row.resolution = 'LOAD_FAIL';
    matrixRows.push(row);
  }
  if (presentation) presentation.dispose();
  if (instance) {
    const before = matrixManager.metrics.activeBoneAllocations;
    const rootObject = instance.root;
    matrixManager.remove(instance.id);
    const status = rootObject.parent === null && matrixManager.metrics.activeBoneAllocations === before - 1 ? 'PASS' : 'FAIL';
    for (const row of matrixRows.slice(-states.length)) row.dispose_status = status;
  } else for (const row of matrixRows.slice(-states.length)) row.dispose_status = 'NOT_CREATED';
  if ((relationIndex + 1) % 20 === 0 || relationIndex + 1 === identities.length) console.log(`STATE_MATRIX ${relationIndex + 1}/${identities.length}`);
}
matrixManager.dispose();

// 100,000 seeded mixed operations across a shuffled full 184-relation identity deck.
const soakManager = createManager();
const bridge = new bridgeModule.PWebMonsterWorldVisualBridge(soakManager, {serverScope: 'monster-core-closure-100k'});
const SOAK_SEED = 0x6d6f6e73;
let randomState = SOAK_SEED >>> 0;
function nextRandom() {randomState ^= randomState << 13; randomState ^= randomState >>> 17; randomState ^= randomState << 5; return (randomState >>> 0) / 0x1_0000_0000;}
const soakIdentityDeck = [...identities];
for (let index = soakIdentityDeck.length - 1; index > 0; index--) {const swap = Math.floor(nextRandom() * (index + 1)); [soakIdentityDeck[index], soakIdentityDeck[swap]] = [soakIdentityDeck[swap], soakIdentityDeck[index]];}
const soakIdentities = identities;
const worldIds = Array.from({length: 16}, (_, index) => index + 1);
let eventSequence = 1;
let runtimeErrors = 0;
const operationCounts = {movement: 0, action: 0, damage: 0, selectionHover: 0, targetResolve: 0, packageReplacement: 0, removeRespawn: 0};
const identitiesObserved = new Set();
let invariantChecks = 0;
for (const id of worldIds) {
  const identity = soakIdentityDeck[id - 1];
  await bridge.applySafe({t: 'monsters', add: [{id, model: `char/monster/${identity.slug}/${identity.package}`, x: id, z: -id, angle: 0, motion: 'stand', seq: 0, hp: 100}]});
  identitiesObserved.add(`${identity.slug}/${identity.package}`);
}
const soakStarted = performance.now();
const movementCycle = ['stand', 'walk', 'run'];
let identityCursor = worldIds.length;
for (let transition = 0; transition < 100_000; transition++) {
  const id = worldIds[Math.floor(nextRandom() * worldIds.length)];
  const nextSeq = eventSequence++;
  const target = bridge.get(id);
  const presentation = bridge.getPresentation(id);
  if (!target || !presentation) {runtimeErrors++; continue;}
  if (transition > 0 && transition % 97 === 0) {
    const identity = soakIdentityDeck[identityCursor++ % soakIdentityDeck.length];
    await soakManager.replace(target.instanceId, identity);
    identitiesObserved.add(`${identity.slug}/${identity.package}`);
    const reset = await bridge.applySafe({t: 'monsters', update: [{id, motion: 'stand', seq: nextSeq}]});
    if (reset.some(row => row.reason === 'EVENT_ERROR' || row.reason === 'INVALID_EVENT')) runtimeErrors++;
    operationCounts.packageReplacement++;
  } else if (transition > 0 && transition % 131 === 0) {
    const identity = soakIdentityDeck[Math.floor(nextRandom() * soakIdentityDeck.length)];
    identitiesObserved.add(`${identity.slug}/${identity.package}`);
    const death = await bridge.applySafe({t: 'monsters', update: [{id, motion: 'dead', seq: nextSeq}]});
    if (death.some(row => row.reason === 'EVENT_ERROR' || row.reason === 'INVALID_EVENT') || bridge.isTargetable(id)) runtimeErrors++;
    const removed = await bridge.applySafe({t: 'monsters', remove: [id]});
    bridge.update(2.4);
    const add = await bridge.applySafe({t: 'monsters', add: [{id, model: `char/monster/${identity.slug}/${identity.package}`, x: id, z: -id, angle: 0, motion: 'stand', seq: eventSequence++, hp: 100}]});
    if (!bridge.get(id) || !bridge.getPresentation(id) || add.some(row => row.reason === 'EVENT_ERROR' || row.reason === 'INVALID_EVENT') || removed.some(row => row.reason === 'EVENT_ERROR' || row.reason === 'INVALID_EVENT')) runtimeErrors++;
    operationCounts.removeRespawn++;
  } else {
    const operation = Math.floor(nextRandom() * 6);
    if (operation <= 1) {
      const motion = movementCycle[Math.floor(nextRandom() * movementCycle.length)];
      const result = await bridge.applySafe({t: 'monsters', update: [{id, motion, seq: nextSeq, x: id + Math.floor(nextRandom() * 7), z: -id - Math.floor(nextRandom() * 11)}]});
      if (result.some(row => row.reason === 'EVENT_ERROR' || row.reason === 'INVALID_EVENT')) runtimeErrors++;
      operationCounts.movement++;
    } else if (operation === 2) {
      const kind = nextRandom() < .5 ? 'attack' : 'skill';
      const result = await bridge.applySafe({t: 'monsterAct', id, kind, v: Math.floor(nextRandom() * 4), seq: nextSeq});
      if (result.some(row => row.reason === 'EVENT_ERROR' || row.reason === 'INVALID_EVENT')) runtimeErrors++;
      operationCounts.action++;
    } else if (operation === 3) {
      const hp = Math.floor(nextRandom() * 101);
      const hit = await bridge.applySafe({t: 'damage', from: 0, to: id, amount: Math.floor(nextRandom() * 40), kind: nextRandom() < .08 ? 'critical' : 'normal', hp, mseq: nextSeq});
      if (hit.some(row => row.reason === 'EVENT_ERROR' || row.reason === 'INVALID_EVENT')) runtimeErrors++;
      if (hp === 0 && bridge.get(id)?.state.motion === 'dead') runtimeErrors++;
      operationCounts.damage++;
    } else if (operation === 4) {
      const selected = nextRandom() < .5, hovered = nextRandom() < .5;
      presentation.setSelected(selected);
      presentation.setHovered(hovered);
      if (presentation.isSelected !== selected || presentation.isHovered !== hovered) runtimeErrors++;
      operationCounts.selectionHover++;
    } else {
      const resolved = bridge.resolveTarget(target.object);
      if (!resolved || resolved.instanceId !== target.instanceId || !bridge.isTargetable(id)) runtimeErrors++;
      operationCounts.targetResolve++;
    }
  }
  bridge.update(1 / 60);
  if ((transition + 1) % 1000 === 0) {
    invariantChecks++;
    if (bridge.registry.size !== worldIds.length || soakManager.size !== worldIds.length || soakManager.pool.activeAllocationCount !== worldIds.length) runtimeErrors++;
    for (const activeId of worldIds) {
      const active = bridge.get(activeId);
      if (!active || !bridge.getPresentation(activeId) || !finitePose(soakManager, active.instance).finite) runtimeErrors++;
      else identitiesObserved.add(`${active.instance.slug}/${active.instance.package}`);
    }
  }
}
const soakElapsedMs = performance.now() - soakStarted;
bridge.update(2.4);
const soakBeforeDispose = {visuals: soakManager.size, worldIds: bridge.registry.size, boneAllocations: soakManager.pool.activeAllocationCount, assetReferences: soakManager.resources.stats.assetReferences, textureReferences: soakManager.resources.stats.textureReferences, runtimeErrors};
await bridge.applySafe({t: 'monsters', remove: [...worldIds]});
bridge.update(2.4);
const soakAfterDispose = {visuals: soakManager.size, worldIds: bridge.registry.size, boneAllocations: soakManager.pool.activeAllocationCount, assetEntries: soakManager.resources.stats.assetEntries, textureEntries: soakManager.resources.stats.textureEntries, assetReferences: soakManager.resources.stats.assetReferences, textureReferences: soakManager.resources.stats.textureReferences};
bridge.dispose();
soakManager.dispose();

// Seven already-audited duplicate-BIN groups: keep slug/package identity and
// ensure motion/material state never aliases between live visual instances.
const duplicateAudit = JSON.parse(await readFile(path.join(root, 'MOBS/REPORTS/PWEB_MONSTER_DUPLICATE_BIN_AUDIT.json'), 'utf8'));
const duplicateManager = createManager();
const duplicateRows = [];
for (const group of duplicateAudit.groups) {
  const active = [];
  try {
    for (const entry of group.packages) {
      const identity = entry.identity;
      const instance = await duplicateManager.spawn({...identity, x: 0, y: 0, z: 0});
      const presentation = new presentationModule.PWebMonsterPresentationController(instance);
      presentation.applyWorldMotion('stand', 1, true);
      presentation.setHovered(active.length === 0);
      presentation.update(.1);
      const material = instance.entity.mesh.material[0];
      active.push({identity, instance, presentation, material, texture: material.uniforms?.map?.value, allocationBase: instance.boneAllocationBase});
    }
    const identityUnique = new Set(active.map(row => `${row.instance.slug}/${row.instance.package}`)).size === active.length;
    const materialUnique = new Set(active.map(row => row.material)).size === active.length;
    const textureUnique = active.every(row => !!row.texture) && new Set(active.map(row => row.texture)).size === active.length;
    const allocationUnique = new Set(active.map(row => row.allocationBase)).size === active.length;
    const poseFinite = active.every(row => finitePose(duplicateManager, row.instance).finite);
    const tintIndependent = active.every((row, index) => {
      const tint = row.material.uniforms.tint.value;
      return index === 0 ? tint.x > 0 || tint.y > 0 || tint.z > 0 : tint.x === 0 && tint.y === 0 && tint.z === 0;
    });
    duplicateRows.push({group: group.group, packages: active.map(row => `${row.identity.slug}/${row.identity.package}`), textureRefs: active.map(row => row.instance.entity.asset.metadata.materials[0]?.texture ?? null), identityUnique, materialUnique, textureUnique, allocationUnique, poseFinite, tintIndependent, status: identityUnique && materialUnique && textureUnique && allocationUnique && poseFinite && tintIndependent ? 'PASS' : 'FAIL'});
  } finally {
    for (const row of active) {row.presentation.setHovered(false);row.presentation.dispose();duplicateManager.remove(row.instance.id);}
  }
}
const duplicateSoakSummary = {groups: duplicateRows.length, packages: duplicateRows.reduce((sum, row) => sum + row.packages.length, 0), pass: duplicateRows.filter(row => row.status === 'PASS').length, failures: duplicateRows.filter(row => row.status !== 'PASS')};
duplicateManager.dispose();

// 50 simultaneously live visuals receive mixed World movement/action/damage/
// selection/death/remove/respan updates. Timing is Node CPU only, not GPU FPS.
const stressManager = createManager();
const stressBridge = new bridgeModule.PWebMonsterWorldVisualBridge(stressManager, {serverScope: 'monster-finalization-50'});
const stressIds = Array.from({length: 50}, (_, index) => index + 1);
const goldenIds = V01_GOLDEN_MONSTERS;
const stressIdentities = stressIds.map((_, index) => goldenIds[index % goldenIds.length]);
const addStress = async () => stressBridge.applySafe({t: 'monsters', add: stressIds.map((id, index) => ({id, model: `char/monster/${stressIdentities[index].slug}/${stressIdentities[index].package}`, x: id, z: id % 7, angle: 0, motion: 'stand', seq: 0, hp: 100}))});
const stressAddStarted = performance.now();
await addStress();
const stressCreateMs = performance.now() - stressAddStarted;
const updateSamples = [];
const eventSamples = [];
const stressCounts = {transitions: 0, appliedActions: 0, rejectedActions: 0, damage: 0, removeRespawn: 0, targetHover: 0};
let stressSeq = 1000;
let stressDamageSeq = 2000;
const measuredUpdate = delta => {const started = performance.now(); stressBridge.update(delta); updateSamples.push(performance.now() - started);};
for (let round = 0; round < 50; round++) {
  for (const motion of ['walk', 'run', 'stand']) {
    const started = performance.now();
    await stressBridge.applySafe({t: 'monsters', update: stressIds.map(id => ({id, motion, seq: ++stressSeq}))});
    eventSamples.push((performance.now() - started) / stressIds.length);
    stressCounts.transitions += stressIds.length;
    measuredUpdate(1 / 60);
  }
  for (const kind of ['attack', 'skill']) {
    const started = performance.now();
    const results = await Promise.all(stressIds.map(id => stressBridge.applySafe({t: 'monsterAct', id, kind, v: round, seq: ++stressSeq})));
    eventSamples.push((performance.now() - started) / stressIds.length);
    stressCounts.transitions += stressIds.length;
    stressCounts.appliedActions += results.flat().filter(row => row.accepted).length;
    stressCounts.rejectedActions += results.flat().filter(row => !row.accepted).length;
    measuredUpdate(1.5);
  }
  {
    const started = performance.now();
    await stressBridge.applySafe({t: 'damage', from: 0, to: stressIds[0], amount: 3, kind: 'normal', hp: 90, mseq: ++stressDamageSeq});
    for (const id of stressIds.slice(1)) await stressBridge.applySafe({t: 'damage', from: 0, to: id, amount: 3, kind: 'normal', hp: 90, mseq: ++stressDamageSeq});
    eventSamples.push((performance.now() - started) / stressIds.length);
    stressCounts.transitions += stressIds.length;
    stressCounts.damage += stressIds.length;
    measuredUpdate(1 / 35);
  }
  for (const id of stressIds) {
    const presentation = stressBridge.getPresentation(id);
    presentation?.setSelected(round % 2 === 0);
    presentation?.setHovered(round % 2 === 1);
  }
  stressCounts.transitions += stressIds.length * 2;
  stressCounts.targetHover += stressIds.length;
  measuredUpdate(1 / 60);

  const deathStarted = performance.now();
  await stressBridge.applySafe({t: 'monsters', update: stressIds.map(id => ({id, motion: 'dead', seq: ++stressSeq}))});
  await stressBridge.applySafe({t: 'monsters', remove: stressIds});
  stressCounts.transitions += stressIds.length * 2;
  measuredUpdate(2.4);
  await addStress();
  eventSamples.push((performance.now() - deathStarted) / stressIds.length);
  stressCounts.transitions += stressIds.length;
  stressCounts.removeRespawn += stressIds.length;
}
const stressLive = {visuals: stressManager.size, targets: stressBridge.targetable().length, bones: stressManager.pool.activeAllocationCount, assetReferences: stressManager.resources.stats.assetReferences, textureReferences: stressManager.resources.stats.textureReferences};
await stressBridge.applySafe({t: 'monsters', remove: stressIds});
stressBridge.update(2.4);
const stressAfterDispose = {visuals: stressManager.size, worldIds: stressBridge.registry.size, bones: stressManager.pool.activeAllocationCount, assets: stressManager.resources.stats.assetEntries, textures: stressManager.resources.stats.textureEntries, assetReferences: stressManager.resources.stats.assetReferences, textureReferences: stressManager.resources.stats.textureReferences};
stressBridge.dispose();
stressManager.dispose();

const matrixSummary = {
  relations: identities.length,
  uniqueSlugs: new Set(identities.map(row => row.slug)).size,
  states: states.length,
  rows: matrixRows.length,
  rowsEvaluated: matrixRows.length,
  appliedTransitions: matrixRows.filter(row => !!row.selected_clip).length,
  unknownOrUnresolved: matrixRows.filter(row => row.resolution.includes('UNKNOWN') || row.resolution === 'LOAD_FAIL').length,
  stateBreakdown: states.map(state => {
    const rows = matrixRows.filter(row => row.state === state);
    return {
      state,
      relations: rows.length,
      applied: rows.filter(row => !!row.selected_clip).length,
      unknownOrUnresolved: rows.filter(row => row.resolution.includes('UNKNOWN') || row.resolution === 'LOAD_FAIL').length,
      resolutions: Object.fromEntries([...new Set(rows.map(row => row.resolution))].sort().map(resolution => [resolution, rows.filter(row => row.resolution === resolution).length])),
    };
  }),
  finitePosePass: matrixRows.filter(row => row.pose_status === 'PASS').length,
  disposePassRelations: new Set(matrixRows.filter(row => row.dispose_status === 'PASS').map(row => `${row.slug}/${row.package}`)).size,
  rowsWithEvidence: matrixRows.filter(row => row.evidence !== 'PWEB_UNKNOWN' && row.evidence_source !== 'NONE').length,
  rowsWithLoopMetadata: matrixRows.filter(row => row.loop !== null).length,
  rowsWithPoseDelta: matrixRows.filter(row => row.pose_delta_max_abs !== null).length,
  directStandReturns: matrixRows.filter(row => row.completion === 'PWEB_DIRECT_STAND_RETURN').length,
  declaredEventMotionRows: matrixRows.filter(row => row.events?.packageMotions?.length).length,
  failures: matrixRows.filter(row => row.pose_status === 'FAIL' || row.dispose_status === 'FAIL' || row.error),
};
const hoverSummary = {
  relations: hoverRows.length,
  relationPass: hoverRows.filter(row => row.status === 'PASS').length,
  materialsTested: hoverRows.reduce((sum, row) => sum + (row.materials ?? 0), 0),
  hoverTintFailures: hoverRows.filter(row => !row.hoveredTintPass).map(row => `${row.slug}/${row.package}`),
  neutralRestoreFailures: hoverRows.filter(row => !row.neutralRestorePass).map(row => `${row.slug}/${row.package}`),
  status: hoverRows.length === 184 && hoverRows.every(row => row.status === 'PASS') ? 'PASS' : 'FAIL',
};
const movementSummary = {
  relations: new Set(movementRows.map(row => `${row.slug}/${row.package}`)).size,
  transitions: movementRows.length,
  passed: movementRows.filter(row => row.status === 'PASS').length,
  expectedUnknown: movementRows.filter(row => row.status === 'PWEB_UNKNOWN_EXPECTED').length,
  failed: movementRows.filter(row => row.status === 'FAIL'),
  byTransition: ['stand->walk','walk->run','run->walk','walk->stand'].map(key => {
    const [from, to] = key.split('->');
    const matches = movementRows.filter(row => row.from === from && row.to === to);
    return {transition: key, pass: matches.filter(row => row.status === 'PASS').length, expectedUnknown: matches.filter(row => row.status === 'PWEB_UNKNOWN_EXPECTED').length, total: matches.length, fallbacks: matches.filter(row => row.fallback !== 'NONE').length};
  }),
  status: movementRows.length === 184 * 4 && movementRows.every(row => row.status === 'PASS' || row.status === 'PWEB_UNKNOWN_EXPECTED') ? 'PASS' : 'FAIL',
};
const soakSummary = {
  transitions: 100_000,
  seed: `0x${SOAK_SEED.toString(16)}`,
  randomized: true,
  worldIds: worldIds.length,
  identityRelationsObserved: identitiesObserved.size,
  identityRelationsExpected: identities.length,
  invariantChecks,
  elapsedMs: Number(soakElapsedMs.toFixed(2)),
  operations: operationCounts,
  finalBeforeRemoval: soakBeforeDispose,
  finalAfterRemoval: soakAfterDispose,
  errorCount: runtimeErrors,
  status: runtimeErrors === 0 && identitiesObserved.size === identities.length && soakBeforeDispose.visuals === worldIds.length && soakAfterDispose.visuals === 0 && soakAfterDispose.boneAllocations === 0 && soakAfterDispose.assetReferences === 0 && soakAfterDispose.textureReferences === 0 ? 'PASS' : 'FAIL',
};
const stressSummary = {
  activeVisuals: 50,
  rounds: 50,
  createMs: Number(stressCreateMs.toFixed(2)),
  transitions: stressCounts.transitions,
  operations: stressCounts,
  meanEventDispatchMsPerEntity: Number((eventSamples.reduce((a, b) => a + b, 0) / Math.max(1, eventSamples.length)).toFixed(5)),
  updateMedianMs: Number(percentile(updateSamples, .5).toFixed(5)),
  updateP95Ms: Number(percentile(updateSamples, .95).toFixed(5)),
  live: stressLive,
  afterRemoval: stressAfterDispose,
  timingDomain: 'Node CPU; no WebGL/browser GPU timing',
  status: stressLive.visuals === 50 && stressLive.targets === 50 && stressLive.bones === 50 && stressAfterDispose.visuals === 0 && stressAfterDispose.bones === 0 && stressAfterDispose.assetReferences === 0 && stressAfterDispose.textureReferences === 0 ? 'PASS' : 'FAIL',
};
const report = {schema: 'pweb-monster-core-parity-closure-v2', generatedAt: summaryNow(), matrix: matrixSummary, movement: movementSummary, movementRows, hover: hoverSummary, hoverRows, randomizedSoak: soakSummary, duplicateTransitionSoak: duplicateSoakSummary, duplicateGroups: duplicateRows, fiftyInstanceStress: stressSummary, rows: matrixRows};
const reportDirectory = path.join(root, 'MOBS', 'REPORTS');
await mkdir(reportDirectory, {recursive: true});
const matrixFields = ['slug', 'package', 'bones', 'state', 'requested_clip', 'selected_clip', 'evidence', 'evidence_source', 'fallback', 'loop', 'one_shot', 'resolution', 'completion', 'next_state', 'events', 'pose_delta_max_abs', 'pose_delta_changed_components', 'hover_status', 'hover_materials', 'pose_status', 'dispose_status', 'error'];
const matrixCsv = [matrixFields.join(','), ...matrixRows.map(row => matrixFields.map(field => csvCell(row[field])).join(','))].join('\r\n') + '\r\n';
const movementFields = ['slug','package','from','to','trigger','selected_clip','fallback','classification','evidence','status'];
const movementCsv = [movementFields.join(','), ...movementRows.map(row => movementFields.map(field => csvCell(row[field])).join(','))].join('\r\n') + '\r\n';
const markdown = `# PWeb Monster finalization runtime matrix V1\n\nGenerated: ${report.generatedAt}\n\n## Runtime matrix\n\n- Relations: ${matrixSummary.relations}; unique slugs: ${matrixSummary.uniqueSlugs}.\n- States exercised per relation: ${states.join(', ')} (${matrixSummary.rows} rows).\n- Finite-pose passes: ${matrixSummary.finitePosePass}/${matrixSummary.rows}.\n- Relations disposed cleanly: ${matrixSummary.disposePassRelations}/${matrixSummary.relations}.\n- Applied visual clips: ${matrixSummary.appliedTransitions}; expected unknown/unresolved states: ${matrixSummary.unknownOrUnresolved}.\n- Unexpected matrix failures: ${matrixSummary.failures.length}.\n\n| State | Relations | Clip applied | Unknown/unresolved | Resolution counts |\n|---|---:|---:|---:|---|\n${matrixSummary.stateBreakdown.map(row => `| ${row.state} | ${row.relations} | ${row.applied} | ${row.unknownOrUnresolved} | ${Object.entries(row.resolutions).map(([resolution, count]) => `${resolution}: ${count}`).join('; ')} |`).join('\n')}\n\n## Randomized state-transition soak\n\n- Deterministic mixed transitions over eight live world IDs: ${soakSummary.transitions}.\n- Operations: ${JSON.stringify(soakSummary.operations)}.\n- Elapsed: ${soakSummary.elapsedMs} ms; runtime errors: ${soakSummary.errorCount}.\n- Cleanup: ${JSON.stringify(soakSummary.finalAfterRemoval)}. Status: ${soakSummary.status}.\n\n## Duplicate-BIN transition identity\n\n- Existing seven audit groups were reused; the forensic hash audit was not rerun.\n- Runtime transition checks: ${duplicateSoakSummary.pass}/${duplicateSoakSummary.groups} groups, ${duplicateSoakSummary.packages} package instances.\n\n## 50-instance mixed state stress\n\n- ${stressSummary.activeVisuals} concurrent visuals; ${stressSummary.rounds} mixed rounds; ${stressSummary.transitions} transitions.\n- Create ${stressSummary.createMs} ms; update median/p95 ${stressSummary.updateMedianMs}/${stressSummary.updateP95Ms} ms.\n- Timing domain: ${stressSummary.timingDomain}.\n- Cleanup: ${JSON.stringify(stressSummary.afterRemoval)}. Status: ${stressSummary.status}.\n\nThis report is a headless CPU/runtime test using placeholder texture objects. It is not browser pixel evidence and does not close the seven historical GPU visibility cases.\n`;
 const closureMarkdown = `# PWeb Monster core parity closure V2\n\nGenerated: ${report.generatedAt}\n\n## 184 × 7 semantic runtime matrix\n\n- Relations/slugs: ${matrixSummary.relations}/${matrixSummary.uniqueSlugs}; rows: ${matrixSummary.rows}.\n- States: ${states.join(', ')}.\n- Finite-pose passes: ${matrixSummary.finitePosePass}/${matrixSummary.rows}; clean relation disposals: ${matrixSummary.disposePassRelations}/${matrixSummary.relations}.\n- Rows with evidence: ${matrixSummary.rowsWithEvidence}; loop metadata: ${matrixSummary.rowsWithLoopMetadata}; measured pose deltas: ${matrixSummary.rowsWithPoseDelta}; direct one-shot stand returns: ${matrixSummary.directStandReturns}; declared event-motion rows: ${matrixSummary.declaredEventMotionRows}.\n- Unknown/unresolved cases: ${matrixSummary.unknownOrUnresolved}; unexpected failures: ${matrixSummary.failures.length}.\n\n## Movement and hover\n\n- Movement: ${movementSummary.passed} direct-clip transitions plus ${movementSummary.expectedUnknown} expected unknown resolver cases across ${movementSummary.transitions} transitions and ${movementSummary.relations} relations; unexpected failures: ${movementSummary.failed.length}. Status: ${movementSummary.status}.\n- Hover: ${hoverSummary.relationPass}/${hoverSummary.relations} relations and ${hoverSummary.materialsTested} material instances checked for the direct tint and neutral restore; status: ${hoverSummary.status}.\n\n| State | Relations | Clip applied | Unknown/unresolved | Resolution counts |\n|---|---:|---:|---:|---|\n${matrixSummary.stateBreakdown.map(row => `| ${row.state} | ${row.relations} | ${row.applied} | ${row.unknownOrUnresolved} | ${Object.entries(row.resolutions).map(([resolution, count]) => `${resolution}: ${count}`).join('; ')} |`).join('\n')}\n\n## 100,000 seeded CPU transitions\n\n- Seed: ${soakSummary.seed}; live world IDs: ${soakSummary.worldIds}; identity relations observed: ${soakSummary.identityRelationsObserved}/${soakSummary.identityRelationsExpected}; invariant checkpoints: ${soakSummary.invariantChecks}.\n- Operations: ${JSON.stringify(soakSummary.operations)}.\n- Elapsed: ${soakSummary.elapsedMs} ms; runtime errors: ${soakSummary.errorCount}.\n- Cleanup and resource references: ${JSON.stringify(soakSummary.finalAfterRemoval)}. Status: ${soakSummary.status}.\n\n## Duplicate-BIN runtime identity\n\n- Existing seven audit groups were reused; the forensic hash audit was not rerun.\n- Runtime checks: ${duplicateSoakSummary.pass}/${duplicateSoakSummary.groups} groups, ${duplicateSoakSummary.packages} package instances; identity, material, texture, bone allocation, pose, and hover isolation are tested.\n\n## 50-instance mixed-state soak\n\n- ${stressSummary.activeVisuals} concurrent visuals; ${stressSummary.rounds} rounds; ${stressSummary.transitions} operations.\n- Create ${stressSummary.createMs} ms; update median/p95 ${stressSummary.updateMedianMs}/${stressSummary.updateP95Ms} ms; per-entity event dispatch mean ${stressSummary.meanEventDispatchMsPerEntity} ms.\n- Timing: ${stressSummary.timingDomain}. Live and cleanup bone allocations and resource lease references are recorded in JSON. Status: ${stressSummary.status}.\n\nThis runner exercises the production Monster manager, world bridge and presentation controller with placeholder 1×1 textures. It is CPU/runtime evidence and does not claim GPU pixels.\n`;
await Promise.all([
  writeFile(path.join(reportDirectory, 'PWEB_MONSTER_CORE_PARITY_CLOSURE_STATE_MATRIX_V2.csv'), matrixCsv, 'utf8'),
  writeFile(path.join(reportDirectory, 'PWEB_MONSTER_MOVEMENT_TRANSITIONS_V2.csv'), movementCsv, 'utf8'),
  writeFile(path.join(reportDirectory, 'PWEB_MONSTER_CORE_PARITY_CLOSURE_V2.json'), JSON.stringify(report, null, 2) + '\n', 'utf8'),
  writeFile(path.join(reportDirectory, 'PWEB_MONSTER_CORE_PARITY_CLOSURE_V2.md'), closureMarkdown, 'utf8'),
]);
console.log(JSON.stringify({matrix: matrixSummary, randomizedSoak: soakSummary, duplicateTransitionSoak: duplicateSoakSummary, fiftyInstanceStress: stressSummary}, null, 2));

function errorText(error) {return error instanceof Error ? error.message : String(error);}
