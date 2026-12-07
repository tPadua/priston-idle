import * as THREE from 'three';
import type {PWebMonsterWorldTarget, PWebMonsterWorldVisualBridge} from './monster-world-visual-bridge';

export type PWebProjectedMonsterBounds = {
  readonly worldId: number;
  readonly runtimeId: string;
  readonly object: THREE.Group;
  readonly left: number;
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
  readonly depth: number;
  readonly evidence: 'PWEB_DIRECT_PROJECTED_BOUNDS';
};

/**
 * PWeb's picker uses projected model bounds and live/visible/unowned checks.
 * This helper returns all hits; overlap arbitration stays with the integrator
 * because public evidence does not establish a universal tie-break rule.
 */
export class PWebMonsterTargetPicker {
  private readonly bridge: PWebMonsterWorldVisualBridge;

  constructor(bridge: PWebMonsterWorldVisualBridge) {this.bridge = bridge;}

  project(camera: THREE.Camera, viewportWidth: number, viewportHeight: number): readonly PWebProjectedMonsterBounds[] {
    if (!Number.isFinite(viewportWidth) || viewportWidth <= 0 || !Number.isFinite(viewportHeight) || viewportHeight <= 0) {
      throw new RangeError('Monster target viewport must be positive and finite');
    }
    camera.updateMatrixWorld(true);
    const hits: PWebProjectedMonsterBounds[] = [];
    const corners = new Array<THREE.Vector3>(8).fill(null as unknown as THREE.Vector3).map(() => new THREE.Vector3());
    for (const target of this.bridge.targetable()) {
      if (!target.object.visible) continue;
      target.object.updateWorldMatrix(true, true);
      const bounds = new THREE.Box3().setFromObject(target.instance.entity.mesh);
      if (bounds.isEmpty()) continue;
      const {min, max} = bounds;
      corners[0].set(min.x, min.y, min.z); corners[1].set(max.x, min.y, min.z);
      corners[2].set(min.x, max.y, min.z); corners[3].set(max.x, max.y, min.z);
      corners[4].set(min.x, min.y, max.z); corners[5].set(max.x, min.y, max.z);
      corners[6].set(min.x, max.y, max.z); corners[7].set(max.x, max.y, max.z);
      const projected = corners.map(point => point.clone().project(camera));
      if (projected.every(point => point.z < -1 || point.z > 1)) continue;
      const leftNdc = Math.min(...projected.map(point => point.x));
      const rightNdc = Math.max(...projected.map(point => point.x));
      const topNdc = Math.max(...projected.map(point => point.y));
      const bottomNdc = Math.min(...projected.map(point => point.y));
      hits.push({
        worldId: target.worldId,
        runtimeId: target.instanceId,
        object: target.object,
        left: (leftNdc + 1) * viewportWidth / 2,
        top: (1 - topNdc) * viewportHeight / 2,
        right: (rightNdc + 1) * viewportWidth / 2,
        bottom: (1 - bottomNdc) * viewportHeight / 2,
        depth: projected.reduce((sum, point) => sum + point.z, 0) / projected.length,
        evidence: 'PWEB_DIRECT_PROJECTED_BOUNDS',
      });
    }
    return hits;
  }

  hitTest(camera: THREE.Camera, viewportWidth: number, viewportHeight: number, x: number, y: number): readonly PWebMonsterWorldTarget[] {
    if (![x, y].every(Number.isFinite)) throw new RangeError('Monster target pointer must be finite');
    return this.project(camera, viewportWidth, viewportHeight)
      .filter(bounds => x >= bounds.left && x <= bounds.right && y >= bounds.top && y <= bounds.bottom)
      .map(bounds => this.bridge.get(bounds.worldId))
      .filter((target): target is PWebMonsterWorldTarget => !!target && this.bridge.isTargetable(target.worldId));
  }
}
