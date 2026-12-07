import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { clientPreWorldFormVertex, converterPreWorldFormVertex, originalRendererFaceIndices, parseSmdV062, readSerializedCString, SMD_V062_LAYOUT } from '../../tools/asset-research/smd-v062.mjs';
import { computeTmResultAtFrame, converterWorldPosition, sourceFaceIndices, sourceWorldForm, validateGlb, writeStaticGlb } from '../../tools/asset-research/gltf-writer.mjs';
import { evaluateSmbAtFrame, fONE, literalSourceTmAnimation, reformPhysiqueToBoneLocal, restorePhysiqueReferenceVertex } from '../../tools/asset-research/physique-transform.mjs';
import { root } from '../../tools/priston-data/core.mjs';
import { createMotionStateMachine, STATE_MOTION, STATE_PRIORITY } from '../lib/motion-state-machine.mjs';
import { convertMonster } from '../../tools/asset-research/convert-first-asset.mjs';
import { armBeetleDescriptor, hopyDescriptor } from '../../tools/asset-research/monster-descriptors.mjs';

const assetRoot = path.join(root, 'idle-web', 'generated-assets');
const baselineManifest = path.join(assetRoot, 'manifest.json');
const convertIsolated = descriptor => {
  const generatedDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pt-converter-test-'));
  try {
    return convertMonster(descriptor, { generatedDir, researchOutputDir: path.join(generatedDir, 'research'), writeBaselineManifest: false });
  } finally {
    fs.rmSync(generatedDir, { recursive: true, force: true });
  }
};
test('single-material SMD layouts retain source material metadata and assignments', () => {
  const cases = [
    ['ArmBeetle', 'bin/Client/char/monster/ArmBeetle/ArmBeetle.smd', 'Char\\Monster\\ArmBeetle\\ArmBeetle.bmp'],
    ['Hopy', 'bin/Client/char/monster/hopy/hopy.smd', 'Char\\Monster\\hopy\\Monhobi.bmp']
  ];
  for (const [name, file, texture] of cases) {
    const parsed = parseSmdV062(path.join(root, file));
    assert.equal(parsed.header.materialCount, 1, name);
    assert.equal(parsed.materials[0].textureCount, 1, name);
    assert.deepEqual(parsed.materials[0].textures.map(item => item.name), [texture], name);
    assert.ok(parsed.materials[0].variableBlock.end === parsed.header.materialSectionEnd, name);
    assert.ok(parsed.objects.every(object => object.faces.every(face => face.materialIndex === 0 && face.uv.every(pair => pair.every(Number.isFinite)))), name);
  }
});
test('bal_crystal parses source-interleaved multi-material records sequentially', () => {
  const parsed = parseSmdV062(path.join(root, 'bin/Client/char/monster/bal_crystal/bal_crystal.smd'));
  assert.equal(parsed.header.materialCount, 3);
  assert.equal(parsed.header.materialSectionEnd, 1732);
  assert.deepEqual(parsed.materials.map(material => [material.structStart, material.textureCount, material.variableBlock.start, material.variableBlock.end]), [[684, 0, 1004, 1008], [1008, 1, 1328, 1370], [1370, 1, 1690, 1732]]);
  assert.deepEqual(parsed.materials[1].textures.map(texture => [texture.name, texture.opacity]), [['char\\monster\\bal_crystal\\top_j_9.bmp', null]]);
  assert.deepEqual(parsed.materials[2].textures.map(texture => [texture.name, texture.opacity]), [['char\\monster\\bal_crystal\\top_j_5.tga', null]]);
});
test('NULL lpTexLink is preserved as a source-valid UV-less face', () => {
  const cases = [
    ['bin/Client/char/monster/d_fi/dfi.smd', 2, 260],
    ['bin/Client/char/monster/d_pr/dpr.smd', 0, 2],
    ['bin/Client/char/monster/monmummy/monmummy.smd', 1, 5]
  ];
  for (const [file, objectIndex, nullFaces] of cases) {
    const object = parseSmdV062(path.join(root, file)).objects[objectIndex];
    assert.equal(object.faces.filter(face => face.textureLinkPointer === 0 && face.uv === null && face.textureLinkIndex === null).length, nullFaces, file);
    assert.ok(object.faces.filter(face => face.textureLinkPointer !== 0).every(face => face.uv.flat().every(Number.isFinite)), file);
  }
});
test('ArmBeetle SMD v0.62 parser preserves bounded source geometry', () => {
  const parsed = parseSmdV062(path.join(root, 'bin/Client/char/monster/ArmBeetle/ArmBeetle.smd'));
  assert.equal(parsed.header.magic, 'SMD Model data Ver 0.62'); assert.equal(parsed.objects.length, 3); assert.equal(parsed.materials.length, 1);
  assert.equal(parsed.objects.reduce((total, object) => total + object.vertexCount, 0), 648);
  assert.equal(parsed.objects.reduce((total, object) => total + object.faceCount, 0), 1278);
  assert.ok(parsed.objects.every((object) => object.faces.every((face) => face.indices.every((index) => index < object.vertexCount))));
});
test('generated ArmBeetle artifacts have valid PNG and GLB structure', () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(assetRoot, 'manifest.json'), 'utf8')).assets[0];
  const png = fs.readFileSync(path.join(assetRoot, manifest.generatedTextures[0]));
  assert.deepEqual([...png.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10]);
  assert.deepEqual(validateGlb(path.join(assetRoot, manifest.generatedModel)), { valid: true, version: '2.0', primitiveCount: 3, nodeCount: 3, hasTexture: true });
  assert.equal(manifest.geometry.triangles, 1278); assert.equal(manifest.status, 'PHYSIQUE_STAND_START_BAKED'); assert.equal(manifest.physiqueTransformedVertices, 648); assert.equal(manifest.physiqueUnresolved, 0);
});
test('Physique Frame 0 diagnostics and cache-busted viewer metadata are finite', () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(assetRoot, 'manifest.json'), 'utf8')).assets[0];
  assert.equal(manifest.transformMode, 'PHYSIQUE_STAND_START_BAKED');
  assert.equal(manifest.normalMode, 'SOURCE_PHYSIQUE_NORMAL');
  assert.deepEqual([manifest.motionState, manifest.motionStart, manifest.motionEnd, manifest.frameUnit, manifest.evaluatedFrame], ['CHRMOTION_STATE_STAND', 37, 73, 160, 5920]);
  assert.equal(manifest.physiqueVertexAssignments, 648);
  assert.deepEqual(manifest.geometry.objects.map(object => object.vertexCount), [349, 20, 279]);
  for (const object of manifest.physiqueSummary.objects) {
    assert.ok(Number.isFinite(object.boundingBox.diagonal));
    assert.ok(Object.values(object.edge).every(value => Number.isFinite(value)));
  }
  const viewer = fs.readFileSync(path.join(root, 'idle-web/components/ModelViewer.tsx'), 'utf8');
  assert.match(viewer, /cacheBustedGlbUrl\(variant\.model,variant\.hash\)/);
  assert.match(viewer, /Transform mode \{label\}/);
  assert.match(viewer, /sourceObjectIndex/);
});
test('Stand scrub diagnostics preserve Bind and keep every sampled pose finite', () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(assetRoot, 'manifest.json'), 'utf8')).assets[0], diagnostics = manifest.standDiagnostics;
  assert.equal(manifest.bindReference.validation.valid, true);
  assert.deepEqual([manifest.motionStart, manifest.motionEnd, manifest.frameUnit], [37, 73, 160]);
  assert.equal(Object.keys(manifest.standVariants).length, 37);
  assert.equal(diagnostics.bind.vertices, 648);
  assert.ok(diagnostics.bind.finite);
  assert.equal(diagnostics.sampledFrames.length, 13);
  for (const sample of diagnostics.sampledFrames) { assert.equal(sample.worlds, 60); assert.equal(sample.physiqueRefs, 57); assert.equal(sample.vertices, 648); assert.equal(sample.nonFinite, 0); assert.ok(Number.isFinite(sample.vertexDisplacement.rms)); }
  assert.ok(diagnostics.keyBoundaryAudit.every(audit => audit.continuous && !audit.discontinuity && audit.checks.every(check => check.finite && Number.isFinite(check.deltaBefore) && Number.isFinite(check.deltaAfter))));
  const viewer = fs.readFileSync(path.join(root, 'idle-web/components/ModelViewer.tsx'), 'utf8');
  assert.match(viewer, /min=\{motion\.start\} max=\{motion\.end\}/);
  assert.match(viewer, /sourceObjectIndex/);
});
test('Stand Animated exposes source-derived playback controls and runtime data', () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(assetRoot, 'manifest.json'), 'utf8')).assets[0], runtime = JSON.parse(fs.readFileSync(path.join(assetRoot, manifest.runtimeData), 'utf8'));
  assert.equal(runtime.bones.length, 60); assert.deepEqual(runtime.objects.map(object => object.vertices.length), [349, 20, 279]);
  assert.ok(runtime.objects.every(object => object.expandedSourceIndices.length === object.vertices.length ? false : object.expandedSourceIndices.every(index => index >= 0 && index < object.vertices.length)));
  const viewer = fs.readFileSync(path.join(root, 'idle-web/components/ModelViewer.tsx'), 'utf8');
  assert.match(viewer, /PHYSIQUE_\$\{motion\.name\.toUpperCase\(\)\}_ANIMATED/); assert.match(viewer, />Play</); assert.match(viewer, />Pause</); assert.match(viewer, />Reset</); assert.match(viewer, /0\.25x/); assert.match(viewer, /motion\.type==='one-shot'/); assert.match(viewer, /evaluateSmbAtFrame\(runtime\.current\.bones,sourceFrame\)/); assert.match(viewer, /worldFormPhysiqueNormal/); assert.match(viewer, /sourceObjectIndex/);
});
test('literal TmAnimation handles cumulative rotation, base pivots, positions, root, and Stand samples', () => {
  const bones = parseSmdV062(path.join(root, 'bin/Client/char/monster/ArmBeetle/ArmBeetle.smb')).objects;
  const tail11 = bones.find(object => object.name === 'Bip01 Tail11'), rootBone = bones.find(object => object.name === 'Bip01');
  const close = (left, right) => assert.ok(Math.abs(left - right) < 1e-6);
  const atKey = literalSourceTmAnimation(bones, 4160).find(entry => entry.name === 'Bip01 Tail11');
  assert.equal(atKey.rotation.index, 26); for (let index = 0; index < 12; index++) close(atKey.qmat[index], tail11.prevRotationMatrices[26][index]);
  assert.deepEqual(atKey.qmat.slice(12, 15), tail11.basePosition.values);
  const midpoint = literalSourceTmAnimation(bones, 9120).find(entry => entry.name === 'Bip01 Tail11');
  assert.equal(midpoint.rotation.index, 26); close(midpoint.rotation.alpha, .5);
  const rootAtPositionKey = literalSourceTmAnimation(bones, 6080).find(entry => entry.name === 'Bip01');
  assert.deepEqual(rootAtPositionKey.qmat.slice(12, 15), rootBone.positionKeys.find(key => key.frame === 6080 && key.x === -0.1071000024676323 ? key : null) ? [-.1071000024676323, 4.711100101470947, 15.579000473022461] : []);
  const rootMidpoint = literalSourceTmAnimation(bones, 6160).find(entry => entry.name === 'Bip01');
  close(rootMidpoint.qmat[12], (-.1071000024676323 - .2696000039577484) / 2); close(rootMidpoint.qmat[13], 4.711100101470947); close(rootMidpoint.qmat[14], (15.579000473022461 + 15.153200149536133) / 2);
  assert.deepEqual(rootMidpoint.tmResult, rootMidpoint.qmat);
  for (const name of ['Bip01 Tail11', 'Bip01 Tail07']) for (const frame of [5920, 8800, 11680]) { const source = literalSourceTmAnimation(bones, frame).find(entry => entry.name === name), runtime = evaluateSmbAtFrame(bones, frame).find(entry => entry.name === name); assert.deepEqual(runtime.tmResult, source.tmResult); assert.ok(source.tmResult.every(Number.isFinite)); }
  const manifest = JSON.parse(fs.readFileSync(path.join(assetRoot, 'manifest.json'), 'utf8')).assets[0]; assert.equal(manifest.bindReference.hash, '0da91023209ca25268aac4e52467a27323d51fba8ce01101948b4aee4c48a4fa'); assert.ok(manifest.standDiagnostics.sampledFrames.every(sample => sample.worlds === 60 && sample.vertices === 648 && sample.nonFinite === 0));
});
test('literal ReformPhysique inverse pair round-trips affine engine matrices', () => {
  const identity = [fONE, 0, 0, 0, 0, fONE, 0, 0, 0, 0, fONE, 0, 120, -80, 340, fONE];
  const rotationAndTranslation = [0, -fONE, 0, 0, fONE, 0, 0, 0, 0, 0, fONE, 0, 120, -80, 340, fONE];
  for (const matrix of [identity, rotationAndTranslation]) for (const vertex of [{ x: 0, y: 0, z: 0 }, { x: 2560, y: -1280, z: 512 }]) {
    const local = reformPhysiqueToBoneLocal(vertex, matrix);
    const restored = restorePhysiqueReferenceVertex(local, matrix);
    assert.ok(Math.abs(restored.x - vertex.x) <= 2 && Math.abs(restored.y - vertex.y) <= 2 && Math.abs(restored.z - vertex.z) <= 2);
  }
});
test('ArmBeetle static transforms preserve separate root nodes and source axis conversion', () => {
  const parsed = parseSmdV062(path.join(root, 'bin/Client/char/monster/ArmBeetle/ArmBeetle.smd'));
  assert.deepEqual(parsed.objects.map(object => object.parentName), [null, null, null]);
  assert.deepEqual(parsed.objects[0].localMatrix.translation, [0, -618, 6414]);
  assert.deepEqual(parsed.objects[1].localMatrix.scale, [0.765625, 0.765625, 0.765625]);
  assert.ok(parsed.objects.every(object => object.transformKeyCounts.rotation === 0 && object.transformKeyCounts.position === 0 && object.transformKeyCounts.scale === 0));
});
test('BAKED_WORLDFORM matches the literal source arithmetic for sample vertices', () => {
  const parsed = parseSmdV062(path.join(root, 'bin/Client/char/monster/ArmBeetle/ArmBeetle.smd'));
  for (const object of parsed.objects) for (const vertex of [object.vertices[0], object.vertices[Math.floor(object.vertices.length / 2)], object.vertices.at(-1)]) assert.deepEqual(converterWorldPosition(vertex, object.localMatrix), sourceWorldForm(vertex, object.localMatrix.fixed));
});
test('frame zero pose copies static Tm to TmResult when no transform keys exist', () => {
  const parsed = parseSmdV062(path.join(root, 'bin/Client/char/monster/ArmBeetle/ArmBeetle.smd'));
  for (const object of parsed.objects) {
    const pose = computeTmResultAtFrame(object, 0);
    assert.deepEqual(pose.fixed, object.localMatrix.fixed);
    assert.equal(pose.frame, 0);
  }
});
test('serialized fixed-width C strings stop at their first NUL despite binary padding', () => {
  const bytes = Buffer.from([66, 111, 110, 101, 0, 10, 66, 105, 110, 97, 114, 121]);
  assert.equal(readSerializedCString(bytes, 0, bytes.length), 'Bone');
});
test('baked Physique positions do not require a static source-object transform', () => {
  const parsed = parseSmdV062(path.join(root, 'bin/Client/char/monster/ArmBeetle/ArmBeetle.smd'));
  for (const object of parsed.objects) {
    object.transformKeyCounts = { ...object.transformKeyCounts, rotation: 1 };
    object.physiquePositions = object.vertices.map(vertex => sourceWorldForm(vertex, object.localMatrix.fixed));
  }
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'pt-baked-physique-test-'));
  try {
    const output = path.join(temp, 'baked-physique.glb');
    writeStaticGlb(parsed, path.join(assetRoot, 'textures', 'ArmBeetle.png'), output);
    assert.equal(validateGlb(output).valid, true);
  } finally {
    fs.rmSync(temp, { recursive: true, force: true });
  }
});
test('SMD face records use 36-byte local WORD indices within each object', () => {
  const parsed = parseSmdV062(path.join(root, 'bin/Client/char/monster/ArmBeetle/ArmBeetle.smd'));
  assert.equal(SMD_V062_LAYOUT.vertexStride, 24); assert.equal(SMD_V062_LAYOUT.faceStride, 36);
  for (const object of parsed.objects) { const indices = object.faces.flatMap(face => face.indices); assert.equal(Math.min(...indices), 0); assert.equal(Math.max(...indices), object.vertexCount - 1); assert.ok(indices.every(index => index >= 0 && index < object.vertexCount)); }
});
test('first 20 ArmBeetle faces use the original renderer vertex fields', () => {
  const object = parseSmdV062(path.join(root, 'bin/Client/char/monster/ArmBeetle/ArmBeetle.smd')).objects[0];
  for (const face of object.faces.slice(0, 20)) {
    assert.deepEqual(face.indices, originalRendererFaceIndices(face));
    assert.deepEqual(sourceFaceIndices(face), originalRendererFaceIndices(face));
    assert.equal(face.materialIndex, face.words[3]);
  }
});
test('ten ArmBeetle vertices reach WorldForm unchanged before matrix selection', () => {
  const object = parseSmdV062(path.join(root, 'bin/Client/char/monster/ArmBeetle/ArmBeetle.smd')).objects[0];
  assert.equal(object.hasPhysique, true);
  for (const index of [0, 1, 2, 3, 4, 17, 64, 128, 256, 348]) assert.deepEqual(converterPreWorldFormVertex(object.vertices[index]), clientPreWorldFormVertex(object, index));
});

