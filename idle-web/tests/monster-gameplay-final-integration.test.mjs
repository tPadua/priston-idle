import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {mkdir, readFile, writeFile} from 'node:fs/promises';
import {registerHooks} from 'node:module';
import path from 'node:path';
import * as THREE from 'three';

registerHooks({resolve(specifier, context, nextResolve) {
  if (specifier.startsWith('.') && context.parentURL?.startsWith('file:') && !/\.[cm]?[jt]sx?$/.test(specifier)) {
    const candidate = new URL(`${specifier}.ts`, context.parentURL);
    if (existsSync(candidate)) return nextResolve(candidate.href);
  }
  return nextResolve(specifier);
}});

const projectRoot = path.resolve(process.cwd(), '..');
const parser = await import('../lib/runtime-v2/pweb-monster-asset.ts');
const {MonsterResourceCache} = await import('../lib/playable-v01/monster-resource-cache.ts');
const {PlayableMonsterManager} = await import('../lib/playable-v01/monster-manager.ts');
const {PWebMonsterWorldVisualBridge} = await import('../lib/playable-v01/monster-world-visual-bridge.ts');
const {PWebMonsterV02Facade} = await import('../lib/playable-v01/monster-v02-facade.ts');
const {PWebMonsterDamagePresentationRuntime} = await import('../lib/playable-v01/monster-damage-presentation-runtime.ts');
const {getPlayableMonsterPackages} = await import('../lib/playable-v01/monster-catalog.ts');
const certification = JSON.parse(await readFile(path.join(projectRoot, 'MOBS/REPORTS/PWEB_MONSTER_GPU_CERTIFICATION_V4.json'), 'utf8'));
const runtimePackages = getPlayableMonsterPackages();

function createWorld(scope, options = {}) {
  const manager = new PlayableMonsterManager({resourceCache: new MonsterResourceCache({
    async assetLoader(identity) {
      const directory = path.join(projectRoot, 'MOBS', 'RAW', identity.package);
      const [json, bin] = await Promise.all([
        readFile(path.join(directory, `${identity.package}.model.json`)),
        readFile(path.join(directory, `${identity.package}.model.bin`)),
      ]);
      return parser.parsePWebMonsterPackage(identity, json, bin);
    },
    async textureLoader(url, identity) {
      if (options.textureLoader) return options.textureLoader(url, identity);
      return {texture: new THREE.Texture({width: 1, height: 1}), bytes: 4};
    },
  })});
  const bridge = new PWebMonsterWorldVisualBridge(manager, {serverScope: scope, onError: options.onError});
  return {manager, bridge, facade: new PWebMonsterV02Facade(bridge)};
}

function percentile(values, p) {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.floor((sorted.length - 1) * p))];
}

test('GPU V4 baseline and hover regression cover every unique active package and its materials', () => {
  const catalogIdentities = runtimePackages.map(row => `${row.slug}/${row.package}`).sort();
  const reportIdentities = certification.rows.map(row => `${row.slug}/${row.package}`).sort();
  assert.equal(new Set(catalogIdentities).size, runtimePackages.length);
  assert.equal(certification.runStatus, 'COMPLETE');
  assert.equal(certification.fatalError, '');
  assert.equal(certification.totals.expectedRelations, runtimePackages.length);
  assert.equal(certification.totals.totalRelations, runtimePackages.length);
  assert.deepEqual(reportIdentities, catalogIdentities);
  assert.equal(certification.totals.gpuPass, runtimePackages.length);
  assert.equal(certification.totals.gpuFail, 0);
  assert.equal(certification.totals.hoverPass, runtimePackages.length);
  assert.equal(certification.rows.reduce((sum, row) => sum + row.materials, 0), runtimePackages.reduce((sum, row) => sum + row.materials, 0));
  assert.equal(certification.totals.disposed, runtimePackages.length);
});

