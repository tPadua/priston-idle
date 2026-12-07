import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const clientRoot = path.join(root, 'bin', 'Client');
const generatedGame = path.join(root, 'idle-web', 'generated-assets', 'game');
const indexPath = path.join(generatedGame, 'monster-production-index.json');
const catalogPaths = [
  path.join(root, 'tools', 'asset-research', 'output', 'monster-master-catalog.json'),
  path.join(generatedGame, 'monster-master-catalog.json'),
];
const reportPath = path.join(root, 'tools', 'asset-research', 'output', 'monster-texture-issues.json');

const slash = value => String(value ?? '').replaceAll('\\', '/');
const normalized = value => slash(value).replace(/^\.\//, '').toLowerCase();
const relativeClientPath = value => {
  const match = String(value ?? '').match(/bin[\\/]Client[\\/](.*)$/i);
  return slash(match?.[1] ?? value);
};
const ext = value => path.posix.extname(slash(value)).toLowerCase();
const stem = value => path.posix.basename(slash(value), path.posix.extname(slash(value))).toLowerCase();
const finite = value => Number.isFinite(value);

function walk(directory, result = []) {
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const absolute = path.join(directory, entry.name);
    if (entry.isDirectory()) walk(absolute, result);
    else result.push(slash(path.relative(clientRoot, absolute)));
  }
  return result;
}

const sourceFiles = walk(clientRoot);
const sourceByNormalizedPath = new Map();
const sourceByFilename = new Map();
for (const file of sourceFiles) {
  const key = normalized(file);
  const paths = sourceByNormalizedPath.get(key) ?? [];
  paths.push(file);
  sourceByNormalizedPath.set(key, paths);
  const filename = path.posix.basename(file).toLowerCase();
  const names = sourceByFilename.get(filename) ?? [];
  names.push(file);
  sourceByFilename.set(filename, names);
}

const index = JSON.parse(fs.readFileSync(indexPath, 'utf8'));
const catalogs = catalogPaths.map(file => JSON.parse(fs.readFileSync(file, 'utf8')));
const catalogById = new Map(catalogs[0].entries.map(entry => [entry.candidateId, entry]));
const blocked = index.entries.filter(entry => entry.auditStatus === 'SOURCE_ASSET_TEXTURE_ISSUE');

const sourceLoaderRules = {
  cacheKey: {
    file: 'src/smLib3d/smTexture.cpp',
    function: 'smTEXTURE::Find',
    lines: '220-228',
    rule: 'Compares the complete serialized Texture.Name with _stricmp; no basename lookup.',
  },
  serializedPath: {
    file: 'src/smLib3d/smTexture.cpp',
    function: 'smTEXTURE::Add',
    lines: '236-271',
    rule: 'Stores the serialized texture name unchanged as the loader filename.',
  },
  fileOpen: {
    file: 'src/smLib3d/smTexture.cpp',
    functions: ['new_LoadDib', 'new_LoadTga'],
    lines: '4345,4394',
    rule: 'Calls CreateFile(Filename, OPEN_EXISTING) directly; no alternate directory search.',
  },
  dispatch: {
    file: 'src/smLib3d/smTexture.cpp',
    function: 'new_smCreateTexture',
    lines: '4173-4207',
    rule: 'Dispatches only BMP/TGA loaders by the serialized extension; unsupported extensions fail.',
  },
  basenameFallback: false,
  alternateSearchPaths: false,
  extensionSubstitution: false,
};

