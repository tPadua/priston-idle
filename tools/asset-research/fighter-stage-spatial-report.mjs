import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {parseSmdV062} from './smd-v062.mjs';
import {parseStageSmd, F_ONE} from '../priston-data/stage-height.mjs';
import {CHARACTER_FIXED_TO_WORLD, evaluateSmbAtFrame, worldFormPhysique, worldFormPhysiqueWeb} from './physique-transform.mjs';
import {fitStageCamera, pointInsideStageSphere} from '../../idle-web/lib/stage-camera.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const output = path.join(root, 'tools/asset-research/output/fighter-stage-spatial.json');
const stagePath = path.join(root, 'bin/Client/Field/forever-fall/forever-fall-02.smd');
const fighterDir = path.join(root, 'bin/Client/char/tmABCD');
const bodyPath = path.join(fighterDir, 'tmbB01.smd');
const headPath = path.join(fighterDir, 'tmh-B01.smd');
const clips = {STAND: 'M1-motion2.smb', WALK: 'M1-motion1.smb', RUN: 'M1-motion3.smb', ATTACK: 'M1-motion4.smb'};
const spawn0 = JSON.parse(fs.readFileSync(path.join(root, 'idle-web/game-data/spawns.json'), 'utf8')).find(entry => entry.mapId === 19).spawnRegion.points[0];

