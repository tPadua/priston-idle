export const PWEB_FACING_REPRESENTATIVES = Object.freeze([
  Object.freeze({family: 'M1', package: 'b001'}),
  Object.freeze({family: 'M2', package: 'mfh_b01b'}),
  Object.freeze({family: 'M3', package: 'mmh_d01b'}),
  Object.freeze({family: 'M4', package: 'tmh_c01b'}),
  Object.freeze({family: 'M5', package: 'mfh_c01b'}),
] as const);

export const PWEB_FACING_MOVEMENT_MODES = Object.freeze([
  Object.freeze({mode: 'W', vector: Object.freeze({x: 0, z: 1})}),
  Object.freeze({mode: 'A', vector: Object.freeze({x: -1, z: 0})}),
  Object.freeze({mode: 'S', vector: Object.freeze({x: 0, z: -1})}),
  Object.freeze({mode: 'D', vector: Object.freeze({x: 1, z: 0})}),
  Object.freeze({mode: 'WA', vector: Object.freeze({x: -1, z: 1})}),
  Object.freeze({mode: 'WD', vector: Object.freeze({x: 1, z: 1})}),
  Object.freeze({mode: 'SA', vector: Object.freeze({x: -1, z: -1})}),
  Object.freeze({mode: 'SD', vector: Object.freeze({x: 1, z: -1})}),
  Object.freeze({mode: 'CLICK_DIRECTIONAL', vector: null}),
] as const);

export const PWEB_FACING_CANDIDATE_TRANSFORMS = Object.freeze([
  'UNRESOLVED',
  'SOURCE_HEADING',
  'SOURCE_HEADING_PLUS_180',
  'SOURCE_HEADING_PLUS_90',
  'SOURCE_HEADING_MINUS_90',
] as const);

export type PWebFacingVote = 'FACING_CORRETO' | 'INVERTIDO_180' | 'ESQUERDA_90' | 'DIREITA_90' | 'OUTRO';
export type PWebFacingManualStatus = PWebFacingVote | 'PENDING_USER_REVIEW' | 'LOCAL_POSITIVE_Z_CONFIRMED';
export type PWebFacingMatrixVote = Readonly<{
  vote: PWebFacingVote;
  movementVector: Readonly<{x: number; z: number}>;
  heading: number;
  renderYaw: number;
  notes: string;
  recordedAt: string;
}>;

/**
 * Generate all family/direction rows while keeping b001's prior local +Z
 * correction package-scoped. Other families remain an unresolved candidate
 * until a reviewer explicitly selects and records a transform.
 */
export function buildPWebFacingMatrixRows(
  votes: Readonly<Record<string, PWebFacingMatrixVote | undefined>>,
  transforms: Readonly<Record<string, string | undefined>>,
) {
  return PWEB_FACING_REPRESENTATIVES.flatMap(representative => PWEB_FACING_MOVEMENT_MODES.map(({mode, vector}) => {
    const key = `${representative.family}:${mode}`;
    const vote = votes[key];
    const isB001 = representative.package === 'b001';
    return Object.freeze({
      family: representative.family,
      package: representative.package,
      movement_mode: mode,
      heading_transform: isB001 ? 'LOCAL_POSITIVE_Z_CONFIRMED' : transforms[representative.family] ?? 'UNRESOLVED',
      manual_status: vote?.vote ?? (isB001 ? 'LOCAL_POSITIVE_Z_CONFIRMED' : 'PENDING_USER_REVIEW'),
      movement_vector: vote?.movementVector ?? vector,
      heading: vote?.heading ?? null,
      render_yaw: vote?.renderYaw ?? null,
      notes: vote?.notes ?? (isB001 ? 'Baseline confirmed for b001 only; do not generalize to M2–M5.' : ''),
      recorded_at: vote?.recordedAt ?? null,
    });
  }));
}

export function resolveFacingCandidateYaw(heading: number, packageCode: string, transform: string): number | null {
  if (!Number.isFinite(heading)) return null;
  const turn = (Math.trunc(heading) * Math.PI * 2) / 4096;
  if (packageCode === 'b001') return turn;
  switch (transform) {
    case 'SOURCE_HEADING': return turn;
    case 'SOURCE_HEADING_PLUS_180': return turn + Math.PI;
    case 'SOURCE_HEADING_PLUS_90': return turn + Math.PI / 2;
    case 'SOURCE_HEADING_MINUS_90': return turn - Math.PI / 2;
    default: return null;
  }
}