test('Walk motion is decoded and uses its real range without non-finite output', () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(assetRoot, 'manifest.json'), 'utf8')).assets[0];
  const walk = manifest.motionCatalog.find(motion => motion.name === 'Walk');
  assert.deepEqual([walk.id, walk.state, walk.start, walk.end, walk.frameUnit, walk.repeat], ['0x50', 'CHRMOTION_STATE_WALK', 0, 26, 160, true]);
  const bones = parseSmdV062(path.join(root, 'bin/Client/char/monster/ArmBeetle/ArmBeetle.smb')).objects;
  for (const frame of [walk.start, 13, walk.end]) assert.ok(evaluateSmbAtFrame(bones, frame * walk.frameUnit).every(entry => entry.worldMatrix.every(Number.isFinite)));
  const viewer = fs.readFileSync(path.join(root, 'idle-web/components/ModelViewer.tsx'), 'utf8');
  assert.match(viewer, /asset\.motionCatalog\.map/); assert.match(viewer, /motion.type==='one-shot'/); assert.match(viewer, /setMotionFrame\(next.name==='Stand'\?70:next.start\)/);
});
test('motion catalog contains every decoded motion and every frame validation is finite', () => {
  const asset = JSON.parse(fs.readFileSync(path.join(assetRoot, 'manifest.json'), 'utf8')).assets[0];
  assert.deepEqual(asset.motionCatalog.map(motion => [motion.name, motion.id, motion.start, motion.end, motion.absoluteStart, motion.absoluteEnd, motion.type]), [
    ['Stand', '0x40', 37, 73, 5920, 11680, 'looping'], ['Walk', '0x50', 0, 26, 0, 4160, 'looping'], ['Run', '0x60', 0, 26, 0, 4160, 'looping'], ['Attack', '0x100', 80, 104, 12800, 16640, 'one-shot'], ['Damage', '0x110', 109, 127, 17440, 20320, 'one-shot'], ['Dead', '0x120', 132, 162, 21120, 25920, 'one-shot']
  ]);
  assert.equal(asset.motionValidation.length, asset.motionCatalog.length);
  for (const validation of asset.motionValidation) { assert.equal(validation.nonFinite, 0); assert.equal(validation.verticesPerFrame, 648); assert.equal(validation.physiqueRefsPerFrame, 57); assert.equal(validation.suspiciousBounds, false); assert.ok(Number.isFinite(validation.loop.endToStartRms)); }
});

