export const PWEB_GOLDEN_CHARACTER: Readonly<{
  packageCode: string;
  skeleton: string;
  family: 'M1';
  bones: 66;
  publicJobCode: 1;
  publicJobName: 'Fighter';
  firstConfiguredHeadPackage: 'tmh-b01';
  clips: Readonly<{stand: 'm10'; walk: 'm16'; run: 'm26'; damage: 'm47'; dead: 'm48'; attack: 'm49'}>;
}>;
export const PWEB_GOLDEN_ACTION_CLIPS: Readonly<Record<'ATTACK' | 'DAMAGE' | 'DEAD', string>>;
export const PWEB_CHARACTER_FORWARD_AXIS_BY_PACKAGE: Readonly<Record<string, string>>;
export type PWebGoldenCharacterAction = 'ATTACK' | 'DAMAGE' | 'DEAD';
