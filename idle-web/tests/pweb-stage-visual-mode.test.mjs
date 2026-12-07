import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFile} from 'node:fs/promises';
import {dirname, extname, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

const require = createRequire(import.meta.url);
const ts = require('typescript');
const THREE = await import('three');

async function loadTypeScriptModule(relativePath) {
  const filePath = fileURLToPath(new URL(relativePath, import.meta.url));
  const source = await readFile(filePath, 'utf8');
  const compiled = ts.transpileModule(source, {compilerOptions: {module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022}}).outputText;
  const exports = {};
  const localRequire = specifier => {
    if (specifier === 'three') return THREE;
    if (!specifier.startsWith('.')) return require(specifier);
    let dependencyPath = resolve(dirname(filePath), specifier);
    if (!extname(dependencyPath)) dependencyPath += '.ts';
    return loadTypeScriptModuleFromPath(dependencyPath);
  };
  new Function('exports', 'require', compiled)(exports, localRequire);
  return exports;
}

function loadTypeScriptModuleFromPath(filePath) {
  const source = require('node:fs').readFileSync(filePath, 'utf8');
  const compiled = ts.transpileModule(source, {compilerOptions: {module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022}}).outputText;
  const exports = {};
  const localRequire = specifier => {
    if (specifier === 'three') return THREE;
    if (!specifier.startsWith('.')) return require(specifier);
    let dependencyPath = resolve(dirname(filePath), specifier);
    if (!extname(dependencyPath)) dependencyPath += '.ts';
    return loadTypeScriptModuleFromPath(dependencyPath);
  };
  new Function('exports', 'require', compiled)(exports, localRequire);
  return exports;
}

test('Strict is the default and stays independent from Enhanced presets and settings', async () => {
  const api = await loadTypeScriptModule('../lib/pweb-stage/pweb-stage-visual-mode.ts');
  assert.equal(api.getVisualMode(), 'pweb-strict');
  assert.deepEqual(api.getEnhancedSettings(), {saturation: 1, contrast: 1, brightness: 1, gamma: 1, sharpness: 0, anisotropy: 'OFF'});
  api.setEnhancedPreset('VIVID');
  assert.equal(api.getVisualMode(), 'pweb-strict');
  assert.deepEqual(api.getEnhancedSettings(), api.PWEB_STAGE_ENHANCED_PRESETS.VIVID);
  api.setEnhancedSettings({saturation: 1.08, brightness: 0.98});
  assert.equal(api.getEnhancedPreset(), 'CUSTOM');
  assert.equal(api.getEnhancedSettings().saturation, 1.08);
  assert.equal(api.getEnhancedSettings().brightness, 0.98);
});

test('preset switching, reset, and Strict → Enhanced → Strict mode flow work', async () => {
  const api = await loadTypeScriptModule('../lib/pweb-stage/pweb-stage-visual-mode.ts');
  let notifications = 0;
  const unsubscribe = api.subscribePWebStageVisualMode(() => notifications++);
  api.setEnhancedPreset('VIVID');
  assert.equal(api.getEnhancedPreset(), 'VIVID');
  api.setEnhancedPreset('CRISP');
  assert.equal(api.getEnhancedSettings().sharpness, 0.16);
  api.setEnhancedSettings({contrast: 1.04});
  assert.equal(api.getEnhancedPreset(), 'CUSTOM');
  api.setVisualMode('enhanced');
  assert.equal(api.getVisualMode(), 'enhanced');
  const enhancedSnapshot = api.getEnhancedSettings();
  api.setVisualMode('pweb-strict');
  assert.equal(api.getVisualMode(), 'pweb-strict');
  assert.deepEqual(api.getEnhancedSettings(), enhancedSnapshot, 'Strict mode switching must not mutate the Enhanced settings snapshot');
  assert.deepEqual(api.resetEnhancedSettings(), api.PWEB_STAGE_ENHANCED_PRESETS.NEUTRAL);
  assert.ok(notifications >= 6);
  unsubscribe();
  assert.throws(() => api.setVisualMode('other'), RangeError);
  assert.throws(() => api.setEnhancedSettings({sharpness: 2}), RangeError);
});

test('CPU stage color transform validates only color settings and ignores anisotropy sentinels', async () => {
  const colorModule = await loadTypeScriptModule('../lib/pweb-stage/pweb-stage-color-diagnostics.ts');
  const modeModule = await loadTypeScriptModule('../lib/pweb-stage/pweb-stage-visual-mode.ts');
  const source = Uint8Array.from([45, 90, 140, 255, 180, 110, 70, 255]);
  const neutral = modeModule.PWEB_STAGE_ENHANCED_PRESETS.NEUTRAL;
  const vivid = modeModule.PWEB_STAGE_ENHANCED_PRESETS.VIVID;
  const crisp = modeModule.PWEB_STAGE_ENHANCED_PRESETS.CRISP;
  assert.deepEqual(neutral, {saturation: 1, contrast: 1, brightness: 1, gamma: 1, sharpness: 0, anisotropy: 'OFF'});
  assert.deepEqual(vivid, {saturation: 1.12, contrast: 1.06, brightness: 1.02, gamma: 1, sharpness: 0, anisotropy: 'AUTO'});
  assert.deepEqual(crisp, {saturation: 1.02, contrast: 1.06, brightness: 1, gamma: 1, sharpness: 0.16, anisotropy: 'AUTO'});
  assert.doesNotThrow(() => colorModule.applyPWebStageColorEnhancement(source, 2, 1, neutral));
  assert.doesNotThrow(() => colorModule.applyPWebStageColorEnhancement(source, 2, 1, vivid));
  assert.doesNotThrow(() => colorModule.applyPWebStageColorEnhancement(source, 2, 1, crisp));

  const colorOnly = {saturation: 1.2, contrast: 1.08, brightness: 0.98, gamma: 1.1, sharpness: 0.12};
  const expected = colorModule.applyPWebStageColorEnhancement(source, 2, 1, colorOnly);
  for (const anisotropy of ['MAX_SUPPORTED', 'OFF', 3]) {
    const output = colorModule.applyPWebStageColorEnhancement(source, 2, 1, {...colorOnly, anisotropy});
    assert.deepEqual(output, expected, `anisotropy ${String(anisotropy)} must not change CPU pixel output`);
  }
});

test('fresh route module starts in Strict with neutral controls; neutral bypasses the compositor', async () => {
  const api = await loadTypeScriptModule('../lib/pweb-stage/pweb-stage-visual-mode.ts');
  const rendererModule = await loadTypeScriptModule('../lib/pweb-stage/pweb-stage-enhanced-renderer.ts');
  assert.equal(api.getVisualMode(), 'pweb-strict');
  assert.equal(rendererModule.needsPWebStageEnhancedPass(api.getEnhancedSettings()), false);
  assert.equal(rendererModule.needsPWebStageEnhancedPass(api.PWEB_STAGE_ENHANCED_PRESETS.VIVID), true);
  assert.equal(rendererModule.needsPWebStageEnhancedPass(api.PWEB_STAGE_ENHANCED_PRESETS.CRISP), true);
  api.setVisualMode('enhanced');
  const freshRouteApi = await loadTypeScriptModule('../lib/pweb-stage/pweb-stage-visual-mode.ts');
  assert.equal(freshRouteApi.getVisualMode(), 'pweb-strict');
  assert.deepEqual(freshRouteApi.getEnhancedSettings(), api.PWEB_STAGE_ENHANCED_PRESETS.NEUTRAL);
});

test('ground anisotropy selection only includes PWeb material textures on horizontal mesh groups', async () => {
  const module = await loadTypeScriptModule('../lib/pweb-stage/pweb-stage-enhanced-renderer.ts');
  const root = new THREE.Group();
  const texture = new THREE.Texture();
  const groundGeometry = new THREE.BufferGeometry();
  groundGeometry.setAttribute('position', new THREE.Float32BufferAttribute([
    0, 0, 0, 1, 0, 1, 1, 0, 0,
    0, 0, 0, 0, 0, 1, 1, 0, 1,
  ], 3));
  groundGeometry.addGroup(0, 6, 0);
  const groundMaterial = new THREE.ShaderMaterial({uniforms: {map: {value: texture}, map1: {value: null}, map2: {value: null}}});
  groundMaterial.userData.pwebDescriptor = {texture: 'ground.png'};
  root.add(new THREE.Mesh(groundGeometry, groundMaterial));

  const wallGeometry = new THREE.BufferGeometry();
  wallGeometry.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 0, 1, 0], 3));
  wallGeometry.addGroup(0, 3, 0);
  const wallTexture = new THREE.Texture();
  const wallMaterial = new THREE.ShaderMaterial({uniforms: {map: {value: wallTexture}}});
  wallMaterial.userData.pwebDescriptor = {texture: 'wall.png'};
  root.add(new THREE.Mesh(wallGeometry, wallMaterial));

  const selected = module.collectPWebStageGroundTextures(root);
  assert.equal(selected.size, 1);
  assert.equal(selected.has(texture), true);
  assert.equal(selected.has(wallTexture), false);
  groundGeometry.dispose(); wallGeometry.dispose(); groundMaterial.dispose(); wallMaterial.dispose(); texture.dispose(); wallTexture.dispose();
});

