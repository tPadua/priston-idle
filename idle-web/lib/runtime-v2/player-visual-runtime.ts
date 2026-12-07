import * as THREE from 'three';
import type {AnimationPlayerV2} from './animation-player';
import type {BonePool} from './bone-pool';
import {resolvePlayerRuntimeV2Clip} from './player-runtime-policy.mjs';

export type PlayerVisualFrame = {motion: string; sourceTick: number; position: THREE.Vector3; heading: number; visible: boolean; armor: string; headVisible: boolean};
export interface PlayerVisualRuntime {
  readonly kind: 'V1'|'V2';
  setPosition(position: THREE.Vector3): void;
  setHeading(heading: number): void;
  setMotion(motion: string): void;
  setSourceTick(sourceTick: number): void;
  setVisible(visible: boolean): void;
  setEquipment(armor: string): void;
  setHead(visible: boolean): void;
  update(): string|null;
  dispose(): void;
}

abstract class BasePlayerVisualRuntime implements PlayerVisualRuntime {
  abstract readonly kind: 'V1'|'V2';
  protected motion = 'STAND';
  protected sourceTick = 0;
  protected armor = 'NONE';
  protected visible = true;
  protected headVisible = true;
  constructor(protected readonly gameplayRoot: THREE.Group, protected readonly visualRoot: THREE.Group) {}
  setPosition(position: THREE.Vector3): void { this.gameplayRoot.position.copy(position); }
  setHeading(heading: number): void { this.gameplayRoot.rotation.y = heading; }
  setMotion(motion: string): void { this.motion = motion.toUpperCase(); }
  setSourceTick(sourceTick: number): void { this.sourceTick = sourceTick; }
  setVisible(visible: boolean): void { this.visible = visible; this.visualRoot.visible = visible; }
  setEquipment(armor: string): void { this.armor = armor; }
  setHead(visible: boolean): void { this.headVisible = visible; }
  abstract update(): string|null;
  dispose(): void { this.visualRoot.removeFromParent(); }
}

/** The V1 adapter preserves the existing StageViewer pose evaluator. */
export class V1PlayerVisualRuntime extends BasePlayerVisualRuntime {
  readonly kind = 'V1' as const;
  update(): null { return null; }
}

/** One V2 player, one M1 evaluator and one shared-palette allocation for body and head. */
export class V2PlayerVisualRuntime extends BasePlayerVisualRuntime {
  readonly kind = 'V2' as const;
  constructor(root: THREE.Group, group: THREE.Group, private readonly player: AnimationPlayerV2, private readonly pool: BonePool, private readonly clips: Record<string, any>, private readonly applyEquipment: (armor: string, headVisible: boolean)=>void) { super(root, group); }
  update(): string|null {
    const resolved = resolvePlayerRuntimeV2Clip(this.motion, this.sourceTick, this.clips);
    if (resolved.status !== 'V2') return resolved.reason ?? null;
    this.player.update(resolved.clipId, resolved.v2SourceTick);
    this.pool.flushUploads();
    this.applyEquipment(this.armor, this.headVisible);
    this.visualRoot.visible = this.visible;
    return null;
  }
}
