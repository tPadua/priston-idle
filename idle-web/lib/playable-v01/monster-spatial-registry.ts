import * as THREE from 'three';

export type MonsterSpatialRecord = {id: string; root: THREE.Group; alive: boolean; selected: boolean};

/** Monster-only selection registry. Package slug and package name are not runtime entity IDs. */
export class MonsterSpatialRegistry {
  private readonly records = new Map<string, MonsterSpatialRecord>();

  register(record: MonsterSpatialRecord): void {
    if (this.records.has(record.id)) throw new Error(`Monster runtime id already registered: ${record.id}`);
    this.records.set(record.id, record);
  }
  unregister(id: string): void {this.records.delete(id);}
  get(id: string): MonsterSpatialRecord | undefined {return this.records.get(id);}
  list(): readonly MonsterSpatialRecord[] {return this.allActive();}
  /** Includes local-dead entities until they are removed or disposed. */
  allActive(): readonly MonsterSpatialRecord[] {return [...this.records.values()];}
  targetable(): readonly MonsterSpatialRecord[] {return [...this.records.values()].filter(record => record.alive && record.root.visible);}
  isTargetable(id: string): boolean {
    const record = this.records.get(id);
    return !!record && record.alive && record.root.visible;
  }

  withinRadius(position: THREE.Vector3, radius: number): readonly MonsterSpatialRecord[] {
    if (![position.x, position.y, position.z, radius].every(Number.isFinite) || radius < 0) throw new RangeError('Monster spatial query requires finite coordinates and a non-negative radius');
    const radiusSquared = radius * radius;
    const candidatePosition = new THREE.Vector3();
    return this.targetable().filter(record => {
      record.root.updateWorldMatrix(true, false);
      record.root.getWorldPosition(candidatePosition);
      return candidatePosition.distanceToSquared(position) <= radiusSquared;
    });
  }

  nearestTargetable(position: THREE.Vector3, maxDistance = Infinity): MonsterSpatialRecord | null {
    if (![position.x, position.y, position.z].every(Number.isFinite) || (!Number.isFinite(maxDistance) && maxDistance !== Infinity) || maxDistance < 0) throw new RangeError('Monster nearest query requires finite coordinates and a non-negative distance');
    let nearest: MonsterSpatialRecord | null = null;
    let nearestDistance = maxDistance;
    const candidatePosition = new THREE.Vector3();
    for (const record of this.records.values()) {
      if (!record.alive || !record.root.visible) continue;
      record.root.updateWorldMatrix(true, false);
      const distance = record.root.getWorldPosition(candidatePosition).distanceTo(position);
      if (distance < nearestDistance) {nearest = record;nearestDistance = distance;}
    }
    return nearest;
  }
}
