/**
 * Data-only contracts backed by observed PWeb field names. These interfaces do
 * not implement local stat, combat, damage, or experience formulas.
 */
export interface CharacterPrimaryStats {
  readonly str: number;
  readonly spi: number;
  readonly tal: number;
  readonly dex: number;
  readonly health: number;
  readonly statPoints: number;
}

/** Server-derived fields remain opaque until their names and formulas are authoritative. */
export interface CharacterDerivedStats {
  readonly values: Readonly<Record<string, number | null>>;
  readonly evidence: 'PWEB_DIRECT' | 'PWEB_PARTIAL' | 'PWEB_UNKNOWN' | 'PWEB_AUTH_REQUIRED';
}

export interface ExperienceState {
  readonly exp: number;
  readonly expLevel: number;
  readonly expNext: number;
}

export type CombatAuthorityKind = 'PWEB_AUTH_REQUIRED' | 'PWEB_SERVER_AUTHORITY' | 'V02_LOCAL_COMBAT';

/** Adapter seam only; the caller supplies PWeb/server-backed request and response shapes. */
export interface CombatAuthorityAdapter<TCommand = unknown, TResult = unknown> {
  readonly authority: CombatAuthorityKind;
  execute(command: TCommand): Promise<TResult>;
}

/** Raw observed allocation operation names; payloads and acceptance remain server-owned. */
export interface CharacterStatAllocationAdapter<TRequest = unknown, TResult = unknown> {
  addStat(request: TRequest): Promise<TResult>;
  undoStat(request: TRequest): Promise<TResult>;
  statCommit(request: TRequest): Promise<TResult>;
}
