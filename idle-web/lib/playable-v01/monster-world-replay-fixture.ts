/** Small V0.1 dev replay; models and coordinates are illustrative test input, not official spawns. */
export const PWEB_MONSTER_WORLD_REPLAY_V1: readonly unknown[] = Object.freeze([
  {t: 'monsters', add: [
    {id: 91001, model: 'char/monster/bguardian/bguardian', x: -90, z: 0, angle: 0, motion: 'stand', seq: 0, hp: 100, name: 'BGuardian'},
    {id: 91002, model: 'char/monster/goblinchief/goblinchief', x: 0, z: 20, angle: 1024, motion: 'stand', seq: 0, hp: 100, name: 'Goblin Chief'},
    {id: 91003, model: 'char/monster/iceserpent/iceserpent', x: 90, z: -20, angle: 2048, motion: 'stand', seq: 0, hp: 100, name: 'Ice Serpent'},
  ]},
  {t: 'monsters', update: [{id: 91002, x: 12, z: 28, angle: 896}]},
  {t: 'monsterAct', id: 91001, kind: 'attack', v: 0, seq: 1, targetId: 91002},
  {t: 'damage', from: 91001, to: 91002, amount: 17, kind: 'normal', hp: 83, mseq: 2},
  {t: 'monsters', update: [{id: 91003, motion: 'dead', seq: 4}]},
  {t: 'monsters', remove: [91003]},
  {t: 'monsters', remove: [91001, 91002]},
  {t: 'teleport', fieldId: 3, x: 0, z: 0},
]);
