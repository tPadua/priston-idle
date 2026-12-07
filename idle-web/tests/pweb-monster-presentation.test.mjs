import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {existsSync} from 'node:fs';
import {registerHooks} from 'node:module';
import * as THREE from 'three';

registerHooks({resolve(specifier, context, nextResolve) {
  if (specifier.startsWith('.') && context.parentURL?.startsWith('file:') && !/\.[cm]?[jt]sx?$/.test(specifier)) {
    const candidate = new URL(specifier, context.parentURL);
    for (const extension of ['.ts', '.js', '.mjs']) {
      const file = new URL(`${candidate.href}${extension}`);
      if (existsSync(file)) return nextResolve(file.href, context);
    }
  }
  return nextResolve(specifier, context);
}});

const {PWebMonsterPresentationController, formatPWebDamageLabel, PWEB_MONSTER_HOVER_TINT} = await import('../lib/playable-v01/monster-presentation-controller.ts');
const {resolveMonsterActionClip} = await import('../lib/playable-v01/monster-action-controller.ts');
const {V01_GOLDEN_MONSTERS} = await import('../lib/playable-v01/monster-catalog.ts');
const unknownReconciliation = JSON.parse(await readFile(new URL('../../MOBS/REPORTS/PWEB_MONSTER_GAMEPLAY_UNKNOWN_DECOMPOSITION_V1.json', import.meta.url), 'utf8'));

function createInstance() {
  const calls = [];
  const instance = {
    id: 'monster-test-1', alive: true, root: {userData: {}},
    entity: {mesh: {material: [{uniforms: {tint: {value: new THREE.Vector3()}}}]}},
    visualState: {currentState: 'attack'},
    requestAction(kind) {
      calls.push(['requestAction', kind]);
      return {eventKind: kind, transitionApplied: true, clip: `${kind}_01`, nextStateKnown: true, classification: 'DIRECT_PACKAGE'};
    },
    setSelected(value) {calls.push(['setSelected', value]);},
    technicalClipAvailable(name) {return ['damage', 'stand'].includes(name);},
    setTechnicalClip(name) {calls.push(['setTechnicalClip', name]);},
    update(delta) {calls.push(['update', delta]);return 16;},
    dispose() {calls.push(['dispose']);},
  };
  return {instance, calls};
}

test('damage labels follow the observed PWeb damage consumer', () => {
  assert.equal(formatPWebDamageLabel('miss', 0), 'Miss');
  assert.equal(formatPWebDamageLabel('block', 0), 'Block');
  assert.equal(formatPWebDamageLabel('evade', 0), 'Evade');
  assert.equal(formatPWebDamageLabel('defense', 0), 'Defense');
  assert.equal(formatPWebDamageLabel('critical', 17), '17!');
  assert.equal(formatPWebDamageLabel('normal', 17), '17');
});

test('damage updates only current HP and flinches only for a new mseq with positive HP', () => {
  const {instance, calls} = createInstance();
  const presentation = new PWebMonsterPresentationController(instance);
  const hit = presentation.applyDamage({t: 'damage', from: 0, to: 5, amount: 12, kind: 'normal', hp: 68, mseq: 4});
  assert.equal(hit.flinchRequested, true);
  assert.equal(hit.flinchClip, 'damage');
  assert.equal(hit.maxHp, null);
  assert.equal(presentation.currentHp, 68);
  assert.equal(presentation.maxHp, null);
  assert.deepEqual(calls.at(-1), ['setTechnicalClip', 'damage']);
  const duplicateSequence = presentation.applyDamage({t: 'damage', from: 0, to: 5, amount: 12, kind: 'normal', hp: 68, mseq: 4});
  assert.equal(duplicateSequence.flinchRequested, false, 'the same mseq updates presentation data without replaying the flinch');
  assert.equal(calls.filter(call => call[0] === 'setTechnicalClip' && call[1] === 'damage').length, 1);

  const zeroHp = presentation.applyDamage({t: 'damage', from: 0, to: 5, amount: 68, kind: 'normal', hp: 0, mseq: 5});
  assert.equal(zeroHp.flinchRequested, false);
  assert.equal(presentation.isDeathRequested, false, 'HP zero alone does not promote the `dead` motion');
  assert.equal(presentation.currentHp, 0);
  assert.deepEqual(calls.at(-1), ['setTechnicalClip', 'damage']);
});

