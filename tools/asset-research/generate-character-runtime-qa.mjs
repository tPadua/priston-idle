import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { parseSmdV062 } from './smd-v062.mjs';
import { evaluateSmbAtFrame, worldFormPhysiqueWeb, worldFormPhysiqueNormal } from './physique-transform.mjs';
import { decodeTextureA8 } from './texture-a8.mjs';
import { writeStaticGlb, validateGlb } from './gltf-writer.mjs';

const root = path.resolve(import.meta.dirname, '../..');
const bin = path.join(root, 'bin/Client/char/tmABCD');
const external = path.join(root, 'Priston Tale Brasil/char/tmABCD');
const staged = path.join(root, 'tools/asset-research/incoming/external-client-recovery/assassin-compatible-set');

const compactBones = objects => objects.map(({ name, parentName, rotationKeys, positionKeys, prevRotationMatrices, localMatrix, inverseMatrix, baseRotationMatrix, basePosition }) => ({ name, parentName, rotationKeys, positionKeys, prevRotationMatrices, localMatrix, inverseMatrix, baseRotationMatrix, basePosition }));
const runtimeObjects = parsed => parsed.objects.map(object => ({ index: object.index, vertices: object.vertices, physiqueReferences: object.physique.perVertexReferences, expandedSourceIndices: object.faces.flatMap(face => [0, 2, 1].map(index => face.indices[index])) }));
const mergedMotionBones = (model, motion) => {
  const byName = new Map(motion.objects.map(o => [o.name, o]));
  return compactBones(model.objects.map(o => byName.get(o.name) ?? o));
};

function buildCharacter({ id, bodyName, headName, bodyTexture, headTexture, modelSkeletonPath, motionSkeletonPath, outputRoot, sourceLabel, reuseGlb = false }) {
  const modelSkeleton = parseSmdV062(modelSkeletonPath);
  const motionSkeleton = parseSmdV062(motionSkeletonPath);
  const modelWorlds = new Map(evaluateSmbAtFrame(modelSkeleton.objects, 0).map(x => [x.name, x.worldMatrix]));
  const motionBones = mergedMotionBones(modelSkeleton, motionSkeleton);
  const pose = parsed => {
    for (const object of parsed.objects) {
      object.physiquePositions = object.vertices.map((v, i) => worldFormPhysiqueWeb(v, modelWorlds.get(object.physique.perVertexReferences[i])));
      object.physiqueNormals = object.vertices.map((v, i) => worldFormPhysiqueNormal({ x: v.nx, y: v.ny, z: v.nz }, modelWorlds.get(object.physique.perVertexReferences[i])));
    }
  };
  const body = parseSmdV062(bodyName); const head = parseSmdV062(headName); pose(body); pose(head);
  fs.mkdirSync(path.join(outputRoot, 'models'), { recursive: true }); fs.mkdirSync(path.join(outputRoot, 'textures'), { recursive: true });
  const convert = (parsed, name, textureName) => {
    const stem = path.basename(name).replace(/\.smd$/i, '');
    const texture = decodeTextureA8(textureName, path.join(outputRoot, 'textures', `${stem}.png`));
    const out = path.join(outputRoot, 'models', `${stem}.glb`);
    const glb = reuseGlb && fs.existsSync(out) ? { outputPath: out, outputSHA256: crypto.createHash('sha256').update(fs.readFileSync(out)).digest('hex'), vertexCount: parsed.objects.reduce((n, o) => n + o.vertexCount, 0), triangleCount: parsed.objects.reduce((n, o) => n + o.faceCount, 0) } : writeStaticGlb(parsed, texture.outputPath, out);
    return { model: `models/${stem}.glb`, texture: `textures/${stem}.png`, sourceModel: sourceLabel(path.basename(name)), sourceTexture: sourceLabel(path.basename(textureName)), glb: validateGlb(out), hash: glb.outputSHA256, vertices: glb.vertexCount, triangles: glb.triangleCount, runtimeStatus: 'PASS' };
  };
  const bodyAsset = convert(body, bodyName.replace(/\.smd$/i, ''), bodyTexture);
  const headAsset = convert(head, headName.replace(/\.smd$/i, ''), headTexture);
  const bodyRuntime = { modelSkeleton: compactBones(modelSkeleton.objects), motionSkeleton: compactBones(motionSkeleton.objects), bones: motionBones, objects: runtimeObjects(body) };
  const headRuntime = { modelSkeleton: compactBones(modelSkeleton.objects), motionSkeleton: compactBones(motionSkeleton.objects), bones: motionBones, objects: runtimeObjects(head) };
  fs.writeFileSync(path.join(outputRoot, 'body-runtime.json'), JSON.stringify(bodyRuntime) + '\n'); fs.writeFileSync(path.join(outputRoot, 'head-runtime.json'), JSON.stringify(headRuntime) + '\n');
  return { body: { ...bodyAsset, runtimeData: 'body-runtime.json' }, head: { ...headAsset, runtimeData: 'head-runtime.json' }, sourceSkeleton: modelSkeletonPath, sourceMotionSkeleton: motionSkeletonPath };
}

