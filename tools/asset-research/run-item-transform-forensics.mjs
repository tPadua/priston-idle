import fs from 'node:fs';
import path from 'node:path';
import { parseSmdV062WithScale as parseSmdV062 } from './smd-scale-keys.mjs';

const root = path.resolve(import.meta.dirname, '../..');
const out = path.join(root, 'tools/asset-research/output');
const matrix = JSON.parse(fs.readFileSync(path.join(out, 'item-global-visual-matrix.json'), 'utf8'));
const batch = JSON.parse(fs.readFileSync(path.join(out, 'item-production-batch.json'), 'utf8'));
const normalize = value => value.replaceAll('\\', '/').toLowerCase();
const files = []; const walk = dir => { for (const entry of fs.readdirSync(dir, { withFileTypes: true })) { const full = path.join(dir, entry.name); entry.isDirectory() ? walk(full) : files.push(full); } };
walk(path.join(root, 'bin/Client'));
const byPath = new Map(files.map(file => [normalize(path.relative(root, file)), file]));
const inspect = (physicalSmd, code = null) => {
  const parsed = parseSmdV062(path.join(root, physicalSmd));
  const objects = parsed.objects.map(object => {
    const allFrames = [...object.rotationKeys, ...object.positionKeys].map(key => key.frame);
    const rotationNonzero = object.rotationKeys.some(key => Math.abs(key.x) + Math.abs(key.y) + Math.abs(key.z) + Math.abs(key.w - 1) > 1e-7);
    const positionNonzero = object.positionKeys.some(key => Math.abs(key.x) + Math.abs(key.y) + Math.abs(key.z) > 1e-7);
    const scaleNonzero = object.transformKeyCounts.scale > 0;
    return { name: object.name, parent: object.parentName, rotationKeyCount: object.rotationKeys.length, positionKeyCount: object.positionKeys.length, scaleKeyCount: object.transformKeyCounts.scale, frameRange: allFrames.length ? [Math.min(...allFrames), Math.max(...allFrames)] : null, rotationNonzero, positionNonzero, scaleNonzero, keySemantics: (rotationNonzero || positionNonzero || scaleNonzero) ? 'ANIMATED_TRANSFORM' : (allFrames.length ? 'STATIC_KEYED_TRANSFORM' : 'NO_TRANSFORM_KEYS') };
  });
  return { code, physicalSmd, smdVersion: parsed.header.version, objectCount: parsed.objects.length, vertexCount: parsed.objects.reduce((n, object) => n + object.vertexCount, 0), faceCount: parsed.objects.reduce((n, object) => n + object.faceCount, 0), materialCount: parsed.materials.length, objects, rotationKeys: objects.reduce((n, object) => n + object.rotationKeyCount, 0), positionKeys: objects.reduce((n, object) => n + object.positionKeyCount, 0), scaleKeys: objects.reduce((n, object) => n + object.scaleKeyCount, 0), nonzeroRotationKeys: objects.filter(object => object.rotationNonzero).reduce((n, object) => n + object.rotationKeyCount, 0), nonzeroPositionKeys: objects.filter(object => object.positionNonzero).reduce((n, object) => n + object.positionKeyCount, 0), nonzeroScaleKeys: objects.filter(object => object.scaleNonzero).reduce((n, object) => n + object.scaleKeyCount, 0), staticKeyedObjects: objects.filter(object => object.keySemantics === 'STATIC_KEYED_TRANSFORM').length };
};
const selected = new Map();
for (const item of matrix.items) if (item.groundPhysicalRef && item.groundPhysicalRef.toLowerCase().endsWith('.smd')) selected.set(item.groundPhysicalRef.toLowerCase(), { path: item.groundPhysicalRef, code: item.code });
const records = [...selected.values()].map(entry => inspect(entry.path, entry.code));
const ds103Item = matrix.items.find(item => item.code === 'DS103');
const ds103 = inspect(ds103Item.groundPhysicalRef, 'DS103');
const report = { schemaVersion: 1, status: 'TRANSFORM_KEY_FORENSICS_COMPLETE', ds103, scannedVisualSourceCompletePhysicalModels: records.length, scannedModels: records, sourceEvaluator: { implementation: 'tools/asset-research/smd-v062.mjs:evaluateSmbFrame0 + computeLocalMatrixFrame0', sourceSemantics: 'source TmAnimation frame 0; local matrix composed with parent in source order; WorldForm applies [x,z,y] and fixed conversion', originalRejection: { file: 'tools/asset-research/gltf-writer.mjs', function: 'computeTmResultAtFrame', condition: 'object.transformKeyCounts.rotation || position || scale', reason: 'static writer previously accepted only zero-key objects' } }, counts: { modelsWithNonzeroRotationKeys: records.filter(record => record.nonzeroRotationKeys > 0).length, modelsWithNonzeroPositionKeys: records.filter(record => record.nonzeroPositionKeys > 0).length, modelsWithNonzeroScaleKeys: records.filter(record => record.nonzeroScaleKeys > 0).length } };
fs.writeFileSync(path.join(out, 'item-transform-key-forensics.json'), JSON.stringify(report, null, 2) + '\n');
const updated = { ...batch, transformForensics: { report: 'item-transform-key-forensics.json', ds103, evaluator: report.sourceEvaluator, scannedModels: records.length, counts: report.counts }, qa: { ...batch.qa, failures: batch.items.filter(item => item.conversionStatus !== 'RUNTIME_BATCH_PASS').length }, pipelineReadiness: batch.items.every(item => item.conversionStatus === 'RUNTIME_BATCH_PASS') ? 'READY_FOR_MASS_CONVERSION' : 'NOT_READY_FOR_MASS_CONVERSION' };
fs.writeFileSync(path.join(out, 'item-production-batch.json'), JSON.stringify(updated, null, 2) + '\n');
console.log(JSON.stringify({ ds103, scanned: records.length, counts: report.counts }));
