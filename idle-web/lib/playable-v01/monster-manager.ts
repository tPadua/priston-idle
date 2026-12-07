import * as THREE from 'three';
import {getPlayableMonsterPackage, type PlayableMonsterIdentity, type PlayableMonsterPackage} from './monster-catalog';
import {MonsterAnimationController} from './monster-animation-controller';
import {
  MonsterVisualStateController,
  type MonsterVisualState,
  type MonsterVisualStateOptions,
  type MonsterVisualStateResolution,
  type MonsterVisualStatePolicy,
  type MonsterVisualStateEvidence,
} from './monster-visual-state-controller';
import {MonsterResourceCache, type MonsterResourceLease} from './monster-resource-cache';
import {MonsterSpatialRegistry} from './monster-spatial-registry';
import {MonsterActionController, type MonsterActionClipResolution, type MonsterActionOptions} from './monster-action-controller';
import {PWebBonePool} from '../runtime-v2/pweb-bone-pool';
import {PWebMonsterVisualEntity} from '../runtime-v2/pweb-monster-entity';

export type PlayableMonsterSpawn = PlayableMonsterIdentity & {
  x: number; y: number; z: number;
  rotation?: THREE.Euler | readonly [number, number, number];
  scale?: number;
};

export type PlayableMonsterManagerOptions = {
  scene?: THREE.Scene;
  pool?: PWebBonePool;
  resourceCache?: MonsterResourceCache;
};

type InstanceResources = {entity: PWebMonsterVisualEntity; animation: MonsterAnimationController; visualState: MonsterVisualStateController; actions: MonsterActionController; lease: MonsterResourceLease};
let nextMonsterRuntimeId = 1;

/** One runtime instance. The root and id remain stable when its slug/package changes. */
export class PlayableMonsterInstance {
  readonly root = new THREE.Group();
  readonly object = this.root;
  readonly id: string;
  alive = true;
  selected = false;
  private resources: InstanceResources;
  private disposed = false;
  private readonly registry: MonsterSpatialRegistry;
  private readonly pool: PWebBonePool;
  private readonly targetProxies = new Map<THREE.Mesh, THREE.Vector3>();

  constructor(id: string, spawn: PlayableMonsterSpawn, resources: InstanceResources, registry: MonsterSpatialRegistry, pool: PWebBonePool) {
    this.id = id;
    this.resources = resources;
    this.registry = registry;
    this.pool = pool;
    this.root.name = `Playable Monster ${id}`;
    this.root.userData.playableMonsterId = id;
    this.root.userData.monsterEntityId = id;
    this.root.position.set(spawn.x, spawn.y, spawn.z);
    if (spawn.rotation instanceof THREE.Euler) this.root.rotation.copy(spawn.rotation);
    else if (spawn.rotation) this.root.rotation.set(...spawn.rotation);
    if (spawn.scale !== undefined) this.root.scale.setScalar(spawn.scale);
    this.attachEntity(resources.entity);
    registry.register({id, root: this.root, alive: true, selected: false});
  }

  get slug(): string {return this.resources.entity.asset.identity.slug;}
  get package(): string {return this.resources.entity.asset.identity.package;}
  get identity(): PlayableMonsterIdentity {return {slug: this.slug, package: this.package};}
  get entity(): PWebMonsterVisualEntity {return this.resources.entity;}
  get animation(): MonsterAnimationController {return this.resources.animation;}
  get visualState(): MonsterVisualStateController {return this.resources.visualState;}
  get actions(): MonsterActionController {return this.resources.actions;}
  get boneAllocationBase(): number {return this.resources.entity.allocation.base;}

  /** Bind-pose model.bin geometry bounds in Monster root-local coordinates; no auto-scale is applied. */
  get boundsLocal(): THREE.Box3 {
    const geometry = this.resources.entity.geometry;
    if (!geometry.boundingBox) geometry.computeBoundingBox();
    return geometry.boundingBox?.clone() ?? new THREE.Box3();
  }

  /** Bind-pose bounds transformed into world coordinates; animated extrema are not included. */
  get boundsWorld(): THREE.Box3 {
    this.root.updateWorldMatrix(true, true);
    return this.boundsLocal.applyMatrix4(this.resources.entity.mesh.matrixWorld);
  }