function classify(reference) {
  const expected = relativeClientPath(reference.missingOriginalPath);
  const expectedKey = normalized(expected);
  const exactPaths = sourceByNormalizedPath.get(expectedKey) ?? [];
  const expectedSlash = slash(expected);
  let classification;
  let matches = [...exactPaths];
  if (exactPaths.length) {
    const actual = exactPaths[0];
    const expectedCase = expectedSlash === actual;
    const expectedSeparators = expectedSlash.replaceAll('/', '\\');
    const actualSeparators = actual.replaceAll('/', '\\');
    classification = expectedCase
      ? 'EXACT_PATH_FOUND'
      : expectedSeparators.toLowerCase() === actualSeparators.toLowerCase()
        ? 'CASE_ONLY_MISMATCH'
        : 'SLASH_ONLY_MISMATCH';
  } else {
    const expectedDirectory = path.posix.dirname(expectedSlash).toLowerCase();
    const expectedStem = stem(expectedSlash);
    const sameDirectoryStem = sourceFiles.filter(file =>
      path.posix.dirname(file).toLowerCase() === expectedDirectory &&
      stem(file) === expectedStem &&
      ext(file) !== ext(expectedSlash),
    );
    const filenameMatches = sourceByFilename.get(path.posix.basename(expectedSlash).toLowerCase()) ?? [];
    const forensic = reference.forensicUniqueHit?.relativeClientPath ? [slash(reference.forensicUniqueHit.relativeClientPath)] : [];
    if (sameDirectoryStem.length) {
      classification = 'EXTENSION_VARIANT';
      matches = sameDirectoryStem;
    } else if (forensic.length) {
      classification = 'UNIQUE_FILENAME_DIFFERENT_PATH';
      matches = forensic;
    } else if (filenameMatches.length > 1) {
      classification = 'MULTIPLE_FILENAME_MATCHES';
      matches = filenameMatches;
    } else if (filenameMatches.length === 1) {
      classification = 'UNIQUE_FILENAME_DIFFERENT_PATH';
      matches = filenameMatches;
    } else {
      classification = 'SOURCE_FILE_MISSING';
      matches = [];
    }
  }
  const sourceBacked = classification === 'EXACT_PATH_FOUND' || classification === 'CASE_ONLY_MISMATCH' || classification === 'SLASH_ONLY_MISMATCH';
  return {
    materialIndex: reference.materialIndex,
    originalReference: reference.originalReference,
    expectedClientPath: expected,
    normalizedReference: expectedKey,
    issueSubtype: reference.issueSubtype ?? null,
    classification,
    filesystemMatches: matches,
    forensicUniqueHit: reference.forensicUniqueHit ?? null,
    sourceLoaderRule: sourceBacked ? 'SERIALIZED_FULL_PATH_CASE_INSENSITIVE' : 'SERIALIZED_FULL_PATH_ONLY',
    resolution: sourceBacked ? 'RESOLVED_SOURCE_BACKED' : 'SOURCE_ASSET_MISSING_CONFIRMED',
    status: sourceBacked ? 'RESOLVED' : 'BLOCKED',
    reason: sourceBacked
      ? 'The serialized path resolves under the source loader using normal filesystem case/separator semantics.'
      : 'A similarly named file does not prove the serialized path. The source loader opens the complete serialized name and has no basename, alternate-path, or extension fallback.',
  };
}

const candidateReports = blocked.map(entry => {
  const catalogEntry = catalogById.get(entry.candidateId);
  const references = (entry.sourceAssetIssue?.textureReferences ?? []).map(classify);
  return {
    candidateId: entry.candidateId,
    displayName: catalogEntry?.displayName ?? entry.candidateId,
    sourceModel: catalogEntry?.sourceModel ?? null,
    sourceDir: catalogEntry?.sourceDir ?? null,
    auditStatus: entry.auditStatus,
    textureReferences: references,
    summary: {
      total: references.length,
      resolved: references.filter(reference => reference.resolution === 'RESOLVED_SOURCE_BACKED').length,
      missing: references.filter(reference => reference.resolution === 'SOURCE_ASSET_MISSING_CONFIRMED').length,
      classifications: Object.fromEntries([...new Set(references.map(reference => reference.classification))].map(classification => [classification, references.filter(reference => reference.classification === classification).length])),
    },
  };
});

