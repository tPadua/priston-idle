import {mkdir, readFile, writeFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {existsSync} from 'node:fs';
import {createRequire, registerHooks} from 'node:module';
import {pathToFileURL} from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const webRoot = path.join(root, 'idle-web');
const THREE = createRequire(path.join(webRoot, 'package.json'))('three');
registerHooks({resolve(specifier, context, nextResolve) {
  if (specifier.startsWith('.') && context.parentURL?.startsWith('file:') && !path.extname(specifier)) {
    const candidate = new URL(specifier, context.parentURL);
    for (const extension of ['.ts', '.js', '.mjs']) {
      const file = new URL(`${candidate.href}${extension}`);
      if (existsSync(file)) return nextResolve(file.href, context);
    }
  }
  return nextResolve(specifier, context);
}});
const catalog = await import(pathToFileURL(path.join(webRoot, 'lib/playable-v01/monster-catalog.ts')).href);
const parser = await import(pathToFileURL(path.join(webRoot, 'lib/runtime-v2/pweb-monster-asset.ts')).href);
const {PlayableMonsterManager} = await import(pathToFileURL(path.join(webRoot, 'lib/playable-v01/monster-manager.ts')).href);

const states = ['stand', 'walk', 'attack', 'damage', 'dead', 'skill'];
const identities = [...catalog.getPlayableMonsterPackages()].sort((a, b) => `${a.slug}/${a.package}`.localeCompare(`${b.slug}/${b.package}`));
if (identities.length !== 184 || new Set(identities.map(row => row.slug)).size !== 165) throw new Error(`Expected the fixed 184 relation / 165 slug catalog; got ${identities.length}/${new Set(identities.map(row => row.slug)).size}`);

const assetLoader = async identity => {
  const directory = path.join(root, 'MOBS', 'RAW', identity.package);
  const [json, bin] = await Promise.all([
    readFile(path.join(directory, `${identity.package}.model.json`)),
    readFile(path.join(directory, `${identity.package}.model.bin`)),
  ]);
  return parser.parsePWebMonsterPackage(identity, json, bin);
};
const cache = new (await import(pathToFileURL(path.join(webRoot, 'lib/playable-v01/monster-resource-cache.ts')).href)).MonsterResourceCache({
  assetLoader,
  async textureLoader() {return {texture: new THREE.Texture({width: 1, height: 1}), bytes: 4};},
});
const manager = new PlayableMonsterManager({resourceCache: cache});
const results = [];
const csvFields = [
  'slug', 'package', 'state', 'classification', 'strict_policy_allowed', 'experimental_policy_allowed', 'technical_clip_present',
  'technical_clips_tested', 'clip_count', 'clip_results', 'semantic_transition_status', 'timing_status', 'return_to_stand_status',
  'pose_status', 'max_abs_pose', 'dispose_status', 'error',
];

function technicalClipNames(asset, state) {
  const clips = asset.metadata.clips ?? {};
  const selected = [];
  if (clips[state]) selected.push(state);
  if (state === 'attack' || state === 'skill') {
    for (const motion of Array.isArray(asset.metadata.motions) ? asset.metadata.motions : []) {
      if (motion?.state === state && typeof motion.clip === 'string' && clips[motion.clip]) selected.push(motion.clip);
    }
  }
  return [...new Set(selected)];
}

for (let index = 0; index < identities.length; index++) {
  const identity = identities[index];
  let instance = null;
  let loadError = '';
  try {instance = await manager.spawn({...identity, x: 0, y: 0, z: 0});}
  catch (error) {loadError = error instanceof Error ? error.message : String(error);}
  for (const state of states) {
    const evidence = instance?.getVisualStateEvidence(state);
    const classification = evidence?.classification ?? 'UNKNOWN';
    const names = instance ? technicalClipNames(instance.entity.asset, state) : [];
    const technicalResults = [];
    let timingOk = true;
    let poseOk = !!instance;
    let maxAbsPose = 0;
    let semanticStatus = 'UNKNOWN_NO_TRANSITION';
    let returnStatus = 'NOT_APPLICABLE';
    let errorText = loadError;

    if (instance) {
      const policy = classification === 'DIRECT' ? 'STRICT_PWEB' : 'V01_EXPERIMENTAL';
      try {
        const beforeClip = instance.animation.currentTechnicalClip;
        const semantic = instance.requestVisualState(state, {policy});
        semanticStatus = classification === 'UNKNOWN'
          ? (!semantic.transitionApplied && instance.animation.currentTechnicalClip === beforeClip ? 'UNKNOWN_NO_TRANSITION' : 'FAIL_UNKNOWN_MUTATED')
          : semantic.transitionApplied ? `${classification}_PASS` : `${classification}_NOT_APPLIED`;
        if (semantic.transitionApplied && ['attack', 'damage', 'skill'].includes(state) && semantic.durationSeconds !== null && semantic.durationSeconds > 0) {
          instance.update(semantic.durationSeconds);
          returnStatus = instance.visualState.currentState === 'stand' && instance.animation.currentTechnicalClip === 'stand' ? 'PASS' : 'FAIL';
        } else if (['attack', 'damage', 'skill'].includes(state) && semantic.transitionApplied) returnStatus = 'ZERO_DURATION_NO_AUTORETURN';
      } catch (error) {
        semanticStatus = 'FAIL';
        errorText ||= error instanceof Error ? error.message : String(error);
      }
      for (const name of names) {
        try {
          const clip = instance.entity.asset.metadata.clips[name];
          instance.setTechnicalClip(name);
          const frameZero = instance.entity.currentFrame === 0;
          let pose = manager.pool.readPose(instance.entity.allocation);
          let finitePose = pose.length === instance.entity.asset.metadata.bones * 12 && pose.every(Number.isFinite);
          for (const value of pose) maxAbsPose = Math.max(maxAbsPose, Math.abs(value));
          const extent = (clip.samples - 1) * clip.step;
          if (extent > 0) instance.update(1 / 35);
          const expectedAfterOneTick = clip.loop && extent > 0 ? 1 % extent : Math.min(1, extent);
          const advanced = Math.abs(instance.entity.currentFrame - expectedAfterOneTick) < 0.01;
          const delta = (extent + 3.5) / 35;
          instance.update(delta);
          const expected = clip.loop && extent > 0 ? (expectedAfterOneTick + delta * 35) % extent : Math.min(expectedAfterOneTick + delta * 35, extent);
          const timing = Math.abs(instance.entity.currentFrame - expected) < 0.01;
          pose = manager.pool.readPose(instance.entity.allocation);
          finitePose = finitePose && pose.every(Number.isFinite);
          for (const value of pose) maxAbsPose = Math.max(maxAbsPose, Math.abs(value));
          const ok = frameZero && advanced && timing && finitePose;
          timingOk &&= frameZero && advanced && timing;
          poseOk &&= finitePose;
          technicalResults.push(`${name}:${ok ? 'PASS' : 'FAIL'}:${clip.loop ? 'LOOP' : 'CLAMP'}`);
          if (!ok) errorText ||= `${name} technical sample failed: frame0=${frameZero}, advanced=${advanced}, timing=${timing}, finitePose=${finitePose}`;
        } catch (error) {
          timingOk = false;
          poseOk = false;
          technicalResults.push(`${name}:FAIL`);
          errorText ||= error instanceof Error ? error.message : String(error);
        }
      }
    } else {
      timingOk = false;
      poseOk = false;
      semanticStatus = 'LOAD_FAIL';
    }

    results.push({
      slug: identity.slug,
      package: identity.package,
      state,
      classification,
      strict_policy_allowed: classification === 'DIRECT',
      experimental_policy_allowed: classification !== 'UNKNOWN',
      technical_clip_present: !!evidence?.technicalClipPresent,
      technical_clips_tested: names.join(';'),
      clip_count: names.length,
      clip_results: technicalResults.join(';'),
      semantic_transition_status: semanticStatus,
      timing_status: names.length ? timingOk ? 'PASS' : 'FAIL' : 'NO_TECHNICAL_CLIP',
      return_to_stand_status: returnStatus,
      pose_status: instance ? poseOk ? 'PASS' : 'FAIL' : 'NOT_CREATED',
      max_abs_pose: Number.isFinite(maxAbsPose) ? Number(maxAbsPose.toFixed(5)) : 'Infinity',
      dispose_status: '',
      error: errorText,
    });
  }
  if (instance) {
    const before = manager.metrics.activeBoneAllocations;
    const rootObject = instance.root;
    manager.remove(instance.id);
    const disposeStatus = rootObject.parent === null && manager.metrics.activeBoneAllocations === before - 1 ? 'PASS' : 'FAIL';
    for (const row of results.slice(-states.length)) row.dispose_status = disposeStatus;
    if (disposeStatus !== 'PASS') for (const row of results.slice(-states.length)) row.error ||= 'manager removal did not release the instance root/bone allocation';
  }
  if ((index + 1) % 10 === 0 || index + 1 === identities.length) console.log(`MATRIX ${index + 1}/${identities.length}`);
}

manager.dispose();
const reportDirectory = path.join(root, 'MOBS', 'REPORTS');
await mkdir(reportDirectory, {recursive: true});
const csvCell = value => `"${String(value ?? '').replaceAll('"', '""')}"`;
const csv = [csvFields.join(','), ...results.map(row => csvFields.map(field => csvCell(row[field])).join(','))].join('\r\n') + '\r\n';
const summary = {
  relations: identities.length,
  uniqueSlugs: new Set(identities.map(row => row.slug)).size,
  matrixRows: results.length,
  semantic: Object.fromEntries(['DIRECT', 'INFERRED_METADATA', 'UNKNOWN'].map(classification => [classification, results.filter(row => row.classification === classification).length])),
  packagesLoaded: new Set(results.filter(row => row.dispose_status === 'PASS').map(row => `${row.slug}/${row.package}`)).size,
  technicalClipSamples: results.reduce((sum, row) => sum + row.clip_count, 0),
  technicalSamplesPassed: results.filter(row => row.clip_count > 0 && row.clip_results.split(';').every(value => value.includes(':PASS:'))).length,
  semanticTransitionsPassed: results.filter(row => row.semantic_transition_status.endsWith('_PASS')).length,
  returnToStandPassed: results.filter(row => row.return_to_stand_status === 'PASS').length,
  timingFailures: results.filter(row => row.timing_status === 'FAIL' || row.return_to_stand_status === 'FAIL'),
  poseFailures: results.filter(row => row.pose_status === 'FAIL'),
  disposeFailures: results.filter(row => row.dispose_status !== 'PASS'),
  errors: results.filter(row => row.error),
};
const json = {schema: 'pweb-monster-visual-state-matrix-v2', generatedAt: new Date().toISOString(), summary, rows: results};
const markdown = `# PWeb Monster visual state matrix V2\n\nGenerated: ${json.generatedAt}\n\n- Package relations: ${summary.relations} across ${summary.uniqueSlugs} slugs.\n- Matrix rows: ${summary.matrixRows} (six semantic states per relation).\n- Technical clips decoded/played/advanced/timing-checked: ${summary.technicalClipSamples}.\n- Semantic transitions passed under their declared evidence policy: ${summary.semanticTransitionsPassed}.\n- Verified return-to-stand transitions: ${summary.returnToStandPassed}.\n- Pose failures: ${summary.poseFailures.length}; timing/return failures: ${summary.timingFailures.length}; dispose failures: ${summary.disposeFailures.length}.\n\nClip existence is recorded separately from state classification. \`walk\` and \`dead\` technical clips are sampled only through explicit technical clip playback; their semantic state remains \`UNKNOWN\`. No asset bytes/hashes or previous 184-package batch reports were recomputed.\n`;
await Promise.all([
  writeFile(path.join(reportDirectory, 'PWEB_MONSTER_VISUAL_STATE_MATRIX_V2.csv'), csv, 'utf8'),
  writeFile(path.join(reportDirectory, 'PWEB_MONSTER_VISUAL_STATE_MATRIX_V2.json'), JSON.stringify(json, null, 2) + '\n', 'utf8'),
  writeFile(path.join(reportDirectory, 'PWEB_MONSTER_VISUAL_STATE_MATRIX_V2.md'), markdown, 'utf8'),
]);
console.log(JSON.stringify(summary, null, 2));
