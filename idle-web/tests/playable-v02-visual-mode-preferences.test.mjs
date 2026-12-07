import test from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {existsSync} from 'node:fs';

registerHooks({resolve(specifier, context, nextResolve) {
  if (specifier.startsWith('.') && context.parentURL?.startsWith('file:') && !/\.[cm]?[jt]sx?$/.test(specifier)) {
    const candidate = new URL(`${specifier}.ts`, context.parentURL);
    if (existsSync(candidate)) return nextResolve(candidate.href);
  }
  return nextResolve(specifier);
}});

const visual = await import('../lib/playable-v01/playable-v02-visual-mode.ts');

function memoryStorage() {
  const values = new Map();
  return {getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value), values};
}

test('V02 visual preferences keep Strict default, persist Enhanced locally, and honor explicit URL mode', () => {
  const storage = memoryStorage();
  assert.equal(visual.loadPlayableV02VisualPreferences(storage, '').mode, 'pweb-strict');
  assert.equal(visual.loadPlayableV02VisualPreferences(storage, '').enhancedPreset, 'NEUTRAL');
  const preferences = {mode: 'enhanced', enhanced: {saturation: 1.25, contrast: 1.1, brightness: 0.95, gamma: 1.2, sharpness: 0.1, anisotropy: 'AUTO'}, enhancedPreset: 'CUSTOM'};
  assert.equal(visual.savePlayableV02VisualPreferences(storage, preferences), true);
  assert.deepEqual(visual.loadPlayableV02VisualPreferences(storage, ''), preferences);
  assert.equal(visual.loadPlayableV02VisualPreferences(storage, '?visualMode=pweb-strict').mode, 'pweb-strict');
  assert.deepEqual(visual.normalizePlayableV02EnhancedProfile({saturation: 8, contrast: -1, brightness: 0, gamma: 9, sharpness: -1, anisotropy: 'bogus'}), {saturation: 2, contrast: 0, brightness: 0.5, gamma: 2.5, sharpness: 0, anisotropy: 'OFF'});
});

test('Playable V02 presets reuse Stage API values and custom preferences remain local/non-PWeb', async () => {
  const stageMode = await import('../lib/pweb-stage/pweb-stage-visual-mode.ts');
  const storage = memoryStorage();
  for (const preset of ['NEUTRAL', 'VIVID', 'CRISP']) {
    const settings = stageMode.PWEB_STAGE_ENHANCED_PRESETS[preset];
    const preferences = {mode: 'enhanced', enhanced: settings, enhancedPreset: preset};
    visual.savePlayableV02VisualPreferences(storage, preferences);
    assert.deepEqual(visual.loadPlayableV02VisualPreferences(storage, ''), preferences);
    assert.equal(visual.getPlayableV02VisualModeContract('enhanced', settings).evidence, 'V02_LOCAL_STAGE_ENHANCED_COMPOSITOR_NON_PWEB');
  }
  const legacy = {mode: 'enhanced', enhanced: {saturation: 1.4, contrast: 1, brightness: 1, gamma: 1, sharpness: 0.05, anisotropy: 'OFF'}};
  storage.setItem(visual.PLAYABLE_V02_VISUAL_PREFERENCES_KEY, JSON.stringify(legacy));
  assert.equal(visual.loadPlayableV02VisualPreferences(storage, '').enhancedPreset, 'CUSTOM');
});

test('PWEB_STRICT clears canvas filters and ENHANCED delegates the profile to the Stage compositor', () => {
  const renderer = {outputColorSpace: '', toneMapping: null, setClearColor() {}, domElement: {dataset: {}, style: {filter: ''}}};
  const enhanced = visual.applyPlayableV02VisualModeRenderer(renderer, 'enhanced', {saturation: 1.2, contrast: 0.9, brightness: 1.1, gamma: 1.2, sharpness: 0.1, anisotropy: 'AUTO'});
  assert.equal(renderer.domElement.style.filter, '');
  assert.equal(renderer.domElement.dataset.visualModeEvidence, 'V02_LOCAL_STAGE_ENHANCED_COMPOSITOR_NON_PWEB');
  assert.deepEqual(enhanced.overrides, ['saturation', 'contrast', 'brightness', 'gamma', 'sharpness', 'anisotropy']);
  assert.deepEqual(JSON.parse(renderer.domElement.dataset.visualModeProfile), {saturation: 1.2, contrast: 0.9, brightness: 1.1, gamma: 1.2, sharpness: 0.1, anisotropy: 'AUTO'});
  visual.applyPlayableV02VisualModeRenderer(renderer, 'pweb-strict', {saturation: 1.2, contrast: 0.9, brightness: 1.1, gamma: 1.2, sharpness: 0.1, anisotropy: 'AUTO'});
  assert.equal(renderer.domElement.style.filter, '');
  assert.equal(renderer.domElement.dataset.visualModeEvidence, 'PWEB_DIRECT_RENDERER_CONTRACT');
});
