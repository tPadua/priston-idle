import type {PWebCharacterMotionSelectors} from './pweb-character-animation-controller';

export type PWebSkillCharacterMotionReference = Readonly<{
  family: string;
  skeleton: string;
  bones: number;
  rawSkill: string;
  clip: string;
  state: string;
  map: number | null;
  jobs: number | null;
  items: readonly string[];
  events: readonly number[];
}>;

export type PWebSkillCharacterMotionEntry = Readonly<{
  code: string;
  publicVisualMotion: string;
  characterMotionReferenceStatus: string;
  characterMotionRefs: readonly PWebSkillCharacterMotionReference[];
}>;

export type PWebSkillPreviewContext = Readonly<{
  packageCode: string;
  family: string;
  skeleton: string;
  bones: number;
  mapId: number | null;
  jobCode: number | null;
  weaponCode: string | null;
  targetSelected: boolean;
}>;

export type PWebSkillPreviewResolution = Readonly<{
  status: 'PWEB_DIRECT' | 'PWEB_PARTIAL' | 'PWEB_UNKNOWN';
  entry: PWebSkillCharacterMotionEntry | null;
  reference: PWebSkillCharacterMotionReference | null;
  selectors: PWebCharacterMotionSelectors | null;
  previewAllowed: boolean;
  reason: string;
}>;

/** Resolves a visual-only clip from exact package/family/map/job/item evidence. */
export function resolvePWebSkillActionPreview(
  entries: readonly PWebSkillCharacterMotionEntry[],
  skillCode: string,
  context: PWebSkillPreviewContext,
): PWebSkillPreviewResolution {
  const entry = entries.find(candidate => candidate.code === skillCode) ?? null;
  const unavailable = (status: PWebSkillPreviewResolution['status'], reason: string): PWebSkillPreviewResolution =>
    Object.freeze({status, entry, reference: null, selectors: null, previewAllowed: false, reason});

  if (context.packageCode !== 'b001' || context.family !== 'M1' || context.skeleton !== 'm1bip' || context.bones !== 66) {
    return unavailable('PWEB_UNKNOWN', 'A direct local skill-motion preview is only established for b001 / M1 / m1bip / 66 bones.');
  }
  if (!entry || entry.characterMotionReferenceStatus !== 'PWEB_DIRECT_RAW_SKILL_LABEL') {
    return unavailable('PWEB_UNKNOWN', 'No exact public Character motion label is cross-referenced for this skill.');
  }
  if (context.mapId === null || context.jobCode === null || !context.weaponCode) {
    return unavailable('PWEB_PARTIAL', 'The current map, public job, or equipped weapon selector is unavailable.');
  }

  const matches = entry.characterMotionRefs.filter(reference =>
    reference.family === context.family &&
    reference.skeleton === context.skeleton &&
    reference.bones === context.bones &&
    reference.rawSkill === entry.publicVisualMotion &&
    reference.state === 'skill' &&
    reference.map === context.mapId &&
    reference.jobs === context.jobCode &&
    reference.items.includes(context.weaponCode!),
  );
  if (matches.length !== 1) {
    return unavailable(matches.length > 1 ? 'PWEB_PARTIAL' : 'PWEB_UNKNOWN', matches.length > 1
      ? 'More than one public motion remains for the exact current selectors.'
      : 'No exact public motion row matches the current map, job, and equipped weapon.');
  }

  const reference = matches[0];
  const selectors = Object.freeze({map: reference.map!, jobs: reference.jobs!, item: context.weaponCode, skill: reference.rawSkill});
  return Object.freeze({
    status: 'PWEB_DIRECT', entry, reference, selectors,
    previewAllowed: context.targetSelected,
    reason: context.targetSelected ? 'Exact public visual motion resolved; local clip preview only.' : 'Exact public visual motion resolved; select a target fixture to enable local preview.',
  });
}
