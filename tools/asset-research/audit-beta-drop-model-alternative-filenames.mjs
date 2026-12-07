import fs from 'node:fs';
import path from 'node:path';

const projectRoot = process.cwd();
const localBeta = path.join(projectRoot, 'Priston Tale Brasil Reloaded (Beta)');
const installedOriginal = path.join(path.dirname(projectRoot), 'Priston Tale Brasil Reloaded (Beta)');
const aliasAudit = JSON.parse(fs.readFileSync(path.join(projectRoot, 'docs/gameplay/original-beta-drop-model-alias-audit-2026-11-11.json'), 'utf8'));
const missingRows = aliasAudit.candidates.filter(row => row.status === 'SOURCE_MODEL_MISSING');
const aliases = new Map();
for (const row of missingRows) {
  const key = row.originalDropAsset.toLowerCase();
  const records = aliases.get(key) ?? [];
  records.push({code: row.code, dropAsset: row.originalDropAsset, slot: row.slot});
  aliases.set(key, records);
}

const roots = [
  {label: 'workspace-beta-copy', path: localBeta},
  {label: 'installed-original-directory', path: installedOriginal},
];
const extensions = new Set(['.smd', '.ase', '.obj', '.glb']);
const results = [];
for (const root of roots) {
  if (!fs.existsSync(root.path)) {
    results.push({...root, exists: false, modelFilesScanned: 0, matches: []});
    continue;
  }
  const matches = [];
  let modelFilesScanned = 0;
  function walk(dir) {
    for (const entry of fs.readdirSync(dir, {withFileTypes: true})) {
      const absolute = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(absolute);
      else if (entry.isFile() && extensions.has(path.extname(entry.name).toLowerCase())) {
        modelFilesScanned += 1;
        const stem = path.parse(entry.name).name.toLowerCase();
        const alias = stem.startsWith('it') ? stem.slice(2) : stem;
        if (aliases.has(stem) || aliases.has(alias)) {
          const resolvedAlias = aliases.has(stem) ? stem : alias;
          matches.push({dropAsset: resolvedAlias, itemCodes: aliases.get(resolvedAlias).map(record => record.code), relativePath: path.relative(root.path, absolute).replaceAll('\\', '/')});
        }
      }
    }
  }
  walk(root.path);
  results.push({...root, exists: true, modelFilesScanned, matches});
}

const report = {
  schema: 'ORIGINAL_BETA_DROP_ALIAS_ALTERNATE_FILENAME_SEARCH_V1',
  generatedAt: new Date().toISOString(),
  query: 'For each unresolved sITEM.DorpItem, compare its asset name with model file stems, with or without the conventional it prefix, case-insensitively.',
  searchedExtensions: [...extensions],
  unresolvedRows: missingRows.length,
  distinctUnresolvedDropAssetNames: aliases.size,
  sources: results,
  findings: results.flatMap(result => result.matches),
  limits: ['A zero-match result only covers these two client directories and these model extensions; it does not prove the item has no model in other builds or formats.'],
};
const output = path.join(projectRoot, 'docs/gameplay/original-beta-alias-alternative-filename-search-2026-11-11.json');
fs.writeFileSync(output, `${JSON.stringify(report, null, 2)}\n`);
console.log(JSON.stringify({output, unresolvedRows: report.unresolvedRows, distinctUnresolvedDropAssetNames: report.distinctUnresolvedDropAssetNames, sources: results.map(result => ({label: result.label, exists: result.exists, modelFilesScanned: result.modelFilesScanned, matches: result.matches.length}))}, null, 2));
