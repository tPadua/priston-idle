import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {decodeTextureA8} from '../../tools/asset-research/texture-a8.mjs';
import {buildMapMonsterAssets, createMapCatalog, processMapMonster, resolveMapMonster} from '../../tools/asset-research/build-map-monster-assets.mjs';
import {convertMonster, parseMotionIndex} from '../../tools/asset-research/convert-first-asset.mjs';
import {validateGlb, writeStaticGlb} from '../../tools/asset-research/gltf-writer.mjs';
import {buildMonsterProductionIndex} from '../../tools/asset-research/global-monster-cache.mjs';
import {parseSpm,parseSpp} from '../../tools/priston-data/spawns.mjs';
import {decode} from '../../tools/priston-data/items.mjs';

const repo = fileURLToPath(new URL('../..', import.meta.url));
test('A8 and G8 dispatch preserve real source dimensions and independent payloads', () => {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'pt-decoder-test-'));
  const cases = [
    ['bin/Client/char/monster/ArmBeetle/ArmBeetle.bmp', 'A8/DIB-prefix', 256, 256],
    ['bin/Client/char/monster/hopy/Monhobi.bmp', 'A8/DIB-prefix', 128, 256],
    ['bin/Client/Char/Monster/Monburntree/Mon-shade.BMP', 'A8/DIB-prefix', 256, 256],
    ['bin/Client/Char/Monster/Monsen/Mon-light.TGA', 'G8/TGA', 256, 256],
    ['bin/Client/Char/Monster/bal_crystal/top_j_9.bmp', 'A8/DIB-prefix', 128, 256],
    ['bin/Client/Char/Monster/bal_crystal/top_j_5.tga', 'G8/TGA', 128, 256]
  ];
  for (const [source, wrapper, width, height] of cases) {
    const output = path.join(temp, `${path.basename(source)}.png`);
    const result = decodeTextureA8(path.join(repo, source), output);
    assert.equal(result.wrapper, wrapper); assert.equal(result.width, width); assert.equal(result.height, height);
    assert.equal(fs.readFileSync(output).subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
  }
});

test('map 19 records all monsters and persists failures without touching baseline', () => {
  assert.ok(createMapCatalog().length > 0);
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'pt-map-test-'));
  const optionsSeen = [];
  const result = buildMapMonsterAssets(19, (_descriptor, options) => {optionsSeen.push(options);throw Error('injected conversion failure');}, temp);
  const manifest = JSON.parse(fs.readFileSync(path.join(temp, 'map-monsters.json')));
  assert.equal(result.manifest.assets.length, 6);
  assert.equal(manifest.assets.length, 6);
  assert.equal(manifest.unresolvedMappings.length, 0);
  assert.equal(manifest.failed.length, 6);
  assert.equal(manifest.failed[0].stage, 'CONVERT');
  assert.equal(manifest.failed[0].message, 'injected conversion failure');
  assert.equal(optionsSeen.length, 6);
  assert.ok(optionsSeen.every(options => options.writeBaselineManifest === false && options.generatedDir.startsWith(temp)));
});

test('model-reference stem deterministically selects its exact SMD root among source-folder variants', () => {
  const map = createMapCatalog().find(row => row.mapId === 19);
  const entry = map.monsters.find(monster => monster.monsterId === 'bin/Server/GameServer/Monster/17_HauntingMaple.inf');
  const mapping = resolveMapMonster(entry);
  assert.equal(mapping.status, 'RESOLVED');
  assert.equal(mapping.mappingMethod, 'MODEL_REFERENCE_EXACT_SMD_STEM');
  assert.equal(mapping.modelReference, 'char/monster/Monhauntplant/Monhauntmaple.ini');
  assert.equal(mapping.candidate.smd[0], 'bin/Client/char/monster/Monhauntplant/Monhauntmaple.smd');
});

