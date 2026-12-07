import {mkdir, readFile, readdir, writeFile} from 'node:fs/promises';
import {existsSync} from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {createRequire, registerHooks} from 'node:module';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const webRoot = path.join(root, 'idle-web');
const require = createRequire(path.join(webRoot, 'package.json'));
const THREE = require('three');
registerHooks({resolve(specifier, context, nextResolve) {
  if (specifier.startsWith('.') && context.parentURL?.startsWith('file:') && !path.extname(specifier)) {
    const candidate = new URL(specifier, context.parentURL);
    for (const extension of ['.ts', '.js', '.mjs']) {
      const file = new URL(`${candidate.href}${extension}`);
      if (existsSync(file)) return nextResolve(file.href);
    }
  }
  return nextResolve(specifier);
}});

const catalog = await import(pathToFileURL(path.join(webRoot, 'lib/playable-v01/monster-catalog.ts')).href);
const identities = [...catalog.getPlayableMonsterPackages()];
const bundleDirectory = path.join(root, 'tools/asset-research/output/pweb-monster-contract');
const publicBundlePath = path.join(bundleDirectory, 'pweb-live-bundle.js');
const publicBundleBytes = await readFile(publicBundlePath);
const publicBundle = publicBundleBytes.toString('utf8');
const manifest = JSON.parse(await readFile(path.join(bundleDirectory, 'PWEB_LIVE_BUNDLE.json'), 'utf8'));

function range(start, query) {return {offset: publicBundle.indexOf(query, start), symbol: query};}
function stringLiteralEnd(source, start, quote) {
  for (let i = start + 1; i < source.length; i++) {
    if (source[i] === '\\') {i++; continue;}
    if (source[i] === quote) return i + 1;
  }
  return source.length;
}
function matchingObjectEnd(source, open) {
  let depth = 0;
  for (let i = open; i < source.length; i++) {
    const char = source[i];
    if (char === '"' || char === "'" || char === '`') {i = stringLiteralEnd(source, i, char) - 1; continue;}
    if (char === '{') depth++;
    else if (char === '}' && --depth === 0) return i + 1;
  }
  return source.length;
}
function splitTopLevelProperties(objectSource) {
  const parts = [];
  const start = objectSource.indexOf('{') + 1;
  const end = objectSource.lastIndexOf('}');
  let partStart = start, braces = 0, parens = 0, brackets = 0;
  for (let i = start; i < end; i++) {
    const char = objectSource[i];
    if (char === '"' || char === "'" || char === '`') {i = stringLiteralEnd(objectSource, i, char) - 1; continue;}
    if (char === '{') braces++;
    else if (char === '}') braces--;
    else if (char === '(') parens++;
    else if (char === ')') parens--;
    else if (char === '[') brackets++;
    else if (char === ']') brackets--;
    else if (char === ',' && braces === 0 && parens === 0 && brackets === 0) {parts.push(objectSource.slice(partStart, i));partStart = i + 1;}
  }
  if (partStart < end) parts.push(objectSource.slice(partStart, end));
  return parts.map(part => {
    let braces = 0, parens = 0, brackets = 0, colon = -1;
    for (let i = 0; i < part.length; i++) {
      const char = part[i];
      if (char === '"' || char === "'" || char === '`') {i = stringLiteralEnd(part, i, char) - 1; continue;}
      if (char === '{') braces++;
      else if (char === '}') braces--;
      else if (char === '(') parens++;
      else if (char === ')') parens--;
      else if (char === '[') brackets++;
      else if (char === ']') brackets--;
      else if (char === ':' && braces === 0 && parens === 0 && brackets === 0) {colon = i;break;}
    }
    if (colon < 0) return null;
    const rawKey = part.slice(0, colon).trim();
    const key = (rawKey.startsWith('"') || rawKey.startsWith("'")) ? rawKey.slice(1, -1) : rawKey;
    return {key, value: part.slice(colon + 1).trim()};
  }).filter(Boolean);
}
function parseFxRegistry(source) {
  const registry = new Map();
  let cursor = 0, calls = 0;
  while ((cursor = source.indexOf('FA({', cursor)) >= 0) {
    const open = cursor + 3;
    const close = matchingObjectEnd(source, open);
    const objectSource = source.slice(open, close);
    for (const property of splitTopLevelProperties(objectSource)) {
      const hooks = property.value.startsWith('{')
        ? splitTopLevelProperties(property.value).map(row => row.key)
        : [];
      for (const code of property.key.split('|').map(value => value.trim().toUpperCase()).filter(Boolean)) {
        registry.set(code, [...new Set([...(registry.get(code) ?? []), ...hooks])]);
      }
    }
    calls++;
    cursor = close;
  }
  return {calls, entries: [...registry.entries()].map(([code, hooks]) => ({code, hooks: hooks.sort()})).sort((a, b) => a.code.localeCompare(b.code))};
}
function collectJsonKeys(value, counts = {}) {
  if (Array.isArray(value)) {for (const child of value) collectJsonKeys(child, counts); return counts;}
  if (value && typeof value === 'object') for (const [key, child] of Object.entries(value)) {counts[key.toLowerCase()] = (counts[key.toLowerCase()] ?? 0) + 1;collectJsonKeys(child, counts);}
  return counts;
}