test('action completion is exposed only when the resolved PWeb action has a known return', () => {
  const {instance} = createInstance();
  const presentation = new PWebMonsterPresentationController(instance);
  const result = presentation.requestAction('attack');
  assert.equal(result.transitionApplied, true);
  assert.equal(presentation.currentAction?.completion, 'RUNNING');
  instance.visualState.currentState = 'stand';
  assert.equal(presentation.update(.1), 16);
  assert.equal(presentation.currentAction?.completion, 'COMPLETED');
});

test('repeated accepted actions replace the active presentation sequence', () => {
  const {instance} = createInstance();
  const presentation = new PWebMonsterPresentationController(instance);
  presentation.requestAction('attack');
  const first = presentation.currentAction;
  presentation.requestAction('attack');
  const second = presentation.currentAction;
  assert.ok(first && second);
  assert.equal(second.sequence, first.sequence + 1);
  assert.equal(second.kind, 'attack');
  assert.equal(second.completion, 'RUNNING');
  instance.visualState.currentState = 'stand';
  presentation.update(.1);
  assert.equal(presentation.currentAction?.sequence, second.sequence, 'completion updates the current sequence record only');
  assert.equal(presentation.currentAction?.completion, 'COMPLETED');
});

test('selection and death metadata do not assume a 3D marker or start a dead clip', () => {
  const {instance, calls} = createInstance();
  const presentation = new PWebMonsterPresentationController(instance);
  presentation.setSelected(true);
  assert.equal(instance.root.userData.pwebMonsterPresentationSelected, true);
  const death = presentation.beginDeathPresentation();
  assert.equal(death.deadClipPlayed, false);
  assert.equal(death.retentionSeconds, 2.4);
  assert.equal(calls.some(call => call[0] === 'setTechnicalClip' && call[1] === 'dead'), false);
  presentation.dispose();
  assert.equal(calls.some(call => call[0] === 'dispose'), false, 'the presentation facade does not own the managed instance');
});

test('Monster hover uses the directly observed PWeb tint and clears it when hover ends', () => {
  const {instance} = createInstance();
  const presentation = new PWebMonsterPresentationController(instance);
  const tint = instance.entity.mesh.material[0].uniforms.tint.value;
  presentation.setHovered(true);
  assert.equal(presentation.isHovered, true);
  assert.deepEqual(tint.toArray(), [...PWEB_MONSTER_HOVER_TINT]);
  assert.equal(instance.root.userData.pwebMonsterPresentationHovered, true);
  presentation.setHovered(false);
  assert.deepEqual(tint.toArray(), [0, 0, 0]);
  assert.equal(instance.root.userData.pwebMonsterPresentationHovered, false);
  presentation.setHovered(true);
  presentation.beginDeathPresentation();
  assert.deepEqual(tint.toArray(), [0, 0, 0], 'death request clears hover tint');
  assert.equal(presentation.isHovered, false);
});

test('the three V0.1 Golden identities resolve strict attack and skill requests', () => {
  assert.deepEqual(V01_GOLDEN_MONSTERS.map(({slug, package: packageName}) => `${slug}/${packageName}`), [
    'bguardian/bguardian', 'goblinchief/goblinchief', 'iceserpent/iceserpent',
  ]);
  for (const identity of V01_GOLDEN_MONSTERS) {
    for (const kind of ['attack', 'skill']) {
      const result = resolveMonsterActionClip(identity, kind, {policy: 'STRICT_PWEB'});
      assert.equal(result.supported, true, `${identity.slug}/${identity.package} ${kind} supported`);
      assert.equal(result.policyAllowed, true, `${identity.slug}/${identity.package} ${kind} allowed`);
      assert.ok(result.clip, `${identity.slug}/${identity.package} ${kind} has a resolved clip`);
    }
  }
});