  get boundsCenterWorld(): THREE.Vector3 {return this.boundsWorld.getCenter(new THREE.Vector3());}
  get boundsHeightWorld(): number {return this.boundsWorld.getSize(new THREE.Vector3()).y;}
  technicalClipAvailable(name: string): boolean {return this.resources.animation.availableTechnicalClips.includes(name);}

  getVisualStateEvidence(state: MonsterVisualState): MonsterVisualStateEvidence {
    this.assertLive();
    return this.resources.visualState.getVisualStateEvidence(state);
  }

  requestVisualState(state: MonsterVisualState, options: MonsterVisualStateOptions = {}): MonsterVisualStateResolution {
    this.assertLive();
    return this.resources.visualState.play(state, options);
  }

  resolveAction(eventKind: string, options: MonsterActionOptions = {}): MonsterActionClipResolution {
    this.assertLive();
    return this.resources.actions.resolve(eventKind, options);
  }

  requestAction(eventKind: string, options: MonsterActionOptions = {}): MonsterActionClipResolution {
    this.assertLive();
    return this.resources.actions.request(eventKind, options);
  }

  setTechnicalClip(name: string): void {
    this.assertLive();
    this.resources.visualState.setTechnicalClip(name);
  }

  getCurrentMotionEvents() {return this.resources.visualState.getCurrentMotionEvents();}

  resolveVisualState(state: MonsterVisualState, policy: MonsterVisualStatePolicy = 'V01_EXPERIMENTAL'): MonsterVisualStateResolution {
    this.assertLive();
    return this.resources.visualState.resolve(state, policy);
  }

  update(deltaSeconds: number): number {this.assertLive();return this.resources.visualState.update(deltaSeconds);}

  setSelected(selected: boolean): void {
    this.assertLive();
    this.selected = selected;
    this.root.userData.selected = selected;
    const record = this.registry.get(this.id);
    if (record) record.selected = selected;
  }

  setAlive(alive: boolean): void {
    this.assertLive();
    this.alive = alive;
    this.root.visible = alive;
    this.resources.visualState.setAlive(alive);
    const record = this.registry.get(this.id);
    if (record) record.alive = alive;
  }

  /**
   * V01_GAMEPLAY_INFRA: optional invisible raycast box derived from bind-pose bounds.
   * minimumExtent is caller policy in root-local units and does not alter the visual model.
   */
  createTargetHitProxy(minimumExtent = new THREE.Vector3()): THREE.Mesh {
    this.assertLive();
    if (![minimumExtent.x, minimumExtent.y, minimumExtent.z].every(value => Number.isFinite(value) && value >= 0)) throw new RangeError('Monster target proxy minimum extent must be finite and non-negative');
    const material = new THREE.MeshBasicMaterial({color: 0xffffff, side: THREE.DoubleSide, colorWrite: false, depthWrite: false, depthTest: false, transparent: true, opacity: 0});
    const proxy = new THREE.Mesh(new THREE.BoxGeometry(), material);
    proxy.name = `V01 target helper ${this.id}`;
    proxy.userData.monsterEntityId = this.id;
    proxy.userData.playableMonsterId = this.id;
    proxy.userData.v01GameplayInfraTargetProxy = true;
    this.root.add(proxy);
    this.targetProxies.set(proxy, minimumExtent.clone());
    this.resizeTargetProxy(proxy, minimumExtent);
    return proxy;
  }

  async replacePackage(identity: PlayableMonsterIdentity, cache: MonsterResourceCache, pool: PWebBonePool): Promise<void> {
    this.assertLive();
    const packageEntry = assertRuntimePackage(identity);
    const lease = await cache.acquire(identity);
    let entity: PWebMonsterVisualEntity | null = null;
    let animation: MonsterAnimationController | null = null;
    try {
      entity = new PWebMonsterVisualEntity(lease.asset, pool, lease.textures);
      animation = new MonsterAnimationController(entity, lease.asset);
      const visualState = new MonsterVisualStateController(animation, lease.asset);
      const actions = new MonsterActionController(lease.asset.identity, visualState, lease.asset.metadata);
      if (this.disposed) throw new Error('Monster instance was disposed during package replacement');
      const previous = this.resources;
      previous.entity.mesh.removeFromParent();
      this.attachEntity(entity, packageEntry);
      this.resources = {entity, animation, visualState, actions, lease};
      this.refreshTargetProxies();
      previous.visualState.dispose();
      previous.animation.dispose();
      previous.entity.dispose();
      previous.lease.release();
    } catch (error) {
      animation?.dispose();
      entity?.dispose();
      lease.release();
      throw error;
    }
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.registry.unregister(this.id);
    this.disposeTargetProxies();
    this.resources.visualState.dispose();
    this.resources.animation.dispose();
    this.resources.entity.dispose();
    this.resources.lease.release();
    this.root.removeFromParent();
  }

