import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {readFile} from 'node:fs/promises';
import {registerHooks} from 'node:module';
import path from 'node:path';
import * as THREE from 'three';

registerHooks({resolve(specifier, context, nextResolve) {
  if (specifier.startsWith('.') && context.parentURL?.startsWith('file:') && !/\.[cm]?[jt]sx?$/.test(specifier)) {
    const candidate = new URL(`${specifier}.ts`, context.parentURL);
    if (existsSync(candidate)) return nextResolve(candidate.href);
  }
  return nextResolve(specifier, context);
}});

const repoRoot = path.resolve(process.cwd(), '..');
const parser = await import('../lib/runtime-v2/pweb-monster-asset.ts');
const {MonsterResourceCache} = await import('../lib/playable-v01/monster-resource-cache.ts');
const {PlayableMonsterManager} = await import('../lib/playable-v01/monster-manager.ts');
const {PWebMonsterWorldVisualBridge} = await import('../lib/playable-v01/monster-world-visual-bridge.ts');
const {PWebMonsterV02Facade} = await import('../lib/playable-v01/monster-v02-facade.ts');

function createWorld(scope) {
  const manager = new PlayableMonsterManager({resourceCache: new MonsterResourceCache({
    async assetLoader(identity) {
      const directory = path.join(repoRoot, 'MOBS', 'RAW', identity.package);
      const [json, bin] = await Promise.all([
        readFile(path.join(directory, `${identity.package}.model.json`)),
        readFile(path.join(directory, `${identity.package}.model.bin`)),
      ]);
      return parser.parsePWebMonsterPackage(identity, json, bin);
    },
    async textureLoader() {return {texture: new THREE.Texture({width: 1, height: 1}), bytes: 4};},
  })});
  const bridge = new PWebMonsterWorldVisualBridge(manager, {serverScope: scope});
  return {manager, bridge, facade: new PWebMonsterV02Facade(bridge)};
}

test('V02 facade movement routes world transforms and package replacement uses remove+add identity', async () => {
  const {manager, bridge, facade} = createWorld('monster-v02-cert-replace');
  try {
    const first = await facade.spawn({worldId: 8801, slug: 'bguardian', package: 'bguardian', x: 1, y: 2, z: 3, hp: 100});
    assert.equal(first.maxHp, 1, 'PWeb constructor default is 1 when hpMax is absent; this is not a gameplay max estimate');
    assert.equal(bridge.getPresentation(8801)?.maxHp, 1);
    assert.equal(first.object.userData.pwebMonsterPresentationHp.maxHpEvidence, 'PWEB_DIRECT_CONSTRUCTOR_DEFAULT');
    const moved = await facade.move({worldId: 8801, x: 4, y: 5, z: 6, angle: 12, motion: 'walk'});
    assert.equal(moved[0].accepted, true);
    assert.equal(facade.get(8801)?.object.position.x, 4);
    assert.equal(facade.get(8801)?.object.position.y, 5);
    assert.equal(facade.get(8801)?.object.position.z, -6, 'the bridge retains PWeb Z inversion');

    const second = await facade.replacePackage({worldId: 8801, slug: 'iceserpent', package: 'iceserpent', x: 4, y: 5, z: 6, hp: 90, hpMax: 240});
    assert.notEqual(second.runtimeId, first.runtimeId);
    assert.notEqual(second.object, first.object);
    assert.equal(second.slug, 'iceserpent');
    assert.equal(second.package, 'iceserpent');
    assert.equal(second.maxHp, 240, 'the facade forwards an explicit live hpMax field without replacing it');
    assert.equal(facade.get(8801)?.object, second.object);
    assert.equal(manager.size, 1);
  } finally {bridge.dispose(); manager.dispose();}
});

test('actual V02 facade and world bridge survive 100,000 mixed calls across three targets and clean every lease', async () => {
  const {manager, bridge, facade} = createWorld('monster-v02-cert-100k');
  const worldIds = [8802, 8803, 8804];
  const identityIndexes = [0, 1, 2];
  const identities = [
    {slug: 'bguardian', package: 'bguardian'},
    {slug: 'goblinchief', package: 'goblinchief'},
    {slug: 'iceserpent', package: 'iceserpent'},
  ];
  let calls = 0;
  let errors = 0;
  try {
    for (let targetIndex = 0; targetIndex < worldIds.length; targetIndex++) {
      await facade.spawn({worldId: worldIds[targetIndex], ...identities[identityIndexes[targetIndex]], x: targetIndex * 4, y: 0, z: targetIndex * 3, hp: 100});
    }
    assert.equal(bridge.targetable().length, 3);
    for (let index = 0; index < 100000; index++) {
      const phase = index % 1000;
      const targetIndex = index % worldIds.length;
      const worldId = [990, 991, 992, 993, 994].includes(phase)
        ? worldIds[Math.floor(index / 1000) % worldIds.length]
        : worldIds[targetIndex];
      try {
        if (phase === 990) await facade.death(worldId);
        else if (phase === 991) await facade.remove(worldId);
        else if (phase === 992) facade.update(2.4);
        else if (phase === 993) await facade.spawn({worldId, ...identities[identityIndexes[worldIds.indexOf(worldId)]], x: 0, y: 0, z: 0, hp: 100});
        else if (phase === 994) {
          const replacementIndex = worldIds.indexOf(worldId);
          identityIndexes[replacementIndex] = (identityIndexes[replacementIndex] + 1) % identities.length;
          await facade.replacePackage({worldId, ...identities[identityIndexes[replacementIndex]], x: 0, y: 0, z: 0, hp: 100});
        } else {
          switch (index % 7) {
            case 0: facade.hover(worldId, (index & 1) === 0); break;
            case 1: facade.select(worldId, (index & 2) === 0); break;
            case 2: await facade.move({worldId, x: Math.sin(index) * .2, y: 0, z: Math.cos(index) * .2, angle: index % 4096, motion: index & 1 ? 'walk' : 'stand'}); break;
            case 3: await facade.action(worldId, 'attack'); break;
            case 4: await facade.action(worldId, 'skill'); break;
            case 5: await facade.damage({from: 1, to: worldId, amount: index % 17, kind: index % 13 ? 'normal' : 'critical', hp: 100 - (index % 90), mseq: index + 1}); break;
            default: facade.update(1 / 60); break;
          }
        }
      } catch {errors++;}
      calls++;
    }
    assert.equal(calls, 100000);
    assert.equal(errors, 0);
    assert.equal(manager.size, 3);
    assert.equal(bridge.list().length, 3);
    assert.equal(new Set(bridge.list().map(target => target.instanceId)).size, 3);
  } finally {
    for (const worldId of worldIds) if (facade.get(worldId)) await facade.remove(worldId);
    facade.update(2.4);
    bridge.dispose();
    manager.dispose();
  }
  assert.equal(manager.size, 0);
  assert.equal(manager.pool.activeAllocationCount, 0);
  assert.equal(manager.resources.stats.assetReferences, 0);
  assert.equal(manager.resources.stats.textureReferences, 0);
});
