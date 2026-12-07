import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {register} from 'node:module';

register(new URL('./pweb-typescript-extension-loader.mjs', import.meta.url), import.meta.url);

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const read = relative => fs.readFileSync(path.join(repoRoot, relative));
const source = JSON.parse(read('idle-web/game-data/pweb-mine-1-monsters.json'));
const originalParity = JSON.parse(read('MOBS/REPORTS/MINA_ORIGINAL_PWEB_MOTION_FRAME_PARITY_V1.json'));
const parityByIdentity = new Map(originalParity.packages.map(row => [
  `${row.slug}/${row.package}`,
  new Map(row.comparisons.filter(item => item.classification === 'EXACT_FRAME_EXTENT').map(item => [item.state, item])),
]));
const {parsePWebMonsterPackage} = await import('../lib/runtime-v2/pweb-monster-asset.ts');
const {decodePWebMonsterPose, pwebMonsterClipExtent, selectPWebMonsterSample} = await import('../lib/runtime-v2/pweb-monster-runtime.ts');
const {MonsterAnimationController} = await import('../lib/playable-v01/monster-animation-controller.ts');
const {MonsterVisualStateController} = await import('../lib/playable-v01/monster-visual-state-controller.ts');

const semanticStates = ['stand', 'walk', 'run', 'attack', 'skill', 'damage', 'dead'];

function fakeVisualEntity(asset) {
  return {
    asset,
    currentClip: null,
    currentFrame: 0,
    selectClip(name) { this.currentClip = name; this.currentFrame = 0; },
    update() { return 1; },
  };
}

test('os oito pacotes da Mina decodificam todos os clipes publicados e mantêm o estado PWeb explícito', () => {
  assert.equal(source.stage, 'mine-1');
  assert.equal(source.monsters.length, 8);

  const report = [];
  for (const monster of source.monsters) {
    const base = `MOBS/RAW/${monster.package}/${monster.package}.model`;
    const asset = parsePWebMonsterPackage(
      {slug: monster.slug, package: monster.package},
      read(`${base}.json`),
      read(`${base}.bin`),
    );
    const clips = asset.metadata.clips ?? {};
    assert.ok(clips.stand, `${monster.package} has no stand clip`);

    for (const [name, clip] of Object.entries(clips)) {
      const extent = pwebMonsterClipExtent(clip);
      for (const frame of [0, extent / 2, extent]) {
        const pose = decodePWebMonsterPose(asset, clip, selectPWebMonsterSample(clip, frame));
        assert.equal(pose.length, asset.metadata.bones * 12, `${monster.package}/${name}@${frame}`);
        assert.ok(pose.every(Number.isFinite), `${monster.package}/${name}@${frame}`);
      }
    }

    const visual = new MonsterVisualStateController(
      new MonsterAnimationController(fakeVisualEntity(asset), asset),
      asset,
    );
    const states = Object.fromEntries(semanticStates.map(state => {
      const strict = visual.resolve(state, 'STRICT_PWEB');
      const experimental = visual.resolve(state, 'V01_EXPERIMENTAL');
      const sourceFrameParity = parityByIdentity.get(`${monster.slug}/${monster.package}`)?.has(state) ?? false;
      return [state, {
        strict: strict.classification,
        strictPlayable: strict.playable,
        experimentalPlayable: experimental.playable,
        selectedClip: strict.playable ? strict.clip : experimental.playable ? experimental.clip : null,
        packageClipExists: Boolean(clips[state]),
        sourceFrameParity,
      }];
    }));

    for (const state of ['walk', 'dead']) {
      const row = states[state];
      if (row.sourceFrameParity && row.packageClipExists) {
        assert.equal(row.strict, 'INFERRED_METADATA', `${monster.package}/${state}: source parity is inferred, not direct`);
        assert.equal(row.strictPlayable, false, `${monster.package}/${state}: strict PWeb requires direct or generic runtime evidence`);
        assert.equal(row.experimentalPlayable, true, `${monster.package}/${state}: explicit experimental mapping uses verified source-frame parity`);
        assert.equal(row.selectedClip, state, `${monster.package}/${state}: select the parity-matched PWeb clip`);
      } else {
        assert.equal(row.strict, 'UNKNOWN', `${monster.package}/${state}: no exact cross-source parity evidence`);
        assert.equal(row.strictPlayable, false, `${monster.package}/${state}: unknown mapping is never playable`);
        assert.equal(row.experimentalPlayable, false, `${monster.package}/${state}: unknown mapping is never playable`);
      }
    }

    for (const [state, row] of Object.entries(states)) {
      if (!row.strictPlayable && !row.experimentalPlayable) continue;
      const result = visual.play(state, {policy: row.strictPlayable ? 'STRICT_PWEB' : 'V01_EXPERIMENTAL'});
      assert.equal(result.transitionApplied, true, `${monster.package}/${state}`);
      assert.equal(visual.currentTechnicalClip, row.selectedClip, `${monster.package}/${state} selected clip`);
      visual.update(0.05);
    }

    report.push({monster: monster.name, identity: `${monster.slug}/${monster.package}`, clips: Object.keys(clips), states});
    visual.dispose();
  }

  assert.equal(report.length, 8);
  const sealcrasher = report.find(row => row.identity === 'sealcrasher/sealcrasher');
  const iceworm = report.find(row => row.identity === 'iceworm/iceworm');
  assert.equal(sealcrasher.states.attack.packageClipExists, false, 'Selamento Explosivo has no technical attack clip');
  assert.equal(sealcrasher.states.skill.strictPlayable, true, 'Selamento Explosivo skill remains available');
  assert.equal(sealcrasher.states.dead.packageClipExists, false, 'Selamento Explosivo has no technical death clip');
  assert.equal(iceworm.states.walk.packageClipExists, false, 'Verme do Gelo has no technical walk clip');
  assert.equal(iceworm.states.damage.packageClipExists, false, 'Verme do Gelo has no technical damage clip');
  assert.equal(report.filter(row => row.states.attack.strictPlayable).length, 7, 'seven packages expose generic attack mapping');
  assert.equal(report.filter(row => row.states.walk.experimentalPlayable).length, 7, 'seven Original/PWeb pairs provide exact walk frame extents');
  assert.equal(report.filter(row => row.states.dead.experimentalPlayable).length, 7, 'seven Original/PWeb pairs provide exact death frame extents');
  assert.equal(report.filter(row => row.states.dead.strictPlayable).length, 0, 'no inferred death mapping is promoted to strict PWeb');
  process.stdout.write(`Mina animation readiness: ${report.length} mobs, ${report.reduce((sum, row) => sum + row.clips.length, 0)} technical clips decoded; attack mapped in 7/8; Original/PWeb frame parity maps walk/death experimentally in 7/8 each.\n`);
});