test('Strict restore returns Enhanced ground sampler settings to their exact original values', async () => {
  const module = await loadTypeScriptModule('../lib/pweb-stage/pweb-stage-enhanced-renderer.ts');
  const texture = new THREE.Texture(); texture.anisotropy = 2;
  const renderer = {capabilities: {getMaxAnisotropy: () => 8}};
  const controller = new module.PWebStageAnisotropyController(renderer, [texture]);
  assert.equal(controller.apply('AUTO').appliedValue, 4);
  assert.equal(texture.anisotropy, 4);
  controller.apply('OFF');
  assert.equal(texture.anisotropy, 2);
  controller.apply('AUTO');
  controller.restore();
  assert.equal(texture.anisotropy, 2);
  assert.throws(() => controller.apply('Infinity'), /anisotropy must be OFF, AUTO, or MAX_SUPPORTED/);
  texture.dispose();
});

test('enhanced compositor dispose releases its render target without a WebGL renderer', async () => {
  const module = await loadTypeScriptModule('../lib/pweb-stage/pweb-stage-enhanced-renderer.ts');
  const compositor = new module.PWebStageEnhancedCompositor();
  assert.equal(compositor.renderTargetCount, 1);
  compositor.dispose();
  assert.equal(compositor.renderTargetCount, 0);
  assert.throws(() => compositor.render({}, {}, {}, undefined, {saturation: 1, contrast: 1, brightness: 1, gamma: 1, sharpness: 0, anisotropy: 'OFF'}), /disposed/);
});

