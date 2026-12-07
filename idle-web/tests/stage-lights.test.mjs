import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {parseStageLights} from '../../tools/priston-data/stage-lights.mjs';

const root = path.resolve(process.cwd(), '..');
const stageFile = path.join(root, 'bin/Client/Field/forever-fall/forever-fall-02.smd');
const outputFile = path.join(root, 'tools/asset-research/output/map19-stage-lights.json');

test('Map 19 contains seven complete smLIGHT3D records', () => {
  const report = JSON.parse(fs.readFileSync(outputFile, 'utf8'));
  assert.equal(report.mapId, 19);
  assert.equal(report.counts.lights, 7);
  assert.equal(report.serialization.recordSizeBytes, 28);
  assert.equal(report.serialization.count, 7);
  assert.equal(report.records.length, 7);
  assert.ok(report.serialization.lightBlockOffset > 0);
  assert.ok(report.serialization.lightBlockOffset + (7 * 28) <= fs.statSync(stageFile).size);
});

test('each serialized light has finite source/world values and valid type/range', () => {
  const report = JSON.parse(fs.readFileSync(outputFile, 'utf8'));
  for (const light of report.records) {
    assert.equal(Number.isInteger(light.type), true);
    assert.equal(light.positionFixed.length, 3);
    assert.equal(light.positionWorld.length, 3);
    assert.equal(light.colorRaw.length, 3);
    assert.ok(light.positionFixed.every(Number.isInteger));
    assert.ok(light.positionWorld.every(Number.isFinite));
    assert.ok(light.colorRaw.every(Number.isInteger));
    assert.ok(light.colorRaw.every(channel => channel >= -32768 && channel <= 32767));
    assert.ok(Number.isInteger(light.rangeFixed) && light.rangeFixed > 0);
    assert.ok(Number.isFinite(light.rangeWorld) && light.rangeWorld > 0);
    assert.equal(light.rawRecordHex.length, 56);
    assert.equal(light.paddingHex.length, 4);
  }
});

test('source fixed-point coordinates convert to world coordinates by /256', () => {
  const report = parseStageLights(stageFile);
  assert.equal(report.worldCoordinates.fixedPoint.fONE, 256);
  for (const light of report.records) {
    assert.deepEqual(light.positionWorld, light.positionFixed.map(value => value / 256));
    assert.equal(light.rangeWorld, light.rangeFixed / 256);
    assert.equal(light.flags.dynamic, true);
    assert.equal(light.flags.night, true);
    assert.equal(light.flags.unknownBits, 0);
  }
  const bounds = report.worldCoordinates.stageBounds.world;
  for (const vector of [bounds.min, bounds.max]) assert.equal(vector.length, 3);
  assert.ok(bounds.min.every(Number.isFinite) && bounds.max.every(Number.isFinite));
  assert.ok(bounds.min.every((value, index) => value <= bounds.max[index]));
});

test('report retains original equations and persists the NIGHT implementation contract', () => {
  const report = JSON.parse(fs.readFileSync(outputFile, 'utf8'));
  assert.match(report.lightingModel.staticDirectional.formula, /pn\.x\*pLight\.x/);
  assert.match(report.lightingModel.serializedLights.attenuation, /drange/);
  assert.equal(report.lightingModel.serializedLights.normalParticipation, false);
  assert.equal(report.materialInteraction.globalAmbient.baseline[0], 0);
  assert.equal(report.materialInteraction.textureFinalOperation, 'D3DTOP_MODULATE (or material TextureStageState) with D3DTA_TEXTURE and D3DTA_CURRENT');
  assert.equal(report.nightGate.bitMask, 'smLIGHT_TYPE_NIGHT = 0x00001');
  assert.equal(report.nightGate.condition, '(type & smLIGHT_TYPE_NIGHT) && NightDayTime');
  assert.equal(report.nightStateSource.constants.GAME_HOUR_DARKNESS, 23);
  assert.equal(report.perLightStats.length, 7);
  assert.equal(report.runtimeChanges.runtimeAltered, true);
  assert.equal(report.runtimeChanges.glbAltered, true);
  assert.equal(report.spatialImpact.estimatedChecksPerFrame, 60377 * 7);
});
