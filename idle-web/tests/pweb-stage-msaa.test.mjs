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

test('PWeb MSAA sample chooser matches its requested-2x exception and maximum-color selection', async () => {
  const module = await loadTypeScriptModule('../lib/pweb-stage/pweb-stage-msaa.ts');
  assert.equal(module.choosePWebStageMsaaSamples(2, [4, 2], [4, 2]), 2);
  assert.equal(module.choosePWebStageMsaaSamples(4, [4, 2], [4, 2]), 4);
  assert.equal(module.choosePWebStageMsaaSamples(4, [2], [2]), 2);
  assert.equal(module.choosePWebStageMsaaSamples(2, [4], [4]), 4);
  assert.equal(module.choosePWebStageMsaaSamples(2, [4, 2], [4, 2]), 2);
  // PWeb still selects the color max here; the later depth attachment check fails.
  assert.equal(module.choosePWebStageMsaaSamples(4, [4, 2], [2]), 4);
  assert.equal(module.choosePWebStageMsaaSamples(4, [], [2]), 0);
});

test('custom stage MSAA helper is isolated and uses color resolve into the default framebuffer', async () => {
  const source = await readFile(new URL('../lib/pweb-stage/pweb-stage-msaa.ts', import.meta.url), 'utf8');
  assert.match(source, /class PWebStageMsaaTarget/);
  assert.match(source, /renderbufferStorageMultisample\(gl\.RENDERBUFFER, samples, gl\.DEPTH_COMPONENT24/);
  assert.match(source, /gl\.blitFramebuffer\([\s\S]*gl\.COLOR_BUFFER_BIT, gl\.NEAREST\)/);
  assert.match(source, /gl\.DRAW_FRAMEBUFFER, null/);
  assert.match(source, /It is opt-in/);
});