test('Custom Enhanced preset persists locally with its Vivid or Crisp base and rejects invalid values', async () => {
  const storageModule = await loadTypeScriptModule('../lib/pweb-stage/pweb-stage-enhanced-preset-storage.ts');
  const values = new Map();
  const storage = {getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value)};
  const settings = {saturation: 1.2, contrast: 1.08, brightness: 0.98, gamma: 1.1, sharpness: 0.12, anisotropy: 'AUTO'};
  const saved = storageModule.savePWebStageCustomPreset(storage, settings, 'CRISP');
  assert.equal(saved.basePreset, 'CRISP');
  assert.deepEqual(storageModule.loadPWebStageCustomPreset(storage), saved);
  assert.equal(storageModule.loadPWebStageCustomPreset({getItem: () => '{bad json}', setItem() {}}), null);
  assert.throws(() => storageModule.savePWebStageCustomPreset(storage, {...settings, gamma: 0}, 'VIVID'), RangeError);
  assert.equal(storageModule.PWEB_STAGE_CUSTOM_PRESET_STORAGE_KEY, 'pweb-stage-enhanced-custom-v1');
});

test('legacy Custom settings normalize invalid and missing fields without touching review votes', async () => {
  const storageModule = await loadTypeScriptModule('../lib/pweb-stage/pweb-stage-enhanced-preset-storage.ts');
  const customKey = storageModule.PWEB_STAGE_CUSTOM_PRESET_STORAGE_KEY;
  const voteKey = 'prisonidle.pweb-core-review-queue.v1';
  const legacy = JSON.stringify({classification: 'A&T_LOCAL_VISUAL_ENHANCEMENT_NON_PWEB', preset: 'CUSTOM', basePreset: 'CRISP', settings: {
    saturation: 'NaN', contrast: null, gamma: 'Infinity', sharpness: '0.22', anisotropy: 8,
  }});
  const votes = JSON.stringify({schema: 'PWEB_CORE_REVIEW_QUEUE_V1', votes: {'stage-strict:ricarten': {status: 'PASS'}}});
  const values = new Map([[customKey, legacy], [voteKey, votes]]);
  const writes = [];
  const storage = {getItem: key => values.get(key) ?? null, setItem: (key, value) => {writes.push([key, value]);values.set(key, value);}};
  const restored = storageModule.loadPWebStageCustomPreset(storage);
  assert.deepEqual(restored.settings, {saturation: 1.02, contrast: 1.06, brightness: 1, gamma: 1, sharpness: 0.16, anisotropy: 'AUTO'});
  assert.equal(values.get(customKey), legacy, 'normalizing the loaded visual preset should not rewrite storage');
  assert.equal(values.get(voteKey), votes, 'review votes must remain byte-for-byte intact');
  assert.deepEqual(writes, []);
});

