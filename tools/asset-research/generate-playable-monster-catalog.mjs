import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const reportPath = path.join(root, 'MOBS', 'REPORTS', 'PWEB_MONSTER_RUNTIME_BATCH_V1.json');
const blend5ReportPath = path.join(root, 'MOBS', 'REPORTS', 'PWEB_BLEND5_CONTRACT_V1.md');
const outputPath = path.join(root, 'idle-web', 'lib', 'playable-v01', 'monster-catalog.ts');
const expectedGoldens = ['bguardian/bguardian', 'goblinchief/goblinchief', 'iceserpent/iceserpent'];
const blend5RegressionIdentities = [
  {slug: 'ghost', package: 'ghost'},
  {slug: 'monmudy', package: 'monmudyjel'},
];
const identityKey = identity => identity.slug + '\0' + identity.package;
const compareText = (a, b) => a < b ? -1 : a > b ? 1 : 0;

const report = JSON.parse(await fs.readFile(reportPath, 'utf8'));
const blend5Report = await fs.readFile(blend5ReportPath, 'utf8');
if (!blend5Report.includes('PWEB_BLEND5_STATUS = MATCH')) throw new Error('blend=5 contract has not been recorded as MATCH');
if (!blend5RegressionIdentities.every(identity => blend5Report.includes(identity.slug + '/' + identity.package))) throw new Error('blend=5 regression evidence does not name both resolved packages');
if (report.summary?.totalRelationsTested !== 186 || report.results?.length !== 186) throw new Error('runtime batch report does not contain exactly 186 relations');
if (report.summary?.totalUniqueSlugs !== 167) throw new Error('runtime batch report does not contain the expected 167 unique slugs');
if (JSON.stringify(report.sources?.goldenSet) !== JSON.stringify(expectedGoldens)) throw new Error('batch report V0.1 golden set differs from the required identities');

const duplicateGroups = report.duplicateIdentity?.groups ?? [];
if (duplicateGroups.length !== 7 || duplicateGroups.some(group => group.status !== 'PASS')) throw new Error('expected seven already-passed duplicate runtime identity groups');
const duplicateGroupByIdentity = new Map();
for (const group of duplicateGroups) {
  for (const member of group.members ?? []) {
    const key = identityKey(member);
    if (duplicateGroupByIdentity.has(key)) throw new Error('duplicate identity appears in multiple groups: ' + member.slug + '/' + member.package);
    duplicateGroupByIdentity.set(key, String(group.group));
  }
}

const blend5Identities = new Set(blend5RegressionIdentities.map(identityKey));
const promoted = new Set();
const rows = [];
for (const item of report.results) {
  const key = identityKey(item);
  const duplicateGroup = duplicateGroupByIdentity.get(key) ?? null;
  const reportGroup = item.duplicate_group ? String(item.duplicate_group) : null;
  if (duplicateGroup !== reportGroup) throw new Error('duplicate group mismatch for ' + item.slug + '/' + item.package);

  let runtimeStatus = item.runtime_status;
  if (runtimeStatus === 'PARTIAL') {
    if (!blend5Identities.has(key) || !/unsupported .*material blend\/opacity \(5\/1\)/i.test(item.error ?? '')) {
      throw new Error('unexpected PARTIAL result cannot be resolved from blend=5 evidence: ' + item.slug + '/' + item.package);
    }
    const modelPath = path.join(root, 'MOBS', 'RAW', item.package, item.package + '.model.json');
    const model = JSON.parse(await fs.readFile(modelPath, 'utf8'));
    if (!Array.isArray(model.materials) || model.materials.length === 0 || !model.materials.every(material => material.blend === 5 && material.opacity === 1)) {
      throw new Error('blend=5 model metadata differs from the proven (5/1) contract: ' + item.slug + '/' + item.package);
    }
    runtimeStatus = 'RUNTIME_PASS';
    promoted.add(key);
  }

  for (const [field, value] of Object.entries({bones: item.bones, vertices: item.vertices, materials: item.materials, textures: item.textures, clips: item.clips})) {
    if (!Number.isSafeInteger(value) || value < 0) throw new Error(item.slug + '/' + item.package + ' has invalid ' + field);
  }
  rows.push({
    slug: item.slug,
    package: item.package,
    bones: item.bones,
    vertices: item.vertices,
    materials: item.materials,
    textures: item.textures,
    clips: item.clips,
    runtimeStatus,
    duplicateGroup,
  });
}

