import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {parseSmdV062} from '../asset-research/smd-v062.mjs';
import {parseMotionIndex} from '../asset-research/convert-first-asset.mjs';
import {evaluateSmbAtFrame, worldFormPhysique} from '../asset-research/physique-transform.mjs';
import {makePoseSamples, chooseTranslationBases, quantizePoseSamples} from '../asset-research/export-runtime-v2.mjs';
import {loadCatalog, resolveSource} from './export-monsters-v2.mjs';

const args = Object.fromEntries(process.argv.slice(2).reduce((a, v, i, x) => {
  if (v.startsWith('--')) a.push([v.slice(2), x[i + 1]?.startsWith('--') ? true : x[i + 1]]);
  return a;
}, []));
const usage = 'node compare-animation.mjs --monster <candidateId> --motion <motion name|index> [--tick N] [--bone name|index] [--vertex N] [--all]';
if (!args.monster || !args.motion) throw new Error(usage);
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const entry = loadCatalog().entries.find(row => row.candidateId === args.monster || row.displayName === args.monster);
if (!entry) throw new Error(`monster not found: ${args.monster}`);
const source = resolveSource(entry);
if (!source.model || !source.skeleton || !source.inx) throw new Error('source SMD/SMB/INX unavailable');
const model = source.parsed, skeleton = parseSmdV062(source.skeleton), motions = parseMotionIndex(source.inx);
const matching = motions.filter(m => String(m.index) === String(args.motion) || m.name.toLowerCase() === String(args.motion).toLowerCase() || m.id?.toLowerCase() === String(args.motion).toLowerCase());
if (!matching.length) throw new Error(`motion not found: ${args.motion}`);
const selected = matching.length === 1 ? matching[0] : matching.find(m => m.index === Number(args.motion)) ?? matching[0];
const samples = makePoseSamples(skeleton, [selected], 1);
const fixedFields = new Set([0,1,2,4,5,6,8,9,10,12,13,14]);
for (const clip of samples) for (const frame of clip.frames) frame.matrices = frame.matrices.map(matrix => matrix.map((value,index) => fixedFields.has(index) ? Math.trunc(value * 256) / 256 : value));
const bases = chooseTranslationBases(samples, {sourceFixed:true}), encoded = quantizePoseSamples(samples, bases);
const clip = samples[0], clipInfo = encoded.clips[clip.clipId], names = skeleton.objects.map(b => b.name);
const ROT_SCALE = 16384, STRIDE = 24;
function decode(sampleIndex) {
  const rows = [];
  let at = clipInfo.offsetBytes + sampleIndex * names.length * STRIDE;
  for (let b = 0; b < names.length; b++) {
    const bone = [];
    for (let r = 0; r < 3; r++) {
      bone.push([encoded.bytes.readInt16LE(at) / ROT_SCALE, encoded.bytes.readInt16LE(at + 2) / ROT_SCALE, encoded.bytes.readInt16LE(at + 4) / ROT_SCALE, encoded.bytes.readInt16LE(at + 6) * encoded.tScale + bases[b][r]]);
      at += 8;
    }
    rows.push(bone);
  }
  return rows;
}
function apply(rows, p) { return rows.map(r => r[0] * p[0] + r[1] * p[1] + r[2] * p[2] + r[3]); }
const ticks = args.tick === undefined ? clip.frames.map(f => f.sourceTick) : [Number(args.tick)];
const results = [];
for (const tick of ticks) {
  const sampleIndex = clip.frames.findIndex(f => f.sourceTick === tick);
  if (sampleIndex < 0) throw new Error(`source tick ${tick} not in inclusive motion range ${clip.frames[0].sourceTick}..${clip.frames.at(-1).sourceTick}`);
  const sourcePose = evaluateSmbAtFrame(skeleton.objects, tick), sourceByName = new Map(sourcePose.map(b => [b.name, b.worldMatrix]));
const rows = decode(sampleIndex);
  const sourceAxes = matrix => [[matrix[0],matrix[4],matrix[8],matrix[12]*256],[matrix[2],matrix[6],matrix[10],matrix[14]*256],[matrix[1],matrix[5],matrix[9],matrix[13]*256]];
  const bones = names.map((name,index) => {
    const matrix=sourceByName.get(name), sourceRows=sourceAxes(matrix);
    const errors=rows[index].flatMap((row,r)=>row.map((value,c)=>Math.abs(value-sourceRows[r][c])));
    return {index,name,sourceMatrix:matrix,v2Rows:rows[index],maxCoefficientError:Math.max(...errors),maxTranslationError:Math.max(...errors.filter((_,i)=>i%4===3))};
  });
  const vertices = [];
  let globalVertex = 0;
  for (const object of model.objects) for (let i = 0; i < object.vertices.length; i++, globalVertex++) {
    if (args.vertex !== undefined && Number(args.vertex) !== i && Number(args.vertex) !== globalVertex) continue;
    const vertex = object.vertices[i], boneName = object.physique.perVertexReferences[i], boneIndex = names.indexOf(boneName);
    if (args.bone !== undefined && args.bone !== boneName && String(args.bone) !== String(boneIndex)) continue;
    const sourcePosition = worldFormPhysique(vertex, sourceByName.get(boneName));
    const v2Position = apply(rows[boneIndex], [vertex.x, vertex.y, vertex.z]);
    vertices.push({object: object.name, vertexIndex: i, globalVertexIndex: globalVertex, bone: boneName, sourceVertex: [vertex.x, vertex.y, vertex.z], sourcePosition, v2Position, worldError: Math.hypot(...sourcePosition.map((x, a) => x - v2Position[a]))});
  }
  const worstVertex = vertices.toSorted((a,b)=>b.worldError-a.worldError)[0] ?? null;
  const requestedBone = args.bone === undefined ? null : bones.find(b => args.bone === b.name || String(args.bone) === String(b.index));
  results.push({sourceTick:tick, motion:{index:selected.index,name:selected.name,state:selected.state,startFrame:selected.startFrame,endFrame:selected.endFrame,frameUnit:selected.frameUnit},sourcePose:requestedBone?sourceByName.get(requestedBone.name):sourcePose.map(b=>({name:b.name,matrix:b.worldMatrix})),v2Pose:requestedBone?rows[requestedBone.index]:rows,maxBoneError:Math.max(...bones.map(b=>b.maxCoefficientError)),maxVertexError:worstVertex?.worldError??null,worstVertex,vertices:args.all?vertices:undefined});
}
console.log(JSON.stringify(args.all?results:results.map(({vertices,...row})=>row),null,2));




