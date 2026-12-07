import {getPlayableCharacterPackage, type PlayableCharacterPackage} from './character-catalog';

/** Identity-safe selection result: a model package is not promoted to an authenticated character. */
export type PlayableV02CharacterConfiguration = Readonly<{
  modelPackage: string;
  skeleton: string;
  family: PlayableCharacterPackage['family'];
  bones: number;
  identityEvidence: 'PWEB_PARTIAL';
  name: null;
  jobCode: null;
  gender: null;
  serverCharacterId: null;
}>;

export function createPlayableV02CharacterConfiguration(packageCode: string): PlayableV02CharacterConfiguration {
  const entry = getPlayableCharacterPackage(packageCode);
  if (!entry) throw new RangeError(`Unknown PWeb character model package: ${packageCode}`);
  return Object.freeze({
    modelPackage: entry.package,
    skeleton: entry.skeleton,
    family: entry.family,
    bones: entry.bones,
    identityEvidence: 'PWEB_PARTIAL',
    name: null,
    jobCode: null,
    gender: null,
    serverCharacterId: null,
  });
}
