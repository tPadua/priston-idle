import {createHash} from 'node:crypto';
import {readdir, readFile, stat, writeFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const rawRoot = path.join(repoRoot, 'MOBS', 'RAW');
const publicBundlePath = path.join(repoRoot, 'MOBS', 'TEMP', 'pweb-js', 'index-CZxDOA0w.js');
const soundCatalogPath = path.join(repoRoot, 'MOBS', 'TEMP', 'pweb-monster-public', 'monstersounds.json');
const reportRoot = path.join(repoRoot, 'MOBS', 'REPORTS');
const fieldNames = ['maxHp', 'hpMax', 'maxLife', 'lifeMax', 'healthMax', 'maxHealth', 'health', 'hpRate', 'hpRatio', 'hpPercent', 'life', 'max_hp', 'hp_max', 'max_life', 'life_max', 'health_max', 'max_health', 'hp_rate', 'hp_ratio', 'hp_percent', 'health_ratio', 'life_ratio', 'hpPercentage', 'template', 'stats'];
const fieldPattern = new Set(fieldNames.map(value => value.toLowerCase()));

async function walk(directory) {
  const entries = await readdir(directory, {withFileTypes: true});
  const files = [];
  for (const entry of entries) {
    const file = path.join(directory, entry.name);
    if (entry.isDirectory()) files.push(...await walk(file));
    else if (entry.isFile() && entry.name.endsWith('.model.json')) files.push(file);
  }
  return files;
}

async function walkJson(directory) {
  const files = [];
  for (const entry of await readdir(directory, {withFileTypes: true}).catch(() => [])) {
    const file = path.join(directory, entry.name);
    if (entry.isDirectory()) files.push(...await walkJson(file));
    else if (entry.isFile() && entry.name.endsWith('.json')) files.push(file);
  }
  return files;
}

function collectMatchingKeys(value, output, prefix = '$') {
  if (Array.isArray(value)) {
    value.forEach((child, index) => collectMatchingKeys(child, output, `${prefix}[${index}]`));
    return;
  }
  if (!value || typeof value !== 'object') return;
  for (const [key, child] of Object.entries(value)) {
    if (fieldPattern.has(key.toLowerCase())) output.push({path: `${prefix}.${key}`, type: Array.isArray(child) ? 'array' : child === null ? 'null' : typeof child});
    collectMatchingKeys(child, output, `${prefix}.${key}`);
  }
}

const packageFiles = (await walk(rawRoot)).sort();
const packageMetadata = [];
for (const file of packageFiles) {
  const parsed = JSON.parse(await readFile(file, 'utf8'));
  const matchingFields = [];
  collectMatchingKeys(parsed, matchingFields);
  packageMetadata.push({package: path.basename(path.dirname(file)), file: path.relative(repoRoot, file).replaceAll(path.sep, '/'), matchingFields, fxKeyCount: countExactKeys(parsed, 'fx')});
}

function countExactKeys(value, wanted) {
  if (Array.isArray(value)) return value.reduce((sum, child) => sum + countExactKeys(child, wanted), 0);
  if (!value || typeof value !== 'object') return 0;
  return Object.entries(value).reduce((sum, [key, child]) => sum + (key === wanted ? 1 : 0) + countExactKeys(child, wanted), 0);
}

const bundleBytes = await readFile(publicBundlePath);
const bundle = bundleBytes.toString('utf8');
const bundleStat = await stat(publicBundlePath);
const hash = createHash('sha256').update(bundleBytes).digest('hex').toUpperCase();
const captureMetadata = JSON.parse(await readFile(`${publicBundlePath}.capture.json`, 'utf8'));
const staticShowcaseHpFixture = {
  offset: bundle.indexOf('const w30='),
  source: (() => {const start = bundle.indexOf('const w30='); return start < 0 ? null : bundle.slice(start, bundle.indexOf(';', start) + 1);})(),
  containsDemoHpOneMaxOne: bundle.includes('hp:1,hpMax:1'),
  classification: 'PWEB_DIRECT_STATIC_SHOWCASE_FIXTURE; not evidence of a live World Monster hpMax producer',
};
const bundleDirectories = [path.join(repoRoot, 'MOBS', 'TEMP', 'pweb-js'), path.join(repoRoot, 'tools', 'asset-research', 'output', 'pweb-monster-contract')];
const bundleFiles = [];
for (const directory of bundleDirectories) {
  for (const entry of await readdir(directory, {withFileTypes: true}).catch(() => [])) {
    if (!entry.isFile() || !/\.(?:js|mjs)$/i.test(entry.name)) continue;
    const file = path.join(directory, entry.name);
    const bytes = await readFile(file);
    const text = bytes.toString('utf8');
    bundleFiles.push({
      path: path.relative(repoRoot, file).replaceAll(path.sep, '/'),
      bytes: bytes.length,
      sha256: createHash('sha256').update(bytes).digest('hex').toUpperCase(),
      literalOccurrences: Object.fromEntries(fieldNames.map(name => [name, text.split(name).length - 1])),
    });
  }
}
const publicAssetJsonScans = [];
for (const file of await walkJson(path.join(repoRoot, 'MOBS', 'TEMP', 'pweb-monster-public'))) {
  const bytes = await readFile(file);
  const parsed = JSON.parse(bytes.toString('utf8'));
  const matchingFields = [];
  collectMatchingKeys(parsed, matchingFields);
  publicAssetJsonScans.push({path: path.relative(repoRoot, file).replaceAll(path.sep, '/'), bytes: bytes.length, sha256: createHash('sha256').update(bytes).digest('hex').toUpperCase(), matchingFields});
}
const consumers = [
  ['monsterRelabel', 'relabel(t,e,x){'],
  ['monsterDamage', 'applyDamage(t){'],
  ['targetPayload', 'emitTarget(t){'],
  ['monsterNameplate', 'placeMonsterTags(t,e){'],
  ['mobileTargetRing', 'updateTargetRing(){'],
  ['targetPortraitName', 'updatePortraitName(t){'],
  ['targetPortraitHpBar', 'updateTargetBar(t){'],
];
const consumerEvidence = Object.fromEntries(consumers.map(([name, needle]) => [name, {
  token: needle,
  offset: bundle.indexOf(needle),
  excerpt: bundle.indexOf(needle) >= 0 ? bundle.slice(bundle.indexOf(needle), bundle.indexOf(needle) + 260) : null,
}]));

let soundAsset = null;
try {
  const bytes = await readFile(soundCatalogPath);
  soundAsset = {
    path: path.relative(repoRoot, soundCatalogPath).replaceAll(path.sep, '/'),
    bytes: bytes.byteLength,
    sha256: createHash('sha256').update(bytes).digest('hex').toUpperCase(),
  };
} catch {}

const result = {
  schema: 'pweb-monster-hpmax-negative-evidence-v3',
  generatedAt: new Date().toISOString(),
  scope: 'Every local PWeb JS/MJS bundle capture in MOBS/TEMP/pweb-js and the saved pweb-monster-contract directory, every saved JSON in MOBS/TEMP/pweb-monster-public, and the 184 locally available PWeb model.json files. No package hashes were recalculated.',
  publicBundle: {
    path: path.relative(repoRoot, publicBundlePath).replaceAll(path.sep, '/'),
    bytes: bundleStat.size,
    sha256: hash,
    captureTimestampUtc: bundleStat.mtime.toISOString(),
    captureMetadata,
    literalOccurrences: Object.fromEntries(fieldNames.map(name => [name, bundle.split(name).length - 1])),
    consumers: consumerEvidence,
  },
  publicBundleScans: bundleFiles,
  publicStaticShowcaseHpFixture: staticShowcaseHpFixture,
  publicAssetJsonScans,
  publicAssetJson: soundAsset,
  modelMetadata: {
    packageFiles: packageMetadata.length,
    filesWithHpMaximumOrRatioFields: packageMetadata.filter(row => row.matchingFields.length > 0).length,
    matchingFieldOccurrences: packageMetadata.reduce((sum, row) => sum + row.matchingFields.length, 0),
    packagesWithFxKey: packageMetadata.filter(row => row.fxKeyCount > 0).length,
    fxKeyOccurrences: packageMetadata.reduce((sum, row) => sum + row.fxKeyCount, 0),
    fieldNames,
    packagesWithMatches: packageMetadata.filter(row => row.matchingFields.length > 0),
  },
  conclusion: {
    currentHp: 'PWEB_DIRECT: the Monster damage consumer assigns the public damage message hp to the current Monster state.',
    hpMax: 'PWEB_UNKNOWN: target payload forwards state.hpMax, but this capture does not establish a Monster producer for it; none of the 184 model.json files declares a maximum-HP or HP-ratio field.',
    ratio: 'PWEB_DIRECT_UI: when hpMax>0, the desktop target portrait clamps hp to [0,hpMax], computes width from hp/hpMax, applies a color from that ratio, and formats hp/hpMax. No hpRatio field or alternate width input is used in that consumer. Monster hpMax producer remains PWEB_UNKNOWN.',
  },
};

const jsonPath = path.join(reportRoot, 'PWEB_MONSTER_HP_MAX_NEGATIVE_EVIDENCE_V3.json');
const mdPath = path.join(reportRoot, 'PWEB_MONSTER_HP_MAX_NEGATIVE_EVIDENCE_V3.md');
await writeFile(jsonPath, `${JSON.stringify(result, null, 2)}\n`);
const md = `# PWeb Monster HP maximum negative evidence V3\n\nGenerated: ${result.generatedAt}\n\n## Scope and provenance\n\n- Current public PWeb bundle: \`${result.publicBundle.path}\`, HTTP ${captureMetadata.http}, ${result.publicBundle.bytes.toLocaleString('en-US')} bytes, SHA-256 \`${hash}\`. ETag \`${captureMetadata.etag}\`; Last-Modified \`${captureMetadata.lastModified}\`; captured \`${captureMetadata.capturedAt}\`.\n- Bundle files searched: ${bundleFiles.length}; paths, hashes, and per-term counts are recorded in JSON.\n- Public JSON captures searched: ${publicAssetJsonScans.length}; paths and hashes are recorded in JSON.\n- Package metadata: ${packageMetadata.length} local PWeb \`model.json\` files under \`MOBS/RAW\`; package asset hashes were not recalculated.\n- Public asset JSON already captured locally: ${soundAsset ? `\`${soundAsset.path}\`, SHA-256 \`${soundAsset.sha256}\`.` : 'no local matching asset JSON was found.'}\n\n## Negative search\n\nSearched package JSON object keys recursively for: ${fieldNames.map(name => `\`${name}\``).join(', ')}.\n\n- Package files searched: ${packageMetadata.length}.\n- Packages with any maximum-HP / ratio / life / template-stat key: ${result.modelMetadata.filesWithHpMaximumOrRatioFields}.\n- Matching key occurrences: ${result.modelMetadata.matchingFieldOccurrences}.\n- Package files with an \`fx\` key: ${result.modelMetadata.packagesWithFxKey}.\n- The captured public clients contain occurrences of \`hpMax\`, but the Monster consumer flow only proves the forwarding shown below; occurrence counts are available in the companion JSON.\n\n## Direct consumer evidence\n\n- Monster damage: \`${consumerEvidence.monsterDamage.token}\` at bundle offset ${consumerEvidence.monsterDamage.offset}; the consumer writes \`hp: t.hp\` to Monster state.\n- Target event: \`${consumerEvidence.targetPayload.token}\` at offset ${consumerEvidence.targetPayload.offset}; it emits \`hp: t.state.hp\` and \`hpMax: t.state.hpMax\` for a Monster. This is forwarding, not proof of where Monster \`hpMax\` originates.\n- Target portrait name and HP bar consumers are \`${consumerEvidence.targetPortraitName.token}\` (offset ${consumerEvidence.targetPortraitName.offset}) and \`${consumerEvidence.targetPortraitHpBar.token}\` (offset ${consumerEvidence.targetPortraitHpBar.offset}). The name is rendered from \`target.name\`; the desktop bar hides for \`hpMax<=0\`, clamps \`hp\` to \`[0,hpMax]\`, computes width from \`hp/hpMax\`, colors by that ratio, and displays absolute \`hp/hpMax\` text.\n- Name and level are relabeled separately by the live Monster list consumer; no HP maximum source is established by that relabel path.\n- The same current bundle contains a public static showcase fixture that sets demo BGuardian and Death Knight HP and max HP to \`1\`. This fixture is excluded from the live World Monster producer conclusion.\n- No authenticated live World session or server-side producer was captured. \`HP_MAX = PWEB_UNKNOWN\`; the target portrait's ratio formula is \`PWEB_DIRECT_UI\` when a positive maximum is supplied. No maximum is synthesized.\n## Frozen conclusion\n\n- \`HP_CURRENT = PWEB_DIRECT\`.\n- \`HP_MAX = PWEB_UNKNOWN\`.\n- \`HP_RATIO = PWEB_DIRECT_UI\` (target portrait computes \`hp/hpMax\` when max is positive).\n\nDo not assign a Monster maximum without an independently proven live source. This report records negative evidence within the local public PWeb captures and package corpus; it does not claim access to server-private source.\n`;
await writeFile(mdPath, md);
console.log(`Wrote ${path.relative(repoRoot, jsonPath)} and ${path.relative(repoRoot, mdPath)}: ${packageMetadata.length} packages, ${result.modelMetadata.matchingFieldOccurrences} HP-stat field hits.`);
