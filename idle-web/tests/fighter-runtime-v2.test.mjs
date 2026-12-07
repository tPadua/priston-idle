import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import test from 'node:test';
import ts from 'typescript';
import {exportFighterRuntimeV2} from '../../tools/asset-research/export-fighter-runtime-v2.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const catalog = JSON.parse(fs.readFileSync(path.join(root, 'docs/runtime-v2/FIGHTER_SOURCE_CATALOG.json'), 'utf8'));

function importTypeScript(relativePath) {
  const source = fs.readFileSync(path.join(root, relativePath), 'utf8');
  const javascript = ts.transpileModule(source, {compilerOptions: {module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022}}).outputText;
  return import(`data:text/javascript;base64,${Buffer.from(javascript).toString('base64')}`);
}

function loadCommonJsTypeScript(relativePath) {
  const source = fs.readFileSync(path.join(root, relativePath), 'utf8');
  const javascript = ts.transpileModule(source, {compilerOptions: {module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022}}).outputText;
  const module = {exports: {}};
  const localRequire = createRequire(path.join(root, relativePath));
  new Function('require', 'module', 'exports', javascript)(localRequire, module, module.exports);
  return module.exports;
}

function makeSkeletonFixture() {
  const oneSample = Buffer.alloc(24);
  for (const offset of [0, 8, 16]) {oneSample.writeInt16LE(16384, offset);oneSample.writeInt16LE(16384, offset + 2);oneSample.writeInt16LE(16384, offset + 4);}
  const secondary = Buffer.alloc(48);
  oneSample.copy(secondary, 0);
  oneSample.copy(secondary, 24);
  secondary.writeInt16LE(10, 24 + 6);
  return {
    oneSample,
    secondary,
    metadata: {
      version: 2, id: 'fighter-m1', boneCount: 1, rotScale: 16384, tScale: 1, boneSampleStride: 24,
      bones: [{index: 0, name: 'Bip weapon01', parent: null, bindMatrix: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1], inverseBindMatrix: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1], translationBaseSourceAxesFixed: [0, 0, 0]}],
      clips: {stand: {id: 'stand', name: 'Stand', state: 'STAND', sourceIndex: 10, offsetBytes: 0, segment: 'core', samples: 1, step: 160, startTick: 0, endTick: 0, loop: true, sourceMotionFrame: 2, keyCode: null, events: []}},
      segments: {core: {file: 'core.bin', clips: ['stand'], byteLength: 24}, secondary: {file: 'secondary.bin', metadataFile: 'secondary.json', clips: ['attack'], byteLength: 48}},
      motions: [],
    },
    secondaryMetadata: {
      version: 2, id: 'fighter-m1', skeletonId: 'fighter-m1', boneCount: 1, rotScale: 16384, tScale: 1, boneSampleStride: 24,
      clips: {attack: {id: 'attack', name: 'Attack', state: 'ATTACK', sourceIndex: 43, offsetBytes: 0, segment: 'secondary', samples: 2, step: 480, sampleOffsets: [0, 480], startTick: 100, endTick: 580, loop: false, sourceMotionFrame: 2, keyCode: null, events: []}},
      motions: [{index: 43, name: 'Attack'}],
    },
  };
}

