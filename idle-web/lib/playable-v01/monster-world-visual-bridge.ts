import * as THREE from 'three';
import {getPlayableMonsterPackage, type PlayableMonsterIdentity} from './monster-catalog';
import {PlayableMonsterManager, type PlayableMonsterInstance} from './monster-manager';
import {PWebMonsterWorldRegistry} from './monster-world-registry';
import {PWebMonsterPresentationController} from './monster-presentation-controller';
import {safelyParsePWebGameFrames, safelyParsePWebWorldMonsterMessage} from './monster-world-protocol';
import type {
  PWebWorldDamageMessage,
  PWebWorldMonsterActionMessage,
  PWebWorldLiveMonstersMessage,
  PWebWorldMonsterMessage,
  PWebWorldMonsterState,
  PWebWorldMonstersMessage,
  PWebWorldMonsterUpdate,
  PWebWorldTeleportMessage,
  PWebWorldValidationClass,
} from './monster-world-protocol';

export type PWebWorldAssetMappingStatus = 'WORLD_REFERENCED_AND_LOCAL' | 'WORLD_REFERENCED_NOT_IN_CORPUS' | 'PWEB_ASSET_NOT_CAPTURED';
export type PWebWorldAssetResolution = {
  readonly status: PWebWorldAssetMappingStatus;
  readonly model: string;
  readonly identity: PlayableMonsterIdentity | null;
  readonly reason: string;
};

export type PWebMonsterWorldBridgeOptions = {
  /** Connection/server namespace; public evidence does not prove ids are global across servers. */
  readonly serverScope: string;
  /** Reproduces PWeb's stage ground lookup when y is absent; return undefined to use fy then 0. */
  readonly resolveFloorY?: (x: number, z: number, floorHint: number | null | undefined) => number | null | undefined;
  readonly onAssetResolution?: (resolution: PWebWorldAssetResolution, worldId: number) => void;
  readonly onError?: (error: unknown, worldId: number) => void;
  /** Explicit opt-in structured diagnostics; this bridge never writes to console. */
  readonly debug?: boolean;
  readonly onDebugEvent?: (event: PWebMonsterWorldDebugEvent) => void;
  /** Public Mge enables the removal dissolve by default; callers may match a disabled world setting. */
  readonly dissolveRemovedDeadModels?: boolean;
};

export type PWebMonsterWorldDebugEvent = {
  readonly serverScope: string;
  readonly eventType: string;
  readonly worldId?: number;
  readonly accepted: boolean;
  readonly reason: PWebMonsterWorldApplyResult['reason'];
  readonly classification: PWebWorldValidationClass;
};

export type PWebMonsterWorldTarget = {
  readonly worldId: number;
  readonly serverScope: string;
  readonly instanceId: string;
  readonly object: THREE.Group;
  readonly instance: PlayableMonsterInstance;
  /** Read-only snapshot of the single world/registry state source for this visual. */
  readonly state: Readonly<PWebWorldMonsterState>;
};

type SpawnToken = object;
type DeadCorpse = {instanceId: string};
export type PWebMonsterWorldApplyResult = {
  readonly accepted: boolean;
  readonly reason: 'APPLIED' | 'DUPLICATE_ADD_IGNORED' | 'UNKNOWN_ID_IGNORED' | 'UNKNOWN_EVENT' | 'ASSET_UNAVAILABLE' | 'VISUAL_ACTION_UNRESOLVED' | 'CLEARED' | 'INVALID_EVENT' | 'EVENT_ERROR';
  readonly classification?: PWebWorldValidationClass;
  readonly detail?: string;
  readonly worldId?: number;
  readonly instanceId?: string;
  readonly asset?: PWebWorldAssetResolution;
};

const PWEB_ANGLE_UNITS = 4096;

