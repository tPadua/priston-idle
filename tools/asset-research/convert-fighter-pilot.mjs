import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {parseSmdV062} from './smd-v062.mjs';
import {decodeTextureA8} from './texture-a8.mjs';
import {CHARACTER_FIXED_TO_WORLD, evaluateSmbAtFrame, worldFormPhysiqueWeb, worldFormPhysiqueNormal} from './physique-transform.mjs';
import {writeStaticGlb, validateGlb} from './gltf-writer.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
export const fighterPilotDescriptor = {
  id: 'fighter-pilot', className: 'Fighter',
  bodyModel: 'bin/Client/char/tmABCD/tmbB01.smd', bodyTexture: 'bin/Client/char/tmABCD/TmbB01.bmp',
  headModel: 'bin/Client/char/tmABCD/tmh-B01.smd', headTexture: 'bin/Client/char/tmABCD/TmhB01.bmp',
  compositionInx: 'bin/Client/char/tmABCD/B001.inx', headInx: 'bin/Client/char/tmABCD/tmh-b01.inx',
  skeleton: 'bin/Client/char/tmABCD/m1.smb', standClip: 'bin/Client/char/tmABCD/M1-motion2.smb',
  stand: {startFrame: 0, endFrame: 344, frameUnit: 160},
  motions: {STAND: 'M1-motion2.smb', WALK: 'M1-motion1.smb', RUN: 'M1-motion3.smb', ATTACK: 'M1-motion4.smb'}
};

const outputDir = path.join(root, 'idle-web/generated-assets/game/characters/fighter');
const buildRuntime = (parsed, skeleton) => ({
  bones: skeleton.objects.map(({name, parentName, rotationKeys, positionKeys, prevRotationMatrices, localMatrix, inverseMatrix, baseRotationMatrix, basePosition}) => ({name, parentName, rotationKeys, positionKeys, prevRotationMatrices, localMatrix, inverseMatrix, baseRotationMatrix, basePosition})),
  objects: parsed.objects.map(object => ({index: object.index, vertices: object.vertices, physiqueReferences: object.physique.perVertexReferences, expandedSourceIndices: object.faces.flatMap(face => [0, 2, 1].map(index => face.indices[index]))}))
});

