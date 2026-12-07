export type PWebMonsterFxAction = 'attack' | 'skill' | 'beginAttack' | 'beginSkill' | 'events';
export type PWebMonsterAudioAction = 'attack' | 'skill' | 'damage' | 'dead' | 'neutral' | 'move';
export type PWebMonsterEffectStatus = 'KNOWN' | 'UNKNOWN' | 'MISSING';

export type PWebMonsterFxResolution = {
  readonly status: PWebMonsterEffectStatus;
  readonly code: string | null;
  readonly action: PWebMonsterFxAction;
  readonly assetIds: readonly string[];
  readonly reason: string;
};

export type PWebMonsterAudioResolution = {
  readonly status: PWebMonsterEffectStatus;
  readonly code: string | null;
  readonly action: PWebMonsterAudioAction;
  readonly paths: readonly string[];
  readonly existingPaths: readonly string[];
  readonly missingPaths: readonly string[];
  readonly reason: string;
  readonly playbackRequested: false;
};

/**
 * Resolves only an explicit package `fx` field through a caller-provided copy
 * of the public PWeb registry. It never derives a code from a slug or invents
 * an effect asset path. The caller owns lookup/existence checks.
 */
export function resolvePWebMonsterFx(input: {
  readonly packageFx?: unknown;
  readonly action: PWebMonsterFxAction;
  readonly registryLookup: (code: string, action: PWebMonsterFxAction) => readonly string[] | null;
  readonly assetExists: (assetId: string) => boolean;
}): PWebMonsterFxResolution {
  if (typeof input.packageFx !== 'string' || !input.packageFx.trim()) {
    return {status: 'UNKNOWN', code: null, action: input.action, assetIds: [], reason: 'The package has no explicit state.fx assignment.'};
  }
  const code = input.packageFx.trim().toUpperCase();
  const assetIds = input.registryLookup(code, input.action);
  if (!assetIds || assetIds.length === 0) return {status: 'UNKNOWN', code, action: input.action, assetIds: [], reason: 'The explicit package FX code has no observed, resolvable asset id for this action.'};
  const missing = assetIds.filter(asset => !input.assetExists(asset));
  if (missing.length) return {status: 'MISSING', code, action: input.action, assetIds, reason: `Observed registry returned ${missing.length} unresolved asset identifier(s).`};
  return {status: 'KNOWN', code, action: input.action, assetIds, reason: 'Exact package FX metadata resolved through the supplied observed registry.'};
}

/**
 * Resolves a Monster sound entry by the observed `state.fx` code and action.
 * Paths are returned verbatim; playback remains the host's explicit decision.
 */
export function resolvePWebMonsterAudio(input: {
  readonly packageFx?: unknown;
  readonly action: PWebMonsterAudioAction;
  readonly soundCatalog: Readonly<Record<string, Partial<Record<PWebMonsterAudioAction, readonly string[]>>>>;
  readonly assetExists: (path: string) => boolean;
}): PWebMonsterAudioResolution {
  if (typeof input.packageFx !== 'string' || !input.packageFx.trim()) {
    return {status: 'UNKNOWN', code: null, action: input.action, paths: [], existingPaths: [], missingPaths: [], reason: 'The package has no explicit state.fx assignment.', playbackRequested: false};
  }
  const code = input.packageFx.trim().toUpperCase();
  const paths = input.soundCatalog[code]?.[input.action];
  if (!Array.isArray(paths) || paths.length === 0) {
    return {status: 'UNKNOWN', code, action: input.action, paths: [], existingPaths: [], missingPaths: [], reason: 'The explicit sound code/action has no captured paths.', playbackRequested: false};
  }
  const existingPaths = paths.filter(input.assetExists);
  const missingPaths = paths.filter(path => !input.assetExists(path));
  return {
    status: missingPaths.length ? 'MISSING' : 'KNOWN', code, action: input.action,
    paths: [...paths], existingPaths, missingPaths,
    reason: missingPaths.length ? `${missingPaths.length} captured sound path(s) are unavailable locally.` : 'All captured sound paths exist locally; playback was not requested.',
    playbackRequested: false,
  };
}