/** Raw PWeb heading units to the generic Monster model's Three.js Y rotation. */
export function pwebMonsterAngleToRadians(angle: number): number {
  if (!Number.isFinite(angle)) throw new RangeError('PWeb Monster angle must be finite');
  return Math.PI - angle * Math.PI * 2 / PWEB_ANGLE_UNITS;
}

/**
 * The generic World consumer passes state.model directly to its model loader.
 * This local catalog bridge recognizes only the exact canonical path template;
 * it never resolves a Monster by display name or fuzzy matching.
 */
export function resolvePWebWorldMonsterAsset(model: string): PWebWorldAssetResolution {
  const match = /^char\/monster\/([^/]+)\/([^/]+)$/.exec(model);
  if (!match) return {status: 'PWEB_ASSET_NOT_CAPTURED', model, identity: null, reason: 'World model path is not an exact catalog-backed char/monster/<slug>/<package> path.'};
  const identity = {slug: match[1], package: match[2]};
  const entry = getPlayableMonsterPackage(identity.slug, identity.package);
  if (!entry) return {status: 'WORLD_REFERENCED_NOT_IN_CORPUS', model, identity, reason: 'Canonical world model identity has no relation in the local 184-relation catalog.'};
  if (entry.runtimeStatus !== 'RUNTIME_PASS') return {status: 'PWEB_ASSET_NOT_CAPTURED', model, identity, reason: `Catalog relation is not runtime available (${entry.runtimeStatus}).`};
  return {status: 'WORLD_REFERENCED_AND_LOCAL', model, identity, reason: 'Exact canonical world model path resolves to a locally runtime-validated slug/package relation.'};
}

/**
 * Monster world protocol -> existing MonsterManager bridge. It owns only the
 * visual instances it spawns; package identity never doubles as world ID.
 */
export class PWebMonsterWorldVisualBridge {
  readonly registry = new PWebMonsterWorldRegistry();
  readonly manager: PlayableMonsterManager;
  readonly serverScope: string;
  private readonly options: PWebMonsterWorldBridgeOptions;
  private readonly visualIds = new Map<string, string>();
  private readonly tokens = new Map<string, SpawnToken>();
  private readonly pending = new Map<string, Promise<void>>();
  private readonly spawnFailures = new Map<string, string>();
  private readonly corpses: DeadCorpse[] = [];
  private readonly presentations = new Map<string, PWebMonsterPresentationController>();
  private disposed = false;

  constructor(manager: PlayableMonsterManager, options: PWebMonsterWorldBridgeOptions) {
    if (!options.serverScope.trim()) throw new TypeError('PWeb Monster world bridge requires a non-empty serverScope');
    this.manager = manager;
    this.serverScope = options.serverScope;
    this.options = options;
  }

  /** Tolerant event boundary: invalid rows become local results; valid siblings still dispatch. */
  async apply(message: PWebWorldMonsterMessage): Promise<readonly PWebMonsterWorldApplyResult[]> {
    return this.applySafe(message);
  }

  async applySafe(input: unknown): Promise<readonly PWebMonsterWorldApplyResult[]> {
    if (this.disposed) return [{accepted: false, reason: 'EVENT_ERROR', classification: 'V01_RUNTIME_SAFETY', detail: 'world bridge is disposed'}];
    const parsed = safelyParsePWebWorldMonsterMessage(input);
    const results: PWebMonsterWorldApplyResult[] = [];
    if (parsed.message) {
      try {
        const applied = await this.applyParsed(parsed.message);
        results.push(...applied.map(result => this.classifyResult(parsed.message!.t, result)));
      } catch (error) {
        results.push({accepted: false, reason: 'EVENT_ERROR', classification: 'V01_RUNTIME_SAFETY', detail: errorText(error)});
        this.notifyError(error, Number.NaN);
      }
    }
    for (const validationIssue of parsed.issues) {
      const result: PWebMonsterWorldApplyResult = {accepted: false, reason: 'INVALID_EVENT', classification: validationIssue.classification, detail: `${validationIssue.path}: ${validationIssue.message}`};
      results.push(result);
      this.logEvent(String(recordType(input) ?? 'invalid'), undefined, result);
    }
    return results;
  }