test('source texture blocks persist their source-backed issue details in map records', () => {
  const map = createMapCatalog().find(row => row.mapId === 36);
  const entry = map.monsters.find(monster => monster.monsterName === '프로스트 에이션트');
  const mapping = resolveMapMonster(entry);
  const result = processMapMonster(entry, mapping, fs.mkdtempSync(path.join(os.tmpdir(), 'pt-frost-block-test-')));
  assert.equal(mapping.auditStatus, 'SOURCE_ASSET_TEXTURE_ISSUE');
  assert.deepEqual(mapping.sourceAssetIssue?.subtypes, ['MISSING_SOURCE_FILE']);
  assert.equal(result.buildStatus, 'BLOCKED_SOURCE_ASSET');
  assert.equal(result.sourceAssetIssue.textureReferences[0].originalReference, 'char\\monster\\frost\\frost ancient-W.bmp');
});

test('candidateId is globally canonical, reused by another map, and never created for a blocked root', () => {
  const global = fs.mkdtempSync(path.join(os.tmpdir(), 'pt-global-monster-cache-'));
  const firstMap = path.join(global, 'maps', 'one'), secondMap = path.join(global, 'maps', 'two');
  const map = createMapCatalog().find(row => row.mapId === 19);
  const doral = map.monsters.find(monster => monster.monsterName === '도랄');
  const doralMapping = resolveMapMonster(doral);
  const baseline = fs.readFileSync(path.join(repo, 'idle-web/generated-assets/manifest.json'));
  const first = processMapMonster(doral, doralMapping, firstMap, undefined, path.join(global, 'monsters'));
  const second = processMapMonster(doral, doralMapping, secondMap, undefined, path.join(global, 'monsters'));
  assert.equal(first.buildStatus, 'BUILT');
  assert.equal(second.buildStatus, 'REUSED_GLOBAL');
  assert.equal(first.inventoryId, second.inventoryId);
  assert.equal(path.resolve(firstMap, first.assetRoot), path.resolve(secondMap, second.assetRoot));
  assert.equal(path.resolve(firstMap, first.assetRoot), path.join(global, 'monsters', doralMapping.candidate.candidateId));
  const frostMap = createMapCatalog().find(row => row.mapId === 36);
  const frost = frostMap.monsters.find(monster => monster.monsterName === '프로스트 에이션트');
  const blocked = processMapMonster(frost, resolveMapMonster(frost), secondMap, undefined, path.join(global, 'monsters'));
  assert.equal(blocked.buildStatus, 'BLOCKED_SOURCE_ASSET');
  assert.equal(fs.existsSync(path.join(global, 'monsters', blocked.inventoryId)), false);
  for (const [mapId, mapDir, asset] of [[1, firstMap, first], [2, secondMap, second], [36, path.join(global, 'maps', 'blocked'), blocked]]) {
    fs.mkdirSync(mapDir, {recursive: true});
    fs.writeFileSync(path.join(mapDir, 'map-monsters.json'), JSON.stringify({mapId, assets: [asset]}));
  }
  const index = buildMonsterProductionIndex({mapsDir: path.join(global, 'maps'), globalDir: path.join(global, 'monsters'), indexPath: path.join(global, 'monster-production-index.json')});
  assert.deepEqual(index.entries.find(item => item.candidateId === doralMapping.candidate.candidateId).mapsUsing, [1, 2]);
  assert.equal(index.entries.find(item => item.candidateId === blocked.inventoryId).valid, false);
  assert.deepEqual(fs.readFileSync(path.join(repo, 'idle-web/generated-assets/manifest.json')), baseline);
});

