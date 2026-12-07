import {register} from 'node:module';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';

const appRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const projectRoot = path.resolve(appRoot, '..');
const readJson = async file => JSON.parse((await readFile(file, 'utf8')).replace(/^\uFEFF/, ''));
const sha256 = bytes => crypto.createHash('sha256').update(bytes).digest('hex');

register(new URL('./pweb-typescript-extension-loader.mjs', import.meta.url), import.meta.url);
const {parsePWebMonsterPackage} = await import('../lib/runtime-v2/pweb-monster-asset.ts');

const [stage, identityCatalog, packageCatalog, packageMap, audit] = await Promise.all([
  readJson(path.join(appRoot, 'public/data/pweb/stages/seaa.json')),
  readJson(path.join(appRoot, 'game-data/pweb-monster-identities.json')),
  readJson(path.join(projectRoot, 'MOBS/MANIFESTS/PWEB_MOBS_MASTER_CATALOG.json')),
  readFile(path.join(projectRoot, 'MOBS/MANIFESTS/PWEB_MOBS_SLUG_PACKAGE_MAP.csv'), 'utf8'),
  readJson(path.join(projectRoot, 'docs/gameplay/seaa-pweb-monster-assets-2026-11-13.json')),
]);

test('SeaA tem os sete modelos PWeb completos, com identidade, hashes e clips conferidos', async () => {
  assert.equal(stage.field.stage, 'seaa');
  assert.equal(stage.field.id, 91);
  assert.equal(stage.population.monsters.length, 7);
  assert.deepEqual(stage.field.neighbors, []);
  assert.equal(stage.population.zones.length, 1);
  assert.equal(stage.population.zones[0].n, 6);
  assert.match(audit.scope, /does not publish/i);
  assert.equal(audit.monsters.length, 7);

  for (const roster of stage.population.monsters) {
    const slug = roster.name.toLowerCase();
    const packageId = slug;
    const identity = identityCatalog.monsters.find(row => row.name === roster.name && row.maps.includes(91));
    const catalogRow = packageCatalog.find(row => row.package === packageId);
    const auditRow = audit.monsters.find(row => row.name === roster.name);
    const packageRoot = path.join(projectRoot, 'MOBS/RAW', packageId);
    assert.ok(identity, `${roster.name} must resolve to a PWeb identity on field 91`);
    assert.ok(catalogRow?.complete, `${packageId} must be in the complete package catalog`);
    assert.ok(packageMap.includes(`"${slug}","${packageId}"`), `${slug}/${packageId} must be routable`);
    assert.ok(auditRow, `${roster.name} must be recorded in the source audit`);

    const jsonBytes = await readFile(path.join(packageRoot, `${packageId}.model.json`));
    const binBytes = await readFile(path.join(packageRoot, `${packageId}.model.bin`));
    const manifest = await readJson(path.join(packageRoot, 'manifest.json'));
    assert.equal(sha256(jsonBytes), catalogRow.jsonSha256);
    assert.equal(sha256(binBytes), catalogRow.binSha256);
    assert.equal(sha256(jsonBytes), auditRow.modelJsonSha256);
    assert.equal(sha256(binBytes), auditRow.modelBinSha256);
    if (manifest.clips) assert.deepEqual(manifest.clips, auditRow.clips);
    assert.equal(manifest.dependencies.length, catalogRow.textureRefs);

    const asset = parsePWebMonsterPackage({slug, package: packageId}, jsonBytes, binBytes);
    assert.equal(asset.metadata.bones, auditRow.bones);
    assert.equal(asset.metadata.vertexCount, auditRow.vertices);
    assert.ok(asset.metadata.clips.stand, `${roster.name} needs a stand clip`);
    assert.ok(asset.metadata.clips.dead, `${roster.name} needs a death clip`);
    assert.ok(asset.metadata.clips.attack, `${roster.name} needs a basic attack clip`);
    assert.deepEqual(Object.keys(asset.metadata.clips), auditRow.clips);

    for (const dependency of manifest.dependencies) {
      const textureName = path.win32.basename(dependency.path);
      const texture = await readFile(path.join(packageRoot, 'textures', textureName));
      const auditedTexture = auditRow.textures.find(item => item.asset === dependency.asset);
      assert.ok(auditedTexture, `${roster.name} texture ${dependency.asset} must be audited`);
      assert.equal(sha256(texture), auditedTexture.sha256);
      if (dependency.sha256) assert.equal(sha256(texture), dependency.sha256);
      assert.equal(texture.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
    }
    assert.deepEqual(auditRow.movementClips, ['walk', 'run'].filter(clip => Boolean(asset.metadata.clips[clip])));
  }

  const faugn = audit.monsters.find(row => row.name === 'Faugn');
  assert.deepEqual(faugn.movementClips, [], 'PWeb package does not publish Faugn walk/run clips; do not synthesize them silently');
});