  /** Decodes a concatenated frame batch and isolates bounded bad frames while continuing later ones. */
  async applyFrameBatchSafe(input: ArrayBuffer | Uint8Array): Promise<readonly PWebMonsterWorldApplyResult[]> {
    if (this.disposed) return [{accepted: false, reason: 'EVENT_ERROR', classification: 'V01_RUNTIME_SAFETY', detail: 'world bridge is disposed'}];
    const parsed = safelyParsePWebGameFrames(input);
    const results: PWebMonsterWorldApplyResult[] = [];
    const items = [
      ...parsed.frames.map(frame => ({offset: frame.offset, frame})),
      ...parsed.issues.map(frameIssue => ({offset: frameIssue.offset, frameIssue})),
    ].sort((left, right) => left.offset - right.offset);
    for (const item of items) {
      if ('frame' in item) {
        if (item.frame.message) results.push(...await this.applySafe(item.frame.message));
      } else {
        const frameIssue = item.frameIssue;
        const result: PWebMonsterWorldApplyResult = {accepted: false, reason: 'INVALID_EVENT', classification: frameIssue.classification, detail: `byte ${frameIssue.offset} ${frameIssue.path}: ${frameIssue.message}`};
        results.push(result);
        this.logEvent('frame', undefined, result);
      }
    }
    return results;
  }

  /** Applies a validated public generic `t` message, preserving add/update/remove order. */
  private async applyParsed(message: PWebWorldMonsterMessage): Promise<readonly PWebMonsterWorldApplyResult[]> {
    const results: PWebMonsterWorldApplyResult[] = [];
    switch (message.t) {
      case 'monsters': {
        const packet = message as PWebWorldMonstersMessage;
        const newlyStartedAdds: number[] = [];
        for (const state of packet.add ?? []) {
          const key = this.key(state.id);
          const pendingBefore = this.pending.get(key);
          let result: PWebMonsterWorldApplyResult;
          try {result = this.applyAdd(state);}
          catch (error) {result = {accepted: false, reason: 'EVENT_ERROR', classification: 'V01_RUNTIME_SAFETY', detail: errorText(error), worldId: state.id};this.notifyError(error, state.id);}
          results.push(result);
          if (result.accepted && this.pending.get(key) && this.pending.get(key) !== pendingBefore) newlyStartedAdds.push(state.id);
        }
        for (const update of packet.update ?? []) {
          try {results.push(this.applyUpdate(update));}
          catch (error) {results.push({accepted: false, reason: 'EVENT_ERROR', classification: 'V01_RUNTIME_SAFETY', detail: errorText(error), worldId: update.id});this.notifyError(error, update.id);}
        }
        for (const id of packet.remove ?? []) {
          try {results.push(this.applyRemove(id));}
          catch (error) {results.push({accepted: false, reason: 'EVENT_ERROR', classification: 'V01_RUNTIME_SAFETY', detail: errorText(error), worldId: id});this.notifyError(error, id);}
        }
        // Await only loads started by these adds and still present after this packet.
        // A later remove/update packet must remain processable while a model fetch is pending.
        const addLoads = newlyStartedAdds
          .filter(id => this.registry.get(this.serverScope, id))
          .map(id => this.pending.get(this.key(id)))
          .filter((load): load is Promise<void> => !!load);
        await Promise.all(addLoads);
        for (const id of newlyStartedAdds) {
          const key = this.key(id);
          const detail = this.spawnFailures.get(key);
          if (!detail) continue;
          this.spawnFailures.delete(key);
          this.registry.remove(this.serverScope, id);
          const failed = this.classifyResult('monsters', {accepted: false, reason: 'EVENT_ERROR', classification: 'V01_RUNTIME_SAFETY', detail, worldId: id});
          const index = results.findIndex(result => result.worldId === id && result.reason === 'APPLIED');
          if (index >= 0) results[index] = failed;
        }
        return results;
      }
      case 'monsterAct':
        return [this.applyAction(message as PWebWorldMonsterActionMessage)];
      case 'damage':
        return [this.applyDamage(message as PWebWorldDamageMessage)];
      case 'liveMonsters': {
        const liveMonsters = message as PWebWorldLiveMonstersMessage;
        let updated = 0;
        for (const row of liveMonsters.list) updated += this.registry.relabel(this.serverScope, row.ids, row.name, row.level);
        return [{accepted: updated > 0, reason: updated ? 'APPLIED' : 'UNKNOWN_ID_IGNORED'}];
      }
      case 'teleport':
        this.applyMapTransition(message as PWebWorldTeleportMessage);
        return [{accepted: true, reason: 'CLEARED'}];
      default:
        return [{accepted: false, reason: 'UNKNOWN_EVENT'}];
    }
  }

