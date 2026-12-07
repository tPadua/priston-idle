import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {readFile} from 'node:fs/promises';
import {registerHooks} from 'node:module';
import path from 'node:path';
import * as THREE from 'three';

registerHooks({resolve(specifier, context, nextResolve) {
  if (specifier.startsWith('.') && context.parentURL?.startsWith('file:') && !/\.[cm]?[jt]sx?$/.test(specifier)) {
    const candidate = new URL(specifier, context.parentURL);
    for (const extension of ['.ts', '.js', '.mjs']) {
      const file = new URL(`${candidate.href}${extension}`);
      if (existsSync(file)) return nextResolve(file.href);
    }
  }
  return nextResolve(specifier, context);
}});

const {resolve: resolvePath} = await import('node:path');
const repoRoot = resolvePath(process.cwd(), '..');
const parser = await import('../lib/runtime-v2/pweb-monster-asset.ts');
const {MonsterResourceCache} = await import('../lib/playable-v01/monster-resource-cache.ts');
const {PlayableMonsterManager} = await import('../lib/playable-v01/monster-manager.ts');
const {PWebMonsterWorldVisualBridge} = await import('../lib/playable-v01/monster-world-visual-bridge.ts');

function createWorld() {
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
  const bridge = new PWebMonsterWorldVisualBridge(manager, {serverScope: 'finalization-test'});
  return {manager, bridge};
}

const model = (slug, packageName = slug) => `char/monster/${slug}/${packageName}`;

test('world bridge has one presentation path for movement, repeated actions, and damage', async () => {
  const {manager, bridge} = createWorld();
  try {
    const added = await bridge.applySafe({t: 'monsters', add: [{id: 7, model: model('bguardian'), x: 2, z: 3, angle: 0, motion: 'stand', seq: 1, hp: 100}]});
    assert.equal(added[0].accepted, true);
    const presentation = bridge.getPresentation(7);
    assert.ok(presentation);
    const instance = bridge.get(7).instance;

    await bridge.applySafe({t: 'monsters', update: [{id: 7, motion: 'walk', seq: 2}]});
    assert.equal(instance.root.userData.pwebWorldMonsterSelectedClip, 'walk');
    await bridge.applySafe({t: 'monsters', update: [{id: 7, motion: 'run', seq: 3}]});
    assert.equal(instance.root.userData.pwebWorldMonsterSelectedClip, 'run');

    const attack1 = await bridge.applySafe({t: 'monsterAct', id: 7, kind: 'attack', v: 0, seq: 10});
    assert.equal(attack1[0].accepted, true);
    assert.equal(presentation.currentAction?.kind, 'attack');
    presentation.update(10);
    const attack2 = await bridge.applySafe({t: 'monsterAct', id: 7, kind: 'attack', v: 0, seq: 11});
    assert.equal(attack2[0].accepted, true);
    assert.equal(instance.root.userData.pwebWorldMonsterActionSeq, 11);

    const hit = await bridge.applySafe({t: 'damage', from: 0, to: 7, amount: 9, kind: 'normal', hp: 91, mseq: 12});
    assert.equal(hit[0].accepted, true);
    assert.equal(presentation.currentHp, 91);
    assert.equal(instance.root.userData.pwebWorldMonsterMotion, 'damage');
    assert.equal(instance.root.userData.pwebWorldMonsterSelectedClip, 'damage');
    assert.equal(presentation.maxHp, 1, 'the public Monster state constructor defaults missing hpMax to 1; this is not the real gameplay maximum');
    assert.equal(instance.root.userData.pwebMonsterPresentationHp.maxHpEvidence, 'PWEB_DIRECT_CONSTRUCTOR_DEFAULT');
  } finally {
    bridge.dispose();
    manager.dispose();
  }
});

test('dead fallback and removed-dead fade match the public clip and 2.4s removal contracts', async () => {
  const {manager, bridge} = createWorld();
  try {
    await bridge.applySafe({t: 'monsters', add: [{id: 19, model: model('t_crystal_r'), x: 0, z: 0, angle: 0, motion: 'stand', seq: 1, hp: 1}]});
    await bridge.applySafe({t: 'monsters', add: [{id: 20, model: model('bguardian'), x: 2, z: 0, angle: 0, motion: 'stand', seq: 1, hp: 1}]});
    const target = bridge.get(19);
    const presentation = bridge.getPresentation(19);
    assert.ok(target && presentation);
    const instance = target.instance;
    const material = instance.entity.mesh.material[0];
    assert.equal(material.uniforms.opacity.value, 1);
    const directDead = bridge.get(20);
    assert.ok(directDead);
    await bridge.applySafe({t: 'monsters', update: [{id: 20, motion: 'dead', seq: 2}]});
    assert.equal(directDead.instance.root.userData.pwebWorldMonsterSelectedClip, 'dead', 'a package-declared dead clip is used as-is');
    await bridge.applySafe({t: 'monsters', remove: [20]});

    presentation.setSelected(true);
    presentation.setHovered(true);
    await bridge.applySafe({t: 'monsters', update: [{id: 19, motion: 'dead', seq: 2}]});
    assert.equal(instance.root.userData.pwebWorldMonsterSelectedClip, 'stand', 'missing dead clip follows the observed stand fallback');
    assert.equal(bridge.isTargetable(19), false);
    assert.equal(presentation.isSelected, false);
    assert.equal(presentation.isHovered, false);
    await bridge.applySafe({t: 'monsters', remove: [19]});
    assert.equal(manager.size, 2, 'visible dead models are retained during their fade');
    assert.equal(bridge.get(19), null, 'the world id is removed immediately');
    assert.equal(bridge.resolveTarget(instance.root), null, 'removed world target no longer resolves from its Object3D');

    bridge.update(1.2);
    assert.ok(material.uniforms.opacity.value < 1 && material.uniforms.opacity.value > 0, 'dissolve opacity begins after 35% of retention');
    assert.ok(instance.root.position.y < 0, 'the removal animation moves the corpse down');
    bridge.update(1.2);
    assert.equal(manager.size, 0);
    assert.equal(manager.pool.activeAllocationCount, 0);
    assert.equal(manager.resources.stats.assetReferences, 0);
    assert.equal(manager.resources.stats.textureReferences, 0);
    assert.equal(manager.resources.stats.assetEntries, 0);
  } finally {
    bridge.dispose();
    manager.dispose();
  }
});
