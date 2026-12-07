import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  WORLD_QA_DEFAULT_HAND_SELECTIONS,
  WORLD_QA_SOURCE_VALID_HAND_ITEMS_BY_CLASS,
  WORLD_QA_TWO_HAND_ITEMS,
  worldQaAttachmentSourceObject,
  worldQaCanEquipTogether,
} from '../lib/item-world-runtime-qa.mjs';

const itemTable = fs.readFileSync(path.resolve('..', 'src/sinbaram/sinItem.cpp'), 'utf8').split(/\r?\n/);
const itemRow = code => itemTable.find(line => line.includes(`"${code}"`));

test('world QA class/slot choices match source inventory positions and OpenItem job rules', () => {
  for (const [className, slots] of Object.entries(WORLD_QA_SOURCE_VALID_HAND_ITEMS_BY_CLASS)) {
    for (const hand of ['RHAND', 'LHAND']) {
      for (const code of slots[hand]) {
        const row = itemRow(code);
        assert.ok(row, `${code} source item row missing`);
        assert.match(row, new RegExp(`INVENTORY_POS_${hand}`), `${code} slot mismatch`);
        const itemFile = path.resolve('..', 'bin/Server/GameServer/OpenItem', `${code}.txt`);
        const openItem = fs.readFileSync(itemFile, 'utf8').split(/\r?\n/);
        const specialJobLines = openItem.filter(line => line.startsWith('**') && !line.includes('Random'));
        const randomJobLines = openItem.filter(line => line.startsWith('**') && line.includes('Random'));
        assert.ok([...specialJobLines, ...randomJobLines].some(line => new RegExp(`(?:^|\\s)${className}(?:\\s|$)`).test(line)), `${code} has no source special-job rule for ${className}`);
      }
    }
  }
});

test('two-hand items cannot be shown simultaneously in both hands', () => {
  for (const code of WORLD_QA_TWO_HAND_ITEMS) assert.match(itemRow(code), /ITEM_CLASS_WEAPON_TWO/, `${code} is not source two-hand`);
  assert.equal(worldQaCanEquipTogether('WA108', 'DS101'), false);
  assert.equal(worldQaCanEquipTogether('WA101', 'DS101'), true);
  assert.equal(worldQaCanEquipTogether('NONE', 'WS101'), true);
  assert.equal(worldQaCanEquipTogether('WM101', 'OM101'), true);
  for (const selection of Object.values(WORLD_QA_DEFAULT_HAND_SELECTIONS)) assert.equal(worldQaCanEquipTogether(selection.RHAND, selection.LHAND), true);
});

test('source attachment names distinguish right hand, shield forearm, and other left-hand items', () => {
  const characterSource = fs.readFileSync(path.resolve('..', 'src/character.cpp'), 'utf8');
  assert.match(characterSource, /szBipName_RightHand\s*=\s*"Bip weapon01"/);
  assert.match(characterSource, /szBipName_LeftHand\s*=\s*"Bip01 L Hand"/);
  assert.match(characterSource, /szBipName_Shield\s*=\s*"Bip01 L Forearm"/);
  assert.equal(worldQaAttachmentSourceObject('RHAND', 'WA108'), 'Bip weapon01');
  assert.equal(worldQaAttachmentSourceObject('LHAND', 'DS101'), 'Bip01 L Forearm');
  assert.equal(worldQaAttachmentSourceObject('LHAND', 'WS101'), 'Bip01 L Hand');
  const characterTable = fs.readFileSync(path.resolve('..', 'src/sinbaram/sinItem.cpp'), 'utf8');
  const magicBeads = characterTable.split(/\r?\n/).find(line => line.includes('"OM101"'));
  assert.match(magicBeads, /INVENTORY_POS_LHAND/);
  const characterRuntime = fs.readFileSync(path.resolve('..', 'src/character.cpp'), 'utf8');
  assert.ok(characterRuntime.includes('==sinDS1 || (dwItemCode&sinITEM_MASK2)==sinOM1'));
  assert.ok(characterRuntime.includes('HvLeftHand.PatTool = 0'));
});

test('world QA click RUN uses the existing source movement mode and exposes measured attachment maxima', () => {
  const viewer = fs.readFileSync(path.resolve('components/StageViewer.tsx'), 'utf8');
  assert.match(viewer, /e\.shiftKey\s*\|\|\s*\(targetingOnly\s*&&\s*qaPointerMoveModeRef\.current\s*===\s*'RUN'\)/);
  assert.match(viewer, /issueMoveCommand\(player,\s*destination,\s*mode\)/);
  assert.match(viewer, /QA CLICK MOVE:/);
  assert.match(viewer, /equipmentDriftMaximum:\{\.\.\.maxEquipmentDrift\}/);
  assert.match(viewer, /measureRelativeAttachmentDrift\(\{parentWorld:playerRoot\.matrixWorld,attachmentWorld:attachment\.root\.matrixWorld,expectedLocal:local\}\)/);
  assert.match(viewer, /beginPlayerMotion\(movement\.motion,\s*now\)/);
  assert.match(viewer, /recordWorldSoakSample\(qaCounters,previousQaSample,evidence\)/);
});
