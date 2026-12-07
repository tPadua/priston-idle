import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import test from 'node:test';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const sourceDir = path.join(root, 'bin/Client/char/tmABCD');
const readText = relative => fs.readFileSync(path.join(root, relative), 'utf8');
const decodeStart = (keyword, frame) => (((frame & 0xff) << 24) | (frame & 0x00ff0000) | ((keyword & 0x00ff0000) >>> 8) | (keyword & 0xff)) >>> 0;
const decodeEnd = (keyword, frame) => (((keyword & 0x00ff0000) << 8) | ((keyword & 0xff) << 16) | ((frame & 0x00ff0000) >>> 8) | (frame & 0xff)) >>> 0;

function linkedMotionIndex(fileName) {
  const bytes = fs.readFileSync(path.join(sourceDir, fileName));
  return bytes.toString('ascii', 61848, 61912).split('\0')[0].toLowerCase();
}

function parseMotion(index) {
  const bytes = fs.readFileSync(path.join(sourceDir, 'M1Bip.inx'));
  const at = 396 + index * 120;
  return {
    state: bytes.readUInt32LE(at),
    startFrame: decodeStart(bytes.readUInt32LE(at + 4), bytes.readUInt32LE(at + 8)),
    endFrame: decodeEnd(bytes.readUInt32LE(at + 12), bytes.readUInt32LE(at + 16)),
    eventFrames: [0, 1, 2, 3].map(slot => bytes.readUInt32LE(at + 20 + slot * 4)),
    jobMask: bytes.readUInt32LE(at + 92),
    loop: bytes.readUInt32LE(at + 108) !== 0,
    motionFrame: bytes.readInt32LE(at + 116),
  };
}

test('Fighter DEAD is present in the source-linked M1 table and resolves to its real SMB frame group', () => {
  assert.equal(linkedMotionIndex('b001.inx'), 'char\\tmabcd\\m1bip.in');
  assert.equal(linkedMotionIndex('tmh-b01.inx'), 'char\\tmabcd\\m1bip.in');
  assert.match(readText('src/character.h'), /#define\s+CHRMOTION_STATE_DEAD\s+0x120\b/);

  const dead = parseMotion(42);
  assert.deepEqual(dead, {
    state: 0x120,
    startFrame: 413,
    endFrame: 482,
    eventFrames: [0, 0, 0, 0],
    jobMask: 0x23,
    loop: false,
    motionFrame: 4,
  });
  assert.equal(dead.jobMask & 0x1, 0x1, 'M1 record applies to Fighter job bit 0x1');

  const smb = fs.readFileSync(path.join(sourceDir, 'm1.smb'));
  assert.equal(smb.readInt32LE(40), 15, 'shared M1 SMB declares 15 frame groups including the leading empty group');
  const groupIndex = dead.motionFrame - 1;
  const groupStartTick = smb.readInt32LE(44 + groupIndex * 16);
  const groupEndTick = smb.readInt32LE(48 + groupIndex * 16);
  assert.deepEqual([groupStartTick, groupEndTick], [136160, 214720]);
  assert.equal(groupStartTick / 160 + dead.startFrame, 1264);
  assert.equal(groupStartTick / 160 + dead.endFrame, 1333);
  assert.ok(dead.endFrame <= (groupEndTick - groupStartTick) / 160, 'DEAD range stays inside its source SMB group');

  const loader = readText('src/character.cpp');
  assert.ok(loader.includes('State == MotionCode'), 'source state lookup must select the requested motion code');
  assert.match(loader, /TmFrame\[\s*modelInfo\.MotionInfo\[cnt\]\.MotionFrame-1\s*\]\.StartFrame\s*\/\s*160/);
  assert.match(loader, /CHRMOTION_STATE_DEAD/);
});