test('damage runtime handles rapid labels, camera movement, target changes, monster cleanup and dispose', () => {
  const appended = [];
  const container = {
    appendChild(element) {element.parentElement = this;element.isConnected = true;appended.push(element);return element;},
  };
  const elements = [];
  let nowMs = 0;
  let viewport = {width: 512, height: 512};
  const createElement = () => {
    const element = {
      style: {}, textContent: '', parentElement: null, isConnected: false, removed: false,
      remove() {this.removed = true;this.parentElement = null;this.isConnected = false;},
      animate() {return {finished: new Promise(() => {}), cancel() {this.cancelled = true;}};},
    };
    elements.push(element);
    return element;
  };
  const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 500);
  camera.position.set(0, 40, 120); camera.lookAt(0, 40, 0); camera.updateProjectionMatrix(); camera.updateMatrixWorld(true);
  const rootA = new THREE.Group(), rootB = new THREE.Group();
  const runtime = new PWebMonsterDamagePresentationRuntime({container, getCamera: () => camera, getViewport: () => viewport, getNow: () => nowMs, createElement});
  try {
    assert.equal(runtime.classification, 'PWEB_PARTIAL');
    assert.ok(runtime.add({worldId: 1, root: rootA, kind: 'normal', amount: 5, eventId: 'a1'}));
    assert.ok(runtime.add({worldId: 1, root: rootA, kind: 'critical', amount: 11, eventId: 'a2'}));
    assert.ok(runtime.add({worldId: 2, root: rootB, kind: 'miss', amount: 0, eventId: 'b1'}));
    assert.equal(runtime.activeCount, 3);
    assert.equal(elements[0].textContent, '5');
    assert.equal(elements[1].textContent, '11!');
    assert.equal(elements[2].textContent, 'Miss');
    const beforeLeft = elements[0].style.left;
    // Translate the camera and its aim together while the Monster stays in place,
    // so the camera orientation is stable but the projected label must move.
    camera.position.x = 30; camera.lookAt(30, 40, 0); camera.updateMatrixWorld(true);
    runtime.update();
    assert.notEqual(elements[0].style.left, beforeLeft, 'active damage labels follow camera movement');
    const beforeResizeLeft = elements[0].style.left;
    viewport = {width: 1024, height: 768};
    camera.aspect = viewport.width / viewport.height; camera.updateProjectionMatrix(); camera.updateMatrixWorld(true);
    runtime.update();
    assert.notEqual(elements[0].style.left, beforeResizeLeft, 'active damage labels follow viewport resize');
    runtime.setSelectedTarget(2);
    assert.equal(runtime.selectedTargetWorldId, 2);
    assert.equal(runtime.activeCount, 3, 'target changes do not reassign other Monsters\' damage labels');
    rootA.position.x = 10;
    runtime.update();
    assert.equal(runtime.removeMonster(1), 2);
    assert.equal(runtime.activeCount, 1);
    assert.equal(runtime.remove('b1'), true);
    assert.equal(runtime.remove('b1'), false);
    assert.equal(runtime.activeCount, 0);

    runtime.add({worldId: 3, root: rootA, kind: 'normal', amount: 1, eventId: 'shared'});
    runtime.add({worldId: 4, root: rootB, kind: 'normal', amount: 2, eventId: 'shared'});
    assert.equal(runtime.remove('shared'), false, 'ambiguous external event IDs must not delete a different target label');
    assert.equal(runtime.remove('shared', 3), true, 'world-scoped event ID removal is deterministic');
    assert.equal(runtime.remove('shared'), true, 'a now-unique external event ID can be removed without a world ID');

    const expiringIndex = elements.length;
    runtime.add({worldId: 5, root: rootA, kind: 'normal', amount: 3, eventId: 'expires'});
    nowMs += 1100;
    runtime.update();
    assert.equal(runtime.activeCount, 0, 'monotonic update clock expires labels at the 1.1 s contract');
    assert.equal(elements[expiringIndex].removed, true);

    runtime.add({worldId: 6, root: rootA, kind: 'normal', amount: 4, eventId: 'stage-a'});
    runtime.add({worldId: 7, root: rootB, kind: 'normal', amount: 5, eventId: 'stage-b'});
    runtime.setSelectedTarget(6);
    assert.equal(runtime.clearAll(), 2, 'stage swap cleanup clears all current labels');
    assert.equal(runtime.selectedTargetWorldId, null);
    assert.ok(elements.every(element => element.removed));

    runtime.add({worldId: 8, root: rootA, kind: 'normal', amount: 6, eventId: 'dispose'});
  } finally {runtime.dispose();}
  assert.ok(elements.every(element => element.removed), 'dispose removes all remaining DOM labels');
  assert.throws(() => runtime.add({worldId: 1, root: rootA, kind: 'normal', amount: 1}), /disposed/);
});