test('Runtime V2 indexed model parser validates little-endian ranges, alignment, groups and both index widths', () => {
  const {createRuntimeV2Geometry} = loadCommonJsTypeScript('idle-web/lib/runtime-v2/model-geometry.ts');
  const metadata = {version: 2, id: 'indexed-fixture', indexed: true, vertexCount: 3, vertexStride: 36, vertexByteLength: 108,
    indexByteOffset: 108, indexCount: 3, indexType: 'uint16', indexByteOrder: 'little-endian', bones: 1,
    vertexEncoding: {normal: {type: 'float32x3'}, boneIndex: {offset: 32}}, groups: [{start: 0, count: 3, material: 0}], materials: [{}]};
  const bytes = new ArrayBuffer(114), view = new DataView(bytes);
  for (let vertex = 0; vertex < 3; vertex++) {view.setFloat32(vertex * 36, vertex, true);view.setUint8(vertex * 36 + 32, 0);}
  [2, 1, 0].forEach((index, i) => view.setUint16(108 + i * 2, index, true));
  const geometry = createRuntimeV2Geometry(metadata, bytes, 1);
  assert.deepEqual([...geometry.index.array], [2, 1, 0]);
  assert.deepEqual(geometry.groups.map(group => [group.start, group.count, group.materialIndex]), [[0, 3, 0]]);
  assert.throws(() => createRuntimeV2Geometry({...metadata, indexByteOffset: 109}, bytes, 1), /metadata/);
  const invalidIndexBytes = bytes.slice(0);
  new DataView(invalidIndexBytes).setUint16(108, 3, true);
  assert.throws(() => createRuntimeV2Geometry(metadata, invalidIndexBytes, 1), /outside/);
  assert.throws(() => createRuntimeV2Geometry({...metadata, groups: [{start: 0, count: 6, material: 0}]}, bytes, 1), /cover|invalid/);
  geometry.dispose();

  const wide = {...metadata, id: 'indexed-uint32-fixture', vertexCount: 65536, vertexByteLength: 65536 * 36,
    indexByteOffset: 65536 * 36, indexType: 'uint32'};
  const wideBytes = new ArrayBuffer(wide.vertexByteLength + 12), wideView = new DataView(wideBytes);
  [65535, 2, 0].forEach((index, i) => wideView.setUint32(wide.indexByteOffset + i * 4, index, true));
  const wideGeometry = createRuntimeV2Geometry(wide, wideBytes, 1);
  assert.deepEqual([...wideGeometry.index.array], [65535, 2, 0]);
  assert.equal(wideGeometry.index.array.constructor.name, 'Uint32Array');
  wideGeometry.dispose();
});

test('Fighter V1 visual fixture covers the six exact source-backed M1 ranges and requested comparison ticks', () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(root, 'docs/runtime-v2/FIGHTER_RUNTIME_V1_VISUAL_FIXTURE.json'), 'utf8'));
  const expected = [
    ['Stand', 10, 160, 8160, true], ['Walk', 16, 55200, 59680, true], ['Run', 24, 101120, 104320, true],
    ['Attack', 43, 214880, 221280, false], ['Damage', 41, 196640, 200160, false], ['Dead', 42, 202240, 213280, false],
  ];
  assert.deepEqual(manifest.states.map(state => [state.state, state.sourceIndex, state.startTick, state.endTick, state.loop]), expected);
  for (const state of manifest.states) {
    assert.deepEqual(state.samples.map(sample => sample.percent), [0, 25, 50, 75, 100]);
    assert.ok(state.samples.every(sample => sample.sourceTick >= state.startTick && sample.sourceTick <= state.endTick));
    assert.deepEqual(state.loopTransition, state.loop ? [state.endTick, state.startTick] : null);
  }
  assert.equal(manifest.evaluator, 'tools/asset-research/physique-transform.mjs:evaluateSmbAtFrame; unchanged Runtime V1 pose evaluator');
  assert.equal(manifest.parity.maxMatrixDelta, 0);
});

test('Fighter V2 loop boundaries retain the inclusive end sample and carry overshoot like source character.cpp', async () => {
  const {AnimationPlayerV2} = await importTypeScript('idle-web/lib/runtime-v2/animation-player.ts');
  const clip = {id: 'walk-16', name: 'Walk', state: 'WALK', sourceIndex: 16, offsetBytes: 0, segment: 'core', samples: 3, step: 160,
    startTick: 55200, endTick: 55520, loop: true, sourceMotionFrame: 2, keyCode: null, events: []};
  const metadata = {boneCount: 1, boneSampleStride: 24, clips: {'walk-16': clip}, bones: [{translationBaseSourceAxesFixed: [0, 0, 0]}]};
  const core = new ArrayBuffer(3 * 24);
  const player = new AnimationPlayerV2({metadata, bytes: core, loadedSegments: {core}}, {}, {count: 1});
  const finalSample = player.select('walk-16', 55520);
  assert.equal(finalSample.lowerSample, 2);
  assert.equal(finalSample.alpha, 0);
  const oneSourceStepAfterEnd = player.select('walk-16', 55680);
  assert.equal(oneSourceStepAfterEnd.lowerSample, 1);
  assert.equal(oneSourceStepAfterEnd.alpha, 0);
});