  private classifyResult(eventType: string, result: PWebMonsterWorldApplyResult): PWebMonsterWorldApplyResult {
    const classification = result.classification ?? (
      result.reason === 'UNKNOWN_EVENT' || result.reason === 'VISUAL_ACTION_UNRESOLVED'
        ? 'PWEB_UNKNOWN'
        : result.reason === 'EVENT_ERROR'
          ? 'V01_RUNTIME_SAFETY'
          : 'PWEB_DIRECT'
    );
    const classified = {...result, classification};
    this.logEvent(eventType, result.worldId, classified);
    return classified;
  }

  private logEvent(eventType: string, worldId: number | undefined, result: PWebMonsterWorldApplyResult): void {
    if (!this.options.debug || !this.options.onDebugEvent) return;
    try {this.options.onDebugEvent({serverScope: this.serverScope, eventType, ...(worldId === undefined ? {} : {worldId}), accepted: result.accepted, reason: result.reason, classification: result.classification ?? 'PWEB_UNKNOWN'});} catch { /* diagnostics never interrupt registry work */ }
  }

  private notifyError(error: unknown, worldId: number): void {
    try {this.options.onError?.(error, worldId);} catch { /* diagnostics never interrupt registry work */ }
  }

  /** Advances current visuals and PWeb's observed 2.4-second removed-dead-model lifetime. */
  update(deltaSeconds: number): number {
    this.assertLive();
    if (!Number.isFinite(deltaSeconds) || deltaSeconds < 0) throw new RangeError('World Monster update delta must be finite and non-negative');
    let bytes = 0;
    const ownedIds = new Set([...this.visualIds.values(), ...this.corpses.map(corpse => corpse.instanceId)]);
    for (const instanceId of ownedIds) {
      const instance = this.manager.get(instanceId);
      if (!instance) continue;
      const presentation = this.presentations.get(instanceId);
      bytes += presentation ? presentation.update(deltaSeconds) : instance.update(deltaSeconds);
    }
    for (let index = this.corpses.length - 1; index >= 0; index--) {
      const corpse = this.corpses[index];
      if (!this.presentations.get(corpse.instanceId)?.isRemovalComplete) continue;
      this.removeVisual(corpse.instanceId);
      this.corpses.splice(index, 1);
    }
    return bytes;
  }

  get(worldId: number): PWebMonsterWorldTarget | null {
    const record = this.registry.get(this.serverScope, worldId);
    const instanceId = this.visualIds.get(this.key(worldId));
    const instance = instanceId ? this.manager.get(instanceId) : undefined;
    return record && instance ? this.toTarget(record.id, instance) : null;
  }

  /** Presentation facade for a live world id; integrators need not access clip internals. */
  getPresentation(worldId: number): PWebMonsterPresentationController | null {
    const instanceId = this.visualIds.get(this.key(worldId));
    return instanceId ? this.presentations.get(instanceId) ?? null : null;
  }