test('damage labels are deterministic across target order and 100 repeated events', () => {
  function runOrder(order) {
    const container = {appendChild(element) {element.parentElement = this;return element;}};
    const elements = [];
    let nowMs = 250;
    let viewport = {width: 800, height: 600};
    const camera = new THREE.PerspectiveCamera(45, 4 / 3, 0.1, 500);
    camera.position.set(0, 20, 100); camera.lookAt(0, 20, 0); camera.updateProjectionMatrix(); camera.updateMatrixWorld(true);
    const roots = new Map([['A', new THREE.Group()], ['B', new THREE.Group()], ['damage', new THREE.Group()]]);
    roots.get('A').position.x = -8;
    roots.get('B').position.x = 8;
    roots.get('damage').position.x = 0;
    const runtime = new PWebMonsterDamagePresentationRuntime({
      container, getCamera: () => camera, getViewport: () => viewport, getNow: () => nowMs,
      createElement() {
        const element = {style: {}, textContent: '', parentElement: null, removed: false, remove() {this.removed = true;}};
        elements.push(element);
        return element;
      },
    });
    try {
      for (const target of [...order, 'damage']) {
        const worldId = target === 'A' ? 11 : target === 'B' ? 12 : 13;
        runtime.add({worldId, root: roots.get(target), kind: 'normal', amount: target === 'A' ? 7 : target === 'B' ? 9 : 13, eventId: target});
      }
      camera.position.x = 3; camera.lookAt(3, 20, 0); camera.updateMatrixWorld(true);
      viewport = {width: 1200, height: 900};
      runtime.update(nowMs);
      const labels = elements.map(element => ({text: element.textContent, left: element.style.left, top: element.style.top}));
      runtime.clearAll();
      assert.equal(runtime.activeCount, 0);
      assert.ok(elements.every(element => element.removed));
      return labels.sort((a, b) => a.text < b.text ? -1 : a.text > b.text ? 1 : 0);
    } finally {runtime.dispose();}
  }

  assert.deepEqual(runOrder(['A', 'B']), runOrder(['B', 'A']), 'A→B→damage and B→A→damage yield identical per-label projections');

  const container = {appendChild(element) {element.parentElement = this;return element;}};
  const elements = [];
  const root = new THREE.Group();
  const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 500);
  camera.position.set(0, 10, 100); camera.lookAt(0, 10, 0); camera.updateProjectionMatrix(); camera.updateMatrixWorld(true);
  const runtime = new PWebMonsterDamagePresentationRuntime({
    container, getCamera: () => camera, getViewport: () => ({width: 800, height: 800}), getNow: () => 0,
    createElement() {const element = {style: {}, textContent: '', parentElement: null, removed: false, remove() {this.removed = true;}};elements.push(element);return element;},
  });
  try {
    for (let index = 0; index < 100; index++) runtime.add({worldId: 99, root, kind: 'normal', amount: index + 1, eventId: `repeat-${index}`});
    assert.equal(runtime.activeCount, 100);
    assert.equal(runtime.removeMonster(99), 100);
    assert.equal(runtime.activeCount, 0);
    assert.ok(elements.every(element => element.removed));
  } finally {runtime.dispose();}
});