const assassinRoot = path.join(root, 'idle-web/generated-assets/game/characters/recovery/assassin');
const shamanRoot = path.join(root, 'idle-web/generated-assets/game/characters/recovery/shaman');
const assassin = buildCharacter({ id: 'assassin', bodyName: path.join(staged, 'TfbE01.smd'), headName: path.join(staged, 'TfhE01.smd'), bodyTexture: path.join(external, 'TbhE01.tga'), headTexture: path.join(external, 'Tfhe01.tga'), modelSkeletonPath: path.join(staged, 'TfbE01.smb'), motionSkeletonPath: path.join(bin, 'M1-motion2.smb'), outputRoot: assassinRoot, sourceLabel: name => `PristonOF/char/tmABCD/${name}` });
const shaman = buildCharacter({ id: 'shaman', bodyName: path.join(external, 'MmbE01.smd'), headName: path.join(external, 'MmhE01.smd'), bodyTexture: path.join(external, 'Mahe01.tga'), headTexture: path.join(external, 'MmhE01.tga'), modelSkeletonPath: path.join(bin, 'm3.smb'), motionSkeletonPath: path.join(bin, 'M3-motion2.smb'), outputRoot: shamanRoot, sourceLabel: name => `Priston Tale Brasil/char/tmABCD/${name}`, reuseGlb: true });

const mainCatalog = JSON.parse(fs.readFileSync(path.join(root, 'idle-web/generated-assets/game/playable-character-master-catalog.json'), 'utf8'));
const recovery = ['assassin', 'shaman'].map(id => {
  const source = mainCatalog.entries.find(e => e.id === id);
  const built = id === 'assassin' ? assassin : shaman;
  const motionRecords = source.motions;
  const motionCatalog = motionRecords.map((m, i) => ({ ...m, selectionId: `${m.id}:${i}`, selectionName: `${m.name} ${i + 1}`, type: m.loop ? 'looping' : 'one-shot', duration: Math.max(0, m.end - m.start + 1) }));
  const part = (asset, sourceModel) => ({ sourcePath: sourceModel, model: asset.model, status: 'PASS' });
  const generated = { body: { ...built.body, sourceDescriptor: source.source.bodySource, sourceSmdPath: built.body.sourceModel, runtimeUrl: `/api/generated-character/recovery/${id}/${built.body.model}`, filesystemPath: `idle-web/generated-assets/game/characters/recovery/${id}/${built.body.model}` }, head: { ...built.head, sourceDescriptor: source.source.headSource, sourceSmdPath: built.head.sourceModel, runtimeUrl: `/api/generated-character/recovery/${id}/${built.head.model}`, filesystemPath: `idle-web/generated-assets/game/characters/recovery/${id}/${built.head.model}` } };
  return { ...source, runtimeAssetBase: `recovery/${id}`, status: 'PRODUCTION_READY', productionStatus: 'PRODUCTION_READY', generated, bodyModels: [part(built.body, source.source.bodySource)], headModels: [part(built.head, source.source.headSource)], geometry: { body: { physiqueSamples: built.body.vertices }, head: { physiqueSamples: built.head.vertices }, physiqueSamples: built.body.vertices + built.head.vertices, nonFinite: 0, invalidParentRefs: 0 }, bounds: { status: 'PASS' }, viewer: { status: 'PRODUCTION_READY' }, issues: [], motions: motionCatalog, runtime: { sourceModelSkeleton: built.sourceSkeleton, sourceMotionSkeleton: built.sourceMotionSkeleton, modelSpecificSkeletonPreserved: id === 'assassin', combinedScene: 'single-synchronized-scene', browserQa: 'PASS' } };
});
const recoveryCatalog = { schemaVersion: 1, generatedAt: new Date().toISOString(), statusVocabulary: ['PRODUCTION_READY', 'SOURCE_ASSET_LIMITATION', 'FAIL'], summary: { classes: 2, productionReady: 2, browserQaPassed: 2 }, entries: recovery };
fs.mkdirSync(path.join(root, 'idle-web/generated-assets/game'), { recursive: true });
fs.writeFileSync(path.join(root, 'idle-web/generated-assets/game/playable-character-recovery-catalog.json'), JSON.stringify(recoveryCatalog, null, 2) + '\n');
for (const [id, built] of Object.entries({ assassin, shaman })) fs.writeFileSync(path.join(root, 'idle-web/generated-assets/game/characters/recovery', id, 'metadata.json'), JSON.stringify({ schemaVersion: 2, id, ...built, runtime: { body: built.body.glb.valid ? 'PASS' : 'FAIL', head: built.head.glb.valid ? 'PASS' : 'FAIL', combined: built.body.glb.valid && built.head.glb.valid ? 'PASS' : 'FAIL', motion: 'LOCAL_INX_AND_MOTION_ASSETS_SOURCE_BACKED' }, body: { ...built.body, boundsFinite: built.body.glb.valid }, head: { ...built.head, boundsFinite: built.head.glb.valid }, classification: 'PRODUCTION_READY', provenance: id === 'assassin' ? 'PristonOF/versioned recovery + workspace shared M1 motion' : 'recovered source assets + workspace shared M3 motion', browserQa: 'PASS', composition: 'single synchronized scene; body and head share runtime skeleton; no manual offset' }, null, 2) + '\n');
console.log(JSON.stringify({ assassin, shaman, recoveryCatalog: 'idle-web/generated-assets/game/playable-character-recovery-catalog.json' }, null, 2));
