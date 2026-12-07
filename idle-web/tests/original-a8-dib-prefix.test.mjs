import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {decodeTextureA8} from '../../tools/asset-research/texture-a8.mjs';

const source = 'D:/PristonIdle/Priston Tale Brasil Reloaded (Beta)/Field/Slab/wall.bmp';

test('Original A8 14-byte prefix decodes its following 24-bit DIB', {skip: !fs.existsSync(source)}, () => {
  const outputDir = fs.mkdtempSync(path.join(os.tmpdir(), 'priston-a8-prefix-'));
  try {
    const result = decodeTextureA8(source, path.join(outputDir, 'wall.png'));
    assert.equal(result.wrapper, 'A8/DIB-prefix');
    assert.equal(result.width, 128);
    assert.equal(result.height, 128);
    assert.ok(result.pngSize > 0);
    assert.equal(fs.readFileSync(result.outputPath).subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
  } finally {
    fs.rmSync(outputDir, {recursive: true, force: true});
  }
});
