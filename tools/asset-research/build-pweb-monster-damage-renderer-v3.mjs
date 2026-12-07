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
  poolAndMotionConstants: 'const tV=1e3,vnt=66,CP=133,LEt=200,r_=2.2,LP=.88,QXe=2e3,ynt=500,ZXe=.0476,JXe=.045',
  atlasAndFont: 'FEt="PT Tinos";let zEt=null;const o5=1024',
  canvasRenderer: 'class wmt{',
  canvasDamageMethod: 'damage(t,e,x,n,i,a,o,r,c,l){',
  canvasPool: 'pool=new rQe(96)',
  domFallback: 'floatText(t,e,x,n,i=16){',
  worldDamageConsumer: 'applyDamage(t){',
  canvasFontAsset: 'tinos-latin-700-qGf2y18O.woff2',
};
const offsets = Object.fromEntries(Object.entries(needles).map(([key, needle]) => [key, source.indexOf(needle)]));
for (const [key, offset] of Object.entries(offsets)) if (offset < 0) throw new Error(`Could not locate current bundle evidence: ${key}`);
function excerpt(key, length = 900) {
  const offset = offsets[key];
  return source.slice(offset, offset + length);
}

const report = {
  schema: 'pweb-monster-damage-renderer-v3',
  generatedAt: new Date().toISOString(),
  bundle: {url: capture.url, http: capture.http, bytes: bytes.length, sha256, etag: capture.etag, lastModified: capture.lastModified, capturedAt: capture.capturedAt, localPath: path.relative(root, bundlePath).replaceAll(path.sep, '/')},
  evidence: {
    offsets,
    poolAndMotionConstantsExcerpt: excerpt('poolAndMotionConstants', 420),
    canvasRendererExcerpt: excerpt('canvasRenderer', 2300),
    canvasDamageMethodExcerpt: excerpt('canvasDamageMethod', 700),
    domFallbackExcerpt: excerpt('domFallback', 660),
    worldDamageConsumerExcerpt: excerpt('worldDamageConsumer', 1000),
    fontAssetExcerpt: source.slice(Math.max(0, offsets.canvasFontAsset - 150), offsets.canvasFontAsset + 180),
  },
  canvas: {
    contract: 'PWEB_DIRECT',
    host: 'Full viewport canvas inserted before the first child of the tag host; pointer-events:none; data-role=damage-numbers.',
    atlas: {width: 1024, height: 1024},
    pool: {capacity: 96, ringBuffer: true, ageOutMs: 1000},
    dpr: 'min(devicePixelRatio, configured maxDpr); default maxDpr=2',
    defaultOptions: {colors: 'wartale', scale: 1, icons: true, colorByElement: false, spread: false},
    font: {family: 'PT Tinos', weight: 700, fallback: 'Times New Roman, Tinos, Times, serif', asset: '/_app/tinos-latin-700-qGf2y18O.woff2'},
    projection: 'World position projected by camera. Monster Canvas path receives (pos.x, pos.y + modelTop + 4, pos.z); draw path ignores z>1 and x/y outside NDC ±1.3.',
    motion: {scalePopMs: [66, 133], scaleSettlesMs: 200, initialScale: 2.2, overshootScale: 0.88, driftMs: 1000, opacityFullThroughMs: 500, fadeMs: 500, verticalRiseConstantMs: 2000, horizontalVelocityScalePerSecond: 0.045},
    overlap: {defaultSpread: false, jitterXPx: [-6, 6], horizontalVelocity: [-1, 1], whenSpreadEnabled: 'same-target items younger than 1000ms are capped at 5; each previous item adds baseFontSize × 0.55 vertical offset'},
    paletteRgb: {own: [234, 164, 50], others: [245, 245, 235], critical: [231, 120, 42], received: [255, 90, 74]},
  },
  domFallback: {
    contract: 'PWEB_DIRECT; isolated fallback adapter exists and focused tests cover its projection, labels, colors, lifetime, and clipping.',
    helper: 'idle-web/lib/playable-v01/monster-damage-presentation.ts',
    worldOffset: 40,
    font: 'bold 16px Arial, sans-serif; critical 20px',
    colors: {critical: '#ffd040', miss: '#ccc', other: '#fff'},
    textShadow: '1px 1px 0 #000, -1px -1px 0 #000',
    transform: ['translate(-50%, -50%)', 'translate(-50%, -250%)'],
    lifetimeMs: 1100,
    easing: 'ease-out',
    depthRule: 'Suppress when projected z > 1; unlike canvas, this observed fallback has no x/y NDC clipping.',
    overlap: 'No stack/jitter policy in this fallback; simultaneous labels can occupy the same projected position.',
  },
  limitations: ['No fresh browser/offscreen GPU pixels; this is static public-bundle evidence.', 'Exact Canvas 2D raster, font rasterization, and browser DPR output were not compared.', 'The implemented isolated helper is the DOM fallback contract, not a replacement Canvas atlas.'],
};