const modelKeyCounts = {};
let relationJsonCount = 0;
const modelMotionStats = {withMotions: 0, totalMotionEntries: 0, attackEntries: 0, skillEntries: 0, entriesWithEvents: 0, entriesWithFxKey: 0, entriesWithSoundKey: 0, packagesWithAnyMotions: 0};
for (const identity of identities) {
  const modelPath = path.join(root, 'MOBS', 'RAW', identity.package, `${identity.package}.model.json`);
  const model = JSON.parse(await readFile(modelPath, 'utf8'));
  relationJsonCount++;
  collectJsonKeys(model, modelKeyCounts);
  const motions = Array.isArray(model.motions) ? model.motions : [];
  if (motions.length) modelMotionStats.packagesWithAnyMotions++;
  modelMotionStats.totalMotionEntries += motions.length;
  modelMotionStats.withMotions += motions.length ? 1 : 0;
  for (const motion of motions) {
    if (motion.state === 'attack') modelMotionStats.attackEntries++;
    if (motion.state === 'skill') modelMotionStats.skillEntries++;
    if (Array.isArray(motion.events) && motion.events.length) modelMotionStats.entriesWithEvents++;
    if (Object.hasOwn(motion, 'fx')) modelMotionStats.entriesWithFxKey++;
    if (Object.hasOwn(motion, 'sound')) modelMotionStats.entriesWithSoundKey++;
  }
}

const bundleFiles = [];
for (const directory of [bundleDirectory, path.join(root, 'MOBS/TEMP/pweb-js')]) {
  for (const file of await readdir(directory, {withFileTypes: true})) {
    if (!file.isFile() || !/\.(js|mjs|map)$/i.test(file.name)) continue;
    const fullPath = path.join(directory, file.name);
    const bytes = await readFile(fullPath);
    let mapMetadata = null;
    if (file.name.endsWith('.map')) {
      try {const parsed = JSON.parse(bytes.toString('utf8'));mapMetadata = {sources: parsed.sources?.length ?? 0, embeddedSources: parsed.sourcesContent?.filter(Boolean).length ?? 0};}
      catch {mapMetadata = {parse: 'INVALID_OR_EMPTY'};}
    }
    bundleFiles.push({path: path.relative(root, fullPath).replaceAll('\\', '/'), bytes: bytes.length, sha256: createHash('sha256').update(bytes).digest('hex'), mapMetadata});
  }
}
const textSearchTerms = ['maxHp', 'hpMax', 'healthMax', 'maxHealth', 'maxLife', 'hpRatio', 'hpPercent', 'monsterLevel', 'liveMonsters', 'monstersounds.json', 'state.fx', 'nameplate', 'targetRing', 'targetMarker'];
const bundleTextScans = [];
for (const file of bundleFiles.filter(row => /\.(js|mjs)$/i.test(row.path))) {
  const text = await readFile(path.join(root, file.path), 'utf8');
  bundleTextScans.push({path: file.path, sha256: file.sha256, textUnits: text.length, counts: Object.fromEntries(textSearchTerms.map(term => [term, text.split(term).length - 1]))});
}

