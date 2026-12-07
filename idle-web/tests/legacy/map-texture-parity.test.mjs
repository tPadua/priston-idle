import {register} from 'node:module';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';
import zlib from 'node:zlib';
import {classifyAlpha, classifyDuplicateGroups, classifySourceMaterial, normalizeSourceTextureReference, resolveTextureReference} from '../../tools/asset-research/map-texture-parity-core.mjs';
import {inspectTextureBuffer} from '../../tools/asset-research/texture-image-inspector.mjs';
import {resolveClientTextureFile} from '../../tools/priston-data/export-stage19.mjs';
import {buildMapStageReferenceGraph} from '../../tools/asset-research/map-stage-reference-graph.mjs';

test('texture paths normalize separators, case and Win32 trailing spaces without changing folders', () => {
  const normalized = normalizeSourceTextureReference('Field\\Sod\\f-flame_0.tga ');
  assert.equal(normalized.status, 'NORMALIZED');
  assert.equal(normalized.key, 'field/sod/f-flame_0.tga');
  assert.equal(normalized.changed, true);
  assert.equal(normalizeSourceTextureReference('Field/Sod/../Other/file.tga').status, 'REFERENCE_MALFORMED');
  assert.equal(normalizeSourceTextureReference('Field/Sod/L').status, 'REFERENCE_MALFORMED');
});

test('source lookup uses exact normalized paths and has no fuzzy fallback', () => {
  const exact = {relativePath: 'Field/Sod/f-flame_0.tga', basename: 'f-flame_0.tga', sha256: 'same'};
  const result = resolveTextureReference('field\\Sod\\f-flame_0.tga ', [exact], []);
  assert.equal(result.status, 'CASE_PATH_MISMATCH');
  assert.equal(result.normalization, 'WINDOWS_TRAILING_SPACE_OR_PERIOD');
  const noFuzzy = resolveTextureReference('Field/Sod/f-flame_0.tga', [], [{source: 'Aorus', files: [
    {...exact, relativePath: 'Field/Sod/f-flame_01.tga', basename: 'f-flame_01.tga'}
  ]}]);
  assert.equal(noFuzzy.status, 'MISSING_ALL_SOURCES');
});

test('exporter resolves Win32 trailing-space texture refs to the exact source path', () => {
  const index = new Map([['field/sod/f-flame_0.tga', 'bin/Client/Field/Sod/f-flame_0.tga']]);
  assert.equal(resolveClientTextureFile('field\\Sod\\f-flame_0.tga ', index), 'bin/Client/Field/Sod/f-flame_0.tga');
  assert.equal(resolveClientTextureFile('field\\Sod\\f-flame_01.tga ', index), null);
});

test('cross-source candidates retain provenance and conflicting variants are not selected', () => {
  const a = {relativePath: 'Field/Sod/coin.tga', basename: 'coin.tga', sha256: 'A'};
  const b = {...a, sha256: 'B'};
  const conflict = resolveTextureReference('Field/Sod/coin.tga', [], [
    {source: 'Aorus', files: [a]}, {source: 'Brasil', files: [b]}
  ]);
  assert.equal(conflict.status, 'VARIANT_CONFLICT');
  const recovered = resolveTextureReference('Field/Sod/coin.tga', [], [
    {source: 'Aorus', files: [a]}, {source: 'Brasil', files: [{...a}]}
  ]);
  assert.equal(recovered.status, 'RECOVERY_CANDIDATE_EXACT');
  assert.deepEqual([...new Set(recovered.candidates.map(value => value.source))].sort(), ['Aorus', 'Brasil']);
});

test('recovery manifest preserves an exact source-to-target provenance trail', () => {
  const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
  const manifest = JSON.parse(fs.readFileSync(path.join(repoRoot, 'tools/asset-research/recovered-textures/manifest.json'), 'utf8'));
  assert.ok(manifest.assets.length > 0);
  for (const asset of manifest.assets) {
    assert.ok(asset.source && asset.sourceRoot && asset.originalPath && asset.reason);
    assert.ok(/^[a-f0-9]{64}$/i.test(asset.sha256));
    assert.ok(asset.targets.length > 0);
    const sourceRoot = path.resolve(asset.sourceRoot);
    const targetPath = path.resolve(repoRoot, asset.recoveredPath);
    assert.ok(fs.existsSync(sourceRoot));
    assert.ok(targetPath.startsWith(`${repoRoot}${path.sep}`));
    const bytes = fs.readFileSync(targetPath);
    assert.equal(bytes.length, asset.sizeBytes);
    assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'), asset.sha256);
  }
});

test('alpha classes distinguish absent, opaque, binary and gradient channels', () => {
  assert.equal(classifyAlpha({hasAlpha: false}).type, 'NO_ALPHA');
  assert.equal(classifyAlpha({hasAlpha: true, alphaMin: 255, alphaMax: 255}).type, 'OPAQUE_ALPHA');
  assert.equal(classifyAlpha({hasAlpha: true, alphaMin: 0, alphaMax: 255}).type, 'BINARY_ALPHA');
  assert.equal(classifyAlpha({hasAlpha: true, alphaMin: 0, alphaMax: 255, hasIntermediateAlpha: true}).type, 'GRADIENT_ALPHA');
  assert.equal(classifyAlpha({hasAlpha: true, alphaMin: 0, alphaMax: 255, transparentCoverage: .8}).coverage, 'MOSTLY_TRANSPARENT');
  assert.equal(classifyAlpha({hasAlpha: true, alphaMin: 0, alphaMax: 255, alphaCoverage: .8}).coverage, 'MOSTLY_TRANSPARENT');
});

