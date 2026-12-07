import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const cached = path.join(os.tmpdir(), 'pweb-player-parity-v1', 'char_tmabcd_m1bip.skel.json');
const input = path.resolve(process.argv[2] ?? cached);
const output = path.join(root, 'docs/runtime-v2/PWEB_M1_INITIAL_RANGE_MAP.json');
const INITIAL_END_EXCLUSIVE = 1_606_176;
const RANGE_TOTAL_BYTES = 6_933_168;
const SAMPLE_BYTES = 24;

const skeleton = JSON.parse(fs.readFileSync(input, 'utf8'));
if (skeleton.bones !== 66) throw new Error(`Expected 66 PWeb bones, received ${skeleton.bones}`);
const clips = Object.entries(skeleton.clips).map(([id, clip]) => {
  const byteLength = clip.samples * skeleton.bones * SAMPLE_BYTES;
  const endExclusive = clip.offset + byteLength;
  return {
    id,
    offsetBytes: clip.offset,
    endExclusiveBytes: endExclusive,
    byteLength,
    samples: clip.samples,
    step: clip.step,
    loop: clip.loop,
    startTick: clip.startTick,
    endTick: clip.startTick + (clip.samples - 1) * clip.step * 160,
    range: endExclusive <= INITIAL_END_EXCLUSIVE ? 'complete' : clip.offset < INITIAL_END_EXCLUSIVE ? 'partial' : 'deferred',
  };
});
const rig = JSON.parse(fs.readFileSync(path.join(root, 'docs/runtime-v2/PWEB_PLAYER_PARITY_FINDINGS.json'), 'utf8')).boneIndexComparison.pwebRigByIndex;
const events = Object.fromEntries(skeleton.motions.filter(motion => motion.events?.length).map(motion => [motion.clip, motion.events]));
const result = {
  schemaVersion: 1,
  report: 'PWEB_M1_INITIAL_RANGE_MAP',
  source: 'Public PWeb m1bip.skel.json and public bundle rig table; files fingerprinted in PWEB_PLAYER_PARITY_FINDINGS.json.',
  skeletonUrl: 'https://cdn.pweb.world/assets/models/char/tmabcd/m1bip.skel.bin',
  metadataUrl: 'https://cdn.pweb.world/assets/models/char/tmabcd/m1bip.skel.json',
  boneCount: skeleton.bones,
  boneSampleStride: SAMPLE_BYTES,
  sampleBytes: skeleton.bones * SAMPLE_BYTES,
  totalBytes: RANGE_TOTAL_BYTES,
  initialRange: {start: 0, endInclusive: INITIAL_END_EXCLUSIVE - 1, endExclusive: INITIAL_END_EXCLUSIVE, bytes: INITIAL_END_EXCLUSIVE},
  deferredRange: {start: INITIAL_END_EXCLUSIVE, endInclusive: RANGE_TOTAL_BYTES - 1, endExclusive: RANGE_TOTAL_BYTES, bytes: RANGE_TOTAL_BYTES - INITIAL_END_EXCLUSIVE},
  deferredDelayMs: 1500,
  rangeCoverage: {
    complete: clips.filter(clip => clip.range === 'complete').map(clip => clip.id),
    partial: clips.filter(clip => clip.range === 'partial').map(clip => clip.id),
    deferred: clips.filter(clip => clip.range === 'deferred').map(clip => clip.id),
    completeCount: clips.filter(clip => clip.range === 'complete').length,
    partialCount: clips.filter(clip => clip.range === 'partial').length,
    deferredCount: clips.filter(clip => clip.range === 'deferred').length,
    lastComplete: clips.filter(clip => clip.range === 'complete').at(-1)?.id ?? null,
    firstDeferred: clips.find(clip => clip.range === 'deferred')?.id ?? null,
  },
  coreStates: Object.fromEntries(['m10', 'm16', 'm26', 'm49', 'm47', 'm48'].map(id => [id, clips.find(clip => clip.id === id)])),
  eventsByMotion: events,
  rigByIndex: rig.map(([name, parentIndex], index) => ({index, name, parentIndex, bindStatus: index >= 64 ? 'PWEB_UNKNOWN' : 'not declared by public PWeb skeleton metadata'})),
  clips,
  status: 'PWEB_MATCH',
};

fs.mkdirSync(path.dirname(output), {recursive: true});
fs.writeFileSync(output, JSON.stringify(result, null, 2) + '\n');
console.log(JSON.stringify({output, clips: clips.length, ...result.rangeCoverage}, null, 2));