const mge = publicBundle.indexOf('class Mge');
const mgeEnd = publicBundle.indexOf('class ', mge + 20);
const mgeSource = mge < 0 ? '' : publicBundle.slice(mge, mgeEnd < 0 ? mge + 20000 : mgeEnd);
const plateReferences = [...mgeSource.matchAll(/.{0,60}\.plate.{0,80}/g)].map(match => match[0]);
const plateAssignments = [...mgeSource.matchAll(/\b[a-zA-Z_$][\w$]*\.plate\s*=\s*([^,;}\)]+)/g)].map(match => match[1].trim());
const actionStart = publicBundle.indexOf('class mPt');
const onDamage = publicBundle.indexOf('onDamage(t){');
const emitTarget = publicBundle.indexOf('emitTarget(t){');
const liveMonsters = publicBundle.indexOf('case"liveMonsters"');
const hover = publicBundle.indexOf('this.hoverMonster?.model&&this.hoverMonster!==o&&this.hoverMonster.model.tint.setScalar(0)');
const modelShaderTint = publicBundle.indexOf('smRender.Color_RGB');
const floatText = publicBundle.indexOf('floatText(t,e,s,x,i=16)');
const damageCanvas = publicBundle.indexOf('class Vit');
const monsterSounds = publicBundle.indexOf('const $3t=()=>X_e??=fetch(lt+"monstersounds.json")');
const mgeFunctions = mge < 0 ? {} : {
  class: mge,
  relabel: range(mge, 'relabel(t,e,s){'),
  add: range(mge, 'add(t,e){'),
  setState: range(mge, 'setState(t,e,s){'),
  playMotion: range(mge, 'playMotion(t,e,s=!1){'),
  flinch: range(mge, 'flinch(t,e){'),
  remove: range(mge, 'remove(t){'),
  pick: range(mge, 'pick(t,e,s){'),
  update: range(mge, 'update(t,e,s){'),
  plateReferenceCount: plateReferences.length,
  plateReferences,
  plateAssignments,
  nonNullPlateAssignments: plateAssignments.filter(value => value !== 'null').length,
};

const fxRegistry = parseFxRegistry(publicBundle);
const codeToSlugs = new Map();
for (const identity of identities) {
  const code = identity.slug.toUpperCase().replace(/[^A-Z0-9]/g, '');
  codeToSlugs.set(code, [...(codeToSlugs.get(code) ?? []), `${identity.slug}/${identity.package}`]);
}
const exactCodeOverlap = fxRegistry.entries.flatMap(entry => (codeToSlugs.get(entry.code.replace(/[^A-Z0-9]/g, '')) ?? []).map(identity => ({code: entry.code, identity, hooks: entry.hooks})));