  private attachEntity(entity: PWebMonsterVisualEntity, entry?: PlayableMonsterPackage): void {
    this.root.add(entity.mesh);
    const identity = entry ?? entity.asset.identity;
    this.root.userData.monsterSlug = identity.slug;
    this.root.userData.monsterPackage = identity.package;
    entity.mesh.userData.monsterEntityId = this.id;
    entity.mesh.userData.playableMonsterId = this.id;
  }

  private resizeTargetProxy(proxy: THREE.Mesh, minimumExtent: THREE.Vector3): void {
    const bounds = this.boundsLocal;
    const size = bounds.getSize(new THREE.Vector3());
    size.set(Math.max(size.x, minimumExtent.x), Math.max(size.y, minimumExtent.y), Math.max(size.z, minimumExtent.z));
    const center = bounds.getCenter(new THREE.Vector3());
    (proxy.geometry as THREE.BoxGeometry).dispose();
    proxy.geometry = new THREE.BoxGeometry(size.x || 1e-4, size.y || 1e-4, size.z || 1e-4);
    proxy.position.copy(center);
    proxy.scale.set(1, 1, 1);
  }

  private refreshTargetProxies(): void {
    for (const [proxy, minimumExtent] of this.targetProxies) this.resizeTargetProxy(proxy, minimumExtent);
  }

  private disposeTargetProxies(): void {
    for (const [proxy] of this.targetProxies) {
      proxy.removeFromParent();
      proxy.geometry.dispose();
      const material = proxy.material;
      (Array.isArray(material) ? material : [material]).forEach(value => value.dispose());
    }
    this.targetProxies.clear();
  }

  private assertLive(): void {if (this.disposed) throw new Error('Playable Monster instance is disposed');}
}

/** Generic V0.1 Monster runtime infrastructure; it adds no AI, combat, drops, or source semantics. */
export class PlayableMonsterManager {
  readonly pool: PWebBonePool;
  readonly resources: MonsterResourceCache;
  readonly registry = new MonsterSpatialRegistry();
  readonly scene: THREE.Scene;
  private readonly instances = new Map<string, PlayableMonsterInstance>();
  private disposed = false;

  constructor(options: PlayableMonsterManagerOptions = {}) {
    this.scene = options.scene ?? new THREE.Scene();
    this.pool = options.pool ?? new PWebBonePool();
    this.resources = options.resourceCache ?? new MonsterResourceCache();
  }

  async spawn(config: PlayableMonsterSpawn): Promise<PlayableMonsterInstance> {
    this.assertLive();
    assertSpawn(config);
    assertRuntimePackage(config);
    const lease = await this.resources.acquire(config);
    let entity: PWebMonsterVisualEntity | null = null;
    let animation: MonsterAnimationController | null = null;
    try {
      if (this.disposed) throw new Error('Monster manager was disposed while loading a package');
      entity = new PWebMonsterVisualEntity(lease.asset, this.pool, lease.textures);
      animation = new MonsterAnimationController(entity, lease.asset);
      const visualState = new MonsterVisualStateController(animation, lease.asset);
      const actions = new MonsterActionController(lease.asset.identity, visualState, lease.asset.metadata);
      const id = `monster-${String(nextMonsterRuntimeId++).padStart(6, '0')}`;
      const instance = new PlayableMonsterInstance(id, config, {entity, animation, visualState, actions, lease}, this.registry, this.pool);
      this.scene.add(instance.root);
      this.instances.set(id, instance);
      return instance;
    } catch (error) {
      animation?.dispose();
      entity?.dispose();
      lease.release();
      throw error;
    }
  }

  async replace(id: string, identity: PlayableMonsterIdentity): Promise<PlayableMonsterInstance> {
    this.assertLive();
    const instance = this.instances.get(id);
    if (!instance) throw new Error(`Unknown Monster runtime id: ${id}`);
    await instance.replacePackage(identity, this.resources, this.pool);
    return instance;
  }