// O runtime atual já aceita blend=5 (additiveBlend5): os pares de regressão podem vir RUNTIME_PASS direto.
for (const key of blend5Identities) {
  const direct = report.results.find(item => identityKey(item) === key);
  if (direct?.runtime_status === 'RUNTIME_PASS') promoted.add(key);
}
if (promoted.size !== blend5RegressionIdentities.length || [...blend5Identities].some(key => !promoted.has(key))) {
  throw new Error('batch report PARTIAL rows do not exactly match the two proven blend=5 regression packages');
}
rows.sort((a, b) => compareText(a.slug, b.slug) || compareText(a.package, b.package));
if (new Set(rows.map(identityKey)).size !== 186) throw new Error('slug/package identities collapsed in report input');
if (new Set(rows.map(item => item.slug)).size !== 167) throw new Error('generated catalog would not preserve the expected slug count');
if (rows.some(item => item.runtimeStatus !== 'RUNTIME_PASS')) throw new Error('resolved runtime catalog still contains a non-pass relation');
if (new Set(rows.flatMap(item => item.duplicateGroup === null ? [] : [item.duplicateGroup])).size !== 7) throw new Error('generated catalog does not preserve all seven duplicate groups');

const serializedRows = JSON.stringify(rows, null, 2);
// Public captures added after the immutable 186-relation batch keep their own
// provenance. Never edit the historical runtime report to make a new row fit.
const additions = JSON.parse(await fs.readFile(path.join(root, 'idle-web/game-data/pweb-monster-additions.json'), 'utf8'));
const additionKeys = new Set();
for (const item of additions.entries) {
  const key = identityKey(item);
  if (additionKeys.has(key)) throw new Error('Duplicate public Monster addition: ' + item.package);
  additionKeys.add(key);
  const batchRow = rows.find(row => identityKey(row) === key);
  if (batchRow) {
    const fields = ['bones', 'vertices', 'materials', 'textures', 'clips'];
    if (fields.some(field => batchRow[field] !== item[field])) throw new Error('Public Monster addition contradicts the runtime batch: ' + item.package);
    continue;
  }
  const model = JSON.parse(await fs.readFile(path.join(root, 'MOBS/RAW', item.package, item.package + '.model.json'), 'utf8'));
  const hasExplicitSourceManifest = typeof item.sourceManifest === 'string' && item.sourceManifest.length > 0;
  const manifestPath = hasExplicitSourceManifest ? item.sourceManifest : `MOBS/RAW/${item.package}/manifest.json`;
  const manifest = JSON.parse(await fs.readFile(path.join(root, manifestPath), 'utf8'));
  const manifestIdentityMatches = hasExplicitSourceManifest
    ? manifest.slug === item.slug && manifest.package === item.package
    : (manifest.package ?? manifest.slug) === item.package;
  if (!manifest.complete || !manifestIdentityMatches) throw new Error('Incomplete public Monster addition: ' + item.package);
  const counts = {bones:model.bones,vertices:model.vertexCount,materials:model.materials.length,textures:new Set(model.materials.map(material=>material.texture)).size,clips:Object.keys(model.clips).length};
  for (const [field,value] of Object.entries(counts)) if (item[field] !== value) throw new Error('Public Monster addition metadata differs: ' + item.package + '/' + field);
}
for (const alias of additions.aliases) {
  const targetKey = identityKey({slug:alias.targetSlug,package:alias.targetPackage});
  if (!additionKeys.has(targetKey) && !rows.some(row => identityKey(row) === targetKey)) throw new Error('Public Monster alias has no captured target');
  if (rows.some(row => identityKey(row) === identityKey(alias))) {
    // Historical captures include self-aliases for canonical packages. They do not
    // change identity, so omit them; aliases that redirect an existing runtime
    // package remain an error.
    if (identityKey(alias) !== identityKey({slug:alias.targetSlug,package:alias.targetPackage})) {
      throw new Error('Public Monster alias cannot replace an existing package');
    }
  }
}
const goldenData = JSON.stringify(expectedGoldens.map(value => {
  const [slug, packageName] = value.split('/');
  return {slug, package: packageName};
}, null), null, 2);
const output = [
  '/**',
  ' * Generated from MOBS/REPORTS/PWEB_MONSTER_RUNTIME_BATCH_V1.json and the recorded PWeb blend=5 contract.',
  ' * Rebuild with: node tools/asset-research/generate-playable-monster-catalog.mjs',
  ' * Entries are slug/package relations; this local catalog is not a complete public Monster corpus.',
  ' */',
  '',
  "import publicAdditions from '../../game-data/pweb-monster-additions.json';",
  '',
  "export type PlayableMonsterRuntimeStatus = 'RUNTIME_PASS' | 'STRUCTURAL_PASS_VISUAL_UNTESTED' | 'PARTIAL' | 'FAIL' | 'PWEB_UNKNOWN';",
  'export type PlayableMonsterIdentity = {readonly slug: string; readonly package: string};',
  'export type PlayableMonsterPackage = PlayableMonsterIdentity & {',
  '  readonly bones: number;',
  '  readonly vertices: number;',
  '  readonly materials: number;',
  '  readonly textures: number;',
  '  readonly clips: number;',
  '  readonly runtimeStatus: PlayableMonsterRuntimeStatus;',
  '  readonly duplicateGroup: string | null;',
  '};',
  'export type MonsterCatalogRange = number | {readonly min?: number; readonly max?: number};',
  'export type PlayableMonsterPackageFilter = {',
  '  readonly bones?: MonsterCatalogRange;',
  '  readonly clips?: MonsterCatalogRange;',
  '  readonly materials?: MonsterCatalogRange;',
  '  readonly duplicateGroup?: string | null;',
  '};',
  '',
  'export const PWEB_MONSTER_CORPUS_COMPLETE = false as const;',
  '',
  'const MONSTER_PACKAGES = ' + serializedRows + ' as const satisfies readonly PlayableMonsterPackage[];',
  "const publicPackages = (publicAdditions.entries as readonly PlayableMonsterPackage[]).filter(item => !MONSTER_PACKAGES.some(row => row.slug === item.slug && row.package === item.package));",
  'const ALL_MONSTER_PACKAGES: readonly PlayableMonsterPackage[] = [...MONSTER_PACKAGES, ...publicPackages];',
  "const packageByIdentity = new Map<string, PlayableMonsterPackage>(ALL_MONSTER_PACKAGES.map(item => [item.slug + '\\0' + item.package, item] as const));",
  'for (const alias of publicAdditions.aliases) {',
  "  const target = packageByIdentity.get(alias.targetSlug + '\\0' + alias.targetPackage);",
  "  if (!target) throw new Error('Public Monster alias target unavailable: ' + alias.targetPackage);",
  "  packageByIdentity.set(alias.slug + '\\0' + alias.package, target);",
  '}',
  '',
  'function matchesRange(value: number, filter: MonsterCatalogRange): boolean {',
  '  if (typeof filter === \'number\') return value === filter;',
  '  return (filter.min === undefined || value >= filter.min) && (filter.max === undefined || value <= filter.max);',
  '}',
  '',
  'export function getPlayableMonsterPackages(filter: PlayableMonsterPackageFilter = {}): readonly PlayableMonsterPackage[] {',
  '  return ALL_MONSTER_PACKAGES.filter(item =>',
  '    (filter.bones === undefined || matchesRange(item.bones, filter.bones)) &&',
  '    (filter.clips === undefined || matchesRange(item.clips, filter.clips)) &&',
  '    (filter.materials === undefined || matchesRange(item.materials, filter.materials)) &&',
  '    (filter.duplicateGroup === undefined || item.duplicateGroup === filter.duplicateGroup),',
  '  );',
  '}',
  '',
  'export function filterPlayableMonsterPackages(filter: PlayableMonsterPackageFilter): readonly PlayableMonsterPackage[] {',
  '  return getPlayableMonsterPackages(filter);',
  '}',
  '',
  'export function getPlayableMonsterPackage(slug: string, packageName: string): PlayableMonsterPackage | undefined {',
  "  return packageByIdentity.get(slug + '\\0' + packageName);",
  '}',
  '',
  'function requireCatalogIdentity(identity: PlayableMonsterIdentity): PlayableMonsterPackage {',
  '  const entry = getPlayableMonsterPackage(identity.slug, identity.package);',
  '  if (!entry) throw new Error(\'Golden Monster package is absent from the generated catalog: \' + identity.slug + \'/\' + identity.package);',
  '  return entry;',
  '}',
  '',
  'export const V01_GOLDEN_MONSTERS = Object.freeze(' + goldenData + '.map(requireCatalogIdentity));',
  '',
].join('\n');

if (process.argv.includes('--check')) {
  let existing;
  try {existing = await fs.readFile(outputPath, 'utf8');}
  catch {throw new Error('generated Monster catalog is missing; run the generator first');}
  if (existing !== output) throw new Error('generated Monster catalog is stale; run the generator to refresh it');
  console.log('Playable Monster catalog is deterministic and up to date.');
} else {
  await fs.mkdir(path.dirname(outputPath), {recursive: true});
  await fs.writeFile(outputPath, output, 'utf8');
  console.log('Generated idle-web/lib/playable-v01/monster-catalog.ts: ' + rows.length + ' relations, ' + new Set(rows.map(item => item.slug)).size + ' slugs.');
}