test('recovery isolates unknown package, missing texture, missing clip, duplicate remove and stale damage', async () => {
  const unknown = createWorld('unknown-package-recovery');
  try {
    await assert.rejects(unknown.facade.spawn({worldId: 61000, slug: 'not-in-catalog', package: 'not-in-catalog', x: 0, z: 0}), /Unknown PWeb Monster package relation/);
    assert.equal(unknown.bridge.get(61000), null, 'an unknown package cannot leave a phantom world record');
    assert.equal((await unknown.facade.remove(61000))[0].reason, 'UNKNOWN_ID_IGNORED');
  } finally {unknown.bridge.dispose();unknown.manager.dispose();}

  const errors = [];
  const missingTexture = createWorld('missing-texture-recovery', {
    async textureLoader() {throw new Error('fixture texture unavailable');},
    onError(error) {errors.push(String(error));},
  });
  try {
    const add = await missingTexture.bridge.applySafe({t: 'monsters', add: [{id: 61001, model: 'char/monster/bguardian/bguardian', x: 0, z: 0, angle: 0, motion: 'stand'}]});
    assert.equal(add[0].accepted, false, 'a visual load failure is surfaced at the bridge boundary');
    assert.equal(add[0].reason, 'EVENT_ERROR');
    for (let attempt = 0; attempt < 100 && errors.length === 0; attempt++) await new Promise(resolve => setTimeout(resolve, 0));
    assert.equal(errors.length, 1);
    assert.match(errors[0], /fixture texture unavailable/);
    assert.equal(missingTexture.manager.size, 0);
    assert.equal(missingTexture.bridge.get(61001), null);
    assert.equal((await missingTexture.facade.remove(61001))[0].reason, 'UNKNOWN_ID_IGNORED');
    assert.equal((await missingTexture.facade.remove(61001))[0].reason, 'UNKNOWN_ID_IGNORED');
    assert.equal((await missingTexture.facade.damage({from: 1, to: 61001, amount: 1, kind: 'normal', hp: 9}))[0].reason, 'UNKNOWN_ID_IGNORED');
  } finally {missingTexture.bridge.dispose();missingTexture.manager.dispose();}

  const world = createWorld('missing-clip-recovery');
  try {
    await world.facade.spawn({worldId: 61002, slug: 'bguardian', package: 'bguardian', x: 0, z: 0});
    const missingClip = await world.bridge.applySafe({t: 'monsterAct', id: 61002, kind: 'future-unmapped-kind', v: 0, seq: 2});
    assert.equal(missingClip[0].reason, 'VISUAL_ACTION_UNRESOLVED');
    assert.equal(missingClip[0].accepted, false);
    const target = world.facade.get(61002);
    assert.ok(target);
    await world.facade.remove(61002);
    assert.equal(world.bridge.resolveTarget(target.object), null, 'removed roots cannot remain targetable');
    assert.equal((await world.facade.remove(61002))[0].reason, 'UNKNOWN_ID_IGNORED');
    assert.equal((await world.facade.damage({from: 1, to: 61002, amount: 1, kind: 'normal', hp: 9}))[0].reason, 'UNKNOWN_ID_IGNORED');
  } finally {world.bridge.dispose();world.manager.dispose();}
});