test('no-INX SMD root produces valid static output without SMB or motion data', () => {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'pt-static-test-'));
  const asset = convertMonster({id: 'static-root-test', name: 'Static root', sourceDir: 'bin/Client/char/monster/doral', smdPath: 'bin/Client/char/monster/doral/doral-skin.smd', smbPath: null, inxPath: null, texturePaths: ['bin/Client/Char/Monster/doral/Mondoral.bmp'], outputSlug: 'static-root-test'}, {generatedDir: temp, writeBaselineManifest: false});
  assert.equal(asset.runtimeMode, 'STATIC');
  assert.equal(asset.hasSkeleton, false);
  assert.equal(asset.hasMotions, false);
  assert.deepEqual(asset.motionCatalog, []);
  assert.equal(asset.runtimeData, null);
  assert.equal(asset.glb.validation.valid, true);
  assert.equal(asset.glb.validation.hasTexture, true);
  assert.ok(fs.existsSync(path.join(temp, asset.generatedModel)));
  assert.ok(asset.generatedTextures.every(file => fs.existsSync(path.join(temp, file))));
  assert.equal(asset.nonFinite, 0);
});

test('source-backed companion capability determines Doral bind-pose production without INX', () => {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'pt-bind-test-'));
  const map = createMapCatalog().find(row => row.mapId === 19);
  const entry = map.monsters.find(monster => monster.monsterName === '도랄');
  const mapping = resolveMapMonster(entry);
  assert.deepEqual(mapping.candidate.inx, []);
  assert.equal(mapping.candidate.smb.length, 1);
  const result = processMapMonster(entry, mapping, temp);
  assert.equal(result.buildStatus, 'BUILT', result.message);
  const record = JSON.parse(fs.readFileSync(path.join(temp, result.output, 'asset.json')));
  assert.equal(record.runtimeMode, 'BIND_POSE_NO_MOTIONS');
  assert.equal(record.hasSkeleton, true);
  assert.equal(record.hasPhysique, true);
  assert.equal(record.hasMotions, false);
  assert.deepEqual(record.motionCatalog, []);
  assert.equal(record.asset.geometry.vertices, 483);
  assert.equal(record.asset.geometry.triangles, 836);
  assert.equal(record.asset.uv.entries, 5016);
  assert.equal(record.asset.nonFinite, 0);
  assert.equal(record.asset.glb.validation.valid, true);
  assert.ok(fs.existsSync(path.join(temp, result.output, record.asset.generatedModel)));
  const cached = processMapMonster(entry, mapping, temp);
  assert.equal(cached.buildStatus, 'SKIPPED');
  assert.equal(cached.runtimeMode, 'BIND_POSE_NO_MOTIONS');
});

test('animated capability still passes source-backed SMB and INX companions', () => {
  const map = createMapCatalog().find(row => row.mapId === 19);
  const entry = map.monsters.find(monster => monster.monsterName !== '도랄' && resolveMapMonster(monster).candidate?.inx.length);
  assert.ok(entry);
  const mapping = resolveMapMonster(entry);
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'pt-animated-test-'));
  let received;
  const result = processMapMonster(entry, mapping, temp, descriptor => {received = descriptor; throw Error('companion capture');});
  assert.equal(result.stage, 'CONVERT');
  assert.equal(received.smbPath, mapping.candidate.smb[0]);
  assert.equal(received.inxPath, mapping.candidate.inx[0]);
});

test('source-empty INX ranges and lpTexLink-less faces are handled generically', () => {
  const motions = parseMotionIndex(path.join(repo, 'bin/Client/char/monster/Cstone/cstone.inx'));
  assert.ok(motions.some(motion => motion.end < motion.start));
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'pt-edge-case-test-'));
  const png = path.join(temp, 'texture.png');
  decodeTextureA8(path.join(repo, 'bin/Client/char/monster/ArmBeetle/ArmBeetle.bmp'), png);
  const object = { index: 0, name: 'source-null-uv', parentName: null, vertexCount: 3, faceCount: 1, vertices: [{x: 0, y: 0, z: 0, nx: 0, ny: 0, nz: 256}, {x: 1, y: 0, z: 0, nx: 0, ny: 0, nz: 256}, {x: 0, y: 1, z: 0, nx: 0, ny: 0, nz: 256}], faces: [{words: [0, 1, 2, 0], indices: [0, 1, 2], materialIndex: 0, uv: null}], physiquePositions: [[0, 0, 0], [1, 0, 0], [0, 1, 0]], physiqueNormals: [[0, 0, 1], [0, 0, 1], [0, 0, 1]], localMatrix: {fixed: [256, 0, 0, 0, 0, 256, 0, 0, 0, 0, 256, 0, 0, 0, 0, 256]}, materials: [] };
  const output = path.join(temp, 'null-uv.glb');
  const result = writeStaticGlb({objects: [object], materials: []}, png, output);
  assert.equal(validateGlb(output).valid, true);
  assert.equal(result.faceCount, 1);
});