  list(): readonly PWebMonsterWorldTarget[] {
    return this.registry.list(this.serverScope).flatMap(record => {
      const instanceId = this.visualIds.get(this.key(record.id));
      const instance = instanceId ? this.manager.get(instanceId) : undefined;
      return instance ? [this.toTarget(record.id, instance)] : [];
    });
  }

  targetable(): readonly PWebMonsterWorldTarget[] {
    return this.list().filter(target => this.isTargetable(target.worldId));
  }

  isTargetable(worldId: number): boolean {
    const record = this.registry.get(this.serverScope, worldId);
    const instanceId = this.visualIds.get(this.key(worldId));
    return !!record && isPWebWorldTargetable(record.state) && !!instanceId && this.manager.registry.isTargetable(instanceId);
  }

  /** Resolves a raycast hit to both server id and its local manager instance. */
  resolveTarget(object: THREE.Object3D): PWebMonsterWorldTarget | null {
    let current: THREE.Object3D | null = object;
    while (current) {
      const worldId = current.userData?.pwebWorldMonsterId;
      const scope = current.userData?.pwebWorldMonsterScope;
      if (scope === this.serverScope && Number.isSafeInteger(worldId)) {
        const target = this.get(worldId as number);
        return target && this.isTargetable(target.worldId) ? target : null;
      }
      current = current.parent;
    }
    return null;
  }

  /** PWeb teleport clears Monster views; callers may use this for the same resume/map lifecycle. */
  clear(): number {
    this.assertLive();
    return this.clearOwnedInstances();
  }

  dispose(): void {
    if (this.disposed) return;
    this.clearOwnedInstances();
    this.disposed = true;
  }

  private applyAdd(state: PWebWorldMonsterState): PWebMonsterWorldApplyResult {
    const added = this.registry.add(this.serverScope, state);
    if (!added) return {accepted: false, reason: 'DUPLICATE_ADD_IGNORED', worldId: state.id};
    const resolution = resolvePWebWorldMonsterAsset(state.model);
    this.options.onAssetResolution?.(resolution, state.id);
    if (!resolution.identity) return {accepted: true, reason: 'ASSET_UNAVAILABLE', worldId: state.id, asset: resolution};

    const key = this.key(state.id);
    this.spawnFailures.delete(key);
    const token: SpawnToken = {};
    this.tokens.set(key, token);
    const promise = this.manager.spawn({
      ...resolution.identity,
      x: state.x,
      y: resolveWorldY(state, this.options.resolveFloorY),
      z: -state.z,
      rotation: [0, pwebMonsterAngleToRadians(state.angle), 0],
      ...(state.scale === undefined ? {} : {scale: state.scale}),
    }).then(instance => {
      if (this.disposed || this.tokens.get(key) !== token || !this.registry.get(this.serverScope, state.id)) {
        this.manager.remove(instance.id);
        return;
      }
      const current = this.registry.get(this.serverScope, state.id)!;
      this.visualIds.set(key, instance.id);
      this.tagInstance(instance, state.id);
      const presentation = new PWebMonsterPresentationController(instance, {hp: current.state.hp, hpMax: current.state.hpMax as number | undefined});
      this.presentations.set(instance.id, presentation);
      if (!sameWorldTransform(state, current.state)) this.applyTransform(instance, current.state);
      presentation.applyWorldMotion(current.state.motion, current.state.seq, true);
      this.syncTargetability(instance, current.state);
    }).catch(error => {
      this.spawnFailures.set(key, errorText(error));
      this.notifyError(error, state.id);
    }).finally(() => {
      if (this.pending.get(key) === promise) this.pending.delete(key);
    });
    this.pending.set(key, promise);
    return {accepted: true, reason: 'APPLIED', worldId: state.id, asset: resolution};
  }

