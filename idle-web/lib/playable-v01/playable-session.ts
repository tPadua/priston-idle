import * as THREE from 'three';
import {createPlayerEntity} from '../gameplay/player-entity.mjs';
import {canWalkGroundSegment} from '../gameplay/npc-ground-route.mjs';
import {attackTarget, createMonsterCombatState, sourceNormalMeleeRange} from '../gameplay/combat-source.mjs';
import {sourceHeadingToPlayableCharacterRenderYaw} from '../gameplay/character-facing.mjs';
import {worldToSourceFixed} from '../world-coordinate-contract.mjs';
import {getPlayableCharacterPackage} from './character-catalog';
import type {PlayableMonster, PlayableMonsterOptions} from './monster-adapter';
import {spawnManagedPlayableMonster} from './managed-monster-adapter';
import {PlayableMonsterManager} from './monster-manager';
import {V01_GOLDEN_MONSTERS, getPlayableMonsterPackage, type PlayableMonsterIdentity} from './monster-catalog';
import type {PlayablePlayer, PlayablePlayerOptions} from './player-adapter';
import type {PWebCharacterAnimationResolution, PWebCrossedMotionEvent} from './pweb-character-animation-controller';
import {PWEB_CHARACTER_FORWARD_AXIS_BY_PACKAGE} from './pweb-character-evidence.mjs';
import {V01_ALLOWED_MONSTER_COUNTS, V01_GOLDEN_SESSION_CONFIG, validatePlayableSessionConfig, type PlayableSessionConfig} from './playable-session-config';
import {findGroundNear, findPlayableGroundStart, generateTestSpawnPoints, type PlayableGroundPoint} from './playable-test-spawns';
import {createPWebBossTimeSpawns, type FieldSpawn, type PWebBossTimeState} from './field-spawns';
import {createPWebZoneFieldSpawns, isPWebZonePopulationActiveAtMinute, type PWebZonePopulationDefinition} from './pweb-zone-population';
import {normalizePWebWorldMinute, isPWebNightMinute} from '../gameplay/pweb-world-clock.mjs';
import {SourceFieldPopulation} from '../gameplay/source-field-population.mjs';
import {NPC_WORLD_PLACEMENTS} from './npc-placements';
import {npcDisplayName} from './npc-display-names';
import {FIRST_MAP_ENTRIES, PLAYABLE_V02_STAGE_STARTS, firstMapNeighbour} from '../gameplay/first-map-connections.mjs';
import {getPlayableStage, V01_SAFE_STAGE_SET} from './stage-catalog';
import type {PlayableStage, PlayableStageOptions} from './stage-adapter';
import {PlayableStageManager, PlayableStageSessionError, type PlayableStageEntry} from '../stage-session/playable-stage-manager';
import type {GroundQueryStage} from '../stage-session/ground-start';
import {PWebMonsterPresentationController} from './monster-presentation-controller';
import type {MonsterActionClipResolution, MonsterActionKind} from './monster-action-controller';
import {pwebMonsterClipDurationSeconds} from '../runtime-v2/pweb-monster-runtime';

export type PlayableSessionState = 'LOADING_STAGE' | 'LOADING_PLAYER' | 'LOADING_MONSTERS' | 'READY' | 'ERROR' | 'DISPOSED';
export type PlayableSessionErrorScope = 'stage' | 'player' | 'monster';
export type PlayableSessionError = Readonly<{scope: PlayableSessionErrorScope; message: string; slotId?: string; phase?: string; asset?: string; cause?: string}>;
export type PlayableSessionPlayerController = ReturnType<typeof createPlayerEntity>;
/** Alvo de um ataque, para quem resolve o dano (acerto, dano, crítico) fora da sessão. */
export type PlayableAttackTarget = Readonly<{fieldSpawn: FieldSpawn | null; hp: number; maxHp: number}>;
export type PlayableAttackOutcome = Readonly<{hit: boolean; damage: number; critical?: boolean; chance?: number}>;

export type PlayableSessionAttackResult = Readonly<{
  status: 'NO_TARGET' | 'COOLDOWN' | 'OUT_OF_RANGE' | 'ATTACK_STARTED';
  targetId?: string;
  targetSlug?: string;
  hp?: number;
  maxHp?: number;
  approach?: Readonly<{x: number; z: number}>;
  /** Presentes quando o ataque foi resolvido por `resolve`: acertou, dano aplicado, crítico, chance de acerto. */
  hit?: boolean;
  damage?: number;
  critical?: boolean;
  chance?: number;
}>;

export type PlayableMonsterSlotSnapshot = Readonly<{
  friendly: boolean;
  id: string;
  relation: PlayableMonsterIdentity;
  position: PlayableGroundPoint;
  hp: number;
  maxHp: number;
  /** Spawn real de campo (nível, status de combate, EXP); null nos monstros de teste. */
  fieldSpawn: FieldSpawn | null;
  alive: boolean;
  respawning: boolean;
  deathPresentationRetained: boolean;
  loading: boolean;
  error: string | null;
  targetId: string;
  visualEvidence: PlayableMonster['visualEvidence'] | null;
}>;

export type PlayableSessionSnapshot = Readonly<{
  state: PlayableSessionState;
  inputBlocked: boolean;
  config: PlayableSessionConfig | null;
  stage: Readonly<{id: number; slug: string; start: PlayableGroundPoint}> | null;
  player: Readonly<{
    package: string; family: string; skeleton: string; bones: number;
    position: Readonly<{x: number; y: number; z: number}>;
    movementVector: Readonly<{x: number; z: number}>;
    heading: number; renderYaw: number; forwardAxis: string;
    activeClip: string; animationState: string | null; sample: number | null; sampleAlpha: number | null;
    technicalClipIds: readonly string[]; motionEventsCrossed: readonly PWebCrossedMotionEvent[];
  }> | null;
  monsters: readonly PlayableMonsterSlotSnapshot[];
  selectedTargetId: string | null;
  selectedTarget: PlayableMonsterSlotSnapshot | null;
  error: PlayableSessionError | null;
}>;

type RuntimeSlot = {
  friendly?: boolean;
  id: string;
  sourceBirthId?: number;
  relation: PlayableMonsterIdentity;
  /** Spawn real de campo de onde este monstro veio (null nos monstros de teste). */
  fieldSpawn: FieldSpawn | null;
  /** Vida máxima do slot: `combat.life` do .inf quando vem de spawn real, senão o valor local de teste. */
  maxHp: number;
  position: PlayableGroundPoint;
  /** Ponto de origem do spawn; o respawn volta para cá, não para onde o monstro morreu perseguindo o jogador. */
  home: PlayableGroundPoint;
  handle: PlayableMonster | null;
  presentation: PWebMonsterPresentationController | null;
  pickProxy: THREE.Mesh<THREE.SphereGeometry, THREE.MeshBasicMaterial> | null;
  hp: number;
  alive: boolean;
  respawning: boolean;
  loading: boolean;
  respawnAt: number | null;
  deathRetentionUntil: number | null;
  error: string | null;
};

export type PlayableSessionDependencies = {
  spawnRandom?: () => number;
  loadStage?: (reference: string, options?: PlayableStageOptions) => Promise<PlayableStage>;
  createPlayer?: (options?: PlayablePlayerOptions) => Promise<PlayablePlayer>;
  createMonster?: (options: PlayableMonsterOptions) => Promise<PlayableMonster>;
  createPlayerController?: typeof createPlayerEntity;
  monsterManager?: PlayableMonsterManager;
  playerPresentationProfile?: 'V01' | 'V02';
  playerOptions?:Pick<PlayablePlayerOptions,'classId'|'face'>;
  localGameplayRules?: Partial<Readonly<{
    monsterMaxHp: number;
    playerAttackDamage: number;
    playerAttackRange: number;
    playerAttackCooldownMs: number;
    monsterRespawnMs: number;
  }>>;
};

const PLAYER_V01_GAMEPLAY_CLASS = 'Fighter';
const V01_TEST_HP = 100;
const V01_TEST_DAMAGE = 25;
const V01_TEST_ATTACK_COOLDOWN_MS = 700;
const V01_TEST_RESPAWN_MS = 5000;
const V01_TEST_ATTACK_MOTION = Object.freeze({startFrame: 0, endFrame: 1, eventFrames: [] as number[]});
const SOURCE_FIXED_ONE = 256;
const GOLDEN_STAGE_START = Object.freeze({x: 0, z: 17500});

