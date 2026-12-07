import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {parseSmdV062} from './smd-v062.mjs';
import {evaluateSmbAtFrame} from './physique-transform.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const STATES = [
  {state: 'Stand', sourceIndex: 10, startTick: 160, endTick: 8160, loop: true},
  {state: 'Walk', sourceIndex: 16, startTick: 55200, endTick: 59680, loop: true},
  {state: 'Run', sourceIndex: 24, startTick: 101120, endTick: 104320, loop: true},
  {state: 'Attack', sourceIndex: 43, startTick: 214880, endTick: 221280, loop: false},
  {state: 'Damage', sourceIndex: 41, startTick: 196640, endTick: 200160, loop: false},
  {state: 'Dead', sourceIndex: 42, startTick: 202240, endTick: 213280, loop: false},
];
const sha256 = value => crypto.createHash('sha256').update(value).digest('hex');

function selectedKeyIndices(keys, ranges) {
  const selected = new Set();
  for (const {startTick, endTick} of ranges) {
    let before = -1, after = -1;
    for (let index = 0; index < keys.length; index++) {
      if (keys[index].frame <= startTick) before = index;
      if (after < 0 && keys[index].frame >= endTick) after = index;
      if (keys[index].frame >= startTick && keys[index].frame <= endTick) selected.add(index);
    }
    if (before >= 0) selected.add(before);
    if (after >= 0) selected.add(after);
  }
  return [...selected].sort((a, b) => a - b);
}

function makeFixtureBones(sourceBones) {
  return sourceBones.map(bone => {
    const rotationIndices = selectedKeyIndices(bone.rotationKeys, STATES);
    const positionIndices = selectedKeyIndices(bone.positionKeys, STATES);
    return {
      name: bone.name,
      parentName: bone.parentName,
      rotationKeys: rotationIndices.map(index => bone.rotationKeys[index]),
      positionKeys: positionIndices.map(index => bone.positionKeys[index]),
      prevRotationMatrices: rotationIndices.map(index => bone.prevRotationMatrices[index]),
      localMatrix: bone.localMatrix,
      inverseMatrix: bone.inverseMatrix,
      baseRotationMatrix: bone.baseRotationMatrix,
      basePosition: bone.basePosition,
    };
  });
}

function compareEverySourceFrame(sourceBones, fixtureBones) {
  let frames = 0, boneRows = 0, maxMatrixDelta = 0;
  for (const state of STATES) {
    const rangeTicks = Array.from({length: Math.floor((state.endTick - state.startTick) / 160) + 1}, (_, index) => state.startTick + index * 160);
    const percentTicks = [0, 25, 50, 75, 100].map(percent => state.startTick + Math.round((state.endTick - state.startTick) * percent / 100));
    const ticks = [...new Set([...rangeTicks, ...percentTicks])].sort((a, b) => a - b);
    for (const sourceTick of ticks) {
      const source = evaluateSmbAtFrame(sourceBones, sourceTick);
      const fixture = evaluateSmbAtFrame(fixtureBones, sourceTick);
      if (source.length !== fixture.length) throw new Error(`${state.state}@${sourceTick}: fixture bone count mismatch`);
      for (let boneIndex = 0; boneIndex < source.length; boneIndex++) {
        const expected = source[boneIndex].worldMatrix, actual = fixture[boneIndex].worldMatrix;
        for (let component = 0; component < 16; component++) maxMatrixDelta = Math.max(maxMatrixDelta, Math.abs(expected[component] - actual[component]));
        boneRows++;
      }
      frames++;
    }
  }
  if (maxMatrixDelta !== 0) throw new Error(`V1 source fixture matrix parity failed: ${maxMatrixDelta}`);
  return {frames, boneRows, maxMatrixDelta};
}

export function prepareFighterV1VisualFixture({root = ROOT} = {}) {
  const sourceRelativePath = 'bin/Client/char/tmABCD/m1.smb';
  const sourcePath = path.join(root, sourceRelativePath);
  const sourceBytes = fs.readFileSync(sourcePath);
  const parsed = parseSmdV062(sourcePath);
  const bones = makeFixtureBones(parsed.objects);
  const parity = compareEverySourceFrame(parsed.objects, bones);
  const fixtureDirectory = path.join(root, 'idle-web/generated-assets/game/characters/fighter/runtime-v2/v1-visual-parity');
  fs.mkdirSync(fixtureDirectory, {recursive: true});
  const bodyPath = path.join(root, 'idle-web/generated-assets/game/characters/fighter/body-runtime.json');
  const headPath = path.join(root, 'idle-web/generated-assets/game/characters/fighter/head-runtime.json');
  const body = JSON.parse(fs.readFileSync(bodyPath, 'utf8'));
  const head = JSON.parse(fs.readFileSync(headPath, 'utf8'));
  body.bones = bones;
  head.bones = bones;
  // V1's evaluator uses only objects and bones; remove unused alternative motion caches.
  delete body.motions;
  delete head.motions;
  const bodyBytes = Buffer.from(JSON.stringify(body) + '\n');
  const headBytes = Buffer.from(JSON.stringify(head) + '\n');
  fs.writeFileSync(path.join(fixtureDirectory, 'body-runtime.json'), bodyBytes);
  fs.writeFileSync(path.join(fixtureDirectory, 'head-runtime.json'), headBytes);
  const states = STATES.map(state => {
    const duration = state.endTick - state.startTick;
    const samples = [0, 25, 50, 75, 100].map(percent => ({percent, sourceTick: state.startTick + Math.round(duration * percent / 100)}));
    return {...state, samples, loopTransition: state.loop ? [state.endTick, state.startTick] : null};
  });
  const manifest = {
    schemaVersion: 1,
    fixture: 'fighter-v1-m1-visual-parity',
    source: {path: sourceRelativePath, bytes: sourceBytes.length, sha256: sha256(sourceBytes), boneCount: parsed.objects.length},
    evaluator: 'tools/asset-research/physique-transform.mjs:evaluateSmbAtFrame; unchanged Runtime V1 pose evaluator',
    retainedKeys: 'Only source keys that occur inside a requested range, plus nearest source key before each start and after each end for each bone/channel.',
    parity: {...parity, method: 'Compare every source-tick sample at step 160 and every requested percentage tick for all 64 bone world matrices against full original m1.smb.'},
    generated: {
      body: {file: 'body-runtime.json', bytes: bodyBytes.length, sha256: sha256(bodyBytes)},
      head: {file: 'head-runtime.json', bytes: headBytes.length, sha256: sha256(headBytes)},
    },
    states,
  };
  fs.writeFileSync(path.join(root, 'docs/runtime-v2/FIGHTER_RUNTIME_V1_VISUAL_FIXTURE.json'), JSON.stringify(manifest, null, 2) + '\n');
  return manifest;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  console.log(JSON.stringify(prepareFighterV1VisualFixture(), null, 2));
}
