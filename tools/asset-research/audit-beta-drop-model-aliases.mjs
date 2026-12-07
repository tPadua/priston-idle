import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {itemTable} from '../priston-data/items.mjs';
import {parseSmdV062} from './smd-v062.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const betaRoot = path.join(root, 'Priston Tale Brasil Reloaded (Beta)');
const dropRoot = path.join(betaRoot, 'image/Sinimage/Items/DropItem');
const pwebCatalog = JSON.parse(fs.readFileSync(path.join(root, 'idle-web/public/data/pweb-items-v1.json'), 'utf8'));
const pwebDropIndex = JSON.parse(fs.readFileSync(path.join(root, 'idle-web/game-data/pweb-drop-index-current.json'), 'utf8'));
const priorOriginalGroundCodes = new Set(JSON.parse(fs.readFileSync(path.join(root, 'idle-web/game-data/original-item-ground-models.json'), 'utf8')));
const itemRows = itemTable();
const rowsByCode = new Map();
for (const row of itemRows) {
  const rows = rowsByCode.get(row.code.toUpperCase()) ?? [];
  rows.push(row);
  rowsByCode.set(row.code.toUpperCase(), rows);
}

const filesByLowerPath = new Map();
const filesByLowerName = new Map();
function indexFiles(dir) {
  for (const entry of fs.readdirSync(dir, {withFileTypes: true})) {
    const absolute = path.join(dir, entry.name);
    if (entry.isDirectory()) indexFiles(absolute);
    else if (entry.isFile()) {
      const relative = path.relative(betaRoot, absolute).replaceAll('\\', '/');
      filesByLowerPath.set(relative.toLowerCase(), relative);
      const basename = entry.name.toLowerCase();
      const matches = filesByLowerName.get(basename) ?? [];
      matches.push(relative);
      filesByLowerName.set(basename, matches);
    }
  }
}
indexFiles(betaRoot);

function resolveTexture(sourceName) {
  const normalized = sourceName.replaceAll('\\', '/').replace(/^\/+/, '');
  // SMDs can store paths rooted at Image\\..., which matches the client on-disk image/... tree.
  // Try the full path first; stripping Image/ prematurely loses the real directory.
  const exact = filesByLowerPath.get(normalized.toLowerCase());
  if (exact) return {status: 'FOUND_EXACT', path: exact};
  const withoutImageRoot = normalized.replace(/^image\//i, '');
  const rootedExact = filesByLowerPath.get(withoutImageRoot.toLowerCase());
  if (rootedExact) return {status: 'FOUND_EXACT', path: rootedExact};
  const matches = filesByLowerName.get(path.posix.basename(withoutImageRoot).toLowerCase()) ?? [];
  if (matches.length === 1) return {status: 'FOUND_BASENAME', path: matches[0]};
  return {status: matches.length ? 'AMBIGUOUS' : 'MISSING', path: null, candidates: matches};
}const gaps = pwebCatalog.filter(item =>
  !Object.hasOwn(pwebDropIndex, item.code) && !priorOriginalGroundCodes.has(item.code));
const candidates = [];
for (const item of gaps) {
  const sourceRows = rowsByCode.get(item.code.toUpperCase()) ?? [];
  if (sourceRows.length !== 1) continue;
  const sourceRow = sourceRows[0];
  const sourceModelName = `it${sourceRow.dropAsset}.smd`;
  const sourceModel = filesByLowerName.get(sourceModelName.toLowerCase()) ?? [];
  const entry = {
    code: item.code,
    name: item.name,
    slot: item.slot,
    originalName: sourceRow.name,
    originalDropAsset: sourceRow.dropAsset,
    sourceTableLine: sourceRow.line,
    sourceModel: sourceModel.length === 1 ? sourceModel[0] : null,
    sourceModelStatus: sourceModel.length === 1 ? 'FOUND' : sourceModel.length ? 'AMBIGUOUS' : 'MISSING',
    sourceTextures: [],
    status: 'SOURCE_MODEL_MISSING',
  };
  if (sourceModel.length !== 1) {
    candidates.push(entry);
    continue;
  }
  try {
    const parsed = parseSmdV062(path.join(betaRoot, sourceModel[0]));
    const usedMaterials = new Set(parsed.objects.flatMap(object => object.faces.map(face => face.materialIndex)));
    const textures = parsed.textures.filter(texture => usedMaterials.has(texture.materialIndex));
    entry.geometry = {
      objectCount: parsed.objects.length,
      vertices: parsed.objects.reduce((sum, object) => sum + object.vertexCount, 0),
      faces: parsed.objects.reduce((sum, object) => sum + object.faceCount, 0),
    };
    entry.sourceTextures = textures.map(texture => ({
      materialIndex: texture.materialIndex,
      name: texture.name,
      opacity: texture.opacity,
      ...resolveTexture(texture.name),
    }));
    const texturesReady = entry.sourceTextures.length > 0 && entry.sourceTextures.every(texture => texture.status.startsWith('FOUND'));
    entry.status = texturesReady ? 'MODEL_AND_TEXTURES_RESOLVED' : 'TEXTURE_GAP';
  } catch (error) {
    entry.status = 'MODEL_PARSE_FAILED';
    entry.error = String(error?.message ?? error).slice(0, 240);
  }
  candidates.push(entry);
}

const eligible = candidates.filter(candidate => candidate.status === 'MODEL_AND_TEXTURES_RESOLVED');
const bySlot = Object.fromEntries(Object.entries(Object.groupBy(eligible, candidate => candidate.slot ?? 'UNKNOWN'))
  .sort(([left], [right]) => left.localeCompare(right))
  .map(([slot, rows]) => [slot, rows.length]));
const report = {
  schema: 'ORIGINAL_BETA_DROP_MODEL_ALIAS_AUDIT_V1',
  generatedAt: new Date().toISOString(),
  sources: [
    'src/sinbaram/sinItem.cpp (sITEM code and DorpItem field)',
    'Priston Tale Brasil Reloaded (Beta)/image/Sinimage/Items/DropItem/*.smd',
    'Priston Tale Brasil Reloaded (Beta) texture files referenced by each SMD',
    'idle-web/public/data/pweb-items-v1.json',
    'idle-web/game-data/pweb-drop-index-current.json',
  ],
  counts: {
    pwebCatalogItems: pwebCatalog.length,
    pwebCodesWithoutPwebOrPriorOriginalGroundModel: gaps.length,
    exactOriginalItemTableRows: candidates.length,
    additionalModelsWithTexturesResolved: eligible.length,
    modelOrTextureGaps: candidates.length - eligible.length,
  },
  eligibleBySlot: bySlot,
  candidates,
  limits: [
    'An Original sITEM.DorpItem alias is an explicit client mapping to a drop model, even when its item code differs from the model filename.',
    'This report verifies SMD structure and referenced texture files; it does not certify material blend fidelity or visual placement.',
    'It does not infer PWeb server drop rates or that every catalog item is droppable.',
  ],
};
const outputPath = path.join(root, 'docs/gameplay/original-beta-drop-model-alias-audit-2026-11-11.json');
fs.writeFileSync(outputPath, `${JSON.stringify(report, null, 2)}\n`);
console.log(JSON.stringify({outputPath, counts: report.counts, eligibleBySlot: bySlot, eligibleCodes: eligible.map(row => row.code)}, null, 2));
