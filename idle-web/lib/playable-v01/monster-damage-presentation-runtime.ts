import * as THREE from 'three';
import {createPWebMonsterDamageVisual, type PWebMonsterDamageVisual} from './monster-damage-presentation';

export type PWebMonsterDamageRuntimeOptions = {
  readonly container: HTMLElement;
  readonly getCamera: () => THREE.Camera;
  readonly getViewport: () => {readonly width: number; readonly height: number};
  /** Monotonic millisecond clock; injectable so expiry can be tested deterministically. */
  readonly getNow?: () => number;
  /** Test seam and host customization; production defaults to a normal DOM div. */
  readonly createElement?: () => HTMLElement;
};

type ActiveDamage = {
  readonly runtimeId: string;
  readonly eventId: string;
  readonly worldId: number;
  readonly root: THREE.Object3D;
  readonly element: HTMLElement;
  readonly animation: Animation | null;
  readonly expiresAtMs: number;
  readonly kind: string;
  readonly amount: number;
};

/**
 * Runtime owner for the observed DOM damage-number fallback. The public canvas
 * atlas remains the primary renderer; this component reports PWEB_PARTIAL.
 */
export class PWebMonsterDamagePresentationRuntime {
  readonly classification = 'PWEB_PARTIAL' as const;
  private readonly options: PWebMonsterDamageRuntimeOptions;
  private readonly active = new Map<string, ActiveDamage>();
  private readonly eventIds = new Map<string, string>();
  private nextId = 1;
  private selectedWorldId: number | null = null;
  private disposed = false;

  constructor(options: PWebMonsterDamageRuntimeOptions) {this.options = options;}

  get activeCount(): number {return this.active.size;}
  get selectedTargetWorldId(): number | null {return this.selectedWorldId;}

  setSelectedTarget(worldId: number | null): void {
    this.assertLive();
    this.selectedWorldId = worldId;
  }

  add(input: {readonly worldId: number; readonly root: THREE.Object3D; readonly kind: string; readonly amount: number; readonly eventId?: string}): string | null {
    this.assertLive();
    if (!Number.isSafeInteger(input.worldId) || input.worldId < 0) throw new RangeError('Monster damage worldId must be a non-negative safe integer');
    const eventId = input.eventId ?? `damage-${this.nextId++}`;
    const eventKey = `${input.worldId}\u0000${eventId}`;
    const previousRuntimeId = this.eventIds.get(eventKey);
    if (previousRuntimeId) this.remove(previousRuntimeId);
    const runtimeId = `monster-damage-${this.nextId++}`;
    const now = this.now();
    const element = (this.options.createElement ?? (() => document.createElement('div')))();
    const row: ActiveDamage = {runtimeId, eventId, worldId: input.worldId, root: input.root, element, animation: null, expiresAtMs: now + 1100, kind: input.kind, amount: input.amount};
    this.active.set(runtimeId, row);
    this.eventIds.set(eventKey, runtimeId);
    this.position(row);
    if (!element.isConnected && element.parentElement !== this.options.container) this.options.container.appendChild(element);
    if (element.style.display === 'none') return runtimeId;
    if (typeof element.animate === 'function') {
      const animation = element.animate([
        {transform: 'translate(-50%, -50%)', opacity: 1},
        {transform: 'translate(-50%, -250%)', opacity: 0},
      ], {duration: 1100, easing: 'ease-out'});
      (row as {animation: Animation | null}).animation = animation;
      void animation.finished.then(() => this.remove(runtimeId), () => undefined);
    }
    return runtimeId;
  }

  /** Reprojects every active label, so camera movement and viewport resize stay in sync. */
  update(nowMs = this.now()): void {
    this.assertLive();
    if (!Number.isFinite(nowMs)) throw new RangeError('Monster damage presentation clock must be finite');
    for (const row of [...this.active.values()]) {
      if (nowMs >= row.expiresAtMs) {this.remove(row.runtimeId);continue;}
      this.position(row);
    }
  }

  removeMonster(worldId: number): number {
    this.assertLive();
    let removed = 0;
    for (const row of [...this.active.values()]) if (row.worldId === worldId) {this.remove(row.runtimeId);removed++;}
    if (this.selectedWorldId === worldId) this.selectedWorldId = null;
    return removed;
  }

  /**
   * Removes a label by its returned runtime ID, or by external event ID.
   * Event IDs are scoped to worldId; without a worldId only a unique match is
   * removed, so equal sequence values on two targets can never cross-delete.
   */
  remove(id: string, worldId?: number): boolean {
    let runtimeId = this.active.has(id) ? id : undefined;
    if (!runtimeId && worldId !== undefined) {
      runtimeId = this.eventIds.get(`${worldId}\u0000${id}`);
    } else if (!runtimeId) {
      const matches = [...this.active.values()].filter(row => row.eventId === id);
      if (matches.length === 1) runtimeId = matches[0].runtimeId;
      else if (matches.length > 1) return false;
    }
    if (!runtimeId) return false;
    const row = this.active.get(runtimeId);
    if (!row) return false;
    this.active.delete(row.runtimeId);
    this.eventIds.delete(`${row.worldId}\u0000${row.eventId}`);
    row.animation?.cancel();
    row.element.remove();
    return true;
  }

  /** Clears the presentation overlay at a world/stage boundary. */
  clearAll(): number {
    this.assertLive();
    const removed = this.active.size;
    for (const runtimeId of [...this.active.keys()]) this.remove(runtimeId);
    this.selectedWorldId = null;
    return removed;
  }

  dispose(): void {
    if (this.disposed) return;
    this.clearAll();
    this.disposed = true;
  }

  private position(row: ActiveDamage): void {
    const viewport = this.options.getViewport();
    const position = row.root.getWorldPosition(new THREE.Vector3());
    const visual: PWebMonsterDamageVisual | null = createPWebMonsterDamageVisual({
      position,
      camera: this.options.getCamera(),
      viewportWidth: viewport.width,
      viewportHeight: viewport.height,
      kind: row.kind,
      amount: row.amount,
    });
    if (!visual) {row.element.style.display = 'none';return;}
    row.element.textContent = visual.text;
    Object.assign(row.element.style, {
      position: 'absolute', left: `${visual.leftPx}px`, top: `${visual.topPx}px`,
      transform: visual.transformFrom, font: `bold ${visual.fontSize}px ${visual.fontFamily}`,
      color: visual.color, textShadow: visual.textShadow, pointerEvents: 'none',
      whiteSpace: 'nowrap', display: '',
    });
  }

  private assertLive(): void {if (this.disposed) throw new Error('Monster damage presentation runtime is disposed');}

  private now(): number {
    const value = this.options.getNow?.() ?? (typeof performance === 'undefined' ? Date.now() : performance.now());
    if (!Number.isFinite(value)) throw new RangeError('Monster damage presentation clock must be finite');
    return value;
  }
}
