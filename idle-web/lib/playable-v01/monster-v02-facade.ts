import type {PWebMonsterWorldApplyResult, PWebMonsterWorldTarget, PWebMonsterWorldVisualBridge} from './monster-world-visual-bridge';

export type PWebMonsterV02Spawn = {
  readonly worldId: number;
  readonly slug: string;
  readonly package: string;
  readonly x: number;
  readonly y?: number;
  readonly z: number;
  readonly angle?: number;
  readonly scale?: number;
  readonly hp?: number;
  readonly hpMax?: number;
  readonly name?: string;
  readonly level?: number;
};

export type PWebMonsterV02Handle = {
  readonly worldId: number;
  readonly runtimeId: string;
  readonly slug: string;
  readonly package: string;
  readonly object: PWebMonsterWorldTarget['object'];
  readonly target: {readonly worldId: number; readonly runtimeId: string; readonly object: PWebMonsterWorldTarget['object']};
  readonly name: string | null;
  readonly worldName: string | null;
  readonly elitePrefix: null;
  readonly elitePrefixEvidence: 'PWEB_UNKNOWN';
  readonly bossTag: boolean | null;
  readonly level: number | null;
  readonly currentHp: number | null;
  readonly maxHp: number | null;
  readonly hpMaxDisplayEvidence: 'PWEB_DIRECT_WORLD_FIELD' | 'PWEB_DIRECT_CONSTRUCTOR_DEFAULT';
};

export type PWebMonsterV02VisualMode = 'PWEB_STRICT' | 'ENHANCED';
export type PWebMonsterV02EnhancedVisualContext = Pick<PWebMonsterV02Handle, 'worldId' | 'runtimeId' | 'slug' | 'package' | 'object'>;
export type PWebMonsterV02FacadeOptions = {
  /** Defaults to PWeb output. This mode does not change existing material or shader behavior. */
  readonly visualMode?: PWebMonsterV02VisualMode;
  /** Opt-in hook for Principal-owned supplemental visuals; return a disposer for overlays/resources. */
  readonly decorateEnhancedVisual?: (context: PWebMonsterV02EnhancedVisualContext) => void | (() => void);
};

type EnhancedVisualLease = {readonly worldId: number; readonly runtimeId: string; readonly dispose: () => void};

/**
 * Narrow V02 integration surface over the existing world bridge. The bridge
 * remains the only owner of world state, presentation state, targetability,
 * visual resources and removal lifecycle.
 */
export class PWebMonsterV02Facade {
  private sequence = 1;
  private disposed = false;
  private readonly bridge: PWebMonsterWorldVisualBridge;
  private readonly options: PWebMonsterV02FacadeOptions;
  private readonly enhancedVisuals = new Map<string, EnhancedVisualLease>();
  readonly visualMode: PWebMonsterV02VisualMode;

  constructor(bridge: PWebMonsterWorldVisualBridge, options: PWebMonsterV02FacadeOptions = {}) {
    this.bridge = bridge;
    this.options = options;
    this.visualMode = options.visualMode ?? 'PWEB_STRICT';
    if (this.visualMode === 'ENHANCED' && !options.decorateEnhancedVisual) {
      throw new TypeError('ENHANCED Monster visuals require an explicit Principal-owned decorator');
    }
  }

  async spawn(input: PWebMonsterV02Spawn): Promise<PWebMonsterV02Handle> {
    this.assertLive();
    const model = `char/monster/${input.slug}/${input.package}`;
    const result = await this.bridge.applySafe({t: 'monsters', add: [{
      id: input.worldId,
      model,
      x: input.x,
      ...(input.y === undefined ? {} : {y: input.y}),
      z: input.z,
      angle: input.angle ?? 0,
      motion: 'stand',
      seq: this.nextSequence(),
      ...(input.scale === undefined ? {} : {scale: input.scale}),
      ...(input.hp === undefined ? {} : {hp: input.hp}),
      ...(input.hpMax === undefined ? {} : {hpMax: input.hpMax}),
      ...(input.name === undefined ? {} : {name: input.name}),
      ...(input.level === undefined ? {} : {level: input.level}),
    }]});
    this.assertAccepted(result, `spawn Monster ${input.slug}/${input.package}`);
    const target = this.bridge.get(input.worldId);
    if (!target) throw new Error(`Monster ${input.worldId} was accepted but has no local visual instance`);
    const handle = toHandle(target);
    await this.decorateEnhanced(handle);
    return handle;
  }