test('Fighter Runtime V2 source export, sharing contracts, partial loading, attachments, sampling, and palette lifecycle', async t => {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'prisonidle-fighter-v2-'));
  t.after(() => fs.rmSync(temp, {recursive: true, force: true}));
  const report = exportFighterRuntimeV2({root, outputDir: temp});

  const body = JSON.parse(fs.readFileSync(path.join(temp, 'fighter-body.model.json'), 'utf8'));
  const head = JSON.parse(fs.readFileSync(path.join(temp, 'fighter-head.model.json'), 'utf8'));
  const armor = JSON.parse(fs.readFileSync(path.join(temp, 'fighter-armor-da118.model.json'), 'utf8'));
  const skeleton = JSON.parse(fs.readFileSync(path.join(temp, 'fighter-m1.skel.json'), 'utf8'));
  const secondary = JSON.parse(fs.readFileSync(path.join(temp, 'fighter-m1.secondary.json'), 'utf8'));
  const bodyBin = fs.readFileSync(path.join(temp, 'fighter-body.model.bin'));
  const headBin = fs.readFileSync(path.join(temp, 'fighter-head.model.bin'));
  const armorBin = fs.readFileSync(path.join(temp, 'fighter-armor-da118.model.bin'));
  for (const base of ['fighter-body', 'fighter-head', 'fighter-armor-da118']) {
    const pwebMetadata = JSON.parse(fs.readFileSync(path.join(temp, `${base}.pweb.model.json`), 'utf8'));
    const pwebBytes = fs.readFileSync(path.join(temp, `${base}.pweb.model.bin`));
    assert.equal(pwebMetadata.vertexStride, 24);
    assert.equal(pwebMetadata.vertexEncoding.normal.type, 'snorm8x3');
    assert.equal(pwebMetadata.vertexEncoding.boneIndex.offset, 23);
    assert.equal(pwebMetadata.bones, 66);
    assert.deepEqual(pwebMetadata.missingBindBoneIndices, [64, 65]);
    assert.equal(pwebBytes.byteLength, pwebMetadata.vertexCount * 24);
    assert.equal(pwebMetadata.parity.startsWith('PWEB_DIVERGENT:'), true);
  }
  assert.equal(body.vertexStride, 36, 'the historical indexed float-normal exporter remains intact as a reference');
  const coreBin = fs.readFileSync(path.join(temp, 'fighter-m1.core.bin'));
  const secondaryBin = fs.readFileSync(path.join(temp, 'fighter-m1.secondary.bin'));

  assert.equal(body.source.skeleton, head.source.skeleton);
  assert.equal(body.skeleton, head.skeleton);
  assert.equal(body.bones, 64);
  assert.equal(head.bones, 64);
  assert.equal(armor.bones, 64);
  assert.equal(armor.source.model, 'bin/Client/char/tmABCD/tmbB13.smd');
  assert.equal(armor.vertexStride, 36);
  for (const [metadata, bytes, reportGeometry] of [[body, bodyBin, report.body.indexedGeometry], [head, headBin, report.head.indexedGeometry], [armor, armorBin, report.equipmentBody.indexedGeometry]]) {
    assert.equal(metadata.indexed, true);
    assert.equal(metadata.vertexByteLength, metadata.vertexCount * metadata.vertexStride);
    assert.equal(metadata.indexByteOffset, metadata.vertexByteLength);
    assert.equal(metadata.indexCount, metadata.topology.expandedCorners);
    assert.equal(metadata.indexType, 'uint16');
    assert.equal(metadata.indexByteOrder, 'little-endian');
    assert.equal(bytes.byteLength, metadata.vertexByteLength + metadata.indexCount * 2);
    assert.equal(metadata.groups.reduce((sum, group) => sum + group.count, 0), metadata.indexCount);
    assert.equal(reportGeometry.roundtripByteExact, true);
  }
  assert.deepEqual([...new Set(armor.materials.map(material => material.sourceIndex))], [3, 6, 7, 8]);
  assert.ok(armor.materials.every(material => typeof material.texture === 'string' && material.texture.endsWith('.png')));
  assert.ok(armor.groups.length > 0);
  {
    const view = new DataView(armorBin.buffer, armorBin.byteOffset, armorBin.byteLength);
    for (let vertex = 0; vertex < armor.vertexCount; vertex++) {
      const offset = vertex * armor.vertexStride;
      for (let component = 0; component < 8; component++) assert.ok(Number.isFinite(view.getFloat32(offset + component * 4, true)), `armor non-finite source vertex ${vertex}`);
      assert.ok(view.getUint8(offset + 32) < 64, `armor invalid M1 bone at ${vertex}`);
    }
  }
  assert.equal(skeleton.boneCount, 64);
  assert.equal(body.vertexStride, 36);
  assert.equal(head.vertexStride, 36);
  assert.deepEqual(body.vertexEncoding.normal, {offset: 20, type: 'float32x3', normalized: false, sourceScale: 1});
  assert.equal(bodyBin.byteLength, body.vertexByteLength + body.indexCount * 2);
  assert.equal(headBin.byteLength, head.vertexByteLength + head.indexCount * 2);
  for (const [metadata, bytes] of [[body, bodyBin], [head, headBin]]) {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    for (let vertex = 0; vertex < metadata.vertexCount; vertex++) {
      const offset = vertex * metadata.vertexStride;
      for (let component = 0; component < 8; component++) assert.ok(Number.isFinite(view.getFloat32(offset + component * 4, true)), `${metadata.id} non-finite source vertex ${vertex}`);
      assert.ok(view.getUint8(offset + 32) < 64, `${metadata.id} invalid M1 bone at ${vertex}`);
    }
    assert.equal(metadata.groups.length, 1, `${metadata.id} exact same-source-material groups should batch to one draw`);
    assert.equal(metadata.materials.length, 1);
    assert.equal(metadata.materials[0].sourceIndex, metadata.id === 'fighter-body' ? 21 : 2);
    assert.equal(metadata.materials[0].blend, 'ALPHA');
  }

  assert.equal(body.topology.expandedCorners, 3780);
  assert.equal(head.topology.expandedCorners, 1158);
  assert.equal(armor.topology.expandedCorners, 8508);
  assert.equal(Object.keys(skeleton.clips).length, 6);
  assert.equal(Object.keys(secondary.clips).length, 113);
  assert.equal(skeleton.segments.core.byteLength, coreBin.byteLength);
  assert.equal(skeleton.segments.secondary.byteLength, secondaryBin.byteLength);
  assert.equal(coreBin.byteLength, Object.values(skeleton.clips).reduce((sum, clip) => sum + clip.samples * 64 * 24, 0));
  assert.equal(secondaryBin.byteLength, Object.values(secondary.clips).reduce((sum, clip) => sum + clip.samples * 64 * 24, 0));
  assert.equal(report.skeleton.motions, 119);
  assert.equal(report.skeleton.selectedStepFrames, 1);
  assert.deepEqual(report.skeleton.samplingCandidates.map(candidate => candidate.stepFrames), [1, 2, 4]);
  assert.equal(report.skeleton.samplingCandidates[0].interpolation.pass, true);
  assert.equal(report.skeleton.samplingCandidates[1].interpolation.pass, false);
  assert.equal(report.skeleton.samplingCandidates[2].interpolation.pass, false);
  assert.ok(report.body.parity.pass && report.head.parity.pass);
  assert.equal(report.equipmentBody.item, 'DA118');
  assert.ok(report.equipmentBody.parityCore.pass);
  assert.ok(report.equipmentBody.parityCore.maxPositionErrorSourceUnits <= 32);
  assert.equal(report.equipmentBody.sharedM1Bones, 64);
  assert.ok(report.body.parity.maxPositionErrorSourceUnits <= 32);
  assert.ok(report.head.parity.maxPositionErrorSourceUnits <= 32);
  assert.ok(report.body.parity.maxNormalAngleDegrees <= 1.5);
  assert.ok(report.head.parity.maxNormalAngleDegrees <= 1.5);
  assert.equal(report.attachments.boneNamesResolved, true);
  assert.equal(report.attachments.itemLocalBindTransforms.startsWith('SOURCE_BACKED'), true);
  assert.equal(report.attachments.weaponPilot.item, 'WA108');
  assert.equal(report.attachments.weaponPilot.sourceParentBone, 'Bip weapon01');
  assert.equal(report.attachments.weaponPilot.validation.glb, true);
  assert.equal(report.metrics.optionalEquipmentBytes, report.metrics.armorJsonBytes + report.metrics.armorBinBytes + report.metrics.armorTextureBytes);

  const sourceByIndex = new Map(catalog.inx.records.map(record => [record.tableIndex, record]));
  for (const [index, id] of [[10, 'stand-10'], [16, 'walk-16'], [24, 'run-24'], [43, 'attack-43'], [41, 'damage-41'], [42, 'dead-42']]) {
    const source = sourceByIndex.get(index), exported = skeleton.clips[id];
    assert.ok(exported, `missing CORE clip ${id}`);
    assert.equal(exported.startTick, source.mergedStartFrame * 160);
    assert.equal(exported.endTick, source.mergedEndFrame * 160);
    assert.equal(exported.loop, source.loop);
    assert.deepEqual(exported.events.map(event => [event.slot, event.sourceFrame]), source.eventFrames.map(event => [event.slot, event.sourceTick]));
  }
  const dead = skeleton.clips['dead-42'];
  assert.equal(dead.state, 'DEAD');
  assert.equal(dead.sourceIndex, 42);
  assert.equal(dead.startTick, 202240);
  assert.equal(dead.endTick, 213280);
  assert.equal(dead.loop, false);

  const expectedBones = [
    ['weapon-right', 'Bip weapon01'], ['left-hand', 'Bip01 L Hand'], ['shield', 'Bip01 L Forearm'],
    ['bow-back', 'Bip in-cro'], ['crossbow-back', 'Bip in-bow'],
  ];
  assert.deepEqual(report.attachments.bindings.map(binding => [binding.logicalName, binding.bone]), expectedBones);

  const {AnimationPlayerV2} = await importTypeScript('idle-web/lib/runtime-v2/animation-player.ts');
  const {FighterAttachmentsV2} = await importTypeScript('idle-web/lib/runtime-v2/fighter-attachments.ts');
  const fixture = makeSkeletonFixture();
  const sharedSkeleton = {metadata: fixture.metadata, bytes: fixture.oneSample.buffer.slice(fixture.oneSample.byteOffset, fixture.oneSample.byteOffset + fixture.oneSample.byteLength), loadedSegments: {core: fixture.oneSample.buffer.slice(fixture.oneSample.byteOffset, fixture.oneSample.byteOffset + fixture.oneSample.byteLength)}, segmentUrls: {}, segmentMetadataUrls: {}, measured: {jsonBytes: 0, binaryBytes: 24, fetchMs: 0, jsonFetchMs: 0, binaryFetchMs: 0, parseMs: 0, deferredJsonBytes: 0, deferredJsonParseMs: 0, deferredBinaryBytes: 0, deferredFetchMs: 0}};
  let writes = 0, lastRows;
  const allocation = {base: 7, count: 1, released: false};
  const fakePool = {write(currentAllocation, rows) {assert.equal(currentAllocation, allocation);writes++;lastRows=rows.slice();}};
  const player = new AnimationPlayerV2(sharedSkeleton, fakePool, allocation);
  const attachments = new FighterAttachmentsV2(player);
  player.update('stand', 0);
  const weapon = attachments.attachment('weapon-right');
  assert.equal(weapon.sourceBone, 'Bip weapon01');
  assert.equal(weapon.boneIndex, 0);
  assert.equal(weapon.matrix4.length, 16);
  assert.equal(writes, 1);
  assert.ok(lastRows instanceof Float32Array);

  const {loadSkeletonV2, loadSkeletonV2Segment, loadFullSkeletonV2} = await importTypeScript('idle-web/lib/runtime-v2/skeleton-loader.ts');
  const priorFetch = globalThis.fetch;
  let requests = [];
  globalThis.fetch = async input => {
    const url = String(input); requests.push(url);
    if (url.endsWith('/fighter-m1.skel.json')) return new Response(JSON.stringify(fixture.metadata), {status: 200});
    if (url.endsWith('/secondary.json')) return new Response(JSON.stringify(fixture.secondaryMetadata), {status: 200});
    if (url.endsWith('/core.bin')) return new Response(fixture.oneSample, {status: 200});
    if (url.endsWith('/secondary.bin')) return new Response(fixture.secondary, {status: 200});
    return new Response('missing', {status: 404});
  };
  try {
    const coreOnly = await loadSkeletonV2('http://runtime.test/fighter-m1.skel.json', 'http://runtime.test/core.bin');
    assert.deepEqual(requests, ['http://runtime.test/fighter-m1.skel.json', 'http://runtime.test/core.bin']);
    assert.equal(coreOnly.metadata.clips.attack, undefined);
    assert.equal(coreOnly.loadedSegments.secondary, undefined);
    await loadSkeletonV2Segment(coreOnly, 'secondary');
    assert.ok(coreOnly.loadedSegments.secondary);
    assert.equal(coreOnly.metadata.clips.attack.segment, 'secondary');
    assert.equal(coreOnly.measured.deferredBinaryBytes, fixture.secondary.byteLength);
    const segmentedPlayer = new AnimationPlayerV2(coreOnly, fakePool, allocation);
    const selection = segmentedPlayer.update('attack', 340);
    assert.equal(selection.lowerSample, 0);
    assert.equal(selection.upperSample, 1);
    assert.equal(selection.alpha, 0.5);
    assert.equal(lastRows[3], 5, 'secondary sample matrices interpolate in source-tick time');
    requests = [];
    const full = await loadFullSkeletonV2('http://runtime.test/fighter-m1.skel.json', 'http://runtime.test/core.bin');
    assert.ok(full.loadedSegments.secondary);
    assert.ok(full.metadata.clips.attack);
    assert.ok(requests.includes('http://runtime.test/secondary.json'));
    assert.ok(requests.includes('http://runtime.test/secondary.bin'));
  } finally {globalThis.fetch = priorFetch;}

  const {BonePool} = loadCommonJsTypeScript('idle-web/lib/runtime-v2/bone-pool.ts');
  const pool = new BonePool(64, {batchUploads: true});
  const first = pool.allocate(32);
  pool.write(first, new Float32Array(32 * 12).fill(1));
  assert.equal(pool.usedBoneSlots, 32);
  assert.equal(pool.freeBoneSlots, 32);
  assert.equal(pool.highWaterMark, 32);
  assert.equal(pool.flushUploads(), 64 * 3 * 4 * 4);
  assert.equal(pool.totalUploadBytes, 64 * 3 * 4 * 4);
  pool.release(first);
  pool.release(first);
  const reused = pool.allocate(40);
  assert.equal(reused.base, first.base);
  assert.equal(pool.activeAllocationCount, 1);
  assert.equal(pool.usedBoneSlots, 40);
  assert.equal(pool.highWaterMark, 40);
  assert.throws(() => pool.allocate(25), /bone pool exhausted/);
  assert.equal(pool.allocationFailures, 1);
  pool.release(reused);
  assert.equal(pool.usedBoneSlots, 0);
  pool.dispose();

  const modelLoaderSource = fs.readFileSync(path.join(root, 'idle-web/lib/runtime-v2/model-loader.ts'), 'utf8');
  assert.match(modelLoaderSource, /sharedPalette\?\.allocation/);
  assert.match(modelLoaderSource, /ownsAllocation: !sharedPalette/);
  assert.match(modelLoaderSource, /if \(model\.ownsAllocation\) pool\.release/);
  assert.match(modelLoaderSource, /createRuntimeV2Geometry\(metadata, modelBytes, skeleton\.metadata\.boneCount\)/);
  const geometrySource = fs.readFileSync(path.join(root, 'idle-web/lib/runtime-v2/model-geometry.ts'), 'utf8');
  assert.match(geometrySource, /metadata\.vertexEncoding\.normal\.type === 'float32x3'/);
});
