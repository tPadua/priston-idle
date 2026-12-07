import type {PWebMonsterWorldApplyResult} from './monster-world-visual-bridge';
import type {PWebMonsterDamagePresentationRuntime} from './monster-damage-presentation-runtime';
import type {PWebMonsterV02Facade, PWebMonsterV02Handle} from './monster-v02-facade';

/** Local V02 combat events only; this is intentionally not a second wire protocol. */
export type PWebMonsterLocalCombatEvent =
  | {readonly type: 'action'; readonly worldId: number; readonly kind: 'attack' | 'skill'; readonly variantIndex?: number}
  | {readonly type: 'damage'; readonly from: number; readonly to: number; readonly amount: number; readonly kind: string; readonly hp: number; readonly mseq?: number}
  | {readonly type: 'death'; readonly worldId: number};

export type PWebMonsterPlayerAttackRequest = {
  readonly type: 'playerAttackRequest';
  readonly target: PWebMonsterV02Handle['target'];
  readonly slug: string;
  readonly package: string;
  readonly classification: 'V02_LOCAL_COMBAT';
  readonly damageAuthority: 'EXTERNAL_GAMEPLAY_OWNER';
};

export type PWebMonsterDropHandoff = {
  readonly worldId: number;
  readonly runtimeId: string;
  readonly slug: string;
  readonly package: string;
  readonly position: Readonly<{x: number; y: number; z: number}>;
  readonly classification: 'V02_LOCAL_COMBAT';
  readonly dropRules: 'NOT_PROVIDED';
};

/** Routes local combat callbacks into the existing facade and optional damage overlay. */
export class PWebMonsterLocalCombatAdapter {
  readonly classification = 'V02_LOCAL_COMBAT' as const;
  private readonly facade: PWebMonsterV02Facade;
  private readonly damagePresentation?: PWebMonsterDamagePresentationRuntime;

  constructor(facade: PWebMonsterV02Facade, damagePresentation?: PWebMonsterDamagePresentationRuntime) {
    this.facade = facade;
    this.damagePresentation = damagePresentation;
  }

  async apply(event: PWebMonsterLocalCombatEvent): Promise<readonly PWebMonsterWorldApplyResult[]> {
    switch (event.type) {
      case 'action': return this.facade.action(event.worldId, event.kind, event.variantIndex ?? 0);
      case 'damage': {
        const results = await this.facade.damage(event);
        const target = results.some(result => result.accepted) ? this.facade.get(event.to) : null;
        if (target) this.damagePresentation?.add({worldId: event.to, root: target.object, kind: event.kind, amount: event.amount, ...(event.mseq === undefined ? {} : {eventId: `mseq-${event.mseq}`})});
        return results;
      }
      case 'death': return this.facade.death(event.worldId);
    }
  }

  /** Stable target tuple for the Principal's Player attack request; no damage is applied here. */
  playerAttackTarget(worldId: number): PWebMonsterPlayerAttackRequest | null {
    const handle = this.facade.get(worldId);
    if (!handle || !this.facade.isTargetable(worldId)) return null;
    return {
      type: 'playerAttackRequest', target: handle.target, slug: handle.slug, package: handle.package,
      classification: 'V02_LOCAL_COMBAT', damageAuthority: 'EXTERNAL_GAMEPLAY_OWNER',
    };
  }

  /** Monster attack/skill visual request. It selects only a package-declared technical action. */
  requestMonsterAction(worldId: number, kind: 'attack' | 'skill', variantIndex = 0): Promise<readonly PWebMonsterWorldApplyResult[]> {
    return this.facade.action(worldId, kind, variantIndex);
  }

  /** Information handoff only; the Principal supplies all drop rules and ownership. */
  dropHandoff(worldId: number): PWebMonsterDropHandoff | null {
    const handle = this.facade.get(worldId);
    if (!handle) return null;
    return {
      worldId, runtimeId: handle.runtimeId, slug: handle.slug, package: handle.package,
      position: {x: handle.object.position.x, y: handle.object.position.y, z: handle.object.position.z},
      classification: 'V02_LOCAL_COMBAT', dropRules: 'NOT_PROVIDED',
    };
  }

  async remove(worldId: number): Promise<readonly PWebMonsterWorldApplyResult[]> {
    const results = await this.facade.remove(worldId);
    this.damagePresentation?.removeMonster(worldId);
    return results;
  }

  /** PWeb stage-boundary handoff: clear this Monster world and all transient damage labels. */
  stageSwap(): number {
    this.damagePresentation?.clearAll();
    return this.facade.clearStage();
  }

  update(deltaSeconds: number, nowMs?: number): number {
    const uploaded = this.facade.update(deltaSeconds);
    this.damagePresentation?.update(nowMs);
    return uploaded;
  }

  /** Ends the adapter-owned presentation and facade lifetime together. */
  dispose(): void {
    this.damagePresentation?.dispose();
    this.facade.dispose();
  }
}
