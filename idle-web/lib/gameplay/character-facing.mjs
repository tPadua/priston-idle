export const SOURCE_ANGLE_360 = 4096;
export const SOURCE_ANGLE_180 = 2048;
export const CHARACTER_MODEL_VISUAL_FORWARD_AXIS = 'LOCAL_NEGATIVE_Z';
import {PWEB_GOLDEN_CHARACTER, PWEB_CHARACTER_FORWARD_AXIS_BY_PACKAGE} from '../playable-v01/pweb-character-evidence.mjs';
// The PWeb b001 package used by Playable V0.1 has the opposite local forward
// axis from the legacy Fighter model rendered by StageViewer. This is a
// V0.1 render alignment inferred from the accepted package and manual visual
// report; it is not a declared PWeb orientation contract.
export const PLAYABLE_CHARACTER_FORWARD_AXIS_BY_PACKAGE = Object.freeze({
  [PWEB_GOLDEN_CHARACTER.packageCode]: PWEB_CHARACTER_FORWARD_AXIS_BY_PACKAGE[PWEB_GOLDEN_CHARACTER.packageCode],
});
const publicClassBodies=new Set(['a001','b001','c001','d001','ma001','mb001','mc001','md001']);
const usesB001PositiveZForward = packageCode =>publicClassBodies.has(packageCode);

const normalizeHeading = heading => ((Math.trunc(heading) % SOURCE_ANGLE_360) + SOURCE_ANGLE_360) % SOURCE_ANGLE_360;

/** Convert source gameplay heading to the imported character's render yaw. */
export function sourceHeadingToCharacterRenderYaw(heading) {
  return normalizeHeading(heading + SOURCE_ANGLE_180) * Math.PI * 2 / SOURCE_ANGLE_360;
}

/** Legacy StageViewer Fighter front is local -Z. */
export function characterVisualForwardFromRenderYaw(yaw) {
  return {x: -Math.sin(yaw), z: -Math.cos(yaw)};
}

/** Convert source heading to the render yaw for a known Playable V0.1 package. */
export function sourceHeadingToPlayableCharacterRenderYaw(heading, packageCode) {
  if (usesB001PositiveZForward(packageCode)) {
    return normalizeHeading(heading) * Math.PI * 2 / SOURCE_ANGLE_360;
  }
  return sourceHeadingToCharacterRenderYaw(heading);
}

/** Return the package-local forward vector after the supplied render yaw. */
export function playableCharacterVisualForwardFromRenderYaw(yaw, packageCode) {
  if (usesB001PositiveZForward(packageCode)) {
    return {x: Math.sin(yaw), z: Math.cos(yaw)};
  }
  return characterVisualForwardFromRenderYaw(yaw);
}