  private applyUpdate(update: PWebWorldMonsterUpdate): PWebMonsterWorldApplyResult {
    const previous = this.registry.get(this.serverScope, update.id);
    const current = this.registry.update(this.serverScope, update);
    if (!current || !previous) return {accepted: false, reason: 'UNKNOWN_ID_IGNORED', worldId: update.id};
    const instanceId = this.visualIds.get(this.key(update.id));
    const instance = instanceId ? this.manager.get(instanceId) : undefined;
    if (instance) {
      this.applyTransform(instance, current.state);
      this.presentations.get(instance.id)?.applyWorldMotion(current.state.motion, current.state.seq, false);
      this.syncTargetability(instance, current.state);
    }
    // PWeb shallow-merges state but does not reload an already-created model on `model` updates.
    return {accepted: true, reason: 'APPLIED', worldId: update.id, ...(instance ? {instanceId: instance.id} : {})};
  }

  private applyAction(action: PWebWorldMonsterActionMessage): PWebMonsterWorldApplyResult {
    const record = this.registry.get(this.serverScope, action.id);
    const instanceId = this.visualIds.get(this.key(action.id));
    const instance = instanceId ? this.manager.get(instanceId) : undefined;
    if (!record || !instance || !isPWebWorldAlive(record.state)) return {accepted: false, reason: 'UNKNOWN_ID_IGNORED', worldId: action.id};
    const resolution = this.presentations.get(instance.id)?.requestWorldAction(action.kind, action.seq, action.v)
      ?? instance.requestAction(action.kind, {policy: 'STRICT_PWEB', variantIndex: action.v});
    if (resolution.transitionApplied) {
      this.registry.update(this.serverScope, {id: action.id, motion: 'attack', seq: action.seq});
    }
    return {accepted: resolution.transitionApplied, reason: resolution.transitionApplied ? 'APPLIED' : 'VISUAL_ACTION_UNRESOLVED', detail: resolution.reason, worldId: action.id, instanceId: instance.id};
  }

  private applyDamage(damage: PWebWorldDamageMessage): PWebMonsterWorldApplyResult {
    const previous = this.registry.get(this.serverScope, damage.to);
    if (!previous) return {accepted: false, reason: 'UNKNOWN_ID_IGNORED', worldId: damage.to};
    let current = this.registry.update(this.serverScope, {id: damage.to, hp: damage.hp});
    const instanceId = this.visualIds.get(this.key(damage.to));
    const instance = instanceId ? this.manager.get(instanceId) : undefined;
    let flinchRequested = false;
    if (instance) {
      flinchRequested = this.presentations.get(instance.id)?.applyDamage(damage).flinchRequested ?? false;
    }
    if (!instance && damage.mseq !== undefined && damage.hp > 0 && previous.state.motion !== 'dead' && damage.mseq !== previous.state.seq) {
      flinchRequested = true;
    }
    if (flinchRequested && damage.mseq !== undefined) current = this.registry.update(this.serverScope, {id: damage.to, motion: 'damage', seq: damage.mseq});
    // The PWeb damage consumer records current hp; hp<=0 alone does not set motion=dead.
    if (instance) this.syncTargetability(instance, current!.state);
    return {accepted: true, reason: 'APPLIED', worldId: damage.to, ...(instance ? {instanceId: instance.id} : {})};
  }

  private applyRemove(worldId: number): PWebMonsterWorldApplyResult {
    const key = this.key(worldId);
    this.spawnFailures.delete(key);
    const record = this.registry.remove(this.serverScope, worldId);
    if (!record) return {accepted: false, reason: 'UNKNOWN_ID_IGNORED', worldId};
    this.tokens.delete(key);
    const instanceId = this.visualIds.get(key);
    this.visualIds.delete(key);
    if (!instanceId) return {accepted: true, reason: 'APPLIED', worldId};
    const instance = this.manager.get(instanceId);
    if (instance) this.syncTargetability(instance, {...record.state, motion: 'dead'});
    if (record.state.motion === 'dead' && instance?.root.visible) {
      // PWeb unregisters the id immediately, then retains a dead visible model for 2.4 seconds.
      this.presentations.get(instanceId)?.beginRemovalFade(this.options.dissolveRemovedDeadModels ?? true);
      this.corpses.push({instanceId});
    } else this.removeVisual(instanceId);
    return {accepted: true, reason: 'APPLIED', worldId, instanceId};
  }