const jsonPath = path.join(reportRoot, 'PWEB_MONSTER_DAMAGE_RENDERER_V3.json');
const mdPath = path.join(reportRoot, 'PWEB_MONSTER_DAMAGE_RENDERER_V3.md');
await writeFile(jsonPath, `${JSON.stringify(report, null, 2)}\n`);
const md = `# PWeb Monster damage renderer V3\n\n## Provenance\n\n- Current public bundle: [\`${report.bundle.localPath}\`](../TEMP/pweb-js/index-CZxDOA0w.js), HTTP ${report.bundle.http}, SHA-256 \`${sha256}\`, ${bytes.length.toLocaleString('en-US')} bytes. ETag \`${capture.etag}\`; Last-Modified \`${capture.lastModified}\`; captured \`${capture.capturedAt}\`.\n- Evidence offsets and source excerpts are retained in the companion JSON.\n\n## Primary Canvas 2D path — PWEB_DIRECT\n\n- \`class wmt\` creates a full-viewport overlay canvas before the first tag-host child, with pointer events disabled and role \`damage-numbers\`. Its glyph/icon atlas is 1024×1024 and its ring pool holds 96 entries. Entries expire at 1000 ms.\n- DPR is clamped to \`min(devicePixelRatio, maxDpr)\`; default \`maxDpr\` is 2. Default options are Wartale colors, scale 1, icons enabled, element color disabled, and spread disabled. Font is 700-weight PT Tinos, falling back to Times New Roman/Tinos/Times/serif; the public asset is \`/_app/tinos-latin-700-qGf2y18O.woff2\`.\n- Monster damage projects \`(x, y + modelTop + 4, z)\`. Canvas labels are culled beyond depth z=1 or outside NDC x/y ±1.3. They rise, drift horizontally, pop from 2.2× to 0.88× during the first 133 ms, settle by 200 ms, stay fully opaque through 500 ms, then fade through 1000 ms.\n- Spawn adds horizontal jitter from −6 to +6 px and velocity from −1 to +1. Explicit spread mode is off by default; when enabled it caps recent same-target overlap at five labels and offsets each by 0.55× base font size.\n- Default palette RGB: own [234,164,50], others [245,245,235], critical [231,120,42], received [255,90,74]. Optional elemental icon/secondary amount is data- and config-dependent.\n\n## DOM fallback — PWEB_DIRECT\n\n- Public fallback calls project the Monster position with y offset 40; it suppresses labels only when projected z>1.\n- Text is bold Arial, 16 px normally and 20 px for criticals. Critical is \`#ffd040\`, miss is \`#ccc\`, other damage is white; text shadow is black with ±1 px offsets.\n- It animates from centered position to \`translate(-50%, -250%)\`, fades out with ease-out, and removes the element after 1100 ms. No stack or jitter policy is present in this fallback, so concurrent labels can overlap.\n- The isolated helper is [\`${report.domFallback.helper}\`](../../idle-web/lib/playable-v01/monster-damage-presentation.ts). Focused tests validate the fallback values and projection.\n\n## Parity limits\n\nCanvas/DOM contracts are directly observable in the current bundle. The helper implements only the DOM fallback. No browser or offscreen GPU output was produced, so exact Canvas pixels, browser font rasterization, and DPR parity remain PWEB_PARTIAL.\n`;
await writeFile(mdPath, md);
console.log(JSON.stringify({sha256, offsets, jsonPath: path.relative(root, jsonPath), mdPath: path.relative(root, mdPath)}, null, 2));