  get(id: string): PlayableMonsterInstance | undefined {return this.instances.get(id);}
  list(): readonly PlayableMonsterInstance[] {return [...this.instances.values()];}
  get size(): number {return this.instances.size;}

  remove(id: string): boolean {
    const instance = this.instances.get(id);
    if (!instance) return false;
    instance.dispose();
    this.instances.delete(id);
    return true;
  }

  update(deltaSeconds: number): number {
    this.assertLive();
    let bytes = 0;
    for (const instance of this.instances.values()) bytes += instance.update(deltaSeconds);
    return bytes;
  }

  nearestTargetable(position: THREE.Vector3, maxDistance = Infinity): PlayableMonsterInstance | null {
    const record = this.registry.nearestTargetable(position, maxDistance);
    return record ? this.instances.get(record.id) ?? null : null;
  }

  allActive(): readonly PlayableMonsterInstance[] {return [...this.instances.values()];}

  targetable(): readonly PlayableMonsterInstance[] {
    return this.registry.targetable().map(record => this.instances.get(record.id)).filter((instance): instance is PlayableMonsterInstance => !!instance);
  }

  withinRadius(position: THREE.Vector3, radius: number): readonly PlayableMonsterInstance[] {
    return this.registry.withinRadius(position, radius).map(record => this.instances.get(record.id)).filter((instance): instance is PlayableMonsterInstance => !!instance);
  }

  /** Resolves a child raycast object only while its entity remains registered and targetable. */
  resolveRaycastTarget(object: THREE.Object3D): PlayableMonsterInstance | null {
    let current: THREE.Object3D | null = object;
    while (current) {
      const id = current.userData?.monsterEntityId;
      if (typeof id === 'string') {
        const instance = this.instances.get(id);
        return instance && this.registry.isTargetable(id) ? instance : null;
      }
      current = current.parent;
    }
    return null;
  }

  /** Reusable clear for scene transitions; retains the manager's pool and caches. */
  disposeAll(): void {for (const id of [...this.instances.keys()]) this.remove(id);}

  get metrics() {
    let sourceModelBytes = 0, sourceJsonBytes = 0, expandedGeometryBytes = 0;
    const seenAssets = new Set<string>();
    for (const instance of this.instances.values()) {
      const identity = instance.identity;
      const assetKey = `${identity.slug}\u0000${identity.package}`;
      if (!seenAssets.has(assetKey)) {
        seenAssets.add(assetKey);
        sourceModelBytes += instance.entity.asset.modelBytes;
        sourceJsonBytes += instance.entity.asset.jsonBytes;
      }
      expandedGeometryBytes += instance.entity.geometry.attributes.position.count * 24;
    }
    return {
      instances: this.instances.size,
      usedBoneSlots: this.pool.usedBoneSlots,
      activeBoneAllocations: this.pool.activeAllocationCount,
      bonePoolCapacity: this.pool.capacity,
      bonePoolTextureBytes: this.pool.textureStorageBytes,
      uniqueSharedSourceModelBytes: sourceModelBytes,
      uniqueSharedSourceJsonBytes: sourceJsonBytes,
      expandedGeometryBytes,
      ...this.resources.stats,
    };
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposeAll();
    this.disposed = true;
    this.resources.dispose();
    this.pool.dispose();
  }

  private assertLive(): void {if (this.disposed) throw new Error('Playable Monster manager is disposed');}
}

export function createPlayableMonsterManager(options?: PlayableMonsterManagerOptions): PlayableMonsterManager {
  return new PlayableMonsterManager(options);
}

function assertRuntimePackage(identity: PlayableMonsterIdentity): PlayableMonsterPackage {
  const entry = getPlayableMonsterPackage(identity.slug, identity.package);
  if (!entry) throw new Error(`Unknown PWeb Monster package relation: ${identity.slug}/${identity.package}`);
  if (entry.runtimeStatus !== 'RUNTIME_PASS') throw new Error(`PWeb Monster package is not runtime validated: ${identity.slug}/${identity.package} (${entry.runtimeStatus})`);
  return entry;
}

function assertSpawn(config: PlayableMonsterSpawn): void {
  if (![config.x, config.y, config.z].every(Number.isFinite)) throw new RangeError('Monster spawn coordinates must be finite');
  if (config.scale !== undefined && (!Number.isFinite(config.scale) || config.scale === 0)) throw new RangeError('Monster scale must be finite and non-zero');
}