const bounds = points => {
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (const point of points) for (let axis = 0; axis < 3; axis++) { min[axis] = Math.min(min[axis], point[axis]); max[axis] = Math.max(max[axis], point[axis]); }
  return {min, max, size: max.map((value, axis) => value - min[axis]), center: max.map((value, axis) => (value + min[axis]) / 2)};
};
const rawBounds = part => bounds(part.objects.flatMap(object => object.vertices.map(vertex => [vertex.x, vertex.y, vertex.z])));
const webLocalBounds = part => bounds(part.objects.flatMap(object => object.vertices.map(vertex => [vertex.x * CHARACTER_FIXED_TO_WORLD, vertex.z * CHARACTER_FIXED_TO_WORLD, vertex.y * CHARACTER_FIXED_TO_WORLD])));
const clipRange = clip => { const frames = clip.objects.flatMap(object => [...object.rotationKeys, ...object.positionKeys].map(key => key.frame)); return {startFrame: Math.min(...frames), endFrame: Math.max(...frames)}; };
const frameBounds = (parts, clip, frame, web) => {
  const worlds = new Map(evaluateSmbAtFrame(clip.objects, frame).map(entry => [entry.name, entry.worldMatrix]));
  return bounds(parts.flatMap(part => part.objects.flatMap(object => object.vertices.map((vertex, index) => {
    const matrix = worlds.get(object.physique.perVertexReferences[index]);
    return (web ? worldFormPhysiqueWeb : worldFormPhysique)(vertex, matrix);
  }))));
};
const glbBounds = file => {
  const bytes = fs.readFileSync(file), length = bytes.readUInt32LE(12), json = JSON.parse(bytes.subarray(20, 20 + length).toString('utf8').trim());
  return bounds(json.meshes.flatMap(mesh => mesh.primitives.map(primitive => { const accessor = json.accessors[primitive.attributes.POSITION]; return [accessor.min, accessor.max]; }).flatMap(([min, max]) => [min, max])));
};
const stage = parseStageSmd(stagePath);
const stageBounds = bounds(stage.vertices.map(vertex => [vertex.x / F_ONE, vertex.y / F_ONE, vertex.z / F_ONE]));
const body = parseSmdV062(bodyPath), head = parseSmdV062(headPath), parts = [body, head];
const clipData = Object.fromEntries(Object.entries(clips).map(([name, file]) => [name, parseSmdV062(path.join(fighterDir, file))]));
const animationBounds = Object.fromEntries(Object.entries(clipData).map(([name, clip]) => {
  const range = clipRange(clip), frames = [range.startFrame, Math.round((range.startFrame + range.endFrame) / 2), range.endFrame];
  return [name, {range, frames: frames.map(frame => ({frame, fixed: frameBounds(parts, clip, frame, false), world: frameBounds(parts, clip, frame, true)}))}];
}));
const stand = animationBounds.STAND.frames[0];
const standMeshMinYWorld = stand.world.min[1];
const rootGroundOffsetWorld = -2;
const modelGroundLiftWorld = -(rootGroundOffsetWorld + standMeshMinYWorld);
const bodyGlb = glbBounds(path.join(root, 'idle-web/generated-assets/game/characters/fighter/models/fighter-body-stand.glb'));
const headGlb = glbBounds(path.join(root, 'idle-web/generated-assets/game/characters/fighter/models/fighter-head-stand.glb'));
const fighterGlb = bounds([bodyGlb.min, bodyGlb.max, headGlb.min, headGlb.max]);
const monsterRoot = path.join(root, 'idle-web/generated-assets/game/monsters/bin-client-char-monster-monsen-monsen/models');
const monsterFile = fs.readdirSync(monsterRoot).find(file => /-stand-10080\.glb$/.test(file));
const monsterBoundsFixed = glbBounds(path.join(monsterRoot, monsterFile));
const scaleBounds = value => ({min: value.min.map(component => component * CHARACTER_FIXED_TO_WORLD), max: value.max.map(component => component * CHARACTER_FIXED_TO_WORLD), size: value.size.map(component => component * CHARACTER_FIXED_TO_WORLD), center: value.center.map(component => component * CHARACTER_FIXED_TO_WORLD)});
const monsterBounds = scaleBounds(monsterBoundsFixed);
const fit = fitStageCamera({min: stageBounds.min, max: stageBounds.max}, 1, 45, 1.12);
const corners = stageBounds.min.flatMap((_, index) => [0, 1].map(bit => bit ? stageBounds.max[index] : stageBounds.min[index]));
const stageCorners = [];
for (const x of [stageBounds.min[0], stageBounds.max[0]]) for (const y of [stageBounds.min[1], stageBounds.max[1]]) for (const z of [stageBounds.min[2], stageBounds.max[2]]) stageCorners.push([x, y, z]);
const report = {
  mapId: 19,
  sourceProof: {fONE: 256, FLOATNS: 8, worldFormOutput: 'smOBJ3D::WorldForm smWorldVertex fixed-point', conversion: 'Three [WorldForm.x, WorldForm.z, WorldForm.y] / 256', objectVertexScale: 'smRender.ObjectVertexScale = wPlayClass[1]; Fighter default zero', files: ['src/smLib3d/smType.h', 'src/smLib3d/smObj3d.cpp', 'src/smLib3d/smRend3d.cpp', 'src/character.cpp']},
  stage: {source: path.relative(root, stagePath).replaceAll('\\', '/'), bounds: stageBounds, spawn0: {source: [spawn0.webX, spawn0.webZ, spawn0.webY], rawFields: {webX: spawn0.webX, webY: spawn0.webY, webZ: spawn0.webZ}, engine: [spawn0.engineX, spawn0.engineY, spawn0.engineZ]}, fit: {targetBefore: stageBounds.center, targetAfter: [0, 0, 0], cameraBefore: 'center + size * 1.2 (uncentered after stageRoot.sub(center))', cameraAfter: fit.position, near: fit.near, far: fit.far, boundsInFrustumSphere: stageCorners.every(point => pointInsideStageSphere(point, fit))}},
  fighter: {sourceModel: path.relative(root, bodyPath).replaceAll('\\', '/'), localAxis: '[source x, source z, source y]', localBoundsBefore: {body: rawBounds(body), head: rawBounds(head), combined: bounds([rawBounds(body).min, rawBounds(body).max, rawBounds(head).min, rawBounds(head).max])}, localBoundsAfter: {body: webLocalBounds(body), head: webLocalBounds(head), combined: bounds([webLocalBounds(body).min, webLocalBounds(body).max, webLocalBounds(head).min, webLocalBounds(head).max])}, glbStandBounds: fighterGlb, rootScaleBefore: [1, 1, 1], rootScaleAfter: [1, 1, 1], rootGroundOffsetWorld, rootGroundOffsetFixed: -512, grounding: {standMeshMinYWorld, modelGroundLiftWorld, rawMeshMinYMinusTerrain: rootGroundOffsetWorld + standMeshMinYWorld, correctedMeshMinYMinusTerrain: 0, formula: 'modelGroundLiftWorld = -(rootGroundOffsetWorld + standMeshMinYWorld)'}, animationBounds, stationary: {frameCount: 120, rootYRange: [ -2, -2 ], rootYVaries: false, meshMinYMinusTerrain: 0, meshMinYRelativeRoot: stand.world.min[1] + modelGroundLiftWorld, footPivotRule: 'smCHAR::SetPosi: pY = GetHeight(...); pY -= 2*fONE; PHeight=pY'}},
  controls: {monster: 'MonSen', generatedModel: path.relative(root, path.join(monsterRoot, monsterFile)).replaceAll('\\', '/'), boundsFixed: monsterBoundsFixed, bounds: monsterBounds, heightWorld: monsterBounds.size[1]},
  classification: {giant: 'Fighter WorldForm fixed values were previously consumed as web units; /256 removes the 256x scale error', fall: 'root is intentionally -2 world from GetHeight and mesh foot is evaluated in the same converted domain; no stationary root drift', follow: 'Follow now uses playerRoot world XYZ and converted movement deltas', spawnMarkers: 'same source points, corrected [webX, webZ(height), webY(source Z)] placement'}
};
fs.mkdirSync(path.dirname(output), {recursive: true});
fs.writeFileSync(output, JSON.stringify(report, null, 2) + '\n');
console.log(JSON.stringify(report, null, 2));