function asSourceFixed(world: {x: number; y: number; z: number}) {
  const fixed = worldToSourceFixed(world);
  return {x: Math.trunc(fixed.x), y: Math.trunc(fixed.y), z: Math.trunc(fixed.z)};
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function sessionFailure(scope: PlayableSessionErrorScope, error: unknown): PlayableSessionError {
  if (error instanceof PlayableStageSessionError) {
    return {
      scope: 'stage', message: error.message, phase: error.phase, asset: error.asset,
      cause: error.cause === undefined ? error.message : errorMessage(error.cause),
    };
  }
  return {scope, message: errorMessage(error)};
}

function createMonsterPickProxy(handle: PlayableMonster, position: PlayableGroundPoint): THREE.Mesh<THREE.SphereGeometry, THREE.MeshBasicMaterial> {
  const sourceMesh = (handle.visualObject ?? handle.object) as THREE.Mesh;
  const geometry = sourceMesh.geometry as THREE.BufferGeometry | undefined;
  if (geometry && !geometry.boundingSphere) geometry.computeBoundingSphere();
  const bounds = geometry?.boundingSphere;
  const center = bounds?.center ?? new THREE.Vector3();
  sourceMesh.updateMatrix();
  const localCenter = center.clone().applyMatrix4(sourceMesh.matrix);
  const rootPosition = handle.object.position;
  const radius = Math.max(32, (bounds?.radius ?? 32) * 1.08);
  const proxy = new THREE.Mesh(
    new THREE.SphereGeometry(radius, 12, 8),
    new THREE.MeshBasicMaterial({transparent: true, opacity: 0, colorWrite: false, depthWrite: false}),
  );
  proxy.name = `V01_TEST_SPAWN pick volume ${handle.slug}/${handle.package}`;
  proxy.position.set(rootPosition.x + localCenter.x, rootPosition.y + localCenter.y, rootPosition.z + localCenter.z);
  proxy.userData.playableMonsterId = handle.targetId;
  proxy.userData.playableMonsterSlotId = position.classification === 'V01_TEST_SPAWN' ? handle.targetId : null;
  proxy.frustumCulled = false;
  return proxy;
}

function placeMonsterOnQueriedGround(handle: PlayableMonster, position: PlayableGroundPoint): void {
  const mesh = (handle.visualObject ?? handle.object) as THREE.Mesh;
  const geometry = mesh.geometry as THREE.BufferGeometry | undefined;
  if (geometry && !geometry.boundingBox) geometry.computeBoundingBox();
  const minLocalY = Number.isFinite(mesh.userData.idleGroundOffset)?-Number(mesh.userData.idleGroundOffset):geometry?.boundingBox?.min.y ?? 0;
  // This test-runtime mesh-origin correction is not asserted as PWeb attachment/origin semantics.
  if (mesh === handle.object) mesh.position.set(position.x, position.y - minLocalY, position.z);
  else {
    handle.object.position.set(position.x, position.y, position.z);
    mesh.position.y = -minLocalY;
  }
}

function managerGroundStart(stage: GroundQueryStage) {
  const playableStage = stage as PlayableStage;
  const preferred = playableStage.slug === V01_GOLDEN_SESSION_CONFIG.stage ? GOLDEN_STAGE_START : undefined;
  const point = findPlayableGroundStart(playableStage, {preferred});
  return {x: point.x, y: point.y, z: point.z, method: 'bounds-center' as const, probes: 1};
}

export class PlayableSession {
  private sourcePopulation: SourceFieldPopulation | null = null;
  private readonly spawnRandom: () => number;
  private neighbour: PlayableStage | null = null;
  private neighbourAbort: AbortController | null = null;
  private neighbourRequest: string | null = null;
  private readonly scene: THREE.Scene;
  private state: PlayableSessionState = 'LOADING_STAGE';
  private error: PlayableSessionError | null = null;
  private config: PlayableSessionConfig | null = null;
  private stage: PlayableStage | null = null;
  private stageStart: PlayableGroundPoint | null = null;
  private npcMeshes: THREE.Mesh[] = [];
  private npcBuiltFor: PlayableStage | null = null;
  private player: PlayablePlayer | null = null;
  private playerController: PlayableSessionPlayerController | null = null;
  private playerMovementVector: Readonly<{x: number; z: number}> = Object.freeze({x: 0, z: 0});
  private slots: RuntimeSlot[] = [];
  private worldMinuteOfDay: number | null = null;
  private pwebNightPopulationEnabled: boolean | null = null;
  private pwebNightPopulationTransition = 0;
  private nextPWebBossPollAt = 0;
  private pwebBossPollInFlight = false;
  private selectedTargetId: string | null = null;
  private nextAttackAt = 0;
  private lastAttackCooldownMs = 0;
  private operation = 0;
  private worldRevision = 0;
  private abortController: AbortController | null = null;
  private disposed = false;
  private readonly listeners = new Set<(snapshot: PlayableSessionSnapshot) => void>();
  private readonly loadStage: NonNullable<PlayableSessionDependencies['loadStage']>;
  private readonly createPlayer: NonNullable<PlayableSessionDependencies['createPlayer']>;
  private readonly createMonster: NonNullable<PlayableSessionDependencies['createMonster']>;
  private readonly createPlayerController: typeof createPlayerEntity;
  private readonly playerOptions:Pick<PlayablePlayerOptions,'classId'|'face'>;
  private readonly playerPresentationProfile: 'V01' | 'V02';
  private readonly localGameplayRules: Readonly<{monsterMaxHp: number; playerAttackDamage: number; playerAttackRange: number; playerAttackCooldownMs: number; monsterRespawnMs: number}>;
  private stageManager: PlayableStageManager | null = null;
  private monsterManager: PlayableMonsterManager | null;
  private ownsMonsterManager: boolean;

  constructor(scene: THREE.Scene, dependencies: PlayableSessionDependencies = {}) {
    this.spawnRandom=dependencies.spawnRandom??Math.random;
    this.scene = scene;
    this.loadStage = dependencies.loadStage ?? (async (reference, options) => (await import('./stage-adapter')).loadPlayableStage(reference, options));
    this.createPlayer = dependencies.createPlayer ?? (async options => (await import('./player-adapter')).createPlayablePlayer(options));
    this.monsterManager = dependencies.monsterManager ?? null;
    this.ownsMonsterManager = dependencies.monsterManager === undefined;
    this.createMonster = dependencies.createMonster ?? (options => this.createManagedMonster(options));
    this.createPlayerController = dependencies.createPlayerController ?? createPlayerEntity;
    this.playerPresentationProfile = dependencies.playerPresentationProfile ?? 'V01';
    this.playerOptions=dependencies.playerOptions??{};
    this.localGameplayRules = Object.freeze({
      monsterMaxHp: V01_TEST_HP,
      playerAttackDamage: V01_TEST_DAMAGE,
      playerAttackRange: 34,
      playerAttackCooldownMs: V01_TEST_ATTACK_COOLDOWN_MS,
      monsterRespawnMs: V01_TEST_RESPAWN_MS,
      ...dependencies.localGameplayRules,
    });
    if (Object.values(this.localGameplayRules).some(value => !Number.isFinite(value) || value <= 0)) {
      throw new RangeError('PlayableSession local gameplay rules must be positive finite values');
    }
  }

  private createPlayerForPresentation(packageCode: string, signal: AbortSignal): Promise<PlayablePlayer> {
    const options: PlayablePlayerOptions = {...this.playerOptions,packageCode, signal};
    if (this.playerPresentationProfile === 'V02') options.presentationProfile = 'V02';
    return this.createPlayer(options);
  }

  private createStageManager(): PlayableStageManager {
    return new PlayableStageManager(this.scene, {
      loader: (reference, options) => this.loadStage(String(reference), options),
      findGroundStart: stage => {
        // src/field.cpp: pontos de entrada; PWeb espelha o eixo Z.
        const starts: Record<string, {x: number; z: number}> = PLAYABLE_V02_STAGE_STARTS;
        const preferred = this.playerPresentationProfile === 'V02' ? starts[(stage as PlayableStage).slug] : undefined;
        if (!preferred) return managerGroundStart(stage);
        const point = findGroundNear(stage, preferred, 32, 8);
        if (!point) throw new Error(`Entrada original sem chão: ${(stage as PlayableStage).slug}`);
        return {...point, method: 'bounds-center' as const, probes: 1};
      },
    });
  }

  private async createManagedMonster(options: PlayableMonsterOptions): Promise<PlayableMonster> {
    if (!this.monsterManager) {
      this.monsterManager = new PlayableMonsterManager({scene: this.scene});
      this.ownsMonsterManager = true;
    }
    return spawnManagedPlayableMonster(this.monsterManager, options);
  }

  get currentStage(): PlayableStage | null {return this.stage;}
  get currentPlayer(): PlayablePlayer | null {return this.player;}
  get playerEntity(): PlayableSessionPlayerController | null {return this.playerController;}
  get currentSlots(): readonly RuntimeSlot[] {return this.slots;}
  get currentTargetId(): string | null {return this.selectedTargetId;}
  get snapshot(): PlayableSessionSnapshot {return this.makeSnapshot();}
  get fieldPopulationSnapshot() {return this.sourcePopulation?.snapshot??null;}

  /** Applies the shared PWeb game clock to maps whose published population is night-only. */
  async setPWebWorldMinuteOfDay(minuteOfDay:number):Promise<void> {
    this.assertLive();
    this.worldMinuteOfDay=normalizePWebWorldMinute(minuteOfDay);
    await this.syncPWebNightPopulation();
  }

  subscribe(listener: (snapshot: PlayableSessionSnapshot) => void): () => void {
    if (this.disposed) throw new Error('Playable session has been disposed');
    this.listeners.add(listener);
    listener(this.makeSnapshot());
    return () => this.listeners.delete(listener);
  }

  async load(config: PlayableSessionConfig = V01_GOLDEN_SESSION_CONFIG): Promise<PlayableSessionSnapshot> {
    this.assertLive();
    validatePlayableSessionConfig(config);
    const operation = this.beginOperation();
    this.worldRevision++;
    this.releaseRuntime();
    this.stageManager = this.createStageManager();
    this.config = config;
    this.error = null;
    this.state = 'LOADING_STAGE';
    this.publish();
    const signal = this.abortController!.signal;
    let phase: PlayableSessionErrorScope = 'stage';
    try {
      const stageEntry = getPlayableStage(config.stage)!;
      const managedStage = await this.stageManager.load(stageEntry.slug, {signal});
      if (!this.isCurrent(operation)) return this.makeSnapshot();
      const start: PlayableGroundPoint = {
        x: managedStage.testStart.x,
        y: managedStage.testStart.y,
        z: managedStage.testStart.z,
        classification: 'V01_TEST_STAGE_START',
      };
      this.stage = managedStage.handle;
      this.stageStart = start;

      phase = 'player';
      this.state = 'LOADING_PLAYER';
      this.publish();
      const player = await this.createPlayerForPresentation(config.player, signal);
      if (!this.isCurrent(operation)) {player.dispose(); return this.makeSnapshot();}
      this.player = player;
      player.setPosition(start.x, start.y, start.z);
      this.scene.add(player.object);
      this.playerController = this.createPlayerController({
        id: 'playable-v01-player', characterClass: this.playerOptions.classId??PLAYER_V01_GAMEPLAY_CLASS,
        mapId: this.stage.id, worldPosition: start, animationState: 'STAND',
      });

      phase = 'monster';
      this.state = 'LOADING_MONSTERS';
      this.slots = this.makeSlots(config.monsters, this.stage, start, config.fieldSpawns,config.pwebPopulation,config.pwebBossSpawns);
      this.publish();
      await this.loadSlots(this.slots, operation, signal);
      if (!this.isCurrent(operation)) return this.makeSnapshot();
      this.state = 'READY';
      await this.syncPWebNightPopulation();
      this.error = this.firstSlotError();
      this.publish();
    } catch (error) {
      if (!this.isCurrent(operation) || signal.aborted) return this.makeSnapshot();
      this.state = 'ERROR';
      this.error = sessionFailure(phase, error);
      this.publish();
    }
    return this.makeSnapshot();
  }

  reload(config: PlayableSessionConfig = this.config ?? V01_GOLDEN_SESSION_CONFIG): Promise<PlayableSessionSnapshot> {
    return this.load(config);
  }

  async changeStage(stageSlug: string, options: {entry?: PlayableStageEntry; population?: PlayableSessionConfig} = {}): Promise<PlayableSessionSnapshot> {
    this.assertLive();
    const stageEntry = getPlayableStage(stageSlug);
    if (!stageEntry || !V01_SAFE_STAGE_SET.some(stage => stage.slug === stageSlug)) {
      throw new RangeError(`Stage is not selectable in V01_SAFE_STAGE_SET: ${stageSlug}`);
    }
    if (options.population) {
      validatePlayableSessionConfig(options.population);
      if (options.population.stage !== stageSlug || options.population.player !== this.config?.player) throw new Error('World population does not match destination/player');
    }
    if (!this.stageManager) return this.load({...V01_GOLDEN_SESSION_CONFIG, ...(this.config ?? {}), stage: stageSlug});
    if (!this.config || !this.player || !this.stage) return this.load({...V01_GOLDEN_SESSION_CONFIG, ...(this.config ?? {}), stage: stageSlug});
    if (stageSlug === this.stage.slug) {
      if (options.entry) {
        const y = this.stage.getGroundHeight(options.entry.x, options.entry.z);
        if (y === null || !Number.isFinite(y)) throw new Error('Explicit entry has no floor');
        this.clearTarget();
        this.player.setPosition(options.entry.x, y, options.entry.z);
        this.playerController = this.createPlayerController({id: 'playable-v01-player', characterClass: this.playerOptions.classId??PLAYER_V01_GAMEPLAY_CLASS, mapId: stageEntry.id, worldPosition: {x: options.entry.x, y, z: options.entry.z}, facing: this.playerController?.facing ?? 0, animationState: 'STAND'});
        this.publish();
      }
      if (this.state === 'ERROR' && this.error?.scope === 'stage') return this.reload({...this.config, stage: stageSlug});
      return this.makeSnapshot();
    }

    const operation = this.beginOperation();
    this.worldRevision++;
    this.clearTarget();
    this.state = 'LOADING_STAGE';
    this.error = null;
    this.publish();
    try {
      const managedStage = await this.stageManager.swap(stageEntry.slug, {signal: this.abortController!.signal, entry: options.entry});
      if (!this.isCurrent(operation)) return this.makeSnapshot();
      const candidate = managedStage.handle;
      const start: PlayableGroundPoint = {
        x: managedStage.testStart.x,
        y: managedStage.testStart.y,
        z: managedStage.testStart.z,
        classification: 'V01_TEST_STAGE_START',
      };
      const priorHeading = this.player.object.rotation.y;

      this.disposeNeighbour();
      this.disposeSlots();
      this.stage = candidate;
      this.stageStart = start;
      const priorStage = this.config.stage;
      // População real pertence ao mapa; trocar de terreno nunca carrega os mobs antigos.
      const fieldSpawns = options.population?.pwebPopulation ? undefined : options.population?.fieldSpawns ?? (this.config.fieldSpawns !== undefined
        ? priorStage === stageSlug ? this.config.fieldSpawns : [] : undefined);
      const {fieldSpawns:previousFieldSpawns,...configWithoutPreviousFieldSpawns}=this.config;
      this.config = Object.freeze({...configWithoutPreviousFieldSpawns, stage: stageSlug, fieldPopulation:options.population?.fieldPopulation,pwebPopulation:options.population?.pwebPopulation, ...(fieldSpawns !== undefined ? {fieldSpawns, monsters: fieldSpawns.map(({slug, package: packageName}) => ({slug, package: packageName}))} : {})});
      this.player.setPosition(start.x, start.y, start.z);
      this.player.setRotationY(priorHeading);
      this.playerController = this.createPlayerController({
        id: 'playable-v01-player', characterClass: this.playerOptions.classId??PLAYER_V01_GAMEPLAY_CLASS,
        mapId: stageEntry.id, worldPosition: start, facing: this.playerController?.facing ?? 0, animationState: 'STAND',
      });

      this.state = 'LOADING_MONSTERS';
      // spawns de campo só valem para a fase em que foram escolhidos
      this.slots = this.makeSlots(this.config.monsters, this.stage, start, fieldSpawns,this.config.pwebPopulation,this.config.pwebBossSpawns);
      this.publish();
      await this.loadSlots(this.slots, operation, this.abortController!.signal);
      if (!this.isCurrent(operation)) return this.makeSnapshot();
      this.state = 'READY';
      await this.syncPWebNightPopulation();
      this.nextAttackAt = 0;
      this.lastAttackCooldownMs = 0;
      this.error = this.firstSlotError();
      this.publish();
    } catch (error) {
      if (!this.isCurrent(operation)) return this.makeSnapshot();
      // The manager preserves the current active stage on a failed candidate, so keep the playable session live.
      this.state = this.player && this.stage ? 'READY' : 'ERROR';
      this.error = sessionFailure('stage', error);
      this.publish();
    }
    return this.makeSnapshot();
  }

  async changePlayer(packageCode: string): Promise<PlayableSessionSnapshot> {
    this.assertLive();
    const entry = getPlayableCharacterPackage(packageCode);
    if (!entry || !['RUNTIME_PASS', 'STRUCTURAL_PASS_VISUAL_UNTESTED'].includes(entry.runtimeStatus)) {
      throw new RangeError(`Character model package is not runtime-ready: ${packageCode}`);
    }
    if (!this.stageStart || !this.stage || !this.config) return this.load({...V01_GOLDEN_SESSION_CONFIG, ...(this.config ?? {}), player: packageCode});
    if (packageCode === this.config.player && this.player) {
      if (this.error?.scope === 'player') {this.error = this.firstSlotError();this.state = 'READY';this.publish();}
      return this.makeSnapshot();
    }
    if (!this.player) return this.load({...this.config, player: packageCode});

    const operation = this.beginOperation();
    const prior = this.player;
    const position = prior?.object.position.clone() ?? new THREE.Vector3(this.stageStart.x, this.stageStart.y, this.stageStart.z);
    const heading = prior?.object.rotation.y ?? 0;
    this.state = 'LOADING_PLAYER';
    this.error = null;
    this.publish();
    try {
      const next = await this.createPlayerForPresentation(packageCode, this.abortController!.signal);
      if (!this.isCurrent(operation)) {next.dispose(); return this.makeSnapshot();}
      next.setPosition(position.x, position.y, position.z);
      next.setRotationY(heading);
      this.scene.add(next.object);
      this.player = next;
      prior?.dispose();
      this.config = Object.freeze({...this.config, player: packageCode});
      this.state = 'READY';
      this.error = this.firstSlotError();
      this.publish();
    } catch (error) {
      if (!this.isCurrent(operation)) return this.makeSnapshot();
      this.state = this.player ? 'READY' : 'ERROR';
      this.error = {scope: 'player', message: errorMessage(error)};
      this.publish();
    }
    return this.makeSnapshot();
  }

  async changeMonster(slotId: string, relation: PlayableMonsterIdentity): Promise<PlayableSessionSnapshot> {
    this.assertLive();
    const slot = this.slots.find(candidate => candidate.id === slotId);
    const entry = getPlayableMonsterPackage(relation.slug, relation.package);
    if (!slot) throw new RangeError(`Unknown V01 Monster slot: ${slotId}`);
    if (!entry || entry.runtimeStatus !== 'RUNTIME_PASS') throw new RangeError(`Monster relation is not runtime-ready: ${relation.slug}/${relation.package}`);
    if (slot.relation.slug === relation.slug && slot.relation.package === relation.package && slot.handle) return this.makeSnapshot();

    const operation = this.beginOperation();
    const previousState = this.state;
    slot.loading = true;
    slot.error = null;
    this.state = 'LOADING_MONSTERS';
    this.error = null;
    this.publish();
    try {
      const next = await this.createMonster({...relation, logicalId: slot.id, ...slot.position});
      if (!this.isCurrent(operation)) {next.dispose(); return this.makeSnapshot();}
      this.installMonster(slot, next);
      slot.relation = {slug: entry.slug, package: entry.package};
      slot.hp = slot.maxHp;
      this.setPresentationHp(slot);
      slot.alive = true;
      slot.respawnAt = null;
      slot.respawning = false;
      slot.loading = false;
      slot.error = null;
      this.config = Object.freeze({...this.config!, monsters: Object.freeze(this.slots.map(item => Object.freeze({...item.relation})))});
      this.state = 'READY';
      this.error = this.firstSlotError();
      this.publish();
    } catch (error) {
      if (!this.isCurrent(operation)) return this.makeSnapshot();
      slot.loading = false;
      slot.error = errorMessage(error);
      this.state = previousState === 'ERROR' && !this.player ? 'ERROR' : 'READY';
      this.error = {scope: 'monster', slotId, message: slot.error};
      this.publish();
    }
    return this.makeSnapshot();
  }

  async setMonsterCount(count: number): Promise<PlayableSessionSnapshot> {
    this.assertLive();
    if (!V01_ALLOWED_MONSTER_COUNTS.includes(count as (typeof V01_ALLOWED_MONSTER_COUNTS)[number])) {
      throw new RangeError(`Monster count must be one of ${V01_ALLOWED_MONSTER_COUNTS.join(', ')}.`);
    }
    if (!this.stage || !this.stageStart || !this.config) throw new Error('Stage must be ready before changing the Monster count.');
    const nextCount = count as (typeof V01_ALLOWED_MONSTER_COUNTS)[number];
    if (nextCount === this.slots.length) return this.makeSnapshot();
    const allPositions = nextCount > this.slots.length ? generateTestSpawnPoints(this.stage, this.stageStart, nextCount) : [];
    const operation = this.beginOperation();
    this.state = 'LOADING_MONSTERS';
    this.error = null;
    this.publish();

    if (nextCount < this.slots.length) {
      for (const slot of this.slots.slice(nextCount)) this.disposeSlot(slot);
      this.slots = this.slots.slice(0, nextCount);
      if (this.selectedTargetId && !this.slots.some(slot => slot.id === this.selectedTargetId && slot.alive)) this.clearTarget();
    } else {
      const previousLength = this.slots.length;
      const added: RuntimeSlot[] = [];
      for (let index = previousLength; index < nextCount; index++) {
        const fallback = V01_GOLDEN_MONSTERS[index % V01_GOLDEN_MONSTERS.length];
        const relation = this.config.monsters[index] ?? {slug: fallback.slug, package: fallback.package};
        added.push(this.makeSlot(`v01-slot-${index + 1}`, relation, allPositions[index]));
      }
      this.slots.push(...added);
      await this.loadSlots(added, operation, this.abortController!.signal);
    }
    if (!this.isCurrent(operation)) return this.makeSnapshot();
    this.config = Object.freeze({...this.config, monsters: Object.freeze(this.slots.map(slot => Object.freeze({...slot.relation})))});
    this.state = 'READY';
    this.error = this.firstSlotError();
    this.publish();
    return this.makeSnapshot();
  }

  setPlayerController(controller: PlayableSessionPlayerController): void {
    this.assertLive();
    const previous = this.playerController?.worldPosition;
    if (previous) {
      const dx = controller.worldPosition.x - previous.x;
      const dz = controller.worldPosition.z - previous.z;
      this.playerMovementVector = Math.hypot(dx, dz) > 0.0001 ? Object.freeze({x: dx, z: dz}) : Object.freeze({x: 0, z: 0});
    }
    this.playerController = controller;
  }

  /** The original client keeps the connected terrain visible before the field changes. */
  async prepareNeighbour(position?: {x:number;z:number}): Promise<void> {
    const from = this.stage;
    const slug = from && firstMapNeighbour(from.slug,position??this.player?.object.position);
    if (!from || !slug || this.neighbourRequest === slug || this.neighbour?.slug === slug) return;
    this.disposeNeighbour();
    const controller = new AbortController();
    this.neighbourAbort = controller;this.neighbourRequest = slug;
    let candidate: PlayableStage | null = null;
    try {
      candidate = await this.loadStage(slug, {signal: controller.signal});
      if (this.disposed || controller.signal.aborted || this.stage !== from) {candidate.dispose();return;}
      this.neighbour = candidate;
      this.scene.add(candidate.object);
    } catch (error) {
      candidate?.dispose();
      if (!controller.signal.aborted) throw error;
    } finally {
      if (this.neighbourAbort === controller) this.neighbourRequest = null;
    }
  }

  get adjacentStage(): PlayableStage | null {return this.neighbour;}
  private disposeNeighbour(): void {
    this.neighbourAbort?.abort();this.neighbourAbort = null;this.neighbourRequest = null;
    this.neighbour?.dispose();this.neighbour = null;
  }

  /** Requests a declared technical PWeb motion through its normal skeleton range loader; no gameplay state is inferred. */
  async requestPlayerTechnicalClip(clipId: string): Promise<PWebCharacterAnimationResolution | null> {
    this.assertLive();
    if (this.playerPresentationProfile !== 'V02' || !this.player?.requestTechnicalClip) return null;
    const owner = this.player;
    const requestClip = owner.requestTechnicalClip;
    if (!requestClip) return null;
    const resolution = await requestClip.call(owner, clipId);
    if (this.player === owner && this.state !== 'DISPOSED') this.publish();
    return resolution;
  }

  getTargetSlot(targetId: string | null = this.selectedTargetId): RuntimeSlot | null {
    if (!targetId) return null;
    const slot = this.slots.find(candidate => candidate.id === targetId && candidate.alive && !candidate.friendly && candidate.handle !== null) ?? null;
    if (!slot || !slot.handle) return null;
    const managed = this.monsterManager?.registry.get(slot.handle.id);
    return managed && !managed.alive ? null : slot;
  }

  /** Requests an evidence-aware PWeb action on a V02 Monster; it never invents a clip. */
  requestMonsterAction(targetId: string, kind: MonsterActionKind): MonsterActionClipResolution | null {
    if (this.playerPresentationProfile !== 'V02') return null;
    const slot = this.getTargetSlot(targetId);
    if (!slot?.presentation) return null;
    return slot.presentation.requestLocalAction(kind);
  }

  requestSelectedMonsterAction(kind: MonsterActionKind): MonsterActionClipResolution | null {
    return this.selectedTargetId ? this.requestMonsterAction(this.selectedTargetId, kind) : null;
  }

  /** Cadência local de um ciclo visual, calculada pelo clipe PWeb; não é intervalo de rede do servidor. */
  monsterAttackCycleMs(targetId:string):number|null {
    const slot=this.slots.find(row=>row.id===targetId&&row.alive&&!row.loading);
    const instance=slot?.presentation?.instance;
    if(!instance)return null;
    const action=instance.resolveAction('attack',{policy:'STRICT_PWEB'});
    const clip=action.clip?instance.entity.asset.metadata.clips?.[action.clip]:null;
    return clip?Math.max(1,Math.ceil(pwebMonsterClipDurationSeconds(clip)*1000)):null;
  }

  /** V02 local-only chase step. A walk clip is played only if STRICT_PWEB evidence permits it. */
  moveMonsterLocal(targetId: string, x: number, z: number): boolean {
    this.assertLive();
    const slot = this.slots.find(slot=>slot.id===targetId&&slot.alive&&!slot.loading);
    const stage = this.stage;
    if (!slot?.handle || !stage || !Number.isFinite(x) || !Number.isFinite(z)) return false;
    const y = stage.getGroundHeight(x, z);
    if (y === null || !Number.isFinite(y)) return false;
    if (!canWalkGroundSegment(slot.position,{x,y,z},stage.getGroundHeight)) return false;
    const root = slot.handle.object;
    const before = root.position.clone();
    const position: PlayableGroundPoint = Object.freeze({x, y, z, classification: 'V01_TEST_SPAWN'});
    placeMonsterOnQueriedGround(slot.handle, position);
    const delta = root.position.clone().sub(before);
    // PWeb model forward is +Z in render space (wire Z is negated by the World consumer).
    if (delta.x * delta.x + delta.z * delta.z > 1e-8) root.rotation.y = Math.atan2(delta.x, delta.z);
    slot.pickProxy?.position.add(delta);
    slot.position = position;
    if (!slot.presentation?.playLocalWalk()) slot.handle.playVisualState?.('walk', {policy: 'STRICT_PWEB'});
    this.publish();
    return true;
  }

  faceMonsterLocal(targetId:string,x:number,z:number):void {
    const slot=this.slots.find(row=>row.id===targetId&&row.alive&&!row.loading);
    if(!slot?.handle||!Number.isFinite(x)||!Number.isFinite(z))return;
    const dx=x-slot.position.x,dz=z-slot.position.z;
    if(dx*dx+dz*dz>1e-8)slot.handle.object.rotation.y=Math.atan2(dx,dz);
  }

  getTargetableObjects(): THREE.Object3D[] {
    return this.slots.flatMap(slot => {
      const handle = slot.handle;
      return handle && this.getTargetSlot(slot.id) ? [handle.object, ...(slot.pickProxy ? [slot.pickProxy] : [])] : [];
    });
  }

  selectTarget(targetId: string): boolean {
    const slot = this.getTargetSlot(targetId);
    if (!slot) {this.clearTarget();return false;}
    if (this.selectedTargetId && this.selectedTargetId !== slot.id) {
      const previous = this.slots.find(candidate => candidate.id === this.selectedTargetId);
      if (previous) this.setSlotSelected(previous, false);
    }
    this.selectedTargetId = slot.id;
    this.setSlotSelected(slot, true);
    this.publish();
    return true;
  }

  cycleTarget(reverse = false): void {
    const live = this.slots.filter(slot => this.getTargetSlot(slot.id));
    if (!live.length) {this.clearTarget();return;}
    const currentIndex = live.findIndex(slot => slot.id === this.selectedTargetId);
    const nextIndex = currentIndex < 0 ? (reverse ? live.length - 1 : 0) : (currentIndex + (reverse ? -1 : 1) + live.length) % live.length;
    this.selectTarget(live[nextIndex].id);
  }

  clearTarget(): void {
    if (!this.selectedTargetId) return;
    const previous = this.slots.find(candidate => candidate.id === this.selectedTargetId);
    if (previous) this.setSlotSelected(previous, false);
    this.selectedTargetId = null;
    this.publish();
  }

  /** Recarga do ataque (golpe e skills dividem o mesmo intervalo): quando fica pronto e quanto durou o último. */
  get attackRecovery(): Readonly<{readyAt: number; durationMs: number}> {
    return {readyAt: this.nextAttackAt, durationMs: this.lastAttackCooldownMs};
  }

  reserveSkillRecovery(now:number,durationMs:number):boolean {
    if(!Number.isFinite(now)||!Number.isFinite(durationMs)||durationMs<=0)throw new RangeError('Invalid skill recovery');
    if(now<this.nextAttackAt)return false;
    this.nextAttackAt=now+durationMs;this.lastAttackCooldownMs=durationMs;return true;
  }

  setMonsterFriendly(targetId:string,friendly:boolean):boolean {
    const slot=this.slots.find(s=>s.id===targetId&&s.alive);if(!slot)return false;
    slot.friendly=friendly;if(friendly&&this.selectedTargetId===targetId)this.clearTarget();this.publish();return true;
  }

  /** One damage path for area hits, damage over time, reflection and companions. */
  applySkillDamage(targetId:string,damage:number,now:number){
    if(!Number.isFinite(damage)||damage<0||damage>1e9||!Number.isFinite(now))throw new RangeError('Invalid skill damage');
    const slot=this.getTargetSlot(targetId);if(!slot)return null;
    const dealt=Math.min(slot.hp,Math.max(0,Math.round(damage)));slot.hp-=dealt;
    if(dealt&&slot.hp>0){if(!slot.presentation?.playLocalDamage())slot.handle?.playVisualState?.('damage');}this.setPresentationHp(slot);
    const killed=slot.hp===0;if(killed)this.killSlot(slot,now);this.publish();
    return {targetId,damage:dealt,killed,fieldSpawn:slot.fieldSpawn,hp:slot.hp};
  }

  attemptAttack(now: number, override: Readonly<{damage?: number; cooldownMs?: number; range?:number; resolve?: (target: PlayableAttackTarget) => PlayableAttackOutcome | null}> = {}): PlayableSessionAttackResult {
    const slot = this.getTargetSlot();
    const player = this.playerController;
    const stage = this.stage;
    if (!slot || !player || !stage) return {status: 'NO_TARGET'};
    const damage = override.damage ?? this.localGameplayRules.playerAttackDamage;
    const cooldownMs = override.cooldownMs ?? this.localGameplayRules.playerAttackCooldownMs;
    if (![damage, cooldownMs].every(value => Number.isFinite(value) && value > 0)) throw new RangeError('local attack damage and cooldown must be positive finite values');
    if (now < this.nextAttackAt) return {status: 'COOLDOWN', targetId: slot.id, targetSlug: slot.relation.slug, hp: slot.hp, maxHp: slot.maxHp};
    const attackRange=override.range??this.localGameplayRules.playerAttackRange;
    if(!Number.isFinite(attackRange)||attackRange<=0||attackRange>1000)throw new RangeError('Invalid attack range');
    const targetPosition = asSourceFixed(slot.position);
    const range = sourceNormalMeleeRange(player.sourceFixedPosition, targetPosition, {rangeFixed: attackRange * SOURCE_FIXED_ONE});
    if (!range.inRange) {
      const target = targetPosition, current = player.sourceFixedPosition;
      const dx = target.x - current.x, dz = target.z - current.z, distance = Math.hypot(dx, dz);
      // Para a 60% do alcance, nunca na borda: a checagem de alcance é estrita (<), e parar na borda deixava o
      // personagem sempre um fio fora (ou sem se mover, quando o alvo estava a exatamente o alcance).
      const stopFixed = attackRange * SOURCE_FIXED_ONE * 0.6;
      const scale = distance > 0 ? Math.max(0, (distance - stopFixed) / distance) : 0;
      return {status: 'OUT_OF_RANGE', targetId: slot.id, targetSlug: slot.relation.slug, hp: slot.hp, maxHp: slot.maxHp,
        approach: {x: (current.x + dx * scale) / SOURCE_FIXED_ONE, z: (current.z + dz * scale) / SOURCE_FIXED_ONE}};
    }
    const playerForAttack = {...player, mapId: stage.id, combatState: 'IDLE'};
    const targetEntity = {id: slot.id, mapId: stage.id, sourceFixedPosition: targetPosition};
    const combatState = createMonsterCombatState({
      sourceStats: {life: slot.hp, level: 1, defence: 0, absorption: 0, source: 'V01_GAMEPLAY_INFRA'},
      mapId: stage.id,
    });
    const attack = attackTarget({player: playerForAttack, target: targetEntity, targetCombatState: combatState, attackMotion: V01_TEST_ATTACK_MOTION, now,itemRangeFixed:Math.max(0,attackRange-50)*SOURCE_FIXED_ONE});
    if (attack.status !== 'ATTACK_STARTED') return {status: 'COOLDOWN', targetId: slot.id, targetSlug: slot.relation.slug, hp: slot.hp, maxHp: slot.maxHp};
    const nextController = {...attack.player, combatState: 'IDLE'};
    this.playerController = nextController;
    if (this.player) this.player.setRotationY(sourceHeadingToPlayableCharacterRenderYaw(nextController.facing, this.player.packageCode));
    this.nextAttackAt = now + cooldownMs;
    this.lastAttackCooldownMs = cooldownMs;
    // `resolve` decide acerto e dano com as regras do source; sem ele (monstros de teste) vale o dano local fixo.
    const outcome = override.resolve?.({fieldSpawn: slot.fieldSpawn, hp: slot.hp, maxHp: slot.maxHp}) ?? null;
    slot.hp = Math.max(0, slot.hp - (outcome ? outcome.damage : damage));
    if ((!outcome || outcome.hit) && slot.hp>0) {if(!slot.presentation?.playLocalDamage())slot.handle?.playVisualState?.('damage');}
    this.setPresentationHp(slot);
    const result = {
      status: 'ATTACK_STARTED' as const, targetId: slot.id, targetSlug: slot.relation.slug, hp: slot.hp, maxHp: slot.maxHp,
      ...(outcome ? {hit: outcome.hit, damage: outcome.damage, critical: outcome.critical === true, chance: outcome.chance} : {}),
    };
    if (slot.hp <= 0) this.killSlot(slot, now);
    this.publish();
    return result;
  }

  /** Advances package visuals and starts due V01_TEST_RESPAWN requests; gameplay movement stays on its existing controller. */
  update(deltaSeconds: number, now: number): void {
    if (this.disposed || this.state !== 'READY' || !Number.isFinite(deltaSeconds) || deltaSeconds < 0) return;
    try {this.player?.update(deltaSeconds);} catch (error) {this.failSession('player', error);return;}
    this.updateSourcePopulation(deltaSeconds);
    if(this.playerPresentationProfile==='V02'&&this.config?.pwebPopulation&&now>=this.nextPWebBossPollAt){
      this.nextPWebBossPollAt=now+30_000;
      void this.refreshPWebBossTime();
    }
    for (const slot of this.slots) {
      if (slot.alive && slot.handle) {
        try {if(slot.presentation)slot.presentation.update(deltaSeconds);else slot.handle.update(deltaSeconds);} catch (error) {
          slot.error = errorMessage(error);
          this.disposeSlotVisual(slot);
          slot.alive = false;
          if (this.selectedTargetId === slot.id) this.selectedTargetId = null;
          this.error = {scope: 'monster', slotId: slot.id, message: slot.error};
          this.publish();
        }
      } else if (slot.deathRetentionUntil !== null) {
        if (now >= slot.deathRetentionUntil) {
          this.disposeSlotVisual(slot);
          this.publish();
        } else if (slot.handle) {
          try {if(slot.presentation)slot.presentation.update(deltaSeconds);else slot.handle.update(deltaSeconds);} catch (error) {
            slot.error = errorMessage(error);
            this.disposeSlotVisual(slot);
            this.publish();
          }
        }
      } else if (!this.sourcePopulation && !slot.respawning && slot.respawnAt !== null && now >= slot.respawnAt) {
        void this.respawnSlot(slot, this.worldRevision);
      }
    }
    // Source populations reserve a new actor/group; dead instances do not accumulate forever.
    if(this.sourcePopulation)this.slots=this.slots.filter(slot=>slot.alive||slot.loading||slot.deathRetentionUntil!==null);
  }

  private async syncPWebNightPopulation():Promise<void> {
    const config=this.config,population=config?.pwebPopulation?.population;
    if(this.disposed||this.state!=='READY'||!config||population?.nightOnly!==true)return;
    const shouldEnable=this.worldMinuteOfDay===null||isPWebNightMinute(this.worldMinuteOfDay);
    if(this.pwebNightPopulationEnabled===shouldEnable)return;
    this.pwebNightPopulationEnabled=shouldEnable;
    const transition=++this.pwebNightPopulationTransition;
    const operation=this.operation,stage=this.stage,start=this.stageStart,controller=this.abortController;
    this.selectedTargetId=null;
    this.error=null;
    for(const slot of this.slots)this.disposeSlot(slot);
    this.slots=[];
    if(shouldEnable&&stage&&start&&controller){
      const slots=this.makeSlots(config.monsters,stage,start,config.fieldSpawns,config.pwebPopulation,config.pwebBossSpawns);
      this.slots=slots;
      this.publish();
      await this.loadSlots(slots,operation,controller.signal,()=>transition===this.pwebNightPopulationTransition&&this.pwebNightPopulationEnabled===true);
      if(transition!==this.pwebNightPopulationTransition||!this.isCurrent(operation))return;
    }
    this.error=this.firstSlotError();
    this.publish();
  }

  recoverStage(): Promise<PlayableSessionSnapshot> {
    return this.reload({...V01_GOLDEN_SESSION_CONFIG, ...(this.config ?? {}), stage: V01_GOLDEN_SESSION_CONFIG.stage});
  }
  recoverPlayer(): Promise<PlayableSessionSnapshot> {
    return this.reload({...V01_GOLDEN_SESSION_CONFIG, ...(this.config ?? {}), player: V01_GOLDEN_SESSION_CONFIG.player});
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.operation++;
    this.worldRevision++;
    this.abortController?.abort();
    this.abortController = null;
    this.selectedTargetId = null;
    this.releaseRuntime();
    this.config = null;
    this.stageStart = null;
    this.state = 'DISPOSED';
    this.error = null;
    this.publish();
    this.listeners.clear();
  }

  private makeSlots(
    relations: readonly PlayableMonsterIdentity[],
    stage: PlayableStage,
    start: PlayableGroundPoint,
    fieldSpawns?: readonly FieldSpawn[],
    pwebPopulation?: PWebZonePopulationDefinition,
    pwebBossSpawns?:readonly FieldSpawn[],
  ): RuntimeSlot[] {
    if(this.config?.fieldPopulation&&this.playerPresentationProfile==='V02'){
      this.sourcePopulation=new SourceFieldPopulation(this.config.fieldPopulation,{random:this.spawnRandom});
      return [];
    }
    const populationActive=pwebPopulation?isPWebZonePopulationActiveAtMinute(pwebPopulation.population,this.worldMinuteOfDay):true;
    this.pwebNightPopulationEnabled=pwebPopulation?.population.nightOnly===true?populationActive:null;
    const pwebSpawns=pwebPopulation&&populationActive?createPWebZoneFieldSpawns(pwebPopulation,(x,z)=>stage.getGroundHeight(x,z)):undefined;
    const hiddenPwebPopulation=pwebPopulation&&!populationActive;
    const activeFieldSpawns=hiddenPwebPopulation?[]:pwebSpawns?.spawns??fieldSpawns;
    if (activeFieldSpawns !== undefined) {
      // Spawn real: a posição vem do ponto do servidor, ajustada ao chão consultado no stage.
      // Pontos sem chão no stage são descartados (o número de slots pode ser menor que o da config).
      const slots: RuntimeSlot[] = [];
      activeFieldSpawns.forEach((spawn, index) => {
        // Sonda no dev (window.__pristonSession): o jogador e os monstros ficam na cena nas mesmas coordenadas
        // fixas do servidor (jogador em x -13939, spawn em x -13124). Por isso o ponto é usado sem divisão.
        // Folga de 16 unidades para o chão mais próximo: não empurra o monstro para longe do ponto real.
        const ground = findGroundNear(stage, {x: spawn.x, z: spawn.z}, 16, 16);
        if (!ground) return;
        const relation = pwebPopulation ? {slug:spawn.slug,package:spawn.package} : relations[index] ?? {slug: spawn.slug, package: spawn.package};
        slots.push(this.makeSlot(`v01-slot-${slots.length + 1}`, relation, {...ground, classification: 'V01_TEST_SPAWN'}, spawn));
      });
      if (slots.length < activeFieldSpawns.length) {
        console.warn(`[field-spawns] ${activeFieldSpawns.length - slots.length} de ${activeFieldSpawns.length} spawns sem chão no stage ${stage.slug}; descartados.`);
      }
      if(pwebPopulation&&pwebSpawns&&pwebSpawns.spawns.length<pwebSpawns.expected)console.warn(`[pweb-zones] Jardim: ${pwebSpawns.spawns.length}/${pwebSpawns.expected} capacidades de zona com chão válido.`);
      for(const boss of pwebBossSpawns??[]){
        const ground=findGroundNear(stage,{x:boss.x,z:boss.z},16,16);
        if(!ground){console.warn(`[pweb-boss-time] ${boss.name} sem chão no ponto publicado em ${stage.slug}.`);continue;}
        slots.push(this.makeSlot(`pweb-boss-${boss.pwebMonsterId??boss.slug}`,{slug:boss.slug,package:boss.package},{...ground,classification:'V01_TEST_SPAWN'},boss));
      }
      return slots;
    }
    const positions = generateTestSpawnPoints(stage, start, relations.length);
    return relations.map((relation, index) => this.makeSlot(`v01-slot-${index + 1}`, relation, positions[index]));
  }

  /** Spawn real de campo de um slot (null para monstros de teste). */
  fieldSpawnFor(slotId: string): FieldSpawn | null {
    return this.slots.find(slot => slot.id === slotId)?.fieldSpawn ?? null;
  }

  private makeSlot(id: string, relation: PlayableMonsterIdentity, position: PlayableGroundPoint, fieldSpawn: FieldSpawn | null = null): RuntimeSlot {
    return {id, relation: {slug: relation.slug, package: relation.package}, fieldSpawn, position, home: position, handle: null, presentation: null, pickProxy: null,
      maxHp: fieldSpawn?.combat.life ?? this.localGameplayRules.monsterMaxHp, hp: fieldSpawn?.combat.life ?? this.localGameplayRules.monsterMaxHp, alive: false, respawning: false, loading: false, respawnAt: null, deathRetentionUntil: null, error: null};
  }

  private async loadSlots(slots: RuntimeSlot[], operation: number, signal: AbortSignal, stillWanted?:()=>boolean): Promise<void> {
    await Promise.all(slots.map(async slot => {
      slot.loading = true;
      slot.error = null;
      try {
        const handle = await this.createMonster({...slot.relation, logicalId: slot.id, ...slot.position});
        if (!this.isCurrent(operation) || signal.aborted || stillWanted?.()===false) {handle.dispose();return;}
        this.installMonster(slot, handle);
        slot.alive = true;
        slot.hp = slot.maxHp;
        this.setPresentationHp(slot);
        slot.loading = false;
      } catch (error) {
        if (!this.isCurrent(operation)) return;
        slot.loading = false;
        slot.alive = false;
        slot.error = errorMessage(error);
        if(slot.sourceBirthId!==undefined)this.sourcePopulation?.release(slot.sourceBirthId);
        this.error = {scope: 'monster', slotId: slot.id, message: slot.error};
      }
      this.publish();
    }));
  }

  private installMonster(slot: RuntimeSlot, handle: PlayableMonster): void {
    this.disposeSlotVisual(slot);
    placeMonsterOnQueriedGround(handle, slot.position);
    handle.object.userData.playableMonsterSlotId = slot.id;
    if (handle.visualObject) handle.visualObject.userData.playableMonsterSlotId = slot.id;
    slot.handle = handle;
    slot.deathRetentionUntil = null;
    const managed = this.playerPresentationProfile === 'V02' ? this.monsterManager?.get(handle.id) : undefined;
    if (managed) {
      slot.presentation = new PWebMonsterPresentationController(managed);
      this.setPresentationHp(slot);
      slot.presentation.setSelected(this.selectedTargetId === slot.id);
    } else handle.setSelected?.(this.selectedTargetId === slot.id);
    slot.pickProxy = createMonsterPickProxy(handle, slot.position);
    if (handle.object.parent !== this.scene) this.scene.add(handle.object);
    this.scene.add(slot.pickProxy);
  }

  private killSlot(slot: RuntimeSlot, now: number): void {
    slot.alive = false;
    slot.hp = 0;
    if(slot.sourceBirthId!==undefined)this.sourcePopulation?.release(slot.sourceBirthId);
    slot.respawnAt = this.sourcePopulation||slot.fieldSpawn?.bossTime ? null : now + this.localGameplayRules.monsterRespawnMs;
    const death = this.playerPresentationProfile === 'V02' ? slot.presentation?.beginDeathPresentation() : null;
    if (death?.accepted) {
      slot.presentation?.beginRemovalFade();
      slot.deathRetentionUntil = now + death.retentionSeconds * 1000;
      if (slot.pickProxy) {
        this.scene.remove(slot.pickProxy);
        slot.pickProxy.geometry.dispose();
        slot.pickProxy.material.dispose();
        slot.pickProxy = null;
      }
    } else this.disposeSlotVisual(slot);
    if (this.selectedTargetId === slot.id) this.selectedTargetId = null;
  }

  private async respawnSlot(slot: RuntimeSlot, worldRevision: number): Promise<void> {
    if (this.disposed || slot.respawning || slot.alive || !this.stage) return;
    slot.respawning = true;
    slot.error = null;
    this.publish();
    try {
      slot.position = slot.home;
      const handle = await this.createMonster({...slot.relation, logicalId: slot.id, ...slot.home});
      if (!this.isWorldCurrent(worldRevision) || !this.stage) {handle.dispose();slot.respawning = false;return;}
      this.installMonster(slot, handle);
      slot.hp = slot.maxHp;
      this.setPresentationHp(slot);
      slot.alive = true;
      slot.respawning = false;
      slot.respawnAt = null;
      this.error = this.firstSlotError();
      this.publish();
    } catch (error) {
      if (!this.isWorldCurrent(worldRevision)) {slot.respawning = false;return;}
      slot.respawning = false;
      slot.error = errorMessage(error);
      this.error = {scope: 'monster', slotId: slot.id, message: slot.error};
      this.publish();
    }
  }

  private async refreshPWebBossTime():Promise<void> {
    const stage=this.stage,revision=this.worldRevision;
    if(this.pwebBossPollInFlight||!stage||!this.config?.pwebPopulation)return;
    this.pwebBossPollInFlight=true;
    try{
      const response=await fetch('/api/pweb-boss-time',{cache:'no-store',signal:AbortSignal.timeout(5000)});
      if(!response.ok)return;
      const payload=await response.json() as {bosses?:unknown};
      if(!Array.isArray(payload.bosses)||!this.isWorldCurrent(revision)||this.stage!==stage)return;
      const spawns=createPWebBossTimeSpawns(stage.slug,payload.bosses as PWebBossTimeState[]);
      const currentIds=new Set(spawns.map(spawn=>spawn.pwebMonsterId));
      const retained:RuntimeSlot[]=[];
      for(const slot of this.slots){
        if(slot.fieldSpawn?.bossTime&&!currentIds.has(slot.fieldSpawn.pwebMonsterId)){
          if(this.selectedTargetId===slot.id)this.selectedTargetId=null;
          this.disposeSlotVisual(slot);
          continue;
        }
        retained.push(slot);
      }
      this.slots=retained;
      const existingIds=new Set(this.slots.filter(slot=>slot.fieldSpawn?.bossTime).map(slot=>slot.fieldSpawn?.pwebMonsterId));
      const added:RuntimeSlot[]=[];
      for(const spawn of spawns){
        if(existingIds.has(spawn.pwebMonsterId))continue;
        const ground=findGroundNear(stage,{x:spawn.x,z:spawn.z},16,16);
        if(!ground)continue;
        const slot=this.makeSlot(`pweb-boss-${spawn.pwebMonsterId}`,{slug:spawn.slug,package:spawn.package},{...ground,classification:'V01_TEST_SPAWN'},spawn);
        this.slots.push(slot);
        added.push(slot);
      }
      if(added.length){
        const controller=this.abortController;
        if(controller)await this.loadSlots(added,this.operation,controller.signal);
      }
      this.publish();
    }catch{/* A queda do endpoint não interrompe o mapa nem os mobs comuns. */}
    finally{this.pwebBossPollInFlight=false;}
  }

  private disposeSlotVisual(slot: RuntimeSlot): void {
    slot.deathRetentionUntil = null;
    slot.presentation?.dispose();
    slot.presentation = null;
    slot.handle?.dispose();
    slot.handle = null;
    if (slot.pickProxy) {
      this.scene.remove(slot.pickProxy);
      slot.pickProxy.geometry.dispose();
      slot.pickProxy.material.dispose();
      slot.pickProxy = null;
    }
  }

  private disposeSlot(slot: RuntimeSlot): void {
      this.disposeSlotVisual(slot);
    slot.alive = false;
    slot.loading = false;
    slot.respawning = false;
    slot.respawnAt = null;
  }

  private setSlotSelected(slot: RuntimeSlot, selected: boolean): void {
    if (slot.presentation) slot.presentation.setSelected(selected);
    else slot.handle?.setSelected?.(selected);
  }

  private setPresentationHp(slot: RuntimeSlot): void {
    if (this.playerPresentationProfile === 'V02') slot.presentation?.setCurrentHp(slot.hp);
    else slot.presentation?.setCurrentHp(slot.hp, V01_TEST_HP);
  }

  private disposeSlots(): void {
    for (const slot of this.slots) this.disposeSlot(slot);
    this.slots = [];
    this.sourcePopulation=null;
  }

  private updateSourcePopulation(deltaSeconds: number): void {
    if(!this.sourcePopulation||!this.stage||!this.player||!this.abortController)return;
    const births=this.sourcePopulation.advance(deltaSeconds,this.player.object.position,(x,z)=>this.stage!.getGroundHeight(x,z));
    const slots=births.map(birth=>{
      const spawn:FieldSpawn={...birth.actor,x:birth.x,z:birth.z};
      const slot=this.makeSlot(`source-${birth.id}`,{slug:spawn.slug,package:spawn.package},{x:birth.x,y:birth.y,z:birth.z,classification:'V01_TEST_SPAWN'},spawn);
      slot.sourceBirthId=birth.id;slot.loading=true;return slot;
    });
    if(slots.length){this.slots.push(...slots);void this.loadSlots(slots,this.operation,this.abortController.signal);this.publish();}
  }

  private releaseRuntime(): void {
    this.disposeNeighbour();
    this.clearTarget();
    this.disposeSlots();
    this.player?.dispose();
    this.player = null;
    this.playerController = null;
    if (this.stageManager) this.stageManager.dispose();
    else if (this.stage) {this.scene.remove(this.stage.object);this.stage.dispose();}
    this.stageManager = null;
    this.stage = null;
    this.stageStart = null;
    if (this.ownsMonsterManager) {
      this.monsterManager?.dispose();
      this.monsterManager = null;
      this.ownsMonsterManager = false;
    }
  }

  private beginOperation(): number {
    this.abortController?.abort();
    this.abortController = new AbortController();
    return ++this.operation;
  }

  private isCurrent(operation: number): boolean {return !this.disposed && operation === this.operation;}
  private isWorldCurrent(revision: number): boolean {return !this.disposed && revision === this.worldRevision;}
  private assertLive(): void {if (this.disposed) throw new Error('Playable session has been disposed');}

  private failSession(scope: PlayableSessionErrorScope, error: unknown): void {
    this.state = 'ERROR';
    this.error = {scope, message: errorMessage(error)};
    this.publish();
  }

  private firstSlotError(): PlayableSessionError | null {
    const slot = this.slots.find(candidate => candidate.error);
    return slot?.error ? {scope: 'monster', slotId: slot.id, message: slot.error} : null;
  }

  private makeSnapshot(): PlayableSessionSnapshot {
    const monsters = this.slots.map(slot => Object.freeze({
      id: slot.id,
      friendly: slot.friendly===true,
      relation: Object.freeze({...slot.relation}),
      position: slot.position,
      hp: slot.hp,
      maxHp: slot.maxHp,
      fieldSpawn: slot.fieldSpawn,
      alive: slot.alive,
      respawning: slot.respawning,
      deathPresentationRetained: slot.deathRetentionUntil !== null,
      loading: slot.loading,
      error: slot.error,
      targetId: slot.id,
      visualEvidence: slot.handle?.visualEvidence ?? null,
    }));
    const selectedTarget = monsters.find(slot => slot.id === this.selectedTargetId && slot.alive) ?? null;
    const stage = this.stage && this.stageStart ? Object.freeze({id: this.stage.id, slug: this.stage.slug, start: this.stageStart}) : null;
    const sample = this.player?.animationSample ?? null;
    const player = this.player ? Object.freeze({
      package: this.player.packageCode,
      family: this.player.family,
      skeleton: this.player.skeleton,
      bones: this.player.bones,
      position: Object.freeze({x: this.player.object.position.x, y: this.player.object.position.y, z: this.player.object.position.z}),
      movementVector: this.playerMovementVector,
      heading: this.playerController?.facing ?? 0,
      renderYaw: this.player.object.rotation.y,
      forwardAxis: PWEB_CHARACTER_FORWARD_AXIS_BY_PACKAGE[this.player.packageCode]
        ? `${PWEB_CHARACTER_FORWARD_AXIS_BY_PACKAGE[this.player.packageCode]} · M1 accepted-package manual policy`
        : 'PWEB_UNKNOWN',
      activeClip: this.player.activeClipId,
      animationState: this.player.animationState,
      sample: sample?.lowerSample ?? null,
      sampleAlpha: sample?.alpha ?? null,
      technicalClipIds: this.player.technicalClipIds,
      motionEventsCrossed: this.player.motionEventsCrossed,
    }) : null;
    return Object.freeze({state: this.state, inputBlocked: this.state !== 'READY', config: this.config,
      stage, player, monsters: Object.freeze(monsters), selectedTargetId: this.selectedTargetId,
      selectedTarget, error: this.error});
  }

  /** Marcadores de NPC: reconstruídos quando o stage muda (qualquer caminho de carga passa por publish). */
  private syncNpcs(): void {
    if (this.npcBuiltFor === this.stage) return;
    this.npcBuiltFor = this.stage;
    for (const mesh of this.npcMeshes) {
      this.scene.remove(mesh);
      mesh.geometry.dispose();
      (mesh.material as THREE.Material).dispose();
    }
    this.npcMeshes = [];
    const stage = this.stage;
    if (!stage) return;
    for (const placement of NPC_WORLD_PLACEMENTS[stage.slug] ?? []) {
      const ground = findGroundNear(stage, {x: placement.x, z: placement.z}, 96, 16);
      if (!ground) {
        console.warn(`[npc] ${placement.npcId} sem chão no stage ${stage.slug}; não colocado.`);
        continue;
      }
      // V02 uses the original animated body. This volume only handles interaction raycasts.
      const material = this.playerPresentationProfile === 'V02'
        ? new THREE.MeshBasicMaterial({transparent:true,opacity:0,colorWrite:false,depthWrite:false})
        : new THREE.MeshStandardMaterial({color: 0xd9a441, emissive: 0x3a2a08});
      const mesh = new THREE.Mesh(new THREE.CylinderGeometry(16, 16, 64, 14), material);
      mesh.name = 'NPC interaction volume';
      mesh.position.set(ground.x, ground.y + 32, ground.z);
      mesh.userData.npcId = placement.npcId;
      mesh.userData.npcName = npcDisplayName(placement.npcId ?? '', placement.name);
      mesh.userData.sourceModel = placement.model;
      mesh.userData.npcGroundY = ground.y;
      mesh.rotation.y = -(placement.yaw ?? 0) * Math.PI * 2 / 4096;
      this.scene.add(mesh);
      this.npcMeshes.push(mesh);
    }
  }

  /** Objetos clicáveis dos NPCs (cada um tem `userData.npcId`). */
  getNpcObjects(): THREE.Object3D[] {
    return this.npcMeshes;
  }

  private publish(): void {
    this.syncNpcs();
    const value = this.makeSnapshot();
    for (const listener of this.listeners) {
      try {listener(value);} catch { /* UI observers do not own session transitions. */}
    }
  }
}

export {findGroundNear, findPlayableGroundStart, generateTestSpawnPoints};
