/** Immutable evidence anchor for the accepted V0.1 Golden package; IDs are not universal family rules. */
export const PWEB_GOLDEN_CHARACTER = Object.freeze({
  packageCode: 'b001',
  skeleton: 'char/tmabcd/m1bip',
  family: 'M1',
  bones: 66,
  publicJobCode: 1,
  publicJobName: 'Fighter',
  firstConfiguredHeadPackage: 'tmh-b01',
  clips: Object.freeze({
    stand: 'm10',
    walk: 'm16',
    run: 'm26',
    damage: 'm47',
    dead: 'm48',
    attack: 'm49',
  }),
});

export const PWEB_GOLDEN_ACTION_CLIPS = Object.freeze({
  ATTACK: PWEB_GOLDEN_CHARACTER.clips.attack,
  DAMAGE: PWEB_GOLDEN_CHARACTER.clips.damage,
  DEAD: PWEB_GOLDEN_CHARACTER.clips.dead,
});

export const PWEB_CHARACTER_FORWARD_AXIS_BY_PACKAGE = Object.freeze({
  [PWEB_GOLDEN_CHARACTER.packageCode]: 'LOCAL_POSITIVE_Z',
});
