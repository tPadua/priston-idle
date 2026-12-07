import {mkdir, readFile, writeFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const reportRoot = path.join(root, 'MOBS', 'REPORTS');
const mappingFile = path.join(root, 'MOBS', 'MANIFESTS', 'PWEB_MOBS_SLUG_PACKAGE_MAP.csv');
const batch = JSON.parse(await readFile(path.join(reportRoot, 'PWEB_MONSTER_RUNTIME_BATCH_V1.json'), 'utf8'));
const actionCoverage = JSON.parse(await readFile(path.join(reportRoot, 'PWEB_MONSTER_ACTION_COVERAGE_V1.json'), 'utf8'));
const visualCoverage = JSON.parse(await readFile(path.join(reportRoot, 'PWEB_MONSTER_VISUAL_STATE_COVERAGE_V1.json'), 'utf8'));
const batchById = new Map((batch.results ?? []).map(row => [`${row.slug}/${row.package}`, row]));
const coverageByIdState = new Map(actionCoverage.rows.map(row => [`${row.slug}/${row.package}/${row.state}`, row]));
const visualById = new Map(visualCoverage.packages.map(row => [`${row.slug}/${row.package}`, row]));
const mappingText = await readFile(mappingFile, 'utf8');
const parseCsvLine = line => {
  const values = [];
  let value = '';
  let quoted = false;
  for (let index = 0; index < line.length; index++) {
    const char = line[index];
    if (quoted && char === '"' && line[index + 1] === '"') {value += '"'; index++;}
    else if (char === '"') quoted = !quoted;
    else if (char === ',' && !quoted) {values.push(value); value = '';}
    else value += char;
  }
  values.push(value);
  return values;
};
const [headerLine, ...mappingLines] = mappingText.trim().split(/\r?\n/);
const headers = parseCsvLine(headerLine);
const relations = mappingLines.map(line => Object.fromEntries(parseCsvLine(line).map((value, index) => [headers[index], value])));
const duplicateText = await readFile(path.join(reportRoot, 'CORPUS_FINALIZATION', 'DUPLICATE_BIN_GROUPS.csv'), 'utf8');
const [duplicateHeaderLine, ...duplicateLines] = duplicateText.trim().split(/\r?\n/);
const duplicateHeaders = parseCsvLine(duplicateHeaderLine);
const duplicateByPackage = new Map(duplicateLines.map(line => {const row = Object.fromEntries(parseCsvLine(line).map((value, index) => [duplicateHeaders[index], value])); return [row.package, row.group];}));
const modelCache = new Map();
async function modelFor(packageName) {
  if (!modelCache.has(packageName)) {
    const file = path.join(root, 'MOBS', 'RAW', packageName, `${packageName}.model.json`);
    modelCache.set(packageName, JSON.parse(await readFile(file, 'utf8')));
  }
  return modelCache.get(packageName);
}
const batchRows = [];
const semanticRows = [];
const clipFrequency = new Map();
const motionStateFrequency = new Map();
const motionSignatureFrequency = new Map();
const semanticStates = ['stand', 'walk', 'attack', 'damage', 'skill', 'dead'];
const newStates = new Set();
const defaultEvidence = {
  stand: 'PWeb generic entity playback initializes/returns to stand in the observed fixed Duel path; package mapping outside the direct sample remains metadata-derived.',
  walk: 'A same-named model clip is technical evidence only. No package-independent Monster walk semantic transition is established by the public action consumer audit.',
  attack: 'PWeb MonsterEffect.start consumes event kinds attack and resolves declared model.json.motions state=attack entries; package-specific direct visuals remain limited to fixed Duel evidence.',
  skill: 'PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.',
  damage: 'The world damage consumer uses a new mseq with positive current HP to request damage presentation when available; it does not substitute an amount or infer death from HP zero.',
  dead: 'The world motion="dead" lifecycle makes the entity non-live and enters the observed removal/fade pipeline. A same-named dead clip is optional and is recorded separately.',
};
for (const relation of relations) {
  const {slug, package: packageName} = relation;
  const id = `${slug}/${packageName}`;
  const model = await modelFor(packageName);
  const clips = model.clips && typeof model.clips === 'object' ? model.clips : {};
  const clipIds = Object.keys(clips).sort((a, b) => a.localeCompare(b));
  const motions = (Array.isArray(model.motions) ? model.motions : [])
    .filter(motion => motion && typeof motion.state === 'string' && typeof motion.clip === 'string')
    .map(motion => ({
      state: motion.state,
      clip: motion.clip,
      key: typeof motion.key === 'string' ? motion.key : '',
      events: Array.isArray(motion.events) ? motion.events.filter(Number.isFinite) : [],
      referencedClipAvailable: Object.hasOwn(clips, motion.clip),
    }));
  for (const clip of clipIds) clipFrequency.set(clip, (clipFrequency.get(clip) ?? 0) + 1);
  for (const motion of motions) {
    motionStateFrequency.set(motion.state, (motionStateFrequency.get(motion.state) ?? 0) + 1);
    const signature = `${motion.state}=>${motion.clip}`;
    motionSignatureFrequency.set(signature, (motionSignatureFrequency.get(signature) ?? 0) + 1);
    if (!semanticStates.includes(motion.state)) newStates.add(motion.state);
  }
  const batchRow = batchById.get(id);
  const visual = visualById.get(id);
  const duplicateGroup = duplicateByPackage.get(packageName) ?? batchRow?.duplicate_group ?? '';
  batchRows.push({
    slug, package: packageName, bones: Number(batchRow?.bones ?? model.bones?.length ?? 0),
    vertices: Number(batchRow?.vertices ?? model.vertexCount ?? 0), stride: Number(batchRow?.stride ?? model.vertexStride ?? 0),
    materials: Number(batchRow?.materials ?? model.materials?.length ?? 0), textures: Number(batchRow?.textures ?? 0),
    duplicateGroup, runtimeStatus: batchRow?.runtime_status || batchRow?.category || 'UNKNOWN',
    clipCount: clipIds.length, clipIds, motionCount: motions.length,
    motionStates: [...new Set(motions.map(motion => motion.state))].sort((a, b) => a.localeCompare(b)), motions,
    metadataHasMotionsArray: Array.isArray(model.motions),
  });

  for (const state of semanticStates) {
    const prior = coverageByIdState.get(`${id}/${state}`);
    const visualState = visual?.states?.[state];
    const exactMotions = motions.filter(motion => motion.state === state && motion.referencedClipAvailable);
    const technicalClipAvailable = Object.hasOwn(clips, state);
    let category;
    let classificationBasis;
    let selectedClips = [];
    let fallbackUsed = false;
    if (state === 'dead') {
      category = 'GENERIC_CONTRACT';
      classificationBasis = defaultEvidence.dead;
      selectedClips = technicalClipAvailable ? [state] : [];
    } else if (state === 'damage') {
      if (visualState?.status === 'PWEB_DIRECT' && technicalClipAvailable) {
        category = 'DIRECT_PACKAGE';
        classificationBasis = defaultEvidence.damage;
        selectedClips = [state];
      } else if (technicalClipAvailable) {
        category = 'GENERIC_CONTRACT';
        classificationBasis = defaultEvidence.damage;
        selectedClips = [state];
      } else {
        category = 'NO_CLIP';
        classificationBasis = 'No same-named damage clip is declared; generic damage presentation remains the mseq-triggered numeric/HP/UI contract and may resolve the world renderer fallback.';
      }
    } else if (state === 'walk') {
      category = technicalClipAvailable ? 'TECHNICAL_ONLY' : 'NO_CLIP';
      classificationBasis = defaultEvidence.walk;
      selectedClips = technicalClipAvailable ? [state] : [];
    } else if (state === 'stand') {
      if (visualState?.status === 'PWEB_DIRECT' && technicalClipAvailable) {
        category = 'DIRECT_PACKAGE';
        classificationBasis = defaultEvidence.stand;
        selectedClips = [state];
      } else if (technicalClipAvailable) {
        category = 'INFERRED_METADATA';
        classificationBasis = defaultEvidence.stand;
        selectedClips = [state];
      } else {
        category = 'NO_CLIP';
        classificationBasis = 'No same-named stand clip is declared; no alternative stand mapping is inferred in this report.';
      }
    } else if (state === 'attack' || state === 'skill') {
      const priorCategory = prior?.coverage_category;
      if (priorCategory === 'DIRECT_PACKAGE') {
        category = 'DIRECT_PACKAGE';
        classificationBasis = defaultEvidence[state];
        selectedClips = String(prior.candidate_clips ?? '').split(';').filter(Boolean);
      } else if (priorCategory === 'GENERIC_CONTRACT_COMPATIBLE') {
        category = 'GENERIC_CONTRACT';
        classificationBasis = defaultEvidence[state];
        selectedClips = String(prior.candidate_clips ?? '').split(';').filter(Boolean);
        fallbackUsed = String(prior.fallback_used) === 'true';
      } else if (priorCategory === 'UNKNOWN' && technicalClipAvailable) {
        category = 'TECHNICAL_ONLY';
        classificationBasis = `A same-named ${state} clip exists, but the generic event consumer has no selectable declared motion for this relation.`;
        selectedClips = [state];
      } else if (priorCategory === 'NO_CLIP') {
        category = 'NO_CLIP';
        classificationBasis = `No ${state} action clip is reachable through the observed generic action lookup or attack fallback.`;
      } else {
        category = 'UNKNOWN';
        classificationBasis = 'No direct package or generic consumer mapping was established.';
      }
    }
    semanticRows.push({
      slug, package: packageName, state, category,
      technicalClipAvailable,
      technicalClips: selectedClips.join(';'),
      declaredMotionClips: exactMotions.map(motion => motion.clip).join(';'),
      fallbackUsed,
      duplicateGroup,
      classificationBasis,
    });
  }
  for (const state of [...newStates].sort((a, b) => a.localeCompare(b))) {
    const exact = motions.filter(motion => motion.state === state && motion.referencedClipAvailable);
    semanticRows.push({
      slug, package: packageName, state,
      category: exact.length ? 'TECHNICAL_ONLY' : 'UNKNOWN',
      technicalClipAvailable: Object.hasOwn(clips, state),
      technicalClips: exact.map(motion => motion.clip).join(';'),
      declaredMotionClips: exact.map(motion => motion.clip).join(';'),
      fallbackUsed: false,
      duplicateGroup: batchRow?.duplicate_group || '',
      classificationBasis: 'Additional state identifier declared in model.json.motions; no public Monster semantic contract was established for this state.',
    });
  }
}
if (relations.length !== 184 || batchRows.length !== 184) throw new Error(`Expected 184 slug/package relations, found ${relations.length}/${batchRows.length}`);
if (new Set(relations.map(row => row.slug)).size !== 165) throw new Error('Expected 165 unique slugs; mapping no longer matches the reviewed corpus');
const relationCounts = {
  relations: batchRows.length,
  uniqueSlugs: new Set(batchRows.map(row => row.slug)).size,
  uniquePackages: new Set(batchRows.map(row => row.package)).size,
  clipOccurrences: batchRows.reduce((sum, row) => sum + row.clipCount, 0),
  uniqueClipIdentifiers: clipFrequency.size,
  motionEntries: batchRows.reduce((sum, row) => sum + row.motionCount, 0),
  uniqueMotionStates: motionStateFrequency.size,
  packagesWithNoMotionsArray: batchRows.filter(row => !row.metadataHasMotionsArray).length,
  packagesWithEmptyMotionsArray: batchRows.filter(row => row.metadataHasMotionsArray && row.motionCount === 0).length,
};
const categories = ['DIRECT_PACKAGE','GENERIC_CONTRACT','INFERRED_METADATA','TECHNICAL_ONLY','UNKNOWN','NO_CLIP'];
const semanticSummary = Object.fromEntries([...new Set(semanticRows.map(row => row.state))].sort((a,b)=>a.localeCompare(b)).map(state => [state, Object.fromEntries(categories.map(category => [category, semanticRows.filter(row => row.state === state && row.category === category).length]))]));
const actionFallbacks = semanticRows.filter(row => row.state === 'skill' && row.fallbackUsed).length;
const duplicateGroups = new Set(batchRows.map(row => row.duplicateGroup).filter(Boolean));
const csvCell = value => `"${String(value ?? '').replaceAll('"', '""')}"`;
function csv(fields, rows) {return [fields.join(','), ...rows.map(row => fields.map(field => {
  const value = row[field];
  return csvCell(Array.isArray(value) ? value.join(';') : value && typeof value === 'object' ? JSON.stringify(value) : value);
}).join(','))].join('\r\n') + '\r\n';}
const motionFields = ['slug','package','bones','vertices','stride','materials','textures','runtimeStatus','duplicateGroup','clipCount','clipIds','motionCount','motionStates','motions','metadataHasMotionsArray'];
const semanticFields = ['slug','package','state','category','technicalClipAvailable','technicalClips','declaredMotionClips','fallbackUsed','duplicateGroup','classificationBasis'];
const clipCounts = Object.fromEntries([...clipFrequency.entries()].sort(([a],[b])=>a.localeCompare(b)));
const stateCounts = Object.fromEntries([...motionStateFrequency.entries()].sort(([a],[b])=>a.localeCompare(b)));
const signatureCounts = Object.fromEntries([...motionSignatureFrequency.entries()].sort(([a],[b])=>a.localeCompare(b)));
const motionJson = {schema:'pweb-monster-technical-motion-catalog-v1',sources:{relationMap:'MOBS/MANIFESTS/PWEB_MOBS_SLUG_PACKAGE_MAP.csv',modelMetadata:'MOBS/RAW/<package>/<package>.model.json',runtimeBatch:'MOBS/REPORTS/PWEB_MONSTER_RUNTIME_BATCH_V1.json'},summary:relationCounts,clipFrequency:clipCounts,motionStateFrequency:stateCounts,motionSignatureFrequency:signatureCounts,rows:batchRows};
const semanticJson = {schema:'pweb-monster-semantic-coverage-v1',sources:{technicalCatalog:'MOBS/REPORTS/PWEB_MONSTER_TECHNICAL_MOTION_CATALOG_V1.json',actionCoverage:'MOBS/REPORTS/PWEB_MONSTER_ACTION_COVERAGE_V1.json',publicAudit:'MOBS/REPORTS/PWEB_MONSTER_PRESENTATION_PARITY_V1.md'},summary:{relations:batchRows.length,statesPerRelation:semanticSummary,skillAttackFallbackRelations:actionFallbacks,duplicateGroups:duplicateGroups.size},rows:semanticRows};
const clipRows = [...clipFrequency.entries()].map(([identifier, relationsWithClip])=>({identifier,relationsWithClip})).sort((a,b)=>b.relationsWithClip-a.relationsWithClip||a.identifier.localeCompare(b.identifier));
const motionStateRows = [...motionStateFrequency.entries()].map(([identifier,motionEntries])=>({identifier,motionEntries})).sort((a,b)=>b.motionEntries-a.motionEntries||a.identifier.localeCompare(b.identifier));
const motionMd = [
  '# PWeb Monster technical motion catalog V1', '',
  'This catalog records literal package metadata. A clip name or motion state is not treated as proof of gameplay semantics. Identity is preserved as `slug + package`; duplicate BIN relations remain separate rows.', '',
  '## Coverage', '',
  `- Relations: ${relationCounts.relations}`,
  `- Unique slugs: ${relationCounts.uniqueSlugs}`,
  `- Unique packages: ${relationCounts.uniquePackages}`,
  `- Declared clip occurrences: ${relationCounts.clipOccurrences}`,
  `- Unique clip identifiers: ${relationCounts.uniqueClipIdentifiers}`,
  `- Declared motion entries: ${relationCounts.motionEntries}`,
  `- Unique motions[].state identifiers: ${relationCounts.uniqueMotionStates}`,
  `- Relations missing the motions property: ${relationCounts.packagesWithNoMotionsArray}`,
  `- Relations with an empty motions array: ${relationCounts.packagesWithEmptyMotionsArray}`,
  '', '## Clip identifier frequency', '',
  '| Clip identifier | Relations declaring clip |', '|---|---:|',
  ...clipRows.map(row => '| `' + row.identifier + '` | ' + row.relationsWithClip + ' |'),
  '', '## Motion state frequency', '',
  '| motions[].state identifier | Motion entries |', '|---|---:|',
  ...motionStateRows.map(row => '| `' + row.identifier + '` | ' + row.motionEntries + ' |'),
  '', '## Per relation', '',
  '| slug/package | clip identifiers | motion entries (state=>clip [key; events]) |', '|---|---|---|',
  ...batchRows.map(row => '| `' + row.slug + '/' + row.package + '` | ' + (row.clipIds.map(value => '`' + value + '`').join(', ') || '—') + ' | ' + (row.motions.map(motion => '`' + motion.state + '=>' + motion.clip + ' [' + motion.key + '; ' + motion.events.join(',') + ']' + '`').join('<br>') || '—') + ' |'),
  '', 'Source metadata is local under `MOBS/RAW`; no assets were fetched or modified. Full normalized records are in the companion JSON and CSV.', '',
].join('\n');
const semanticMd = [
  '# PWeb Monster semantic coverage V1', '',
  'The categories separate runtime contract evidence from metadata names. `TECHNICAL_ONLY` means a clip/motion exists without an observed gameplay mapping. For `dead`, the semantic world lifecycle and the optional same-named technical clip are reported separately so a literal clip named `dead` is not the basis for death semantics.', '',
  '## Category definitions', '',
  '- `DIRECT_PACKAGE`: exact package behavior directly observed in the fixed public Duel samples.',
  '- `GENERIC_CONTRACT`: behavior selected by a generic public Monster consumer when its declared contract inputs are present.',
  '- `INFERRED_METADATA`: PWeb-like mapping inferred from model metadata, without direct package observation.',
  '- `TECHNICAL_ONLY`: clip or motion identifier exists, but its semantic use is not established.',
  '- `UNKNOWN`: available evidence cannot resolve the mapping.',
  '- `NO_CLIP`: no relevant same-named or action-resolvable clip is declared.', '',
  '## Per state', '',
  '| State | Direct package | Generic contract | Inferred metadata | Technical only | Unknown | No clip |', '|---|---:|---:|---:|---:|---:|---:|',
  ...Object.entries(semanticSummary).map(([state, count]) => '| ' + state + ' | ' + count.DIRECT_PACKAGE + ' | ' + count.GENERIC_CONTRACT + ' | ' + count.INFERRED_METADATA + ' | ' + count.TECHNICAL_ONLY + ' | ' + count.UNKNOWN + ' | ' + count.NO_CLIP + ' |'),
  '', `Skill used the attack fallback in ${actionFallbacks} slug/package relations; the fallback field is retained per relation.`, '',
  '## Evidence boundaries', '',
  '- `attack` and `skill`: direct package mapping is limited to public fixed Duel evidence; the generic action consumer uses model.json.motions and the declared clip. Skill retries attack when its exact list is absent.',
  '- `damage`: the world damage consumer uses the new `mseq` and positive current HP to trigger damage presentation; the category records whether a technical clip exists.',
  '- `dead`: world motion="dead" lifecycle is generic-contract behavior whether or not the package contains a clip literally named dead. Clip availability is a separate field.',
  '- `walk` and extra motion states: literal metadata alone remains technical-only.',
  '- `stand`: directly exercised package entries remain direct; other stand mappings retain the prior inferred-metadata classification.', '',
  'Full per relation/state records are in the companion CSV/JSON. No runtime, player, stage, NPC, or product UI files are changed by this catalog generation.', '',
].join('\n');await mkdir(reportRoot, {recursive:true});
await Promise.all([
  writeFile(path.join(reportRoot,'PWEB_MONSTER_TECHNICAL_MOTION_CATALOG_V1.csv'),csv(motionFields,batchRows),'utf8'),
  writeFile(path.join(reportRoot,'PWEB_MONSTER_TECHNICAL_MOTION_CATALOG_V1.json'),JSON.stringify(motionJson,null,2)+'\n','utf8'),
  writeFile(path.join(reportRoot,'PWEB_MONSTER_TECHNICAL_MOTION_CATALOG_V1.md'),motionMd,'utf8'),
  writeFile(path.join(reportRoot,'PWEB_MONSTER_SEMANTIC_COVERAGE_V1.csv'),csv(semanticFields,semanticRows),'utf8'),
  writeFile(path.join(reportRoot,'PWEB_MONSTER_SEMANTIC_COVERAGE_V1.json'),JSON.stringify(semanticJson,null,2)+'\n','utf8'),
  writeFile(path.join(reportRoot,'PWEB_MONSTER_SEMANTIC_COVERAGE_V1.md'),semanticMd,'utf8'),
]);
console.log(JSON.stringify({technicalMotions:relationCounts,semanticStates:semanticSummary,skillAttackFallbackRelations:actionFallbacks,duplicateGroups:duplicateGroups.size},null,2));

