import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createRequire} from 'node:module';

const require = createRequire(import.meta.url);
const ts = require('typescript');

async function loadTypeScriptModule(relativePath) {
  const source = await readFile(new URL(relativePath, import.meta.url), 'utf8');
  const compiled = ts.transpileModule(source, {compilerOptions: {module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022}}).outputText;
  const exports = {};
  new Function('exports', 'require', compiled)(exports, require);
  return exports;
}

test('RAW stage color variant is byte-for-byte shader pass-through; diagnostic variants insert only their declared transfer', async () => {
  const module = await loadTypeScriptModule('../lib/pweb-stage/pweb-stage-color-diagnostics.ts');
  const shader = `void main() {\n vec4 base = hasMap ? texture2D(map, vUv) : vec4(1.0);\n gl_FragColor = vec4(color, alpha);\n}`;
  assert.equal(module.applyPWebStageColorDiagnosticShader(shader, 'RAW'), shader);
  const input = module.applyPWebStageColorDiagnosticShader(shader, 'SRGB_INPUT');
  assert.match(input, /pwebDiagnosticSrgbToLinear/);
  assert.match(input, /base\.rgb = pwebDiagnosticSrgbToLinear\(base\.rgb\)/);
  const output = module.applyPWebStageColorDiagnosticShader(shader, 'SRGB_OUTPUT');
  assert.match(output, /pwebDiagnosticLinearToSrgb\(clamp\(color, 0\.0, 1\.0\)\)/);
  assert.equal(module.arePWebStageColorPixelsEqual(Uint8Array.from([1, 2]), Uint8Array.from([1, 2])), true);
  assert.equal(module.arePWebStageColorPixelsEqual(Uint8Array.from([1, 2]), Uint8Array.from([1, 3])), false);
  assert.equal(module.arePWebStageColorPixelsEqual(Uint8Array.from([1]), Uint8Array.from([1, 2])), false);
});

test('neutral enhanced screenshot settings preserve every RGBA byte', async () => {
  const module = await loadTypeScriptModule('../lib/pweb-stage/pweb-stage-color-diagnostics.ts');
  const source = Uint8Array.from([12, 80, 210, 255, 255, 0, 32, 90]);
  const result = module.applyPWebStageColorEnhancement(source, 2, 1, module.NEUTRAL_PWEB_STAGE_ENHANCEMENT);
  assert.deepEqual([...result], [...source]);
  assert.notEqual(result, source);
});

test('color statistics report normalized means, percentiles, histogram totals, and unique clipped pixels', async () => {
  const module = await loadTypeScriptModule('../lib/pweb-stage/pweb-stage-color-diagnostics.ts');
  const pixels = Uint8Array.from([0, 0, 0, 255, 255, 255, 255, 255, 255, 0, 0, 255, 1, 1, 1, 255]);
  const stats = module.summarizePWebStageColorPixels(pixels, 2, 2);
  assert.equal(stats.pixels, 4);
  assert.equal(stats.clippedPixels, 4);
  assert.equal(stats.clippedLowPixels, 2);
  assert.equal(stats.clippedHighPixels, 2);
  assert.equal(stats.luminanceHistogram16.reduce((sum, count) => sum + count, 0), 4);
  assert.ok(stats.luminancePercentiles.p10 <= stats.luminancePercentiles.p50);
  assert.ok(stats.luminancePercentiles.p50 <= stats.luminancePercentiles.p90);
  assert.ok(stats.luminancePercentiles.p90 <= stats.luminancePercentiles.p99);
  assert.deepEqual(stats.meanRgb, [511 / 1020, 256 / 1020, 256 / 1020]);
  assert.ok(stats.luminancePercentiles.p05 <= stats.luminancePercentiles.p50);
  assert.ok(stats.luminancePercentiles.p50 <= stats.luminancePercentiles.p95);
});

test('pixel statistics reject mismatched dimensions and invalid enhancement gamma', async () => {
  const module = await loadTypeScriptModule('../lib/pweb-stage/pweb-stage-color-diagnostics.ts');
  assert.throws(() => module.summarizePWebStageColorPixels(new Uint8Array(4), 2, 2), RangeError);
  assert.throws(() => module.applyPWebStageColorEnhancement(new Uint8Array(4), 1, 1, {saturation: 1, contrast: 1, brightness: 1, gamma: 0, sharpness: 0}), RangeError);
});

test('brightness changes only the returned screenshot bytes and keeps alpha intact', async () => {
  const module = await loadTypeScriptModule('../lib/pweb-stage/pweb-stage-color-diagnostics.ts');
  const source = Uint8Array.from([100, 120, 140, 77]);
  const output = module.applyPWebStageColorEnhancement(source, 1, 1, {saturation: 1, contrast: 1, brightness: 1.1, gamma: 1, sharpness: 0});
  assert.deepEqual([...source], [100, 120, 140, 77]);
  assert.deepEqual([...output], [110, 132, 154, 77]);
});
