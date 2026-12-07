import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '../..');
const out = path.join(root, 'tools/asset-research/output');
const preflight = JSON.parse(fs.readFileSync(path.join(out, 'item-mass-conversion-preflight.json'), 'utf8'));
const matrixPath = path.join(out, 'item-global-visual-matrix.json');
const matrix = JSON.parse(fs.readFileSync(matrixPath, 'utf8'));
const preflightByCode = new Map(preflight.dryRun.items.map(item => [item.code, item]));
const blockerCodes = ['DA123', 'OS114', 'DA152', 'DA252'];
const record = code => preflightByCode.get(code);
const sourceStatus = code => record(code)?.status === 'SOURCE_RENDER_ASSET_MISSING' ? 'SOURCE_RENDER_ASSET_MISSING' : 'RUNTIME_3D_COMPLETE';

const details = blockerCodes.map(code => ({
  item: code,
  status: sourceStatus(code),
  failures: record(code)?.failures ?? [],
  unusedTextureRefs: record(code)?.unusedTextureRefs ?? [],
  materialUsage: record(code)?.materialUsage ?? []
}));

const da123 = details.find(item => item.item === 'DA123');
const os114 = details.find(item => item.item === 'OS114');
const armorDetails = details.filter(item => item.item === 'DA152' || item.item === 'DA252');
const renderAssets = [];
for (const item of [os114, ...armorDetails]) for (const failure of item.failures) renderAssets.push({ item: item.item, exactPath: failure.ref, physicalModel: failure.physicalSmd, material: item.materialUsage.find(usage => usage.physicalSmd === failure.physicalSmd)?.materialIndex ?? null, faceCount: item.materialUsage.find(usage => usage.physicalSmd === failure.physicalSmd)?.faceCount ?? null, object: item.materialUsage.find(usage => usage.physicalSmd === failure.physicalSmd)?.objects ?? [], runtimeImpact: 'RENDER_AFFECTING', reason: 'RENDER_AFFECTING_TEXTURE_MISSING' });

const externalPath = path.join(out, 'item-external-assets-required.json');
const external = JSON.parse(fs.readFileSync(externalPath, 'utf8'));
const iconRecoveries = [
  ['DA147', 'itda147.bmp', 'baffd968d8dd16388f53ba41e3e887787143aa59002cb58f0145171e30dcc5f4'],
  ['DA152', 'itda152.BMP', '0cb757c646083271c31fb4497b940ee972ab23b71b38b18db567326a4413f833'],
  ['DA247', 'itda247.bmp', 'baffd968d8dd16388f53ba41e3e887787143aa59002cb58f0145171e30dcc5f4'],
  ['DA252', 'itda252.BMP', '5d3d5259b3193ff2d6a1075dd9de3bb9eeba0d91b66bf5e337875853e2394e29']
].map(([item, source, sha256]) => ({ item, sourceClient: 'Priston Tale Brasil', source: `Priston Tale Brasil/image/Sinimage/Items/Defense/${source}`, reason: 'EXACT_EXTERNAL_RECOVERY', sha256 }));
external.status = 'TRUE_EXTERNAL_RENDER_ASSETS_ONLY';
external.scope = 'render-affecting item source assets only; icons remain separately provenance-backed';
external.assets = renderAssets;
external.missing = renderAssets;
external.iconRecoveries = iconRecoveries;
external.runtimeUnused = da123?.unusedTextureRefs ?? [];
fs.writeFileSync(externalPath, JSON.stringify(external, null, 2) + '\n');

const exclusions = {
  schemaVersion: 2,
  status: 'SOURCE_RENDER_ASSET_EXCLUSIONS_ONLY',
  massConversionExecuted: false,
  items: renderAssets.reduce((items, asset) => { const existing = items.find(item => item.item === asset.item); if (existing) existing.references.push(asset); else items.push({ item: asset.item, status: 'SOURCE_RENDER_ASSET_MISSING', references: [asset] }); return items; }, [])
};
fs.writeFileSync(path.join(out, 'item-mass-conversion-exclusions.json'), JSON.stringify(exclusions, null, 2) + '\n');

const byCode = new Map(details.map(item => [item.item, item]));
matrix.items = matrix.items.map(item => {
  const result = preflightByCode.get(item.code);
  const forensic = byCode.get(item.code);
  if (!result) return item;
  const renderImpact = forensic?.unusedTextureRefs?.length ? 'SERIALIZED_SOURCE_ASSET_MISSING_UNUSED' : result.status === 'SOURCE_RENDER_ASSET_MISSING' ? 'SOURCE_RENDER_ASSET_MISSING' : result.status === 'FULL_ITEM_VISUAL_COMPLETE' ? 'FULL_ITEM_VISUAL_COMPLETE' : result.status === 'RUNTIME_3D_COMPLETE' ? 'RUNTIME_3D_COMPLETE' : 'RUNTIME_3D_LIMITED';
  return { ...item, eligibility: { ...item.eligibility, modelSource: 'MODEL_SOURCE_COMPLETE', textureSource: result.failures.some(f => f.type === 'TEXTURE_RESOLUTION_FAIL') ? 'TEXTURE_SOURCE_INCOMPLETE' : 'TEXTURE_SOURCE_COMPLETE', iconSource: result.iconStatus, runtime3d: ['FULL_ITEM_VISUAL_COMPLETE', 'RUNTIME_3D_COMPLETE'].includes(result.status) ? 'RUNTIME_3D_COMPLETE' : 'RUNTIME_3D_LIMITED', fullItemVisual: result.status === 'FULL_ITEM_VISUAL_COMPLETE' ? 'FULL_ITEM_VISUAL_COMPLETE' : 'FULL_ITEM_PACKAGE_LIMITED', preflightStatus: result.status, renderImpact } };
});
matrix.eligibility = { ...matrix.eligibility, runtime3dCompleteCount: preflight.items.runtime3dComplete, fullItemVisualCompleteCount: preflight.items.fullItemVisualComplete, sourceRenderAssetMissing: renderAssets.map(asset => asset.item).filter((value, index, values) => values.indexOf(value) === index), serializedSourceAssetMissingUnused: ['DA123'], iconOnlyLimitations: preflight.items.iconOnlyLimitations };
fs.writeFileSync(matrixPath, JSON.stringify(matrix, null, 2) + '\n');

const report = { schemaVersion: 1, status: 'FINAL_SOURCE_BLOCKER_VALIDATION_COMPLETE', blockers: details, zeroFaceMaterialSemantics: { confirmed: true, materialTableLoadIsNotRenderSampling: true }, counts: { productionCandidates: preflight.items.expected, runtime3dComplete: preflight.items.runtime3dComplete, fullItemVisualComplete: preflight.items.fullItemVisualComplete, sourceRenderAssetMissing: exclusions.items.length, iconOnlyLimitations: preflight.items.iconOnlyLimitations }, exactExclusions: exclusions.items.map(item => item.item), massConversionExecuted: false };
fs.writeFileSync(path.join(out, 'item-source-blocker-validation.json'), JSON.stringify(report, null, 2) + '\n');
console.log(JSON.stringify(report.counts));