test('Original client INX tables fall back to the source CHRANI parser', {skip: !fs.existsSync(path.join(repo, '..', 'Priston Tale Brasil Reloaded (Beta)', 'char/monster/LEngineer/LEngineer.inx'))}, () => {
  const inx = path.join(repo, '..', 'Priston Tale Brasil Reloaded (Beta)', 'char/monster/LEngineer/LEngineer.inx');
  const motions = parseMotionIndex(inx);
  assert.deepEqual(motions.map(motion => motion.name), ['Stand', 'Walk', 'Run', 'Damage', 'Attack', 'Skill', 'Dead']);
  assert.deepEqual([motions[0].startFrame, motions[0].endFrame], [11, 51]);
  assert.deepEqual(motions.slice(0, 3).map(motion => motion.repeat), [true, true, true]);
  assert.deepEqual(motions.slice(3).map(motion => motion.repeat), [false, false, false, false]);
  assert.deepEqual(motions.find(motion => motion.name === 'Attack').eventFrames, [2400]);
});

test('compact Original monster exports retain one stand model and runtime rig only', {skip: !fs.existsSync(path.join(repo, '..', 'Priston Tale Brasil Reloaded (Beta)', 'char/monster/LEngineer/LEngineer.inx'))}, () => {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'pt-compact-monster-test-'));
  const base = 'original-source/char/monster/LEngineer';
  const asset = convertMonster({id: 'compact-engineer', name: 'LEngineer', sourceDir: base,
    smdPath: `${base}/LEngineer.smd`, smbPath: `${base}/LEngineer.smb`, inxPath: `${base}/LEngineer.inx`,
    texturePaths: [`${base}/LEngineer.tga`], outputSlug: 'compact-engineer'},
  {generatedDir: temp, researchOutputDir: path.join(temp, 'research'), writeBaselineManifest: false,
    writeAllStandVariants: false, writeBindReference: false, writeDebugGeometry: false});
  assert.equal(asset.glb.validation.valid, true);
  assert.equal(asset.bindReference, null);
  assert.deepEqual(Object.keys(asset.standVariants), [String(asset.previewMotion.absoluteStart)]);
  assert.equal(fs.existsSync(path.join(temp, asset.runtimeData)), true);
  assert.equal(fs.existsSync(path.join(temp, 'debug/compact-engineer.obj')), false);
});

test('Map 19 SPM is a weighted actor-group source, not a coordinate source', () => {
  const text = decode('bin/Server/GameServer/Field/Forever-Fall-02.ase.spm');
  const entries = parseSpm(text);
  assert.equal(entries.length, 6);
  assert.deepEqual(entries.map(entry => entry.weight), [35, 5, 20, 5, 25, 10]);
  assert.ok(entries.every(entry => entry.kind === 'actor' && entry.line > 0));
});

test('Map 19 SPP parser reads the server start-point records without inventing Y', () => {
  const points = parseSpp(fs.readFileSync(path.join(repo, 'bin/Server/GameServer/Field/forever-fall-02.ASE.spp')));
  assert.equal(points.length, 200);
  assert.deepEqual(points[0], {index: 0, state: 1, x: -17, z: 57770, active: true, rawX: -17, rawZ: 57770, worldX: -4352, worldZ: 14789120, y: null});
  assert.equal(points.filter(point => point.active).length, 76);
  assert.ok(points.every(point => Number.isInteger(point.x) && Number.isInteger(point.z) && point.y === null));
});
