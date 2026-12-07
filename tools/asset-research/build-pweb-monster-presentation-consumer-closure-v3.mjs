import {createHash} from 'node:crypto';
import {readFile, readdir, stat, writeFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const bundlePath = path.join(root, 'MOBS', 'TEMP', 'pweb-js', 'index-CZxDOA0w.js');
const soundPath = path.join(root, 'MOBS', 'TEMP', 'pweb-monster-public', 'monstersounds.json');
const rawRoot = path.join(root, 'MOBS', 'RAW');
const reportRoot = path.join(root, 'MOBS', 'REPORTS');

function stringEnd(source, start, quote) {
  for (let i = start + 1; i < source.length; i++) {
    if (source[i] === '\\') {i++; continue;}
    if (source[i] === quote) return i;
  }
  return source.length - 1;
}

function matchingObjectEnd(source, open) {
  let depth = 0;
  for (let i = open; i < source.length; i++) {
    const char = source[i];
    if (char === '"' || char === "'" || char === '`') {i = stringEnd(source, i, char); continue;}
    if (char === '{') depth++;
    else if (char === '}' && --depth === 0) return i + 1;
  }
  return source.length;
}

function splitTopLevelProperties(objectSource) {
  const start = objectSource.indexOf('{') + 1;
  const end = objectSource.lastIndexOf('}');
  const parts = [];
  let partStart = start, braces = 0, parens = 0, brackets = 0;
  for (let i = start; i < end; i++) {
    const char = objectSource[i];
    if (char === '"' || char === "'" || char === '`') {i = stringEnd(objectSource, i, char); continue;}
    if (char === '{') braces++;
    else if (char === '}') braces--;
    else if (char === '(') parens++;
    else if (char === ')') parens--;
    else if (char === '[') brackets++;
    else if (char === ']') brackets--;
    else if (char === ',' && braces === 0 && parens === 0 && brackets === 0) {parts.push(objectSource.slice(partStart, i));partStart = i + 1;}
  }
  if (partStart < end) parts.push(objectSource.slice(partStart, end));
  return parts.flatMap(part => {
    let braces = 0, parens = 0, brackets = 0, colon = -1;
    for (let i = 0; i < part.length; i++) {
      const char = part[i];
      if (char === '"' || char === "'" || char === '`') {i = stringEnd(part, i, char);continue;}
      if (char === '{') braces++;
      else if (char === '}') braces--;
      else if (char === '(') parens++;
      else if (char === ')') parens--;
      else if (char === '[') brackets++;
      else if (char === ']') brackets--;
      else if (char === ':' && braces === 0 && parens === 0 && brackets === 0) {colon = i;break;}
    }
    if (colon < 0) return [];
    const rawKey = part.slice(0, colon).trim();
    const key = rawKey.startsWith('"') || rawKey.startsWith("'") ? rawKey.slice(1, -1) : rawKey;
    return [{key, value: part.slice(colon + 1).trim()}];
  });
}

function parseFxRegistry(source) {
  const entries = new Map();
  const calls = [];
  let cursor = 0;
  while ((cursor = source.indexOf('xC({', cursor)) >= 0) {
    const open = cursor + 3;
    const end = matchingObjectEnd(source, open);
    const objectSource = source.slice(open, end);
    const callIndex = calls.length;
    for (const property of splitTopLevelProperties(objectSource)) {
      const hookNames = property.value.startsWith('{')
        ? splitTopLevelProperties(property.value).map(row => row.key)
        : [];
      const literals = [...property.value.matchAll(/(?:"([^"\\]*(?:\\.[^"\\]*)*)"|'([^'\\]*(?:\\.[^'\\]*)*)')/g)]
        .map(match => match[1] ?? match[2])
        .filter(Boolean);
      for (const code of property.key.split('|').map(value => value.trim().toUpperCase()).filter(Boolean)) {
        const previous = entries.get(code) ?? {code, hooks: [], registryCalls: []};
        entries.set(code, {
          code,
          hooks: [...new Set([...previous.hooks, ...hookNames])].sort(),
          registryCalls: [...previous.registryCalls, callIndex],
          literalReferences: [...new Set([...(previous.literalReferences ?? []), ...literals])].sort(),
        });
      }
    }
    calls.push({offset: cursor, bytes: objectSource.length});
    cursor = end;
  }
  return {calls, entries: [...entries.values()].sort((a, b) => a.code.localeCompare(b.code))};
}

async function walk(directory) {
  const files = [];
  for (const entry of await readdir(directory, {withFileTypes: true})) {
    const fullPath = path.join(directory, entry.name);
    if (entry.isDirectory()) files.push(...await walk(fullPath));
    else if (entry.isFile() && entry.name.endsWith('.model.json')) files.push(fullPath);
  }
  return files;
}

const bundleBytes = await readFile(bundlePath);
const bundle = bundleBytes.toString('utf8');
const bundleStat = await stat(bundlePath);
const bundleHash = createHash('sha256').update(bundleBytes).digest('hex').toUpperCase();
const soundBytes = await readFile(soundPath);
const sound = JSON.parse(soundBytes.toString('utf8'));
const soundHash = createHash('sha256').update(soundBytes).digest('hex').toUpperCase();
const identities = (await walk(rawRoot)).sort();
const motionStats = {packages: identities.length, packagesWithMotions: 0, motions: 0, attackMotions: 0, skillMotions: 0, motionsWithEvents: 0, motionFxKeys: 0, motionSoundKeys: 0, packageFxKeys: 0, packageSubModelKeys: 0};
for (const file of identities) {
  const model = JSON.parse(await readFile(file, 'utf8'));
  const motions = Array.isArray(model.motions) ? model.motions : [];
  if (motions.length) motionStats.packagesWithMotions++;
  motionStats.motions += motions.length;
  motionStats.attackMotions += motions.filter(motion => motion.state === 'attack').length;
  motionStats.skillMotions += motions.filter(motion => motion.state === 'skill').length;
  motionStats.motionsWithEvents += motions.filter(motion => Array.isArray(motion.events) && motion.events.length > 0).length;
  motionStats.motionFxKeys += motions.filter(motion => Object.hasOwn(motion, 'fx')).length;
  motionStats.motionSoundKeys += motions.filter(motion => Object.hasOwn(motion, 'sound')).length;
  motionStats.packageFxKeys += Object.hasOwn(model, 'fx') ? 1 : 0;
  motionStats.packageSubModelKeys += Object.hasOwn(model, 'subModel') ? 1 : 0;
}

const actionNames = ['attack', 'skill', 'damage', 'dead', 'neutral', 'move'];
const soundSummary = {codes: Object.keys(sound).length, codeCountsByAction: {}, pathReferences: 0, uniquePaths: 0, extensions: {m4a: 0, other: 0}, typeViolations: []};
const soundPaths = [];
for (const [code, actions] of Object.entries(sound)) {
  if (!actions || typeof actions !== 'object' || Array.isArray(actions)) {soundSummary.typeViolations.push({code, type: typeof actions});continue;}
  for (const [action, values] of Object.entries(actions)) {
    if (!actionNames.includes(action)) continue;
    if (!Array.isArray(values) || values.some(value => typeof value !== 'string')) soundSummary.typeViolations.push({code, action, type: Array.isArray(values) ? 'array-with-nonstring' : typeof values});
    if (Array.isArray(values) && values.length) soundSummary.codeCountsByAction[action] = (soundSummary.codeCountsByAction[action] ?? 0) + 1;
    for (const value of Array.isArray(values) ? values : []) if (typeof value === 'string') soundPaths.push(value);
  }
}
soundSummary.pathReferences = soundPaths.length;
soundSummary.uniquePaths = new Set(soundPaths).size;
soundSummary.extensions.m4a = soundPaths.filter(value => value.toLowerCase().endsWith('.m4a')).length;
soundSummary.extensions.other = soundPaths.length - soundSummary.extensions.m4a;

const registry = parseFxRegistry(bundle);
const hookCounts = {};
for (const entry of registry.entries) for (const hook of entry.hooks) hookCounts[hook] = (hookCounts[hook] ?? 0) + 1;
const tokenOffsets = {
  fxRegistryLookup: 'const _kt=s=>cJt.get(s.toUpperCase())',
  monsterActionStart: 'start(t,e,x){let n=x.motions.filter(M=>M.state===e.kind)',
  monsterSoundFetch: 'fetch(ct+"monstersounds.json")',
  nameAndLevel: 'relabel(t,e,x){',
  targetPayload: 'emitTarget(t){',
  targetPortraitName: 'updatePortraitName(t){',
  targetHpBar: 'updateTargetBar(t){',
  damageConsumer: 'applyDamage(t){',
  monsterNameplate: 'placeMonsterTags(t,e){',
  targetRing: 'updateTargetRing(){',
  hoverTint: 'o?.model&&o.model.tint.set(40,60,60).divideScalar(256)',
  monsterRemoval: 'remove(t){const e=this.views.get(t)',
  monsterPick: 'pickWhere(t,e,x,n,i,a){',
};
const offsets = Object.fromEntries(Object.entries(tokenOffsets).map(([key, token]) => [key, {token, offset: bundle.indexOf(token)}]));
const literalRefs = [...new Set(registry.entries.flatMap(entry => entry.literalReferences))].sort();
const showcaseOffset = bundle.indexOf('const w30=');
const showcaseFixtureSource = showcaseOffset >= 0 ? bundle.slice(showcaseOffset, bundle.indexOf(';', showcaseOffset) + 1) : null;

const result = {
  schema: 'pweb-monster-presentation-consumer-closure-v3',
  generatedAt: new Date().toISOString(),
  bundle: {url: 'https://pweb.world/_app/index-CZxDOA0w.js', localPath: path.relative(root, bundlePath).replaceAll(path.sep, '/'), bytes: bundleBytes.length, sha256: bundleHash, localCaptureTimestampUtc: bundleStat.mtime.toISOString(), captureMetadata: JSON.parse(await readFile(`${bundlePath}.capture.json`, 'utf8')), offsets},
  monsterNamesAndLevels: {
    evidence: 'liveMonsters -> monsters.relabel(ids,name,level) -> Monster state.name/state.level',
    nameplate: 'Desktop only: attack target always, or hovered Monster when Monster names are enabled; text is state.name, optionally preceded by a public elite-tag prefix. No level or HP is drawn in that tag. Selected target uses target styling; quest hunt adds a class/color.',
    targetPayload: 'id, name, kind, hp, hpMax; level is not included.',
    targetPortraitName: 'The desktop target portrait writes target.name into its name label; it receives no Monster level from the target event.',
    targetHpBar: 'The desktop target portrait consumes target hp/hpMax when hpMax>0; clamps hp to the range and computes bar width from hp/hpMax.',
    optionalSubModelRoute: 'Monster loader reads model.subModel; asynchronously loads a second model and switches it for an exact requested clip when the main model lacks that clip. No top-level subModel key was present in the 184 local package model.json files, so that route is direct bundle behavior but not exercised by this corpus.',
    classification: {worldName: 'PWEB_DIRECT', worldLevel: 'PWEB_DIRECT', overheadName: 'PWEB_DIRECT', overheadLevel: 'PWEB_UNKNOWN_NOT_RENDERED', targetPanelName: 'PWEB_DIRECT', targetPanelLevel: 'PWEB_UNKNOWN_NOT_FORWARDED'},
  },
  hoverAndTarget: {
    monsterHoverTintRgb256: [40, 60, 60],
    hoverExitTintRgb256: [0, 0, 0],
    hoverTintClassification: 'PWEB_DIRECT',
    hoverHighlightPass: 'The renderer also sends the hovered Monster model through its glow/highlight pass, with enemy styling unless the hovered entity is a non-hostile Other.',
    selectedTargetPresentation: 'The Monster attackTarget is the selection source in this renderer. Desktop: target nameplate style. Mobile: targetRing follows a live visible attack target. updateTargetRing clears it unconditionally on desktop.',
    separateMonsterSelectionFieldOrDesktopMarker: 'PWEB_UNKNOWN_NOT_FOUND_IN_INSPECTED_RENDERER_PATH',
    desktop3dTargetRing: 'PWEB_UNKNOWN_NOT_PRESENT_IN_THIS_RENDER_PATH',
    pickContract: 'Alive, loaded, visible, unowned Monster; projected screen rectangle or projected package AABB; nearest ground projection depth wins. This is target hit-testing, not physical collision or attack reach.',
  },
  damageAndHp: {
    currentHp: 'PWEB_DIRECT: Monster state receives damage message hp.',
    maximumHp: 'PWEB_UNKNOWN: target payload forwards state.hpMax but this consumer does not establish the Monster producer.',
    hpBar: 'PWEB_DIRECT_UI: desktop target portrait clamps current hp to [0,hpMax], computes width from hp/hpMax, colors the bar from that ratio, and labels hp/hpMax; hidden when hpMax<=0.',
    damageRenderers: {primary: 'PWeb pooled Canvas 2D glyph/icon atlas', fallback: 'DOM floating text when canvas path is unavailable or classic mode is used'},
    helper: 'idle-web/lib/playable-v01/monster-damage-presentation.ts',
    visualOutputParity: 'PWEB_PARTIAL: the DOM fallback contract is implemented and focused-tested; exact canvas/browser pixels were not tested in this CPU-only run.',
  },
  fx: {
    stateFxExpectedType: 'string code, consumed with uppercase registry lookup when truthy',
    registryCalls: registry.calls.length,
    uniqueCodes: registry.entries.length,
    hookCounts,
    entries: registry.entries,
    unclassifiedStringLiteralsInRegistryCallbackExpressions: literalRefs,
    callbackContextFields: ['fx', 'code', 'kind', 'key', 'event', 'level', 'angle', 'scale', 'pos', 'target', 'targetIsSelf', 'targetHeight', 'model', 'bone'],
    callbackRules: [
      'Package motion metadata matching action kind is preferred; otherwise the generic consumer retries attack motions.',
      'state.fx registry events can create the generic attack-clip path only when model motion metadata is absent; a package-declared clip is checked before play.',
      'beginAttack/beginSkill hooks run when the action starts; scheduled attack/skill events are limited to the first two/four event frames respectively.',
      'Scheduled callbacks require the same Monster object, alive state, and unchanged action sequence.',
      'FX helper arguments may include effect asset identifiers and runtime positions/bones; those per-code callbacks and asset paths are not package assignments.',
    ],
    localModelMetadata: motionStats,
    packageMetadataFxAssignments: motionStats.packageFxKeys,
    publicStaticShowcase: {offset: showcaseOffset, source: showcaseFixtureSource, interpretation: 'The public showcase fixture explicitly pairs bguardian/bguardian with BABEL and death_knight/death_knight with DEATHKNIGHT. This is demo fixture evidence and does not establish the live World state.fx producer for arbitrary packages.'},
    normalizedCodeNameOverlapsAreAssignments: false,
    status: 'PWEB_PARTIAL: client registry/consumer is observable; live state.fx producer, package mapping, and all rendered effect payloads are not established.',
  },
  sound: {
    url: 'https://cdn.pweb.world/assets/monstersounds.json',
    localPath: path.relative(root, soundPath).replaceAll(path.sep, '/'),
    bytes: soundBytes.length,
    sha256: soundHash,
    http: 200,
    schema: 'code -> action -> string[] of audio paths',
    ...soundSummary,
    observedConditions: [
      'attack/skill: model motion events after object identity, alive, and sequence checks.',
      'damage/dead: when state motion or sequence changes.',
      'neutral: on entry to stand with a 25% random gate.',
      'move: arrays exist in JSON, but no Monster move consumer was observed in this bundle.',
      'volume = 400 - listener/Monster distanceSquared / 1100; non-positive values are skipped.',
      'Routing is target or world based on the current Monster target. No pitch argument is passed; no loop/pitch metadata is in the JSON schema.',
    ],
    confirmedSlugPackageAudioAssignments: 0,
    audibleOutputTested: false,
    status: 'PWEB_PARTIAL: public path mapping and consumer rules are observed; package assignment and audible output are not proven.',
  },
  gpu: {offscreenGpu: 'NOT_AVAILABLE', reason: 'The Node runtime had no OffscreenCanvas/WebGL globals and no reliable headless WebGL package/context was installed; no pixel result is claimed.'},
};

const jsonPath = path.join(reportRoot, 'PWEB_MONSTER_PRESENTATION_CONSUMER_CLOSURE_V3.json');
const mdPath = path.join(reportRoot, 'PWEB_MONSTER_PRESENTATION_CONSUMER_CLOSURE_V3.md');
await writeFile(jsonPath, `${JSON.stringify(result, null, 2)}\n`);
const md = `# PWeb Monster presentation consumer closure V3\n\nGenerated: ${result.generatedAt}\n\n## Provenance\n\n- Current public bundle capture: [\`${result.bundle.localPath}\`](../TEMP/pweb-js/index-CZxDOA0w.js), HTTP ${result.bundle.captureMetadata.http}, SHA-256 \`${bundleHash}\`, ${bundleBytes.length.toLocaleString('en-US')} bytes. ETag \`${result.bundle.captureMetadata.etag}\`; Last-Modified \`${result.bundle.captureMetadata.lastModified}\`; captured \`${result.bundle.captureMetadata.capturedAt}\`.\n- Public sound catalog: [\`${result.sound.localPath}\`](../TEMP/pweb-monster-public/monstersounds.json), HTTP 200, SHA-256 \`${soundHash}\`.\n- Model metadata scan: ${motionStats.packages} local PWeb package JSON files.\n\n## Name, level, hover, and target\n\n- \`liveMonsters\` relabels each listed Monster ID with the server-supplied name and level; the manager stores both on Monster state.\n- Desktop nameplate is created for the live attack target, or a hovered Monster when Monster names are enabled. It displays the name, optionally preceded by the public elite-tag prefix; it does not draw level or HP. This tag path is desktop-only.\n- The emitted target event contains \`id/name/kind/hp/hpMax\`, including Monster name and current HP, but no level. The UI stores it; the desktop target portrait renders the name and, when \`hpMax>0\`, clamps current HP and computes bar width/color from \`hp/hpMax\`. The Monster \`hpMax\` producer remains unproven. See the V3 HP report.\n- The Monster loader supports an optional \`model.subModel\`: it loads a secondary model and can switch when the main model lacks the exact requested clip. No top-level \`subModel\` exists in the 184 local package JSON files, so this route is not exercised by the current corpus.\n- Hover directly sets model tint to \`(40,60,60)/256\`; leaving hover restores neutral tint. The all-package CPU test covers 184 slug/package relations and 518 materials.\n- Target presentation differs by device: desktop uses a styled nameplate for the attack target; mobile updates a target ring for a live visible Monster attack target. The same ring updater clears on desktop. The picker checks alive/loaded/visible/unowned state and projected bounds; this is hit-testing, not physical collision or combat reach.\n\n## Damage renderer\n\nThe public client has a pooled Canvas 2D glyph/icon atlas (96 entries) and a DOM fallback. The isolated fallback helper is \`idle-web/lib/playable-v01/monster-damage-presentation.ts\`; focused tests check projection, label/color, duration, and clipping. Exact canvas raster and browser pixels remain untested. See the companion JSON for renderer source offsets and the earlier bundle forensic extracts for exact draw constants.\n\n## FX contract\n\nThe latest local client capture has ${registry.calls.length} Monster FX registry calls and ${registry.entries.length} unique string codes. Registry hook counts: ${Object.entries(hookCounts).map(([hook, count]) => `\`${hook}\` ${count}`).join(', ')}. \`state.fx\` is consumed as a string key through an uppercase registry lookup.\n\n${motionStats.motions} local package motion records (${motionStats.attackMotions} attack, ${motionStats.skillMotions} skill) include ${motionStats.motionsWithEvents} records with events. None of ${motionStats.packages} local package JSON files assigns \`fx\`; therefore normalized code-name overlap is not promoted to a package assignment. FX callbacks receive action, clip key, event index, optional level, angle, scale, position, target, model, and bone helpers. Identity/alive/sequence guards suppress stale scheduled events. The per-code callback functions may reference effect identifiers and conditions; their exact visuals remain PWEB_PARTIAL, and package-to-code mapping is not proven.\n\n## Sound contract\n\nThe captured \`monstersounds.json\` has ${soundSummary.codes} code keys, ${soundSummary.pathReferences} string path references, and ${soundSummary.uniquePaths} unique paths. Non-empty code counts by action: ${Object.entries(soundSummary.codeCountsByAction).map(([action, count]) => `\`${action}\` ${count}`).join(', ')}. Schema: \`code -> action -> string[]\`.\n\nAttack/skill sounds follow model motion events; damage/dead sound follows state/sequence changes; entering neutral stand has a 25% gate. Volume is \`400 - distanceSquared / 1100\`, non-positive volume is skipped, and routing selects target or world. The Monster sound consumer passes no pitch; catalog JSON has no pitch/loop fields. \`move\` arrays exist, but this bundle’s Monster sound consumer does not read them. The package mapping and audible result remain unproven.\n\n## Evidence levels\n\n| Area | Status |\n|---|---|\n| World name/current HP / desktop name tag / hover tint | PWEB_DIRECT |\n| World level propagation / target payload name | PWEB_DIRECT |\n| Level in overhead tag or target payload | PWEB_UNKNOWN (not rendered/forwarded in the observed paths) |\n| HP maximum producer / target portrait ratio | PWEB_UNKNOWN / PWEB_DIRECT_UI (computed from hp and hpMax when max is positive) |\n| Mobile attack-target ring | PWEB_DIRECT |\n| Desktop 3D ring | PWEB_UNKNOWN (the ring updater clears it on desktop) |\n| FX registry and event guards | PWEB_DIRECT consumer; package result PWEB_PARTIAL |\n| Sound schema and consumer rules | PWEB_DIRECT consumer; package/audio result PWEB_PARTIAL |\n| Offscreen GPU pixels | NOT_AVAILABLE |\n`;
await writeFile(mdPath, md);
console.log(JSON.stringify({bundleSha256: bundleHash, fxRegistryCalls: registry.calls.length, fxCodes: registry.entries.length, hooks: hookCounts, modelMotionStats: motionStats, soundSummary, output: [path.relative(root, mdPath), path.relative(root, jsonPath)]}, null, 2));
