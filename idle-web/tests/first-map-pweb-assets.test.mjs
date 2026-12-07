import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {register} from 'node:module';
import * as THREE from 'three';

register(new URL('./pweb-typescript-extension-loader.mjs', import.meta.url), import.meta.url);
const {parsePWebMonsterPackage} = await import('../lib/runtime-v2/pweb-monster-asset.ts');
const {decodePWebMonsterPose, selectPWebMonsterSample, pwebMonsterClipExtent} = await import('../lib/runtime-v2/pweb-monster-runtime.ts');
const {getPlayableMonsterPackage} = await import('../lib/playable-v01/monster-catalog.ts');
const {getPWebMonsterPackage} = await import('../lib/playable-v01/pweb-zone-population.ts');
const {MonsterResourceCache} = await import('../lib/playable-v01/monster-resource-cache.ts');
const {PlayableMonsterManager} = await import('../lib/playable-v01/monster-manager.ts');
const {PWebMonsterWorldVisualBridge} = await import('../lib/playable-v01/monster-world-visual-bridge.ts');
const {GET} = await import('../app/api/pweb-mobs/[slug]/[package]/[...asset]/route.ts');
const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const read = relative => fs.readFileSync(path.join(repoRoot, relative));
const packages = [
  {name:'Cogumelo Fantasma', slug:'monmushroom', package:'monmushroom', required:['stand','walk','damage','attack']},
  {name:'Hopi', slug:'hopy', package:'hopy', required:['stand','walk','damage','dead','attack']},
  {name:'Cuepi', slug:'hopy', package:'mopy', required:['stand','walk','damage','dead','attack']},
  {name:'Tatu', slug:'mouse', package:'mouse', required:['stand','walk','damage','dead','attack']},
  {name:'Duende Macabro', slug:'monhobgoblin', package:'monhobgoblin-a', required:['stand','walk','run','damage','dead','attack']},
];

for (const identity of packages) {
  test(`PWeb first-map package ${identity.slug}/${identity.package} decodes every clip and serves local bytes`, async () => {
    const base = `MOBS/RAW/${identity.package}/${identity.package}.model`;
    const json = read(`${base}.json`), binary = read(`${base}.bin`);
    const asset = parsePWebMonsterPackage(identity, json, binary);
    assert.deepEqual(getPWebMonsterPackage(identity.name), {slug:identity.slug, package:identity.package});
    const clips = asset.metadata.clips ?? {};
    for (const name of identity.required) assert.ok(clips[name], `${name} clip missing`);
    assert.equal(getPlayableMonsterPackage(identity.slug, identity.package)?.runtimeStatus, 'RUNTIME_PASS');

    for (const [name, clip] of Object.entries(clips)) {
      for (const frame of [0, pwebMonsterClipExtent(clip) / 2, pwebMonsterClipExtent(clip)]) {
        const pose = decodePWebMonsterPose(asset, clip, selectPWebMonsterSample(clip, frame));
        assert.equal(pose.length, asset.metadata.bones * 12, `${name}@${frame}`);
        assert.ok(pose.every(Number.isFinite), `${name}@${frame}`);
      }
    }

    for (const [name, bytes] of [['model.json', json], ['model.bin', binary]]) {
      const response = await GET(new Request(`http://localhost/api/pweb-mobs/${identity.slug}/${identity.package}/${name}`), {params:Promise.resolve({...identity, asset:[name]})});
      assert.equal(response.status, 200, name);
      assert.deepEqual(Buffer.from(await response.arrayBuffer()), bytes, name);
    }
    for (const ref of asset.textureRefs) {
      const response = await GET(new Request(`http://localhost/api/pweb-mobs/${identity.slug}/${identity.package}/${ref}`), {params:Promise.resolve({...identity, asset:ref.split('/')})});
      assert.equal(response.status, 200, ref);
    }
  });
}

test('first-map packages apply PWeb stand, walk, attack, damage, and dead world motions', async () => {
  const manager = new PlayableMonsterManager({resourceCache:new MonsterResourceCache({
    async assetLoader(identity) {
      const base = `MOBS/RAW/${identity.package}/${identity.package}.model`;
      return parsePWebMonsterPackage(identity, read(`${base}.json`), read(`${base}.bin`));
    },
    async textureLoader() {return {texture:new THREE.Texture({width:1,height:1}),bytes:4};},
  })});
  const bridge = new PWebMonsterWorldVisualBridge(manager, {serverScope:'first-map-motion-test'});
  try {
    for (const [index, identity] of packages.entries()) {
      const id = 301 + index;
      const add = await bridge.applySafe({t:'monsters',add:[{id,model:`char/monster/${identity.slug}/${identity.package}`,x:index*3,z:0,angle:0,motion:'stand',seq:1,hp:100}]});
      assert.equal(add[0].accepted,true,`${identity.package} add`);
      const instance = bridge.get(id).instance;
      assert.equal(instance.root.userData.pwebWorldMonsterSelectedClip,'stand',`${identity.package} stand`);

      await bridge.applySafe({t:'monsters',update:[{id,motion:'walk',seq:2}]});
      assert.equal(instance.root.userData.pwebWorldMonsterSelectedClip,'walk',`${identity.package} walk`);
      const attack = await bridge.applySafe({t:'monsterAct',id,kind:'attack',v:0,seq:3});
      assert.equal(attack[0].accepted,true,`${identity.package} attack`);
      assert.equal(instance.root.userData.pwebWorldMonsterSelectedClip,'attack',`${identity.package} attack clip`);
      const damage = await bridge.applySafe({t:'damage',from:0,to:id,amount:1,kind:'normal',hp:99,mseq:4});
      assert.equal(damage[0].accepted,true,`${identity.package} damage`);
      assert.equal(instance.root.userData.pwebWorldMonsterSelectedClip,'damage',`${identity.package} damage clip`);

      await bridge.applySafe({t:'monsters',update:[{id,motion:'dead',seq:5}]});
      const expectedDeathClip = identity.package === 'monmushroom' ? 'stand' : 'dead';
      assert.equal(instance.root.userData.pwebWorldMonsterSelectedClip,expectedDeathClip,`${identity.package} death fallback`);
    }
  } finally {
    bridge.dispose();
    manager.dispose();
  }
});