test('Stage review keeps Strict pixels direct and reports Enhanced preview errors locally', async () => {
  const source = await readFile(new URL('../components/PWebStageCertificationLab.tsx', import.meta.url), 'utf8');
  const playable = await readFile(new URL('../components/PlayableV01.tsx', import.meta.url), 'utf8');
  assert.match(source, /mode === 'STRICT' \? selectedResult\?\.thumbnail/);
  assert.match(source, /applyPWebStageColorEnhancement\(Uint8Array\.from\(pixels\.data\), canvas\.width, canvas\.height, colorEnhancementSettings\(enhancedSettings\)\)/);
  assert.match(source, /colorEnhancementSettings\(PWEB_STAGE_ENHANCED_PRESETS\[preset\]\)/,
    'paired Vivid/Crisp previews must strip texture-only anisotropy before CPU color processing');
  assert.match(source, /role="alert" style=\{\{color: '#ffbd8c'/);
  assert.match(source, /mode === 'STRICT' \|\| mode === 'SIDE_BY_SIDE'/);
  assert.match(source, /reviewDisplayMode === 'SIDE_BY_SIDE' \? \['STRICT', 'VIVID', 'CRISP'\]/);
  assert.match(source, /event\.key\.toLowerCase\(\) === 'q'[\s\S]*?setReviewDisplayMode\('STRICT'\)/);
  assert.match(source, /event\.key\.toLowerCase\(\) === 'w'[\s\S]*?setReviewDisplayMode\('VIVID'\)/);
  assert.match(source, /event\.key\.toLowerCase\(\) === 'e'[\s\S]*?setReviewDisplayMode\('CRISP'\)/);
  assert.match(source, /const navigate = useCallback\(\(offset: number\)[\s\S]*?setSelectedId\(stages\[next\]\.id\)/,
    'review navigation must keep stage switching available');
  assert.match(playable, /if \(visualModeRef\.current === 'enhanced'\)/);
  assert.match(playable, /anisotropyController\?\.apply\('OFF'\);\s*enhancedCompositor\?\.dispose\(\);\s*enhancedCompositor = null;\s*renderer!\.render\(scene, camera!\);/);
});
