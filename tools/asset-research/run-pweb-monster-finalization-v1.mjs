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
function csvCell(value) {return `"${String(value ?? '').replaceAll('"', '""')}"`;}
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
  for (const state of states) {
    const row = {slug: identity.slug, package: identity.package, bones: instance?.entity.asset.metadata.bones ?? '', state, requested_clip: '', selected_clip: '', fallback: '', resolution: 'PWEB_UNKNOWN', completion: 'UNKNOWN', pose_status: instance ? 'NOT_RUN' : 'NOT_CREATED', dispose_status: '', error: loadError};
    if (instance && presentation) {
      try {
        const seq = sequence++;
        if (state === 'attack' || state === 'skill') {
          presentation.applyWorldMotion('stand', seq, true);
          const result = presentation.requestWorldAction(state, sequence++, 0);
          row.requested_clip = result.clip ?? '';
          row.selected_clip = result.transitionApplied ? result.clip ?? '' : '';
          row.fallback = result.fallbackUsed ? `PWEB_${result.selectedMotionState}_FALLBACK` : 'NONE';
          row.resolution = result.transitionApplied ? result.classification : result.supported ? 'PWEB_UNKNOWN_NOT_APPLIED' : 'PWEB_UNKNOWN_UNRESOLVED';
          row.completion = result.nextStateKnown ? 'PWEB_DIRECT_STAND_RETURN' : result.transitionApplied ? 'PWEB_UNKNOWN' : 'NOT_STARTED';
          if (result.transitionApplied && result.nextStateKnown && result.clip) {
            const clip = instance.entity.asset.metadata.clips?.[result.clip];
            const seconds = clip ? Math.max(0, (clip.samples - 1) * clip.step / 35) + .05 : 0;
            presentation.update(seconds);
            if (presentation.currentAction?.completion !== 'COMPLETED') throw new Error(`${state} known completion did not return to stand`);
          }
        } else if (state === 'damage') {
          presentation.applyWorldMotion('stand', seq, true);
          const result = presentation.applyDamage({t: 'damage', from: 0, to: relationIndex + 1, amount: 1, kind: 'normal', hp: 99, mseq: sequence++});
          row.requested_clip = 'damage';
          row.selected_clip = result.flinchClip ?? '';
          row.fallback = result.flinchClip === 'stand' ? 'DEFAULT_STAND' : result.flinchClip === 'damage' ? 'NONE' : 'UNRESOLVED';
          row.resolution = result.flinchRequested ? 'PWEB_DIRECT' : 'PWEB_UNKNOWN_NOT_APPLIED';
          row.completion = 'PWEB_UNKNOWN';
        } else {
          const result = presentation.applyWorldMotion(state, seq, true);
          row.requested_clip = state;
          row.selected_clip = result.selectedClip ?? '';
          row.fallback = result.fallback;
          row.resolution = result.classification;
          row.completion = ['stand', 'walk', 'run', 'dead'].includes(state) ? 'LOOP_OR_WORLD_OWNED' : 'PWEB_UNKNOWN';
        }
        presentation.update(1 / 35);
        const pose = finitePose(matrixManager, instance);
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

// 10,000 state/action/target/lifecycle operations over eight active world IDs.
const soakManager = createManager();
const bridge = new bridgeModule.PWebMonsterWorldVisualBridge(soakManager, {serverScope: 'monster-finalization-10k'});
const soakIdentities = [
  ...V01_GOLDEN_MONSTERS,
  {slug: 't_crystal_r', package: 't_crystal_r'},
  {slug: 'ghost', package: 'ghost'},
  {slug: 'monmudy', package: 'monmudyjel'},
  {slug: 'coldeye', package: 'coldeye'},
  {slug: 'goblinchief', package: 'noschief'},
];
const worldIds = Array.from({length: 8}, (_, index) => index + 1);
const worldSeq = new Map(worldIds.map(id => [id, 0]));
let actionSequence = 1;
let damageSequence = 100000;
let runtimeErrors = 0;
const operationCounts = {movement: 0, action: 0, damage: 0, selectionHover: 0, packageReplacement: 0, removeRespawn: 0};
for (const id of worldIds) {
  const identity = soakIdentities[id - 1];
  await bridge.applySafe({t: 'monsters', add: [{id, model: `char/monster/${identity.slug}/${identity.package}`, x: id, z: -id, angle: 0, motion: 'stand', seq: 0, hp: 100}]});
}
const soakStarted = performance.now();
const movementCycle = ['stand', 'walk', 'run'];
for (let transition = 0; transition < 10_000; transition++) {
  const id = worldIds[transition % worldIds.length];
  const nextSeq = (worldSeq.get(id) ?? 0) + 1;
  worldSeq.set(id, nextSeq);
  const target = bridge.get(id);
  const presentation = bridge.getPresentation(id);
  if (!target || !presentation) throw new Error(`10k soak lost active world id ${id} at transition ${transition}`);
  const operation = transition % 8;
  if (operation <= 2) {
    const motion = movementCycle[operation];
    await bridge.applySafe({t: 'monsters', update: [{id, motion, seq: nextSeq, x: id + transition % 3, z: -id - transition % 5}]});
    operationCounts.movement++;
  } else if (operation === 3) {
    const kind = Math.floor(transition / 8) % 2 ? 'attack' : 'skill';
    const result = await bridge.applySafe({t: 'monsterAct', id, kind, v: transition % 3, seq: actionSequence++});
    if (result.some(row => row.reason === 'EVENT_ERROR' || row.reason === 'INVALID_EVENT')) runtimeErrors++;
    operationCounts.action++;
  } else if (operation === 4) {
    const hit = await bridge.applySafe({t: 'damage', from: 0, to: id, amount: 1 + transition % 20, kind: transition % 9 ? 'normal' : 'critical', hp: 70 + transition % 25, mseq: damageSequence++});
    if (hit.some(row => row.reason === 'EVENT_ERROR' || row.reason === 'INVALID_EVENT')) runtimeErrors++;
    operationCounts.damage++;
  } else if (operation === 5) {
    presentation.setSelected(transition % 2 === 0);
    presentation.setHovered(transition % 4 === 0);
    operationCounts.selectionHover++;
  } else if (operation === 6) {
    const identity = soakIdentities[(transition / 8 | 0) % soakIdentities.length];
    await soakManager.replace(target.instanceId, identity);
    presentation.applyWorldMotion('stand', nextSeq, true);
    operationCounts.packageReplacement++;
  } else {
    const identity = soakIdentities[(transition / 8 | 0) % soakIdentities.length];
    await bridge.applySafe({t: 'monsters', update: [{id, motion: 'dead', seq: nextSeq}]});
    await bridge.applySafe({t: 'monsters', remove: [id]});
    bridge.update(2.4);
    const add = await bridge.applySafe({t: 'monsters', add: [{id, model: `char/monster/${identity.slug}/${identity.package}`, x: id, z: -id, angle: 0, motion: 'stand', seq: nextSeq + 1, hp: 100}]});
    if (!bridge.get(id) || !bridge.getPresentation(id) || add.some(row => row.reason === 'EVENT_ERROR')) runtimeErrors++;
    operationCounts.removeRespawn++;
  }
  bridge.update(1 / 60);
}
const soakElapsedMs = performance.now() - soakStarted;
bridge.update(2.4);
const soakBeforeDispose = {visuals: soakManager.size, worldIds: bridge.registry.size, boneAllocations: soakManager.pool.activeAllocationCount, runtimeErrors};
await bridge.applySafe({t: 'monsters', remove: [...worldIds]});
bridge.update(2.4);
const soakAfterDispose = {visuals: soakManager.size, worldIds: bridge.registry.size, boneAllocations: soakManager.pool.activeAllocationCount, assetEntries: soakManager.resources.stats.assetEntries, textureEntries: soakManager.resources.stats.textureEntries};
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
      active.push({identity, instance, presentation, material: instance.entity.mesh.material[0], allocationBase: instance.boneAllocationBase});
    }
    const identityUnique = new Set(active.map(row => `${row.instance.slug}/${row.instance.package}`)).size === active.length;
    const materialUnique = new Set(active.map(row => row.material)).size === active.length;
    const allocationUnique = new Set(active.map(row => row.allocationBase)).size === active.length;
    const poseFinite = active.every(row => finitePose(duplicateManager, row.instance).finite);
    const tintIndependent = active.every((row, index) => {
      const tint = row.material.uniforms.tint.value;
      return index === 0 ? tint.x > 0 || tint.y > 0 || tint.z > 0 : tint.x === 0 && tint.y === 0 && tint.z === 0;
    });
    duplicateRows.push({group: group.group, packages: active.map(row => `${row.identity.slug}/${row.identity.package}`), identityUnique, materialUnique, allocationUnique, poseFinite, tintIndependent, status: identityUnique && materialUnique && allocationUnique && poseFinite && tintIndependent ? 'PASS' : 'FAIL'});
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
for (let round = 0; round < 5; round++) {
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
const stressLive = {visuals: stressManager.size, targets: stressBridge.targetable().length, bones: stressManager.pool.activeAllocationCount};
await stressBridge.applySafe({t: 'monsters', remove: stressIds});
stressBridge.update(2.4);
const stressAfterDispose = {visuals: stressManager.size, worldIds: stressBridge.registry.size, bones: stressManager.pool.activeAllocationCount, assets: stressManager.resources.stats.assetEntries, textures: stressManager.resources.stats.textureEntries};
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
  failures: matrixRows.filter(row => row.pose_status === 'FAIL' || row.dispose_status === 'FAIL' || row.error),
};
const soakSummary = {
  transitions: 10_000,
  elapsedMs: Number(soakElapsedMs.toFixed(2)),
  operations: operationCounts,
  finalBeforeRemoval: soakBeforeDispose,
  finalAfterRemoval: soakAfterDispose,
  errorCount: runtimeErrors,
  status: runtimeErrors === 0 && soakBeforeDispose.visuals === 8 && soakAfterDispose.visuals === 0 && soakAfterDispose.boneAllocations === 0 ? 'PASS' : 'FAIL',
};
const stressSummary = {
  activeVisuals: 50,
  rounds: 5,
  createMs: Number(stressCreateMs.toFixed(2)),
  transitions: stressCounts.transitions,
  operations: stressCounts,
  meanEventDispatchMsPerEntity: Number((eventSamples.reduce((a, b) => a + b, 0) / Math.max(1, eventSamples.length)).toFixed(5)),
  updateMedianMs: Number(percentile(updateSamples, .5).toFixed(5)),
  updateP95Ms: Number(percentile(updateSamples, .95).toFixed(5)),
  live: stressLive,
  afterRemoval: stressAfterDispose,
  timingDomain: 'Node CPU; no WebGL/browser GPU timing',
  status: stressLive.visuals === 50 && stressLive.targets === 50 && stressLive.bones === 50 && stressAfterDispose.visuals === 0 && stressAfterDispose.bones === 0 ? 'PASS' : 'FAIL',
};
const report = {schema: 'pweb-monster-finalization-v1', generatedAt: summaryNow(), matrix: matrixSummary, randomizedSoak: soakSummary, duplicateTransitionSoak: duplicateSoakSummary, duplicateGroups: duplicateRows, fiftyInstanceStress: stressSummary, rows: matrixRows};
const reportDirectory = path.join(root, 'MOBS', 'REPORTS');
await mkdir(reportDirectory, {recursive: true});
const matrixFields = ['slug', 'package', 'bones', 'state', 'requested_clip', 'selected_clip', 'fallback', 'resolution', 'completion', 'pose_status', 'dispose_status', 'error'];
const matrixCsv = [matrixFields.join(','), ...matrixRows.map(row => matrixFields.map(field => csvCell(row[field])).join(','))].join('\r\n') + '\r\n';
const markdown = `# PWeb Monster finalization runtime matrix V1\n\nGenerated: ${report.generatedAt}\n\n## Runtime matrix\n\n- Relations: ${matrixSummary.relations}; unique slugs: ${matrixSummary.uniqueSlugs}.\n- States exercised per relation: ${states.join(', ')} (${matrixSummary.rows} rows).\n- Finite-pose passes: ${matrixSummary.finitePosePass}/${matrixSummary.rows}.\n- Relations disposed cleanly: ${matrixSummary.disposePassRelations}/${matrixSummary.relations}.\n- Applied visual clips: ${matrixSummary.appliedTransitions}; expected unknown/unresolved states: ${matrixSummary.unknownOrUnresolved}.\n- Unexpected matrix failures: ${matrixSummary.failures.length}.\n\n| State | Relations | Clip applied | Unknown/unresolved | Resolution counts |\n|---|---:|---:|---:|---|\n${matrixSummary.stateBreakdown.map(row => `| ${row.state} | ${row.relations} | ${row.applied} | ${row.unknownOrUnresolved} | ${Object.entries(row.resolutions).map(([resolution, count]) => `${resolution}: ${count}`).join('; ')} |`).join('\n')}\n\n## Randomized state-transition soak\n\n- Deterministic mixed transitions over eight live world IDs: ${soakSummary.transitions}.\n- Operations: ${JSON.stringify(soakSummary.operations)}.\n- Elapsed: ${soakSummary.elapsedMs} ms; runtime errors: ${soakSummary.errorCount}.\n- Cleanup: ${JSON.stringify(soakSummary.finalAfterRemoval)}. Status: ${soakSummary.status}.\n\n## Duplicate-BIN transition identity\n\n- Existing seven audit groups were reused; the forensic hash audit was not rerun.\n- Runtime transition checks: ${duplicateSoakSummary.pass}/${duplicateSoakSummary.groups} groups, ${duplicateSoakSummary.packages} package instances.\n\n## 50-instance mixed state stress\n\n- ${stressSummary.activeVisuals} concurrent visuals; ${stressSummary.rounds} mixed rounds; ${stressSummary.transitions} transitions.\n- Create ${stressSummary.createMs} ms; update median/p95 ${stressSummary.updateMedianMs}/${stressSummary.updateP95Ms} ms.\n- Timing domain: ${stressSummary.timingDomain}.\n- Cleanup: ${JSON.stringify(stressSummary.afterRemoval)}. Status: ${stressSummary.status}.\n\nThis report is a headless CPU/runtime test using placeholder texture objects. It is not browser pixel evidence and does not close the seven historical GPU visibility cases.\n`;
await Promise.all([
  writeFile(path.join(reportDirectory, 'PWEB_MONSTER_FINALIZATION_STATE_MATRIX_V1.csv'), matrixCsv, 'utf8'),
  writeFile(path.join(reportDirectory, 'PWEB_MONSTER_FINALIZATION_V1.json'), JSON.stringify(report, null, 2) + '\n', 'utf8'),
  writeFile(path.join(reportDirectory, 'PWEB_MONSTER_FINALIZATION_V1.md'), markdown, 'utf8'),
]);
console.log(JSON.stringify({matrix: matrixSummary, randomizedSoak: soakSummary, duplicateTransitionSoak: duplicateSoakSummary, fiftyInstanceStress: stressSummary}, null, 2));

function errorText(error) {return error instanceof Error ? error.message : String(error);}