  private applyMapTransition(_message: PWebWorldTeleportMessage): void {
    this.clearOwnedInstances();
  }

  private applyTransform(instance: PlayableMonsterInstance, state: PWebWorldMonsterState): void {
    instance.root.position.set(state.x, resolveWorldY(state, this.options.resolveFloorY), -state.z);
    instance.root.rotation.y = pwebMonsterAngleToRadians(state.angle);
  }

  private syncTargetability(instance: PlayableMonsterInstance, state: PWebWorldMonsterState): void {
    const record = this.manager.registry.get(instance.id);
    if (record) record.alive = isPWebWorldTargetable(state);
    // Do not call instance.setAlive(false): PWeb dead models stay visible until remove/fade.
    instance.root.userData.pwebWorldAlive = state.motion !== 'dead';
  }

  private tagInstance(instance: PlayableMonsterInstance, worldId: number): void {
    instance.root.userData.pwebWorldMonsterId = worldId;
    instance.root.userData.pwebWorldMonsterScope = this.serverScope;
    instance.root.userData.monsterEntityId = instance.id;
  }

  private toTarget(worldId: number, instance: PlayableMonsterInstance): PWebMonsterWorldTarget {
    const state = this.registry.get(this.serverScope, worldId)?.state;
    if (!state) throw new Error(`Monster world state ${worldId} disappeared while resolving its visual target`);
    return {worldId, serverScope: this.serverScope, instanceId: instance.id, object: instance.root, instance, state: {...state}};
  }

  private clearOwnedInstances(): number {
    const ids = new Set([...this.visualIds.values(), ...this.corpses.map(corpse => corpse.instanceId)]);
    for (const pending of this.pending.values()) void pending;
    this.visualIds.clear();
    this.tokens.clear();
    this.pending.clear();
    this.spawnFailures.clear();
    this.corpses.length = 0;
    this.registry.clear(this.serverScope);
    for (const id of ids) this.removeVisual(id);
    return ids.size;
  }

  private removeVisual(instanceId: string): void {
    this.presentations.get(instanceId)?.dispose();
    this.presentations.delete(instanceId);
    this.manager.remove(instanceId);
  }

  private key(worldId: number): string {return `${this.serverScope}\u0000${worldId}`;}
  private assertLive(): void {if (this.disposed) throw new Error('PWeb Monster world bridge is disposed');}
}

export function isPWebWorldTargetable(state: PWebWorldMonsterState): boolean {
  return isPWebWorldAlive(state) && !state.owner;
}

export function isPWebWorldAlive(state: PWebWorldMonsterState): boolean {return state.motion !== 'dead';}

function errorText(error: unknown): string {return error instanceof Error ? error.message : String(error);}
function recordType(input: unknown): unknown {return input && typeof input === 'object' && !Array.isArray(input) ? (input as Record<string, unknown>).t : undefined;}

function resolveWorldY(
  state: PWebWorldMonsterState,
  resolver: PWebMonsterWorldBridgeOptions['resolveFloorY'],
): number {
  if (typeof state.y === 'number') return state.y;
  const floorY = resolver?.(state.x, -state.z, state.fy);
  if (typeof floorY === 'number' && Number.isFinite(floorY)) return floorY;
  if (typeof state.fy === 'number' && Number.isFinite(state.fy)) return state.fy;
  // This is the generic PWeb Age fallback when neither floor lookup nor fy resolves.
  return 0;
}

function sameWorldTransform(left: PWebWorldMonsterState, right: PWebWorldMonsterState): boolean {
  return left.x === right.x && left.y === right.y && left.z === right.z && left.angle === right.angle && left.fy === right.fy;
}