const allReferences = candidateReports.flatMap(candidate => candidate.textureReferences);
const categoryNames = ['EXACT_PATH_FOUND', 'CASE_ONLY_MISMATCH', 'SLASH_ONLY_MISMATCH', 'CLIENT_RELATIVE_PATH', 'MODEL_RELATIVE_PATH', 'TEXTURE_RELATIVE_PATH', 'EXTENSION_VARIANT', 'UNIQUE_FILENAME_DIFFERENT_PATH', 'MULTIPLE_FILENAME_MATCHES', 'SOURCE_LOADER_SPECIAL_RULE', 'DECODE_ERROR', 'SOURCE_FILE_MISSING'];
const classifications = Object.fromEntries(categoryNames.map(name => [name, allReferences.filter(reference => reference.classification === name).length]));
const summary = {
  monstersAnalyzed: blocked.length,
  missingRefsInitial: allReferences.length,
  missingRefsResolved: allReferences.filter(reference => reference.resolution === 'RESOLVED_SOURCE_BACKED').length,
  missingRefsConfirmed: allReferences.filter(reference => reference.resolution === 'SOURCE_ASSET_MISSING_CONFIRMED').length,
  classifications,
  candidatesPromoted: [],
  productionReadyBefore: index.entries.filter(entry => ['BUILT', 'REUSED_GLOBAL', 'SKIPPED'].includes(entry.status)).length,
  productionReadyAfter: index.entries.filter(entry => ['BUILT', 'REUSED_GLOBAL', 'SKIPPED'].includes(entry.status)).length,
  sourceTextureIssueBefore: blocked.length,
  sourceTextureIssueAfter: blocked.length,
  loaderFallbacksProven: false,
};
const report = {
  version: 1,
  generatedAt: new Date().toISOString(),
  scope: 'Only SOURCE_ASSET_TEXTURE_ISSUE monster candidates; production-ready candidates were not reprocessed.',
  sourceRoot: 'bin/Client',
  sourceLoaderRules,
  summary,
  candidates: candidateReports,
};
fs.writeFileSync(reportPath, JSON.stringify(report, null, 2) + '\n');

for (const productionEntry of index.entries) {
  const audit = candidateReports.find(candidate => candidate.candidateId === productionEntry.candidateId);
  if (!audit) continue;
  productionEntry.textureAuditStatus = 'SOURCE_ASSET_MISSING_CONFIRMED';
  productionEntry.textureAudit = { report: 'tools/asset-research/output/monster-texture-issues.json', ...audit.summary };
}
fs.writeFileSync(indexPath, JSON.stringify(index, null, 2) + '\n');

for (const catalog of catalogs) {
  for (const catalogEntry of catalog.entries) {
    const audit = candidateReports.find(candidate => candidate.candidateId === catalogEntry.candidateId);
    if (!audit) continue;
    catalogEntry.textureAuditStatus = 'SOURCE_ASSET_MISSING_CONFIRMED';
    catalogEntry.textureAudit = { report: 'tools/asset-research/output/monster-texture-issues.json', ...audit.summary };
    const byMaterial = new Map(audit.textureReferences.map(reference => [reference.materialIndex, reference]));
    catalogEntry.textures = catalogEntry.textures.map(texture => {
      const materialIndex = texture.details?.materialIndex;
      const reference = byMaterial.get(materialIndex) ?? audit.textureReferences.find(item => item.originalReference === texture.originalSourcePath);
      return reference ? { ...texture, audit: reference, issueClassification: reference.resolution === 'RESOLVED_SOURCE_BACKED' ? 'RESOLVED' : reference.classification } : texture;
    });
  }
  fs.writeFileSync(catalogPaths[catalogs.indexOf(catalog)], JSON.stringify(catalog, null, 2) + '\n');
}

console.log(JSON.stringify({ ...summary, report: path.relative(root, reportPath).replaceAll(path.sep, '/') }, null, 2));