export function convertFighterPilot({descriptor = fighterPilotDescriptor, output = outputDir} = {}) {
  fs.mkdirSync(path.join(output, 'models'), {recursive: true}); fs.mkdirSync(path.join(output, 'textures'), {recursive: true});
  const body = parseSmdV062(path.join(root, descriptor.bodyModel));
  const head = parseSmdV062(path.join(root, descriptor.headModel));
  const skeleton = parseSmdV062(path.join(root, descriptor.standClip));
  const fullSkeleton = parseSmdV062(path.join(root, descriptor.skeleton));
  const clips = Object.fromEntries(Object.entries(descriptor.motions).map(([name, file]) => [name, parseSmdV062(path.join(root, 'bin/Client/char/tmABCD', file))]));
  const range = clip => { const frames = clip.objects.flatMap(o => [...o.rotationKeys, ...o.positionKeys].map(k => k.frame)); const min = Math.min(...frames), max = Math.max(...frames); return {startFrame: Math.round(min / 160), endFrame: Math.round(max / 160), frameUnit: 160, loop: true}; };
  const motionRanges = Object.fromEntries(Object.entries(clips).map(([name, clip]) => [name, range(clip)]));
  const standFrame = motionRanges.STAND.startFrame * 160;
  const worlds = new Map(evaluateSmbAtFrame(clips.STAND.objects, standFrame).map(entry => [entry.name, entry.worldMatrix]));
  const pose = parsed => parsed.objects.forEach(object => { object.physiquePositions = object.vertices.map((vertex, index) => worldFormPhysiqueWeb(vertex, worlds.get(object.physique.perVertexReferences[index]))); object.physiqueNormals = object.vertices.map((vertex, index) => worldFormPhysiqueNormal({x: vertex.nx, y: vertex.ny, z: vertex.nz}, worlds.get(object.physique.perVertexReferences[index]))); });
  const texture = (source, name) => { const target = path.join(output, 'textures', name); return decodeTextureA8(path.join(root, source), target); };
  const bodyTexture = texture(descriptor.bodyTexture, 'fighter-body.png'), headTexture = texture(descriptor.headTexture, 'fighter-head.png');
  pose(body); pose(head);
  const bodyGlb = writeStaticGlb(body, bodyTexture.outputPath, path.join(output, 'models/fighter-body-stand.glb'));
  const headGlb = writeStaticGlb(head, headTexture.outputPath, path.join(output, 'models/fighter-head-stand.glb'));
  const standMeshMinYWorld = Math.min(...body.objects.flatMap(object => object.physiquePositions.flatMap(point => point[1])), ...head.objects.flatMap(object => object.physiquePositions.flatMap(point => point[1])));
  const rootGroundOffsetWorld = -2;
  const modelGroundLiftWorld = -(rootGroundOffsetWorld + standMeshMinYWorld);
  const motionRuntime = part => ({objects: buildRuntime(part, clips.STAND).objects, motions: Object.fromEntries(Object.entries(clips).map(([name, clip]) => [name, {range: motionRanges[name], bones: buildRuntime(part, clip).bones}]))});
  const metadata = {id: descriptor.id, className: descriptor.className, source: {bodyModel: descriptor.bodyModel, headModel: descriptor.headModel, skeleton: descriptor.skeleton, standClip: descriptor.standClip, compositionInx: descriptor.compositionInx, headInx: descriptor.headInx, bodyTexture: descriptor.bodyTexture, headTexture: descriptor.headTexture}, architecture: {bodyAndHeadSeparate: true, sharedSkeleton: 'm1.smb', equipmentSeparate: true, equipmentNotIncluded: true}, sourceUnits: {sourceFixedPoint: 'smLib3d fONE/FLOATNS = 256/8', worldFormOutput: 'smOBJ3D::WorldForm smWorldVertex in fixed engine units', webConversion: 'world = WorldForm output / 256', formula: 'Three position = [WorldForm.x, WorldForm.z, WorldForm.y] / fONE', sourceFiles: ['src/smLib3d/smType.h', 'src/smLib3d/smObj3d.cpp', 'src/smLib3d/smRend3d.cpp'], objectVertexScale: 'smRender.ObjectVertexScale = wPlayClass[1]; Fighter default is zero, so source geometry is not additionally scaled'}, grounding: {sourceRule: 'smCHAR::SetPosi: pY = GetHeight(...); pY -= 2*fONE', rootGroundOffsetWorld, rootGroundOffsetFixed: rootGroundOffsetWorld / CHARACTER_FIXED_TO_WORLD, standMeshMinYWorld, modelGroundLiftWorld, formula: 'modelGroundLiftWorld = -(rootGroundOffsetWorld + standMeshMinYWorld)'}, stand: {...motionRanges.STAND, motion: 'STAND', source: descriptor.motions.STAND}, motions: Object.fromEntries(Object.entries(motionRanges).map(([name, value]) => [name, {...value, motion: name, source: descriptor.motions[name]}])), body: {model: 'models/fighter-body-stand.glb', runtime: 'fighter-body-runtime.json', motionsRuntime: 'fighter-body-motions-runtime.json', vertices: bodyGlb.vertexCount, triangles: bodyGlb.triangleCount, glb: validateGlb(bodyGlb.outputPath), size: fs.statSync(bodyGlb.outputPath).size}, head: {model: 'models/fighter-head-stand.glb', runtime: 'fighter-head-runtime.json', motionsRuntime: 'fighter-head-motions-runtime.json', vertices: headGlb.vertexCount, triangles: headGlb.triangleCount, glb: validateGlb(headGlb.outputPath), size: fs.statSync(headGlb.outputPath).size}, skeletonObjects: fullSkeleton.objects.length, runtimeEvaluator: 'existing evaluateSmbAtFrame + worldFormPhysiqueWeb', terrainPosition: 'Map 19 spawn point 0; source smCHAR::SetPosi applies -2 world root offset after GetHeight', rootGroundOffsetWorld, rootGroundOffsetFixed: rootGroundOffsetWorld / CHARACTER_FIXED_TO_WORLD};
  fs.writeFileSync(path.join(output, 'fighter-body-runtime.json'), JSON.stringify(buildRuntime(body, skeleton)) + '\n');
  fs.writeFileSync(path.join(output, 'fighter-head-runtime.json'), JSON.stringify(buildRuntime(head, skeleton)) + '\n');
  fs.writeFileSync(path.join(output, 'fighter-body-motions-runtime.json'), JSON.stringify(motionRuntime(body)) + '\n');
  fs.writeFileSync(path.join(output, 'fighter-head-motions-runtime.json'), JSON.stringify(motionRuntime(head)) + '\n');
  fs.writeFileSync(path.join(output, 'metadata.json'), JSON.stringify(metadata, null, 2) + '\n');
  return metadata;
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))) console.log(JSON.stringify(convertFighterPilot(), null, 2));
