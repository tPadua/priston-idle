import {createHash} from 'node:crypto';
import {mkdir, readFile, writeFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const output = path.join(root, 'MOBS', 'REPORTS');
const sources = [
  {
    bundle: 'pweb-live-bundle.js',
    localPath: 'tools/asset-research/output/pweb-monster-contract/pweb-live-bundle.js',
    metaPath: 'tools/asset-research/output/pweb-monster-contract/PWEB_LIVE_BUNDLE.json',
  },
  {
    bundle: 'index-DDYWfAAO.js',
    localPath: 'tools/asset-research/output/pweb-monster-full-catalog/discovery-sources/index-DDYWfAAO.js',
    metaPath: 'tools/asset-research/output/pweb-monster-full-catalog/PWEB_MONSTER_DISCOVERY.json',
  },
];
const rows = [];
const evidenceFor = bundle => [
  {
    function: 'PackedModel.hasClip / play / advance / update', state: 'technical clip execution', package: 'model.json package clips',
    classification: 'RUNTIME_CONTRACT', finding: 'PWeb accepts only a declared loaded clip; play resets source frame to zero; advancement uses delta × speed; looping wraps at (samples - 1) × step and one-shots clamp.',
    locate: 'hasClip(t){const e=this.data.json.clips[t]',
  },
  {
    function: 'YEt.pickClip / playSkill / play', state: 'stand, walk, run, attack, damage, dead, skill', package: 'shared character/skeleton wrapper; no Monster identity in this call path',
    classification: 'GENERIC_NOT_MONSTER_DIRECT', finding: 'The shared wrapper selects motions by model.json state and can invoke generic state names. The observed uses in this class are not a Monster-specific state-to-clip observation.',
    locate: 'pickClip(t,e){const s=this.skeleton',
  },
  {
    function: 'dVe.load', state: 'stand', package: 'bguardian/bguardian; death_knight/death_knight',
    classification: 'DIRECT', finding: 'Monster Duel hard-codes these two package identities, loads both, and calls model.play("stand") for each.',
    locate: 'model:"char/monster/bguardian/bguardian"',
  },
  {
    function: 'dVe.attack', state: 'attack / skill', package: 'bguardian/bguardian; death_knight/death_knight',
    classification: 'DIRECT', finding: 'The duel chooses attack or skill, filters model.json.motions by exact state, selects the referenced clip, and plays it on the acting fixed Monster.',
    locate: 'attack(t,e){const x=t.motions.filter',
  },
  {
    function: 'dVe.attack → event timeout', state: 'damage', package: 'bguardian/bguardian; death_knight/death_knight as the two possible duel targets',
    classification: 'DIRECT', finding: 'Motion event frames schedule visual flashes; a free target with a declared damage clip plays that exact clip and receives its busy duration. This is visual preview logic, not authoritative combat semantics.',
    locate: 'setTimeout(()=>{this.disposed||(e.flash=1',
  },
  {
    function: 'dVe.update', state: 'attack / damage / skill → stand', package: 'bguardian/bguardian; death_knight/death_knight',
    classification: 'DIRECT', finding: 'A positive busy timer is decremented; when it expires, the model plays stand. The timer is assigned to attack/skill actors and to targets that play damage.',
    locate: 'update(t){if(!this.fighters.length)',
  },
  {
    function: 'dVe.update / dVe.attack', state: 'interruption', package: 'bguardian/bguardian; death_knight/death_knight',
    classification: 'DIRECT_GUARD_ONLY', finding: 'The preview does not start another attack while either fighter is busy. A damage event plays damage only if the target busy timer is already zero; otherwise it does not interrupt the target clip. Externally requested stand/attack/damage interruptions are not exercised.',
    locate: 'e.busy<=0&&e.clips.damage',
  },
  {
    function: 'MonsterEffect.start', state: 'runtime event.kind; attack fallback', package: 'host.monster runtime model; exact slug/package unresolved',
    classification: 'DIRECT_CONSUMER_PACKAGE_UNKNOWN', finding: 'A generic Monster runtime consumer filters the supplied model.json motions by exact event.kind, falls back to state="attack", chooses a variant, verifies the selected clip exists, then plays it. The actor model comes from the host at runtime, so this proves consumer behavior but no identified package/state mapping.',
    locate: 'start(t,e,s){let x=s.motions.filter(A=>A.state===e.kind)',
  },
  {
    function: 'dVe.load / dVe.update', state: 'walk / dead', package: 'no Monster package',
    classification: 'UNKNOWN', finding: 'The Monster Duel controller never selects walk or dead. Same-name calls elsewhere belong to the shared character or Player/Fighter paths and do not prove a Monster mapping.',
    locate: 'this.fighters=x.map',
  },
];

for (const source of sources) {
  const [bundleText, metaText] = await Promise.all([
    readFile(path.join(root, source.localPath)), readFile(path.join(root, source.metaPath), 'utf8'),
  ]);
  const text = bundleText.toString('utf8');
  const bundleMeta = JSON.parse(metaText);
  const expected = source.bundle === 'pweb-live-bundle.js'
    ? bundleMeta.bundle
    : bundleMeta.sources.scripts.find(script => script.saved === source.localPath);
  const sha256 = createHash('sha256').update(bundleText).digest('hex');
  const url = expected?.url;
  if (!expected || bundleText.byteLength !== expected.bytes || sha256 !== expected.sha256) throw new Error(`${source.bundle} local bytes/hash differ from recorded public retrieval metadata`);
  for (const record of evidenceFor(source.bundle)) {
    const offset = text.indexOf(record.locate);
    rows.push({bundle: source.bundle, url, sha256, bytes: bundleText.byteLength, function: record.function, state: record.state, package: record.package, classification: record.classification, offset, evidence: record.finding, matched: offset >= 0});
  }
}
if (rows.some(row => !row.matched)) throw new Error('PWeb state consumer anchor not found: ' + rows.filter(row => !row.matched).map(row => `${row.bundle}: ${row.function} (${row.state})`).join('; '));

const fields = ['bundle', 'url', 'sha256', 'bytes', 'function', 'state', 'package', 'classification', 'offset', 'evidence'];
const csvCell = value => `"${String(value ?? '').replaceAll('"', '""')}"`;
const csv = [fields.join(','), ...rows.map(row => fields.map(field => csvCell(row[field])).join(','))].join('\r\n') + '\r\n';
const build = await readFile(path.join(root, 'tools/asset-research/output/pweb-monster-contract/PWEB_LIVE_BUNDLE.json'), 'utf8').then(JSON.parse);
const directRows = rows.filter(row => row.function === 'dVe.attack' && row.classification === 'DIRECT');
const directPackageIdentities = new Set(directRows.flatMap(row => row.package.split(';').map(value => value.trim()).filter(value => value.includes('/'))));
const md = `# PWeb Monster state consumer index V1\n\nGenerated: ${new Date().toISOString()}\n\nThis index covers both locally recovered public PWeb runtime bundles. Each file hash and byte length is verified against its recorded retrieval metadata. The two bundles are separate published builds with the same observed Monster Duel identities and state behavior; their repeated code does not add new direct package coverage.\n\n| Bundle | Public source | SHA-256 | Bytes |\n|---|---|---|---:|\n${sources.map(source => { const row = rows.find(item => item.bundle === source.bundle); return `| ${row.bundle} | ${row.url} | ${row.sha256} | ${row.bytes} |`; }).join('\n')}\n\n## Consumers\n\n${rows.map(row => `- **${row.bundle} · ${row.function} · ${row.state}** — \`${row.classification}\`; package: ${row.package}; local character offset ${row.offset}. ${row.evidence}`).join('\n')}\n\n## State conclusions\n\n- Direct Monster package/state evidence remains limited to the two fixed Monster Duel models: \`bguardian/bguardian\` and \`death_knight/death_knight\`. The two captures repeat the same duel, so direct mapping counts do not double.\n- A separate generic Monster runtime consumer filters motions by the incoming event kind, falls back to attack, selects a clip variant, checks that the clip is declared, and plays it. Its model identity is supplied dynamically by the host, so it does not add a package-specific direct mapping.\n- Attack and skill are selected from exact \`model.json.motions[].state\` entries. Motion event frame numbers drive preview timers; the preview exposes visual reactions and does not establish authoritative damage.\n- Attack, skill, and damage busy visuals return to stand when their busy timers expire. Skill therefore also returns to stand.\n- During a busy visual, the preview waits before choosing another attack. A damage event only selects the damage clip if the target is idle; damage does not interrupt another busy clip. The bundles do not exercise externally requested interruption priorities, so those remain \`PWEB_UNKNOWN\`.\n- No Monster Duel walk or dead selection was found. Generic clip names and shared character/Player paths remain non-evidence for Monster state mappings.\n\nThe machine-readable per-consumer index is \`PWEB_MONSTER_STATE_CONSUMER_INDEX_V1.csv\`. The original primary bundle metadata remains recorded in \`PWEB_LIVE_BUNDLE.json\` (${build.bundle.url}).\n`;
await mkdir(output, {recursive: true});
await Promise.all([
  writeFile(path.join(output, 'PWEB_MONSTER_STATE_CONSUMER_INDEX_V1.csv'), csv, 'utf8'),
  writeFile(path.join(output, 'PWEB_MONSTER_STATE_CONSUMER_INDEX_V1.md'), md, 'utf8'),
]);
console.log(`Indexed ${rows.length} evidence rows across ${sources.length} public bundles; direct Monster mappings remain ${directPackageIdentities.size} package identities.`);
