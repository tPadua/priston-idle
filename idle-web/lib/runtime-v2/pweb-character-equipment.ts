import * as THREE from 'three';
import {resolvePWebRigAttachment, type PWebAttachmentResult, type PWebMount} from './pweb-attachments';

export type PWebCharacterPart = 'body' | 'head';
export type PWebM1EquipmentRuntimeOptions = Readonly<{
  family: string;
  bones: number;
  actorRoot: THREE.Object3D;
  getPose: () => Float32Array;
  attachments: Record<string, PWebMount>;
}>;
type EquippedVisual = {slot: string; itemCode: string; state: string; itemRootPose: Float32Array; visual: THREE.Object3D; result: PWebAttachmentResult};

/** M1-only visual binding helpers. Callers own asset loading, shared bone-palette setup, and GPU disposal. */
export class PWebRigEquipmentRuntime {
  private readonly equipped = new Map<string, EquippedVisual>();
  private readonly parts = new Map<PWebCharacterPart, THREE.Object3D>();
  private disposed = false;

  constructor(private readonly options: PWebM1EquipmentRuntimeOptions) {
    if(!Number.isInteger(options.bones)||options.bones<1||options.bones>256)throw new Error('Invalid equipment skeleton bone count');
  }

  equipVisual(slot: string, itemCode: string, state: string, visual: THREE.Object3D, itemRootPose: Float32Array): PWebAttachmentResult {
    this.assertActive();
    if (!slot.trim()) throw new TypeError('equipment slot must be non-empty');
    const result = this.resolve(itemCode, state, itemRootPose);
    this.unequipVisual(slot);
    visual.matrixAutoUpdate = false;
    visual.matrix.fromArray(result.matrix4);
    visual.matrixWorldNeedsUpdate = true;
    this.options.actorRoot.add(visual);
    this.equipped.set(slot, {slot, itemCode, state, itemRootPose: itemRootPose.slice(), visual, result});
    return result;
  }

  unequipVisual(slot: string): boolean {
    this.assertActive();
    const equipped = this.equipped.get(slot);
    if (!equipped) return false;
    equipped.visual.removeFromParent();
    equipped.visual.matrixAutoUpdate = true;
    this.equipped.delete(slot);
    return true;
  }

  /** The supplied part mesh must already use this actor's PWeb bone palette. */
  replaceBody(visual: THREE.Object3D): THREE.Object3D | null {return this.replacePart('body', visual);}
  /** The supplied part mesh must already use this actor's PWeb bone palette. */
  replaceHead(visual: THREE.Object3D): THREE.Object3D | null {return this.replacePart('head', visual);}

  update(): readonly PWebAttachmentResult[] {
    this.assertActive();
    const results: PWebAttachmentResult[] = [];
    for (const item of this.equipped.values()) {
      const result = this.resolve(item.itemCode, item.state, item.itemRootPose);
      item.visual.matrix.fromArray(result.matrix4);
      item.visual.matrixWorldNeedsUpdate = true;
      item.result = result;
      results.push(result);
    }
    return results;
  }

  get equipment(): readonly Readonly<{slot: string; itemCode: string; mount: string; bone: number; evidence: PWebAttachmentResult['status']}>[] {
    return [...this.equipped.values()].map(item => Object.freeze({slot: item.slot, itemCode: item.result.itemCode, mount: item.result.mountName, bone: item.result.bone, evidence: item.result.status}));
  }

  dispose(): void {
    if (this.disposed) return;
    for (const item of this.equipped.values()) {item.visual.removeFromParent();item.visual.matrixAutoUpdate = true;}
    for (const part of this.parts.values()) part.removeFromParent();
    this.equipped.clear();
    this.parts.clear();
    this.disposed = true;
  }

  private replacePart(part: PWebCharacterPart, next: THREE.Object3D): THREE.Object3D | null {
    this.assertActive();
    const previous = this.parts.get(part) ?? null;
    previous?.removeFromParent();
    next.userData.pwebCharacterPart = part;
    next.userData.pwebCharacterFamily = this.options.family;
    next.userData.pwebPosePaletteContract = `CALLER_MUST_SHARE_${this.options.bones}_BONE_ACTOR_PALETTE`;
    this.options.actorRoot.add(next);
    this.parts.set(part, next);
    return previous;
  }

  private resolve(itemCode: string, state: string, itemRootPose: Float32Array): PWebAttachmentResult {
    const pose = this.options.getPose();
    if (pose.length !== this.options.bones * 12) throw new Error('Equipment pose does not match its declared skeleton');
    if (itemRootPose.length !== 12) throw new Error('PWeb item root pose must contain one 3×4 affine matrix');
    return resolvePWebRigAttachment(itemCode, state, pose, this.options.attachments, itemRootPose);
  }

  private assertActive(): void {if (this.disposed) throw new Error('PWeb M1 equipment runtime is disposed');}
}

/** Preserve the original narrow M1 adapter contract for its existing consumers. */
export class PWebM1EquipmentRuntime extends PWebRigEquipmentRuntime{
  constructor(options:PWebM1EquipmentRuntimeOptions){
    if(options.family!=='M1'||options.bones!==66)throw new Error('PWeb M1 equipment bindings require the confirmed M1 / 66-bone contract');
    super(options);
  }
}