  get(worldId: number): PWebMonsterV02Handle | null {
    const target = this.bridge.get(worldId);
    return target ? toHandle(target) : null;
  }

  isTargetable(worldId: number): boolean {return this.bridge.isTargetable(worldId);}

  hover(worldId: number, hovered: boolean): boolean {
    this.assertLive();
    const presentation = this.bridge.getPresentation(worldId);
    if (!presentation) return false;
    presentation.setHovered(hovered);
    return true;
  }

  select(worldId: number, selected: boolean): boolean {
    this.assertLive();
    const presentation = this.bridge.getPresentation(worldId);
    if (!presentation) return false;
    presentation.setSelected(selected);
    return true;
  }

  async action(worldId: number, kind: 'attack' | 'skill', variantIndex = 0): Promise<readonly PWebMonsterWorldApplyResult[]> {
    this.assertLive();
    return this.bridge.applySafe({t: 'monsterAct', id: worldId, kind, v: variantIndex, seq: this.nextSequence()});
  }

  async damage(input: {readonly from: number; readonly to: number; readonly amount: number; readonly kind: string; readonly hp: number; readonly mseq?: number}): Promise<readonly PWebMonsterWorldApplyResult[]> {
    this.assertLive();
    return this.bridge.applySafe({t: 'damage', ...input});
  }

  /** Routes a position/motion update through the one shared PWeb world state source. */
  async move(input: {readonly worldId: number; readonly x: number; readonly z: number; readonly y?: number; readonly angle?: number; readonly motion?: 'stand' | 'walk' | 'run'; readonly seq?: number}): Promise<readonly PWebMonsterWorldApplyResult[]> {
    this.assertLive();
    if (![input.x, input.z, ...(input.y === undefined ? [] : [input.y]), ...(input.angle === undefined ? [] : [input.angle])].every(Number.isFinite)) {
      throw new RangeError('Monster move coordinates and angle must be finite');
    }
    return this.bridge.applySafe({t: 'monsters', update: [{
      id: input.worldId,
      x: input.x,
      z: input.z,
      ...(input.y === undefined ? {} : {y: input.y}),
      ...(input.angle === undefined ? {} : {angle: input.angle}),
      ...(input.motion === undefined ? {} : {motion: input.motion}),
      seq: input.seq ?? this.nextSequence(),
    }]});
  }

  /** External movement state only; this facade contains no pathfinding or AI. */
  setMovement(input: {readonly worldId: number; readonly x: number; readonly z: number; readonly y?: number; readonly angle?: number; readonly motion: 'stand' | 'walk' | 'run'; readonly seq?: number}): Promise<readonly PWebMonsterWorldApplyResult[]> {
    return this.move(input);
  }

  /**
   * Replaces an identity by the observed remove+add lifecycle. PWeb's shallow
   * `model` update does not reload an existing visual, so this method never
   * pretends that an update packet hot-swaps the package.
   */
  async replacePackage(input: PWebMonsterV02Spawn): Promise<PWebMonsterV02Handle> {
    this.assertLive();
    if (this.bridge.get(input.worldId)) {
      const removed = await this.remove(input.worldId);
      this.assertAccepted(removed, `remove Monster ${input.worldId} before package replacement`);
    }
    return this.spawn(input);
  }

  async death(worldId: number): Promise<readonly PWebMonsterWorldApplyResult[]> {
    this.assertLive();
    return this.bridge.applySafe({t: 'monsters', update: [{id: worldId, motion: 'dead', seq: this.nextSequence()}]});
  }

  update(deltaSeconds: number): number {
    this.assertLive();
    const uploaded = this.bridge.update(deltaSeconds);
    this.releaseStaleEnhancedVisuals();
    return uploaded;
  }