test('generic skill falls back to attack and does not claim an automatic completion', () => {
  const result = resolveMonsterActionClip({slug: 'armbeetle', package: 'armbeetle'}, 'skill', {policy: 'STRICT_PWEB', variantIndex: 3});
  assert.equal(result.supported, true);
  assert.equal(result.policyAllowed, true);
  assert.equal(result.fallbackUsed, true);
  assert.equal(result.selectedMotionState, 'attack');
  assert.equal(result.clip, 'attack');
  assert.equal(result.nextStateKnown, false);
  assert.equal(result.nextState, null);
});

test('an attack-named clip without a selectable motion is not promoted to an action', () => {
  const result = resolveMonsterActionClip({slug: 'bal_crystal', package: 'bal_crystal'}, 'attack', {policy: 'STRICT_PWEB'});
  assert.equal(result.supported, false);
  assert.equal(result.policyAllowed, false);
  assert.equal(result.transitionApplied, false);
  assert.equal(result.clip, null);
  assert.match(result.reason, /No declared model\.json motion/);
});

test('generic action completion remains unknown after time advances to stand', () => {
  const {instance} = createInstance();
  instance.requestAction = kind => ({
    eventKind: kind, transitionApplied: true, clip: 'attack', nextStateKnown: false,
    classification: 'GENERIC_CONTRACT_COMPATIBLE',
  });
  const presentation = new PWebMonsterPresentationController(instance);
  presentation.requestAction('attack');
  assert.equal(presentation.currentAction?.completion, 'UNKNOWN');
  instance.visualState.currentState = 'stand';
  presentation.update(10);
  assert.equal(presentation.currentAction?.completion, 'UNKNOWN', 'elapsed local time cannot invent the generic PWeb return callback');
});

test('the two fixed Duel packages retain direct one-shot completion evidence', () => {
  for (const identity of [{slug: 'bguardian', package: 'bguardian'}, {slug: 'death_knight', package: 'death_knight'}]) {
    const result = resolveMonsterActionClip(identity, 'attack', {policy: 'STRICT_PWEB'});
    assert.equal(result.classification, 'DIRECT_PACKAGE', `${identity.slug}/${identity.package}`);
    assert.equal(result.nextStateKnown, true, `${identity.slug}/${identity.package}`);
    assert.equal(result.nextState, 'stand');
  }
});

test('semantic unknown reconciliation promotes only the 68 exact generic skill-to-attack fallbacks', () => {
  assert.equal(unknownReconciliation.totals.originalUnknown, 290);
  assert.equal(unknownReconciliation.totals.resolvedByDirectGenericFallback, 68);
  assert.equal(unknownReconciliation.totals.reconciledKnown, 1066);
  assert.equal(unknownReconciliation.totals.reconciledUnknown, 222);
  for (const row of unknownReconciliation.promotedSkillPackages) {
    const result = resolveMonsterActionClip({slug: row.slug, package: row.package}, 'skill', {policy: 'STRICT_PWEB'});
    assert.equal(result.supported, true, `${row.slug}/${row.package}`);
    assert.equal(result.policyAllowed, true, `${row.slug}/${row.package}`);
    assert.equal(result.fallbackUsed, true, `${row.slug}/${row.package}`);
    assert.equal(result.selectedMotionState, 'attack', `${row.slug}/${row.package}`);
    assert.equal(result.clip, row.clip, `${row.slug}/${row.package}`);
    assert.equal(result.evidenceSource, 'PWEB_GENERIC_MONSTER_ACTION_CONSUMER');
  }
  const remainsUnknown = unknownReconciliation.rows.filter(row => row.state === 'skill' && row.reconciled_status === 'PWEB_UNKNOWN');
  assert.equal(remainsUnknown.length, 12);
  for (const row of remainsUnknown) {
    const result = resolveMonsterActionClip({slug: row.slug, package: row.package}, 'skill', {policy: 'STRICT_PWEB'});
    assert.equal(result.supported, false, `${row.slug}/${row.package}`);
    assert.equal(result.policyAllowed, false, `${row.slug}/${row.package}`);
  }
});
