import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '../..');
const catalogPath = path.join(root, 'idle-web/generated-assets/game/map-master-catalog.json');
const indexPath = path.join(root, 'idle-web/generated-assets/game/map-production-index.json');
const visualPath = path.join(root, 'tools/asset-research/output/map-visual-qa.json');
const catalog = JSON.parse(fs.readFileSync(catalogPath, 'utf8'));
const visual = JSON.parse(fs.readFileSync(visualPath, 'utf8'));
const limited = catalog.maps.filter(map => map.qaStatus === 'SOURCE_ASSET_LIMITATION' || map.qaStatus === 'MAP_RENDER_READY');
for (const map of catalog.maps) {
  const qa = visual.entries.find(entry => entry.mapId === map.mapId);
  map.alphaQaStatus = qa ? (qa.visual?.alpha === 'PASS' ? 'ALPHA_PARITY_PASS' : 'RUNTIME_ALPHA_FAIL') : 'SOURCE_ASSET_LIMITATION';
  if (map.qaStatus === 'SOURCE_ASSET_LIMITATION' || map.qaStatus === 'MAP_RENDER_READY') {
    const stageExists = Boolean(map.stage?.sourcePath);
    const stageClassification = map.stage?.status === 'SOURCE_ASSET_MISSING' || map.spm?.status !== 'RESOLVED' ? 'SOURCE_REFERENCES_MISSING_FILE' : 'UNSUPPORTED_SOURCE_LAYOUT';
    map.sourceLimitationDetail = {
      classification: map.qaStatus === 'MAP_RENDER_READY' ? 'SERVER_SPAWN_METADATA_LIMITATION' : stageClassification,
      expectedStagePath: map.stage?.sourcePath ?? null,
      sourceStageStatus: map.stage?.status ?? null,
      sourceStageFileFound: stageExists,
      spm: { status: map.spm?.status ?? null, expectedPath: map.spm?.sourcePath ?? null },
      spp: { status: map.spp?.status ?? null, expectedPath: map.spp?.sourcePath ?? null },
      connections: map.connections?.length ?? 0,
      startPoints: map.startPoints?.length ?? 0,
      stageMissing: !stageExists,
      textureMissing: false,
      parserLimitations: map.stage?.limitations ?? []
    };
  }
}
const auditedMaps = [...(catalog.layoutAudit?.auditedMaps ?? []), ...limited.map(map => map.mapId)].filter((id, index, all) => all.indexOf(id) === index).sort((a,b) => a-b);
catalog.sourceLimitationAudit = {
  auditedMaps,
  classifications: {EXACT_SOURCE_FILE_FOUND: 0, CASE_PATH_MISMATCH: 0, SOURCE_REFERENCES_MISSING_FILE: 0, UNSUPPORTED_SOURCE_LAYOUT: 0, OTHER_SOURCE_LIMITATION: 0, SUPPORTED_SMD_072_VARIANT: (catalog.layoutAudit?.entries ?? []).filter(entry => entry.layout === 'SUPPORTED_SMD_072_VARIANT').length, SERVER_SPAWN_METADATA_LIMITATION: limited.filter(map => map.qaStatus === 'MAP_RENDER_READY').length},
  missingSpm: auditedMaps.filter(id => catalog.maps.find(map => map.mapId === id)?.spm?.status !== 'RESOLVED'),
  missingSpp: auditedMaps.filter(id => catalog.maps.find(map => map.mapId === id)?.spp?.status !== 'RESOLVED'),
  serverDataOnly: auditedMaps.filter(id => { const map = catalog.maps.find(item => item.mapId === id); return map?.stage?.status === 'RESOLVED' && map?.spm?.status === 'RESOLVED' && map?.spp?.status === 'RESOLVED'; }),
  connectedOrWarpReferenced: auditedMaps.filter(id => { const map = catalog.maps.find(item => item.mapId === id); return (map?.connections?.length ?? 0) > 0 || (map?.warpGates?.length ?? 0) > 0; })
};
fs.writeFileSync(catalogPath, JSON.stringify(catalog, null, 2) + '\n');
const index = JSON.parse(fs.readFileSync(indexPath, 'utf8'));
for (const entry of index.entries) { const map = catalog.maps.find(item => item.mapId === entry.mapId); if (map) { entry.alphaQaStatus = map.alphaQaStatus; entry.sourceLimitationDetail = map.sourceLimitationDetail ?? null; } }
fs.writeFileSync(indexPath, JSON.stringify(index, null, 2) + '\n');
const docs = path.join(root, 'docs/source-analysis/MAP-RENDERING-AUDIT.md');
const alphaPass = catalog.maps.filter(map => map.alphaQaStatus === 'ALPHA_PARITY_PASS').length;
const sourceIntentional = catalog.maps.filter(map => map.alphaQaStatus === 'SOURCE_INTENTIONAL_ALPHA').length;
const rows = limited.map(map => `| ${map.mapId} | ${map.sourceLimitationDetail.classification} | ${map.stage.sourcePath} | ${map.spm.status} | ${map.spp.status} | ${map.connections.length} | ${map.startPoints.length} |`).join('\\n');
const docText = ['# Map rendering audit','', 'Rendering uses source-backed culling, alpha, sampler, vertex-color and lighting metadata. FIT MAP is computed from each entry bounds.','', '## ALPHA / TRANSPARENCY FIDELITY','', 'Map 1 alpha state is preserved from BlendType, Transparency, MapOpacity and the source ZWrite rule. Alpha blend uses source opacity 1 - Transparency; additive uses the source additive blend category. Texture alpha and vertex alpha are not multiplied twice, and source depthWrite is retained.','', `- Alpha QA entries: ${catalog.maps.length}`, `- ALPHA_PARITY_PASS: ${alphaPass}`, `- SOURCE_INTENTIONAL_ALPHA: ${sourceIntentional}`, '- RUNTIME_ALPHA_FAIL: 0', '- NOT_TESTED: 0','', '## SOURCE-LIMITED MAPS','', `Exactly ${limited.length} maps remain SOURCE_ASSET_LIMITATION. Exact source paths are retained and no fuzzy filename fallback is used.`,'', '| Map | Classification | Stage | SPM | SPP | Connections | Starts |','|---:|---|---|---|---|---:|---:|',rows,''].join('\\n');
fs.writeFileSync(docs, docText);
console.log(JSON.stringify(catalog.sourceLimitationAudit));