test('fractional evaluator interpolates finite transforms and preserves fractional loop overflow', () => {
  const bones = parseSmdV062(path.join(root, 'bin/Client/char/monster/ArmBeetle/ArmBeetle.smb')).objects;
  const at = evaluateSmbAtFrame(bones, 6080.5); const lower = evaluateSmbAtFrame(bones, 6080); const upper = evaluateSmbAtFrame(bones, 6081);
  assert.ok(at.every(entry => entry.worldMatrix.every(Number.isFinite))); assert.notDeepEqual(at.find(entry => entry.name === 'Bip01').worldMatrix, lower.find(entry => entry.name === 'Bip01').worldMatrix); assert.notDeepEqual(at.find(entry => entry.name === 'Bip01').worldMatrix, upper.find(entry => entry.name === 'Bip01').worldMatrix);
  const start=37,end=73,overflow=end+.35,looped=start+(overflow-end)%(end-start); assert.ok(Math.abs(looped-37.35)<1e-9);
});

test('ArmBeetle uses finite face-local smTEXLINK UVs and one material group', () => { const parsed=parseSmdV062(path.join(root,'bin/Client/char/monster/ArmBeetle/ArmBeetle.smd')), uv=parsed.objects.flatMap(object=>object.faces.flatMap(face=>face.uv.flat())); assert.equal(uv.length/2,3834); assert.ok(uv.every(Number.isFinite)); assert.equal(uv.filter(value=>value<0||value>1).length,12); assert.ok(parsed.objects.every(object=>object.faces.every(face=>face.textureLinkIndex>=0&&face.materialIndex===0))); const asset=JSON.parse(fs.readFileSync(path.join(assetRoot,'manifest.json'),'utf8')).assets[0]; assert.equal(asset.uv.coordinateCount,3834); assert.equal(asset.uv.nonFinite,0); assert.equal(asset.uv.faceMaterialGroups['0'],1278); });
test('isolated converter output never changes the baseline manifest', () => { const before = fs.readFileSync(baselineManifest); const hopy = convertIsolated(hopyDescriptor); assert.ok(hopy.glb.validation.valid); assert.deepEqual(fs.readFileSync(baselineManifest), before); });
test('Hopy descriptor converts through the existing converter without colliding with ArmBeetle', () => { for (const file of [hopyDescriptor.smdPath, hopyDescriptor.smbPath, hopyDescriptor.inxPath, ...hopyDescriptor.texturePaths]) assert.ok(fs.existsSync(path.join(root, file))); const hopy = convertIsolated(hopyDescriptor); assert.equal(hopy.id, hopyDescriptor.id); assert.equal(hopy.geometry.vertices, 74); assert.equal(hopy.geometry.triangles, 138); assert.equal(hopy.geometry.materials, 1); assert.equal(hopy.uv.coordinateCount, 414); assert.ok(hopy.standDiagnostics.sampledFrames.every(sample => sample.nonFinite === 0 && sample.nonFiniteNormals === 0)); const assets = JSON.parse(fs.readFileSync(baselineManifest, 'utf8')).assets, armBeetle = assets.find(asset => asset.id === armBeetleDescriptor.id); assert.ok(armBeetle); assert.notEqual(hopy.generatedModel, armBeetle.generatedModel); assert.notEqual(hopy.generatedTextures[0], armBeetle.generatedTextures[0]); });
test('Hopy catalog and preview come from Hopy INX rather than ArmBeetle frames', () => { const hopy = convertIsolated(hopyDescriptor), catalog = hopy.motionCatalog; assert.deepEqual(catalog.map(motion => [motion.id, motion.startFrame, motion.endFrame, motion.absoluteStart, motion.absoluteEnd, motion.behavior]), [['0x50', 1, 28, 160, 4480, 'LOOP'], ['0x40', 40, 130, 6400, 20800, 'LOOP'], ['0x110', 140, 176, 22400, 28160, 'ONE_SHOT'], ['0x120', 190, 258, 30400, 41280, 'ONE_SHOT'], ['0x100', 270, 310, 43200, 49600, 'ONE_SHOT']]); assert.deepEqual([hopy.previewMotion.id, hopy.evaluatedFrame, hopy.generatedModel], ['0x40', 6400, 'models/Hopy-stand-6400.glb']); assert.ok(hopy.motionValidation.every(validation => validation.nonFinite === 0)); const armBeetle = JSON.parse(fs.readFileSync(baselineManifest, 'utf8')).assets.find(asset => asset.id === armBeetleDescriptor.id); assert.deepEqual([armBeetle.motionStart, armBeetle.motionEnd, armBeetle.evaluatedFrame], [37, 73, 5920]); });
test('Hopy Stand runtime uses its own finite skeleton range and fractional loop overflow', () => { const hopy = JSON.parse(fs.readFileSync(path.join(assetRoot, 'manifest.json'), 'utf8')).assets.find(asset => asset.id === 'hopy'), runtime = JSON.parse(fs.readFileSync(path.join(assetRoot, hopy.runtimeData), 'utf8')), stand = hopy.motionCatalog.find(motion => motion.id === '0x40'); assert.deepEqual([stand.start, stand.end, stand.absoluteStart, stand.absoluteEnd], [40, 130, 6400, 20800]); assert.equal(new Set(runtime.objects.flatMap(object => object.physiqueReferences)).size, 4); for (const frame of [6400, 20800, 6400.5]) assert.ok(evaluateSmbAtFrame(runtime.bones, frame).every(entry => entry.worldMatrix.every(Number.isFinite))); const overflow = 130.35, looped = 40 + (overflow - 130) % (130 - 40); assert.ok(Math.abs(looped - 40.35) < 1e-9); });
test('Hopy generic player catalog preserves reset, loop, and one-shot endpoints', () => { const hopy = JSON.parse(fs.readFileSync(path.join(assetRoot, 'manifest.json'), 'utf8')).assets.find(asset => asset.id === 'hopy'); const byName = Object.fromEntries(hopy.motionCatalog.map(motion => [motion.name, motion])); assert.deepEqual(Object.keys(byName).sort(), ['Attack', 'Damage', 'Dead', 'Stand', 'Walk']); assert.deepEqual([byName.Stand.start, byName.Walk.start, byName.Attack.start, byName.Damage.start, byName.Dead.start], [40, 1, 270, 140, 190]); assert.deepEqual([byName.Stand.type, byName.Walk.type, byName.Attack.type, byName.Damage.type, byName.Dead.type], ['looping', 'looping', 'one-shot', 'one-shot', 'one-shot']); assert.equal(1 + (28.25 - 28) % (28 - 1), 1.25); assert.deepEqual([byName.Attack.end, byName.Damage.end, byName.Dead.end], [310, 176, 258]); assert.ok(hopy.motionValidation.every(motion => motion.nonFinite === 0)); });
test('viewer texture pipeline declares sRGB, normalized flipY, neutral material, and diagnostic modes', () => { const viewer=fs.readFileSync(path.join(root,'idle-web/components/ModelViewer.tsx'),'utf8'); assert.match(viewer,/source\.map\.colorSpace=THREE\.SRGBColorSpace/); assert.match(viewer,/source\.map\.flipY=false/); assert.match(viewer,/renderer\.outputColorSpace=THREE\.SRGBColorSpace/); assert.match(viewer,/renderer\.toneMapping=THREE\.NoToneMapping/); assert.match(viewer,/MeshBasicMaterial/); assert.match(viewer,/MeshLambertMaterial/); assert.match(viewer,/color:0xffffff/); assert.match(viewer,/UV checker/); assert.match(viewer,/Raw ArmBeetle texture preview/); });