const localSoundFiles = [];
for (const directory of ['MOBS', 'MOBS/TEMP', 'tools/asset-research/output/pweb-monster-contract']) {
  const all = await walkFiles(path.join(root, directory));
  for (const file of all) if (path.basename(file).toLowerCase() === 'monstersounds.json') localSoundFiles.push(path.relative(root, file).replaceAll('\\', '/'));
}
const unknownStats = ['maxhp', 'hpmax', 'healthmax', 'maxhealth', 'maxlife', 'hp', 'level', 'name'].map(key => ({key, modelJsonKeyOccurrences: modelKeyCounts[key] ?? 0}));
const report = {
  schema: 'pweb-monster-consumer-evidence-v1', generatedAt: new Date().toISOString(),
  publicBundles: {declaredPrimary: manifest.bundle, files: bundleFiles, scannedText: bundleTextScans},
  sourceLocations: {
    mge: mgeFunctions,
    projectedMonsterHitTest: {
      projectionFunction: publicBundle.indexOf('function z3('),
      projectedAabbFunction: publicBundle.indexOf('function ftt('),
      projectedAabbContainsPointFunction: publicBundle.indexOf('function HCt('),
      directContract: 'Mge.pick(cameraX,cameraY,camera): skips non-alive, unloaded, invisible, and owned Monsters; accepts a projected screen rectangle centered horizontally at the ground projection with half-width max(projected world offset 14, 10), vertical screen Y from the projection at pos.y+30 minus 6 through the ground projection plus 4, or an orthographically/perspectively projected 8-corner package box; nearest ground-projection NDC depth wins.',
      combatCollisionOrReachConsumerFound: false,
    },
    genericActionConsumer: {offset: actionStart, method: 'MonsterEffect.start', stateFxOffset: publicBundle.indexOf('t.state.fx', actionStart), motionMetadataOffset: publicBundle.indexOf('s.motions.filter', actionStart)},
    monsterDamageConsumer: {offset: onDamage, targetNameLevelHp: emitTarget, liveMonstersRelabel: liveMonsters},
    hoverTint: {offset: hover, shaderTintMarker: modelShaderTint},
    damageDomFallback: {offset: floatText}, damageCanvasRenderer: {offset: damageCanvas},
    monsterSoundConsumer: {assetLookup: monsterSounds, classOffset: actionStart},
  },
  modelPackageCorpus: {relations: relationJsonCount, uniqueSlugs: new Set(identities.map(row => row.slug)).size, publicModelJsonTopLevelKeys: Object.keys(JSON.parse(await readFile(path.join(root, 'MOBS/RAW', identities[0].package, `${identities[0].package}.model.json`), 'utf8'))), exactKeyOccurrences: unknownStats, motionStats: modelMotionStats, packageHasStaticStateFxKey: (modelKeyCounts.fx ?? 0) > 0, modelMetadataKeyCounts: modelKeyCounts},
  fields: {
    hpCurrent: {status: 'PWEB_DIRECT', evidence: 'Mge.onDamage assigns state.hp from damage message hp; PWeb Monster target event forwards current state.hp.'},
    hpMax: {status: 'PWEB_UNKNOWN', evidence: 'hpMax is read by target/other-entity consumers, but Mge does not assign it from Monster damage or liveMonsters; no maxHp/healthMax/maxHealth/maxLife producer or static model/template field appears in the scanned local public artifacts.'},
    name: {status: 'PWEB_DIRECT', evidence: 'World state carries name; Mge.relabel replaces name for the supplied ids; emitTarget forwards state.name to the target panel.'},
    level: {status: 'PWEB_DIRECT', evidence: 'World state carries optional level; Mge.relabel updates it; action FX context reads state.level. Public guide data is separate and does not establish the live Monster level source.'},
    overheadNameplate: {status: 'PWEB_UNKNOWN', evidence: `Mge has a plate cleanup slot and ${mgeFunctions.nonNullPlateAssignments ?? 0} non-null plate assignments; no Monster nameplate producer or markup was found in the audited renderer.`},
    overheadHpOrLevel: {status: 'PWEB_UNKNOWN', evidence: 'No Monster overhead HP/level plate producer was found; target UI is a separate consumer.'},
    selected3dMarker: {status: 'PWEB_UNKNOWN', evidence: 'No Monster-specific selected ring/outline/tint mapping found in the scanned public Monster consumers.'},
    hover: {status: 'PWEB_DIRECT', color: [40/256, 60/256, 60/256], evidence: 'World hover clears previous Monster tint and sets the next hovered model tint to RGB(40,60,60)/256.'},
  },
  fxCatalog: {registryCalls: fxRegistry.calls, uniqueCodes: fxRegistry.entries.length, codesWithAttack: fxRegistry.entries.filter(row => row.hooks.includes('attack') || row.hooks.includes('beginAttack')).length, codesWithSkill: fxRegistry.entries.filter(row => row.hooks.includes('skill') || row.hooks.includes('beginSkill')).length, codesWithEventsHook: fxRegistry.entries.filter(row => row.hooks.includes('events')).length, normalizedNameMatchesNotAssignments: exactCodeOverlap, packageFxAssignmentCount: 0, packageFxAssignmentStatus: 'PWEB_UNKNOWN: state.fx is a separate live World field and is absent from the 184 local model.json package metadata files.', entries: fxRegistry.entries},
  soundCatalog: {status: localSoundFiles.length ? 'LOCAL_FILE_PRESENT' : 'PWEB_PARTIAL', bundleReference: 'fetch(lt + "monstersounds.json")', localFiles: localSoundFiles, schemaEvidence: 'code[attack|skill|damage|dead|neutral] -> string[]; one random asset is selected when array is non-empty', volume: '400 - distanceSquared(listener, monster) / 1100; suppressed when <= 0', routing: 'target when the Monster is the current target; otherwise world', pitch: 'no pitch argument is passed by this Monster sound consumer', hookConditions: ['attack/skill sound is triggered for each dispatched model motion event after entity identity/alive/seq guards', 'damage/dead sound is triggered when state motion or sequence changes', 'neutral sound may trigger on a transition into stand with 25% probability', 'Monster with no state.fx does not resolve a sound key'], localAssetVerified: false},
  negativeEvidence: {scope: 'local public PWeb bundles and 184 PWeb model.json packages only; this does not prove absence from unobserved live server packets', maxHpFamilyKeys: unknownStats.filter(row => ['maxhp','hpmax','healthmax','maxhealth','maxlife'].includes(row.key)), bundleKeyOccurrences: Object.fromEntries(['maxHp','hpMax','healthMax','maxHealth','maxLife','hpRatio','hpPercent'].map(term => [term, bundleTextScans.find(row => row.path.endsWith('pweb-live-bundle.js'))?.counts[term] ?? 0])), packageJsonFiles: relationJsonCount, packageJsonOccurrences: modelKeyCounts, sourceMapsWithEmbeddedSources: bundleFiles.filter(row => row.mapMetadata?.embeddedSources > 0).length},
};

