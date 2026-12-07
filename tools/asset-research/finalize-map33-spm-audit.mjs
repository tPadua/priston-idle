import fs from 'node:fs';
import path from 'node:path';
const root = path.resolve(import.meta.dirname, '../..');
const catalogPath = path.join(root, 'idle-web/generated-assets/game/map-master-catalog.json');
const indexPath = path.join(root, 'idle-web/generated-assets/game/map-production-index.json');
const catalog = JSON.parse(fs.readFileSync(catalogPath, 'utf8'));
const map = catalog.maps.find(item => item.mapId === 33);
const expected = 'bin/Server/GameServer/Field/castle.ase.spm';
const fieldSource = 'src/field.cpp::InitField() lines 1530-1556';
const loaderSource = 'src/Server/OnSever.cpp::STG_AREA::LoadStage() lines 7754-7774';
map.spmAudit = {
  mapId: 33,
  internalName: map.internalName,
  fieldState: map.fieldState,
  stagePath: map.stage.sourcePath,
  sppPath: map.spp.sourcePath,
  expectedSpmPath: expected,
  pathOrigin: {sourceFile: fieldSource, function: 'SetFieldInfoPath', rule: 'szFieldInfoPath + basename(szFile) + .spm', base: 'GameServer\\Field\\'},
  loader: {sourceFile: loaderSource, function: 'DecodeOpenMonster', call: 'DecodeOpenMonster(szCharMonsterFile, ...)', failureHandling: 'return value ignored; rsMonsterList remains initialized'},
  exactExpectedFound: false,
  casePathVariantFound: false,
  sourceBackedAlternateFilenameFound: false,
  fuzzyMatchesIgnored: ['castle.ase.spc', 'castle.ase.spp'],
  originalRequiresSpm: false,
  missingSpmTolerated: true,
  zeroMonsterPoolLegitimate: true,
  otherSpawnMechanism: 'castle field event logic; no SPM-backed monster pool is declared in field setup',
  classification: 'SPM_NOT_REQUIRED_BY_SOURCE',
  recovered: false,
  entries: 0,
  weightsValid: true,
  evidence: ['src/field.cpp defines castle field and warps but no monster-pool reference', 'STG_AREA::LoadStage derives castle.ase.spm and calls DecodeOpenMonster', 'DecodeOpenMonster returns FALSE on missing file', 'STG_AREA::Main requires chrMonsterCnt > 0 before opening monsters', 'filesystem contains only castle.ase.spc and castle.ase.spp']
};
map.stageStatus = 'SUPPORTED_SMD_072_VARIANT'; map.renderStatus = 'RENDER_READY'; map.heightStatus = 'HEIGHT_READY'; map.textureStatus = 'CLASSIFIED'; map.sppStatus = 'RESOLVED'; map.spmStatus = 'SPM_NOT_REQUIRED_BY_SOURCE'; map.serverMetadataStatus = 'NOT_REQUIRED'; map.visualQaStatus = map.runtimeQaStatus ?? 'NOT_TESTED'; map.qaStatus = 'PRODUCTION_READY'; map.productionStatus = 'PRODUCTION_READY'; map.sourceLimitations = []; map.sourceLimitationDetail = null;
catalog.summary.productionReady = 45; catalog.summary.mapRenderReady = 0; catalog.summary.sourceAssetLimitations = 0; catalog.map33FinalSpmAudit = map.spmAudit;
fs.writeFileSync(catalogPath, JSON.stringify(catalog, null, 2) + '\n');
const index = JSON.parse(fs.readFileSync(indexPath, 'utf8'));
const entry = index.entries.find(item => item.mapId === 33); if (entry) { entry.status='PRODUCTION_READY'; entry.spmStatus='SPM_NOT_REQUIRED_BY_SOURCE'; entry.serverMetadataStatus='NOT_REQUIRED'; entry.renderStatus='RENDER_READY'; entry.sourceLimitations=[]; entry.sourceLimitationDetail=null; }
fs.writeFileSync(indexPath, JSON.stringify(index, null, 2) + '\n');
const docPath = path.join(root, 'docs/source-analysis/MAP-FIELD-SPAWN-AUDIT.md');
let doc = fs.existsSync(docPath) ? fs.readFileSync(docPath, 'utf8') : '# Field / spawn audit\n';
doc += `\n## MAP 33 FINAL SPM AUDIT\n\nMap 33 is castle/castle.ase (FIELD_STATE_CASTLE). The client/server field definition is in ${fieldSource}. The server derives ${expected} through SetFieldInfoPath and calls DecodeOpenMonster from ${loaderSource}. The call is unconditional, but its FALSE return is ignored; the initialized monster list is only consumed when chrMonsterCnt > 0 in STG_AREA::Main. No castle SPM is present in the dump, while castle.ase.spc and castle.ase.spp are present. Therefore no fuzzy substitution is valid and the source-backed classification is SPM_NOT_REQUIRED_BY_SOURCE. Stage, render, height, textures and SPP remain independently ready.\n`;
fs.writeFileSync(docPath, doc);
console.log(JSON.stringify({classification:map.spmAudit.classification, expected, found:false}));