test('50 real Monster instances soak gameplay presentation and record CPU update costs by active count', async () => {
  const {manager, bridge, facade} = createWorld('monster-gameplay-50-soak');
  const identities = [
    {slug: 'bguardian', package: 'bguardian'},
    {slug: 'goblinchief', package: 'goblinchief'},
    {slug: 'iceserpent', package: 'iceserpent'},
  ];
  const handles = [];
  const cpu = [];
  const worldIds = Array.from({length: 50}, (_, index) => 50000 + index);
  try {
    await add(0);
    for (const count of [1, 10, 25, 50]) {
      const samplesMs = [];
      for (let batch = 0; batch < 5; batch++) {
        const start = process.hrtime.bigint();
        for (let frame = 0; frame < 20; frame++) facade.update(1 / 60);
        const elapsedMs = Number(process.hrtime.bigint() - start) / 1e6;
        samplesMs.push(elapsedMs / 20);
      }
      cpu.push({activeInstances: count, measuredInstances: manager.size, samples: samplesMs.length, medianMsPerWorldUpdate: percentile(samplesMs, .5), p95MsPerWorldUpdate: percentile(samplesMs, .95)});
      if (count === 1) for (let index = 1; index < 10; index++) await add(index);
      else if (count === 10) for (let index = 10; index < 25; index++) await add(index);
      else if (count === 25) for (let index = 25; index < 50; index++) await add(index);
    }

    assert.equal(manager.size, 50);
    assert.equal(bridge.list().length, 50);
    assert.equal(new Set(handles.map(handle => handle.runtimeId)).size, 50);
    assert.equal(new Set(handles.map(handle => handle.object)).size, 50);

    // Exercise real external movement, hover, target, action, damage and dead transitions.
    for (let index = 0; index < 50; index++) {
      const id = worldIds[index];
      const moved = await facade.setMovement({worldId: id, x: index * 4 + 1, y: 0, z: (index % 5) * 6 + 1, motion: index % 2 ? 'walk' : 'run'});
      assert.equal(moved[0].accepted, true);
      facade.hover(id, index % 3 === 0);
      facade.select(id, index === 17);
      if (index % 10 === 0) {
        const action = await facade.action(id, index % 20 === 0 ? 'attack' : 'skill');
        assert.equal(action[0].accepted, true);
      }
      const damage = await facade.damage({from: 900, to: id, amount: 3 + index, kind: index % 13 === 0 ? 'critical' : 'normal', hp: 97 - index, mseq: 1000 + index});
      assert.equal(damage[0].accepted, true);
      if (index % 10 === 0) assert.equal((await facade.death(id))[0].accepted, true);
    }
    facade.update(1 / 30);
    const activeBeforeCleanup = {
      roots: manager.size,
      targetable: bridge.targetable().length,
      materials: handles.reduce((sum, handle) => sum + (Array.isArray(manager.get(handle.runtimeId)?.entity.mesh.material) ? manager.get(handle.runtimeId).entity.mesh.material.length : 1), 0),
      boneAllocations: manager.pool.activeAllocationCount,
      usedBoneSlots: manager.pool.usedBoneSlots,
      assetReferences: manager.resources.stats.assetReferences,
      textureReferences: manager.resources.stats.textureReferences,
    };
    assert.equal(activeBeforeCleanup.roots, 50);
    assert.equal(activeBeforeCleanup.targetable, 45);
    assert.equal(activeBeforeCleanup.boneAllocations, 50);
    assert.ok(activeBeforeCleanup.materials > 0);
    assert.ok(activeBeforeCleanup.assetReferences >= 50);

    await Promise.all(worldIds.map(id => facade.remove(id)));
    facade.update(2.4);
    assert.equal(manager.size, 0);
    assert.equal(manager.pool.activeAllocationCount, 0);
    assert.equal(manager.resources.stats.assetReferences, 0);
    assert.equal(manager.resources.stats.textureReferences, 0);

    const report = {
      schema: 'PWEB_MONSTER_GAMEPLAY_PERFORMANCE_V1',
      recordedAt: new Date().toISOString(),
      node: process.version,
      platform: `${process.platform}-${process.arch}`,
      gpu: null,
      note: 'CPU bridge.update only; draw calls, triangles and FPS were not measured by this Node soak.',
      cpu,
      soak: {instances: 50, activeBeforeCleanup, cleanup: {roots: manager.size, boneAllocations: manager.pool.activeAllocationCount, assetReferences: manager.resources.stats.assetReferences, textureReferences: manager.resources.stats.textureReferences}},
    };
    const reportPath = path.join(projectRoot, 'MOBS/REPORTS/PWEB_MONSTER_GAMEPLAY_PERFORMANCE_V1.json');
    await mkdir(path.dirname(reportPath), {recursive: true});
    await writeFile(reportPath, `${JSON.stringify(report, null, 2)}\n`);
    const performanceMarkdown = [
      '# PWeb Monster gameplay performance V1',
      '',
      `Recorded: ${report.recordedAt} · Node ${report.node} · ${report.platform}`,
      '',
      report.note,
      '',
      '| Active instances | Median ms/world update | P95 ms/world update |',
      '|---:|---:|---:|',
      ...cpu.map(row => `| ${row.activeInstances} | ${row.medianMsPerWorldUpdate.toFixed(4)} | ${row.p95MsPerWorldUpdate.toFixed(4)} |`),
      '',
      '## 50-instance soak',
      '',
      `- Before cleanup: ${activeBeforeCleanup.roots} roots, ${activeBeforeCleanup.targetable} targetable, ${activeBeforeCleanup.materials} materials, ${activeBeforeCleanup.boneAllocations} bone allocations (${activeBeforeCleanup.usedBoneSlots} slots), ${activeBeforeCleanup.assetReferences} asset references and ${activeBeforeCleanup.textureReferences} texture references.`,
      `- After cleanup: ${report.soak.cleanup.roots} roots, ${report.soak.cleanup.boneAllocations} bone allocations, ${report.soak.cleanup.assetReferences} asset references and ${report.soak.cleanup.textureReferences} texture references.`,
      '- This Node soak measures the world facade update path; it does not claim browser GPU, draw-call, triangle or FPS performance.',
      '',
    ].join('\n');
    await writeFile(path.join(projectRoot, 'MOBS/REPORTS/PWEB_MONSTER_GAMEPLAY_PERFORMANCE_V1.md'), performanceMarkdown);
    console.log(`MONSTER_PERFORMANCE ${JSON.stringify({cpu, activeBeforeCleanup})}`);
  } finally {
    for (const id of worldIds) if (facade.get(id)) await facade.remove(id);
    facade.update(2.4);
    bridge.dispose(); manager.dispose();
  }

  async function add(index) {
    if (manager.size !== index) throw new Error(`Expected ${index} active Monster instances while measuring CPU, found ${manager.size}`);
    const identity = identities[index % identities.length];
    handles.push(await facade.spawn({worldId: worldIds[index], ...identity, x: index * 4, y: 0, z: (index % 5) * 6, hp: 100}));
  }
});