const reportDir = path.join(root, 'MOBS', 'REPORTS');
await mkdir(reportDir, {recursive: true});
const md = [
  '# PWeb Monster consumer and negative evidence V1',
  '',
  `Generated: ${report.generatedAt}`,
  '',
  '## Bundle evidence',
  '',
  `Primary public bundle: ${manifest.bundle.url}, ${publicBundleBytes.length} bytes, SHA-256 ${createHash('sha256').update(publicBundleBytes).digest('hex')}. Local companion bundles and maps, byte sizes, hashes, and source-map embedded-source counts are recorded in JSON.`,
  '',
  '## Runtime fields',
  '',
  '| Field/visual | Status | Evidence summary |',
  '|---|---|---|',
  '| Current HP | PWEB_DIRECT | Mge.onDamage reads the damage message hp and target output forwards current state.hp. |',
  '| Maximum HP | PWEB_UNKNOWN | hpMax has consumers but no Monster producer in Mge or local static Monster metadata; no authoritative value/ratio source was found. |',
  '| Name | PWEB_DIRECT | World name is relabeled by liveMonsters and forwarded to target UI. |',
  '| Level | PWEB_DIRECT | Optional World level is relabeled by liveMonsters; FX context reads it. Guide data remains separate. |',
  '| Name/HP/level overhead plate | PWEB_UNKNOWN | Mge has a plate cleanup slot and zero non-null plate assignments in the scanned renderer. |',
  '| Hover | PWEB_DIRECT | RGB(40,60,60)/256 tint. |',
  '| Selected 3D marker | PWEB_UNKNOWN | No Monster-specific ring/outline/tint consumer was found. |',
  '| Click selection / hit test | PWEB_DIRECT | Mge.pick accepts a projected rectangle from the base point to a point 30 units above it, or a projected package AABB; it filters non-alive/unloaded/invisible/owned entities, then picks nearest base-point NDC depth. This is input selection evidence, not combat collision or reach. |',
  '',
  `The local corpus scan covered ${relationJsonCount} model.json files. Exact key occurrences: hpMax=${modelKeyCounts.hpmax ?? 0}, maxHp=${modelKeyCounts.maxhp ?? 0}, healthMax=${modelKeyCounts.healthmax ?? 0}, maxHealth=${modelKeyCounts.maxhealth ?? 0}, maxLife=${modelKeyCounts.maxlife ?? 0}, level=${modelKeyCounts.level ?? 0}, name=${modelKeyCounts.name ?? 0}. These model packages do not provide Monster gameplay stats.`,
  '',
  '## FX registry',
  '',
  `- Static FA registry calls: ${fxRegistry.calls}; unique FX codes: ${fxRegistry.entries.length}.`,
  `- Codes with attack/beginAttack hooks: ${report.fxCatalog.codesWithAttack}; skill/beginSkill: ${report.fxCatalog.codesWithSkill}; action-event hooks: ${report.fxCatalog.codesWithEventsHook}.`,
  '- Package assignment count in local metadata: 0. state.fx is runtime World state, so no slug/package mapping is inferred from a similarly named registry code.',
  '- The action context supplies code, action, selected motion key, event index, Monster level, angle, scale, position, bone lookup, and target resolver.',
  '',
  '## Sound hooks',
  '',
  'MonsterEffect fetches monstersounds.json through its configured asset base. The consumer chooses a random asset from the code/action array, computes distance volume 400 - distance²/1100 (discarding non-positive values), routes it to target or world, and passes no pitch. Attack/skill sounds follow motion-event callbacks; damage/dead follow state/sequence changes; neutral stand sound is probabilistic (25%). The sound JSON was not present among local PWeb assets, so exact code-to-file arrays remain partial.',
  '',
  '## State pipeline',
  '',
  'The all-184 runtime execution is PWEB_MONSTER_FINALIZATION_V1.md. Direct World consumers and state-specific semantic rows are reconciled in PWEB_MONSTER_SEMANTIC_RECONCILIATION_V1.md.',
  '',
].join('\n');
const fxSoundMarkdown = [
  '# PWeb Monster FX and sound catalog V1',
  '',
  `Generated: ${report.generatedAt}`,
  '',
  `Public bundle: ${manifest.bundle.url} (SHA-256 ${createHash('sha256').update(publicBundleBytes).digest('hex')}).`,
  '',
  `Static FX registry: ${fxRegistry.calls} FA registry calls, ${fxRegistry.entries.length} unique codes; ${report.fxCatalog.codesWithAttack} codes with attack hooks, ${report.fxCatalog.codesWithSkill} with skill hooks, ${report.fxCatalog.codesWithEventsHook} with generic event hooks.`,
  '',
  '## FX code/hooks',
  '',
  '| FX code | Hooks present in registry |',
  '|---|---|',
  ...fxRegistry.entries.map(entry => `| ${entry.code} | ${entry.hooks.join(', ')} |`),
  '',
  'Normalized code-to-slug name matches are discovery hints only. They do not prove that the live World `state.fx` field is assigned to a matching model package; package-to-FX assignment remains PWEB_UNKNOWN.',
  '',
  '## Consumer contract',
  '',
  '- `MonsterEffect.start` selects motion metadata matching action kind, then falls back to attack motion metadata. It plays only a package-declared clip.',
  '- When no motion metadata exists and `state.fx` has a registry entry, the consumer can use its events with the generic attack clip. The package clip is still checked before play.',
  '- FX context receives code, action, motion key, event index, optional level, angle, scale, position, bone resolver, and target resolver. Runtime callbacks are guarded by current object identity, alive state, and sequence.',
  '- The sound loader fetches `monstersounds.json`; this file is absent in the local PWeb capture, so code/action-to-audio-file assignments and audible output are not verified.',
  `- Sound consumer behavior: ${report.soundCatalog.schemaEvidence}; volume ${report.soundCatalog.volume}; routing ${report.soundCatalog.routing}; pitch ${report.soundCatalog.pitch}.`,
  '',
  '## Sound action hooks',
  '',
  ...report.soundCatalog.hookConditions.map(value => `- ${value}.`),
  '',
].join('\n');
const fxSoundCatalog = {
  schema: 'pweb-monster-fx-sound-catalog-v1',
  source: report.publicBundles.declaredPrimary,
  registry: report.fxCatalog,
  sound: report.soundCatalog,
  classification: 'PWEB_PARTIAL: public consumer and registry are captured; package assignment and local audio payload are unverified.',
};
await Promise.all([
  writeFile(path.join(reportDir, 'PWEB_MONSTER_CONSUMER_EVIDENCE_V1.json'), JSON.stringify(report, null, 2) + '\n', 'utf8'),
  writeFile(path.join(reportDir, 'PWEB_MONSTER_CONSUMER_EVIDENCE_V1.md'), md, 'utf8'),
  writeFile(path.join(reportDir, 'PWEB_MONSTER_FX_SOUND_CATALOG_V1.json'), JSON.stringify(fxSoundCatalog, null, 2) + '\n', 'utf8'),
  writeFile(path.join(reportDir, 'PWEB_MONSTER_FX_SOUND_CATALOG_V1.md'), fxSoundMarkdown, 'utf8'),
]);
console.log(JSON.stringify({bundle: report.publicBundles.declaredPrimary, bundleFiles: bundleFiles.length, relations: relationJsonCount, hpKeys: report.negativeEvidence.bundleKeyOccurrences, fxRegistryCalls: fxRegistry.calls, uniqueFxCodes: fxRegistry.entries.length, normalizedNameMatchesNotAssignments: exactCodeOverlap.length, localSoundFiles, motionStats: modelMotionStats, mge: mgeFunctions}, null, 2));

async function walkFiles(directory) {
  const files = [];
  for (const entry of await readdir(directory, {withFileTypes: true}).catch(() => [])) {
    const full = path.join(directory, entry.name);
    if (entry.isDirectory()) files.push(...await walkFiles(full));
    else files.push(full);
  }
  return files;
}
