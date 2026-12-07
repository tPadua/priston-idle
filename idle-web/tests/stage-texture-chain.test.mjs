import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {parseStageSmd} from '../../tools/priston-data/stage-height.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

test('Map 23 real SMD bytes preserve the high bit in a legacy material texture name', () => {
  const stage = parseStageSmd(path.join(root, 'bin/Client/Field/dungeon/dun-5.smd'));
  const material = stage.materials[153];
  assert.equal(material.serializedOffset, 316617);
  assert.equal(material.variableLengthPrefixOffset, 316937);
  assert.equal(material.variableDataOffset, 316941);
  assert.equal(material.variableDataLength, 17);
  assert.equal(material.textureNames[0].name, 'field\\dungeon\\\u00cc');
  assert.equal(material.rawVariableBlock, '110000006669656c645c64756e67656f6e5ccc0000');
  assert.equal(stage.faces.filter(face => face.materialIndex === 153).length, 391);
});

for (const [mapId, sourcePath, expectedMultipass] of [
  [19, 'bin/Client/Field/forever-fall/forever-fall-02.smd', 7],
  [43, 'bin/Client/Field/Mine/mine-1.smd', 76]
]) {
  test(`Map ${mapId} TexLink chains provide the source UV set for every material stage`, () => {
    const stage = parseStageSmd(path.join(root, sourcePath));
    const faceCounts = new Map();
    for (const face of stage.faces) faceCounts.set(face.materialIndex, (faceCounts.get(face.materialIndex) ?? 0) + 1);
    const multipass = stage.materials.filter(material => material.textureCount > 1 && faceCounts.has(material.index));
    assert.equal(multipass.length, expectedMultipass);
    for (const material of multipass) {
      const faces = stage.faces.filter(face => face.materialIndex === material.index);
      assert.ok(faces.length > 0, `material ${material.index} must own a source face`);
      for (const face of faces) {
        assert.equal(face.texLinkChain.length, material.textureCount, `material ${material.index}, face ${face.index}`);
        for (const index of face.texLinkChain) assert.ok(stage.textureLinks[index].uv.every(uv => uv.every(Number.isFinite)));
      }
    }
  });
}