test('an opaque material stays opaque even when an unused texture alpha is gradient', () => {
  const textureAlpha = classifyAlpha({hasAlpha: true, alphaMin: 0, alphaMax: 255, hasIntermediateAlpha: true});
  const material = classifySourceMaterial({BlendType: 0, MapOpacity: 0, Transparency: 0, TwoSide: 0});
  assert.equal(textureAlpha.type, 'GRADIENT_ALPHA');
  assert.equal(material.category, 'OPAQUE');
  assert.equal(material.alphaTest, false);
});

test('PNG pixel alpha is decoded rather than inferred from a file extension', () => {
  const chunk = (type, data) => { const out = Buffer.alloc(12 + data.length); out.writeUInt32BE(data.length); out.write(type, 4); data.copy(out, 8); return out; };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(2); ihdr.writeUInt32BE(1, 4); ihdr[8] = 8; ihdr[9] = 6;
  const scanline = Buffer.from([0, 200, 20, 10, 255, 20, 30, 40, 64]);
  const compressed = zlib.deflateSync(scanline);
  const png = Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]), chunk('IHDR', ihdr), chunk('IDAT', compressed), chunk('IEND', Buffer.alloc(0))]);
  const info = inspectTextureBuffer(png, '.png');
  assert.equal(info.decodeStatus, 'DECODED');
  assert.deepEqual([info.width, info.height, info.channels], [2, 1, 4]);
  assert.equal(info.alphaMin, 64); assert.equal(info.alphaMax, 255); assert.equal(info.alphaCoverage, .5);
  assert.equal(classifyAlpha(info).type, 'GRADIENT_ALPHA');
});

test('G8 wrapped TGA reads source alpha using the fixed 18-byte header', () => {
  const bytes = fs.readFileSync(new URL('../../bin/Client/Field/Ice/lice08.TGA', import.meta.url));
  const info = inspectTextureBuffer(bytes, '.tga');
  assert.equal(info.decodeStatus, 'DECODED');
  assert.deepEqual([info.width, info.height, info.channels], [32, 128, 4]);
  assert.equal(info.alphaMin, 0);
  assert.equal(info.alphaMax, 255);
  assert.equal(info.hasIntermediateAlpha, true);
});

test('source material mappings preserve additive, cutout, two-sided and depth-write flags', () => {
  assert.deepEqual(classifySourceMaterial({BlendType: 4, MapOpacity: 1, Transparency: .3, TwoSide: 1}), {
    category: 'ADDITIVE', blendType: 4, alphaTest: true, transparency: .3, opacity: .7, twoSided: true, depthWrite: false, textureType: null, textureStages: 0, animatedStages: 0
  });
});

test('duplicate groups report same-path content, same-name variants, and content aliases', () => {
  const rows = [
    {sourceRoot: 'A', relativePath: 'Field/a.tga', basename: 'a.tga', sha256: '1'},
    {sourceRoot: 'B', relativePath: 'Field/a.tga', basename: 'a.tga', sha256: '1'},
    {sourceRoot: 'B', relativePath: 'Field/a2.tga', basename: 'a2.tga', sha256: '1'},
    {sourceRoot: 'C', relativePath: 'Other/a.tga', basename: 'a.tga', sha256: '2'}
  ];
  const grouped = classifyDuplicateGroups(rows);
  assert.equal(grouped.exactDuplicateGroups, 1);
  assert.equal(grouped.sameNameSameContentGroups, 1);
  assert.equal(grouped.differentNameSameContentGroups, 1);
  assert.equal(grouped.sameNameDifferentContentGroups, 1);
  assert.equal(grouped.uniqueAssets, 1);
});

test('map stage graph links cell-owned source faces to material meshes and texture slots', () => {
  const material = (index, name) => ({index, inUse: true, textureNames: [{name, animated: false}], sourceFields: {
    TextureCounter: 1, AnimTexCounter: 0, TextureType: 0, TextureStageState: [0], TextureFormState: [0],
    MapOpacity: 0, BlendType: 0, Transparency: 0, TwoSide: 0
  }});
  const stage = {
    file: 'map.smd', counts: {faces: 3, cells: 2, materials: 2},
    materials: [material(0, 'field/a.bmp'), material(1, 'field/b.tga')],
    faces: [{index: 0, materialIndex: 1}, {index: 1, materialIndex: 1}, {index: 2, materialIndex: 0}],
    cells: new Map([['0,0', [0, 1]], ['1,0', [1, 2]]])
  };
  const graph = buildMapStageReferenceGraph({mapId: 7, stage});
  assert.equal(graph.exportedMaterialMeshCount, 2);
  assert.equal(graph.facesWithoutCellOwner, 0);
  const mesh = graph.meshOwners.find(row => row.sourceMaterialIndex === 1);
  assert.equal(mesh.meshOwnerId, 'map-7:stage-material-1');
  assert.deepEqual(mesh.sourceFaceIndices, [0, 1]);
  assert.deepEqual(mesh.sourceCellKeys, ['0,0', '1,0']);
  assert.deepEqual(mesh.textures.map(row => row.rawReference), ['field/b.tga']);
});
register(new URL('./pweb-typescript-extension-loader.mjs', import.meta.url), import.meta.url);
