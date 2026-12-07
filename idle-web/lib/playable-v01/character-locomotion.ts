export type PlayableLocomotionState = 'IDLE' | 'WALK' | 'RUN';

export type PlayableLocomotionSelection = Readonly<{
  clipId: string;
  changed: boolean;
  available: boolean;
}>;

/** Selects only clips already loaded and semantically proven for this package. */
export class PlayableCharacterLocomotion {
  private currentClipId: string;
  private readonly idleClipId: string;
  private readonly walkClipId: string | null;
  private readonly runClipId: string | null;

  constructor(
    idleClipId: string,
    walkClipId: string | null,
    runClipId: string | null = null,
    initialClipId = idleClipId,
  ) {
    this.idleClipId = idleClipId;
    this.walkClipId = walkClipId;
    this.runClipId = runClipId;
    this.currentClipId = initialClipId;
  }

  get activeClipId(): string {return this.currentClipId;}

  setState(state: PlayableLocomotionState): PlayableLocomotionSelection {
    const available = state === 'IDLE' || (state === 'WALK' ? this.walkClipId !== null : this.runClipId !== null);
    const requestedClipId = state === 'WALK'
      ? this.walkClipId ?? this.idleClipId
      : state === 'RUN'
        ? this.runClipId ?? this.walkClipId ?? this.idleClipId
        : this.idleClipId;
    const changed = requestedClipId !== this.currentClipId;
    this.currentClipId = requestedClipId;
    return {clipId: this.currentClipId, changed, available};
  }
}