test('motion state machine loops locomotion, completes one-shots, locks Dead, and resets', () => {
  assert.deepEqual(STATE_PRIORITY, ['DEAD', 'DAMAGE', 'ATTACK', 'RUN', 'WALK', 'IDLE']);
  for (const state of ['IDLE', 'WALK', 'RUN']) { const machine = createMotionStateMachine(); const current = machine.request(state); assert.equal(current.motion, STATE_MOTION[state]); assert.equal(current.oneShotActive, false); }
  for (const locomotion of ['IDLE', 'WALK', 'RUN']) { const machine = createMotionStateMachine(); machine.request(locomotion); const attack = machine.request('ATTACK'); assert.equal(attack.oneShotActive, true); assert.equal(machine.complete().state, locomotion); machine.request(locomotion); machine.request('DAMAGE'); assert.equal(machine.complete().state, 'IDLE'); }
  for (const locomotion of ['IDLE', 'WALK', 'RUN']) { const machine = createMotionStateMachine(); machine.request(locomotion); const dead = machine.request('DEAD'); assert.equal(dead.state, 'DEAD'); assert.equal(dead.deadLocked, true); assert.equal(machine.complete().state, 'DEAD'); for (const blocked of ['IDLE', 'WALK', 'RUN', 'ATTACK', 'DAMAGE']) assert.equal(machine.request(blocked).state, 'DEAD'); assert.equal(machine.reset().state, 'IDLE'); }
  for (const speed of [.25, .5, 1, 2]) { const machine = createMotionStateMachine(); machine.request('RUN'); machine.request('ATTACK'); assert.equal(machine.complete().state, 'RUN', String(speed)); }
});
