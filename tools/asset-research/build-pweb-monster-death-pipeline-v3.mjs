import {createHash} from 'node:crypto';
import {readFile, writeFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const bundlePath = path.join(root, 'MOBS', 'TEMP', 'pweb-js', 'index-CZxDOA0w.js');
const reportRoot = path.join(root, 'MOBS', 'REPORTS');
const bytes = await readFile(bundlePath);
const source = bytes.toString('utf8');
const capture = JSON.parse(await readFile(`${bundlePath}.capture.json`, 'utf8'));
const sha256 = createHash('sha256').update(bytes).digest('hex').toUpperCase();
const needles = {
  deadFadeConstants: 'gMt=2.4,wst=.35',
  dissolveDefault: 'dissolve=!0;fading=[]',
  deadClipResolver: 'playMotion(t,e,x=!1){',
  deadWithoutClipFreeze: 'clipScale=h.motion==="dead"&&h.model&&!h.model.clips.includes("dead")?0:',
  deadAliveDefinition: 'get alive(){return this.state.motion!=="dead"}',
  dissolveHelper: 'function bFe(s,t){',
  removePath: 'remove(t){const e=this.views.get(t)',
  fadeUpdate: 'this.dissolve&&f>wst&&bFe(d.model,1-(f-wst)/(1-wst))',
};
const offsets = Object.fromEntries(Object.entries(needles).map(([name, needle]) => [name, source.indexOf(needle)]));
for (const [name, offset] of Object.entries(offsets)) if (offset < 0) throw new Error(`Current PWeb Monster death evidence not found: ${name}`);
const excerpt = (name, length = 650) => source.slice(offsets[name], offsets[name] + length);
const report = {
  schema: 'pweb-monster-death-pipeline-v3',
  generatedAt: new Date().toISOString(),
  bundle: {url: capture.url, http: capture.http, bytes: bytes.length, sha256, etag: capture.etag, lastModified: capture.lastModified, capturedAt: capture.capturedAt, localPath: path.relative(root, bundlePath).replaceAll(path.sep, '/')},
  evidence: {offsets, deadClipResolver: excerpt('deadClipResolver'), deadWithoutClipFreeze: excerpt('deadWithoutClipFreeze'), removePath: excerpt('removePath', 800), fadeUpdate: excerpt('fadeUpdate', 420), dissolveHelper: excerpt('dissolveHelper', 350)},
  observedContract: {
    deadState: 'Wg.alive is false exactly when state.motion is dead; the Monster is no longer targetable while the visible model can remain.',
    deadClip: 'PWeb selects an exact declared requested clip; otherwise it falls back to run->walk or stand. If motion is dead and no dead clip exists, clipScale is set to 0, freezing the selected stand fallback pose.',
    remove: 'Remove deletes the Monster from its view map and removes its nameplate. If state.motion is dead and the model remains visible, PWeb disables its regular render layer and appends a fading corpse instead of immediately releasing it.',
    fall: 'Corpse root moves downward by model top + 10 using cubic easing over the configured fade interval.',
    retentionSeconds: 2.4,
    dissolve: {default: true, beginsAfterProgress: 0.35, conditional: true, alphaRef: 0.01, opacity: 'captured base opacity × linearly decreasing remaining fade fraction'},
    finalization: 'At 2.4 seconds PWeb removes the fading model from scene and returns/frees the model.',
  },
  localValidation: {
    newRegression: 'pweb-monster-core-closure.test.mjs: dead-without-declared-dead-clip freezes stand; enabled dissolve begins after 35% and updates alpha; disabled dissolve preserves alpha state while retaining the falling corpse for 2.4 seconds; target mapping and resource cleanup are checked.',
    existingRegression: 'monster-world-protocol.test.mjs: HP zero alone does not imply dead; dead disables targetability; remove clears world and raycast mappings immediately; visible corpse is retained then disposed after 2.4 seconds.',
  },
  limits: ['Static public-bundle evidence plus deterministic CPU/runtime checks; no new browser pixels.', 'Dissolve shader pixels are untested; this report confirms the public uniform updates and local alpha-state transitions only.'],
};
const jsonPath = path.join(reportRoot, 'PWEB_MONSTER_DEATH_PIPELINE_V3.json');
const mdPath = path.join(reportRoot, 'PWEB_MONSTER_DEATH_PIPELINE_V3.md');
await writeFile(jsonPath, `${JSON.stringify(report, null, 2)}\n`);
const md = `# PWeb Monster death pipeline V3\n\n## Provenance\n\n- Public bundle capture [\`${report.bundle.localPath}\`](../TEMP/pweb-js/index-CZxDOA0w.js): HTTP ${capture.http}, SHA-256 \`${sha256}\`, ETag \`${capture.etag}\`, Last-Modified \`${capture.lastModified}\`, captured \`${capture.capturedAt}\`. Source excerpts and offsets are retained in JSON.\n\n## Observed death and remove contract — PWEB_DIRECT\n\n- \`motion="dead"\` makes the Monster non-alive. The requested clip is selected only when declared. With no declared \`dead\`, the resolver selects \`stand\` and the updater sets the dead motion clip scale to zero, freezing that pose. It does not synthesize a named dead clip.\n- Removing a visible dead model deletes its view entry/nameplate and immediately stops normal target resolution. PWeb moves it to a fading list instead of disposing it immediately.\n- The corpse falls by \`modelTop + 10\` using cubic easing across 2.4 seconds. Dissolve is enabled by default and conditional: after 35% progress, the captured helper sets \`alphaRef=0.01\` and decreases opacity from the saved base value. With dissolve disabled, the downward retention still runs without material alpha changes.\n- At 2.4 seconds PWeb removes the model from the scene and releases it.\n\n## Local Monster runtime validation\n\nThe world-protocol tests confirm zero HP alone does not synthesize \`dead\`, dead state clears targetability, remove clears world/raycast mappings immediately, and a visible corpse remains until the 2.4-second boundary. The core-closure tests verify the no-dead-clip frozen stand fallback, enabled dissolve after 35%, disabled-dissolve no-alpha behavior, and lease/texture/bone/instance cleanup.\n\nGPU dissolve pixels remain untested.\n`;
await writeFile(mdPath, md);
console.log(JSON.stringify({sha256, offsets, output: [path.relative(root, mdPath), path.relative(root, jsonPath)]}, null, 2));
