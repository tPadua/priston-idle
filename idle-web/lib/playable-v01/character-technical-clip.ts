import {PWEB_GOLDEN_CHARACTER} from './pweb-character-evidence.mjs';

/** Picks an existing metadata key only; clip IDs carry no gameplay-state claim here. */
export function selectPlayableCharacterTechnicalClip(
  packageCode: string,
  clips: Readonly<Record<string, unknown>>,
  requestedClipId?: string,
): string {
  if (requestedClipId) {
    if (Object.hasOwn(clips, requestedClipId)) return requestedClipId;
    throw new RangeError(`PWeb character skeleton does not declare technical clip ${requestedClipId}`);
  }
  if (packageCode === PWEB_GOLDEN_CHARACTER.packageCode && Object.hasOwn(clips, PWEB_GOLDEN_CHARACTER.clips.stand)) return PWEB_GOLDEN_CHARACTER.clips.stand;
  const firstDeclared = Object.keys(clips)[0];
  if (!firstDeclared) throw new Error(`PWeb character skeleton has no technical clips for ${packageCode}`);
  return firstDeclared;
}