  async remove(worldId: number): Promise<readonly PWebMonsterWorldApplyResult[]> {
    this.assertLive();
    const results = await this.bridge.applySafe({t: 'monsters', remove: [worldId]});
    this.releaseEnhancedForWorld(worldId);
    return results;
  }

  /** Clears this bridge's Monster world at a stage boundary and releases opt-in decorations. */
  clearStage(): number {
    this.assertLive();
    const cleared = this.bridge.clear();
    this.releaseAllEnhancedVisuals();
    return cleared;
  }

  /** Ends this facade's bridge lifetime; the bridge remains the single state/resource owner. */
  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.releaseAllEnhancedVisuals();
    this.bridge.dispose();
  }

  private async decorateEnhanced(handle: PWebMonsterV02Handle): Promise<void> {
    if (this.visualMode !== 'ENHANCED') return;
    let cleanup: void | (() => void);
    try {
      cleanup = this.options.decorateEnhancedVisual!({
        worldId: handle.worldId, runtimeId: handle.runtimeId, slug: handle.slug,
        package: handle.package, object: handle.object,
      });
    } catch (error) {
      await this.remove(handle.worldId);
      throw error;
    }
    if (typeof cleanup === 'function') {
      this.enhancedVisuals.set(handle.runtimeId, {worldId: handle.worldId, runtimeId: handle.runtimeId, dispose: cleanup});
    }
  }

  private releaseEnhancedForWorld(worldId: number): void {
    for (const [runtimeId, lease] of this.enhancedVisuals) {
      if (lease.worldId !== worldId) continue;
      this.enhancedVisuals.delete(runtimeId);
      try {lease.dispose();} catch { /* supplemental cleanup cannot interrupt Monster removal */}
    }
  }

  private releaseAllEnhancedVisuals(): void {
    for (const lease of this.enhancedVisuals.values()) {
      try {lease.dispose();} catch { /* supplemental cleanup cannot interrupt bridge disposal */}
    }
    this.enhancedVisuals.clear();
  }

  private releaseStaleEnhancedVisuals(): void {
    for (const [runtimeId, lease] of this.enhancedVisuals) {
      if (this.bridge.get(lease.worldId)?.instanceId === runtimeId) continue;
      this.enhancedVisuals.delete(runtimeId);
      try {lease.dispose();} catch { /* supplemental cleanup cannot interrupt world update */}
    }
  }

  private assertLive(): void {if (this.disposed) throw new Error('PWeb Monster V02 facade is disposed');}

  private nextSequence(): number {return this.sequence++;}

  private assertAccepted(results: readonly PWebMonsterWorldApplyResult[], action: string): void {
    const failure = results.find(result => !result.accepted);
    if (failure) throw new Error(`Could not ${action}: ${failure.reason}${failure.detail ? ` (${failure.detail})` : ''}`);
  }
}

function toHandle(target: PWebMonsterWorldTarget): PWebMonsterV02Handle {
  return {
    worldId: target.worldId,
    runtimeId: target.instanceId,
    slug: target.instance.slug,
    package: target.instance.package,
    object: target.object,
    target: {worldId: target.worldId, runtimeId: target.instanceId, object: target.object},
    name: target.state.name ?? null,
    worldName: target.state.name ?? null,
    // Public target nameplates can add an elite prefix, but the prefix source
    // is not established by the captured Monster world contract.
    elitePrefix: null,
    elitePrefixEvidence: 'PWEB_UNKNOWN',
    bossTag: typeof target.state.boss === 'boolean' ? target.state.boss : null,
    level: target.state.level ?? null,
    currentHp: target.state.hp ?? 1,
    maxHp: typeof target.state.hpMax === 'number' ? target.state.hpMax : 1,
    hpMaxDisplayEvidence: typeof target.state.hpMax === 'number' ? 'PWEB_DIRECT_WORLD_FIELD' : 'PWEB_DIRECT_CONSTRUCTOR_DEFAULT',
  };
}
