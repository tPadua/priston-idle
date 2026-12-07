import * as THREE from 'three';
import {PWebAnimationPlayer} from '../runtime-v2/pweb-animation-player';
import {PWebBonePool, type PWebBoneAllocation} from '../runtime-v2/pweb-bone-pool';
import {loadPWebCharacterPackage} from '../runtime-v2/pweb-character-package-loader';
import {createPWebFighterMaterial, loadPWebTexture} from '../runtime-v2/pweb-material';
import {decodePWebRigidItemPose} from '../runtime-v2/pweb-attachments';
import {createPWebRigidItemGeometry, loadPWebRigidItemAsset, resolvePWebRigidItemTextureUrl, type PWebRigidItemCode} from '../runtime-v2/pweb-rigid-item-loader';
import {loadPWebArmorCatalog, resolvePWebArmorVariant} from '../runtime-v2/pweb-armor-variant';
import {PWEB_CORE_CLIPS, PWEB_SOURCE_TICKS_PER_FRAME, getPWebClipEndTick, type PWebClip, type PWebSampleSelection, type PWebSkeletonClipData, type PWebSkeletonMetadata} from '../runtime-v2/pweb-player';
import {getPlayableCharacterPackage, type PlayableCharacterFamily} from './character-catalog';
import {PlayableCharacterLocomotion, type PlayableLocomotionState} from './character-locomotion';
import {selectPlayableCharacterTechnicalClip} from './character-technical-clip';
import {PWebCharacterAnimationController, type PWebCharacterAnimationResolution, type PWebCharacterMotionSelectors, type PWebCrossedMotionEvent} from './pweb-character-animation-controller';
import {PWebRigEquipmentRuntime} from '../runtime-v2/pweb-character-equipment';
import {getPWebClassProfile,resolveClassMotion} from './pweb-class-profiles.mjs';
import type {PWebAttachmentResult} from '../runtime-v2/pweb-attachments';
import {PWEB_GOLDEN_ACTION_CLIPS, PWEB_GOLDEN_CHARACTER} from './pweb-character-evidence.mjs';
import type {PWebGoldenCharacterAction} from './pweb-character-evidence.mjs';
import {SOURCE_CHARACTER_ANIMATION_TICK_RATE, sourceCharacterAnimationFrameStep} from '../gameplay/source-locomotion-animation.mjs';
export {selectPlayableCharacterTechnicalClip} from './character-technical-clip';

export const V01_GOLDEN_PLAYER_PACKAGE = PWEB_GOLDEN_CHARACTER.packageCode;

// Reuses the current project's PWeb visual timeline rate; it is not a claim
// that this playback rate or the clip's gameplay meaning is PWeb-authoritative.
const DEFAULTSOURCETICKSPERSECOND = 2400;
/**
 * Relógio da animação de andar/correr do source (lib/gameplay/source-locomotion-animation.mjs): um tick a cada
 * 14 ms avançando FrameStep = 80*250/300 = 66 unidades de chave (160 por quadro) com o MoveSpeed base 250.
 * Dá ~4714 unidades/s (~29,5 quadros/s); o mesmo valor serve para andar e correr, o que muda é o passo no chão.
 */
const SOURCE_LOCOMOTION_TICKS_PER_SECOND = SOURCE_CHARACTER_ANIMATION_TICK_RATE * sourceCharacterAnimationFrameStep({motion: 'RUN'});

export type PlayablePlayerOptions = {
  classId?:string;
  face?:number;
  /** Catalogued visual model package. Defaults to the frozen V0.1 golden. */
  packageCode?: string;
  /** Technical metadata clip id. The default m10 is not labeled as idle/walk/run. */
  clipId?: string;
  /** Existing project timeline rate. Override when the external controller owns the clock. */
  sourceTicksPerSecond?: number;
  /** Base path for the existing local PWeb character asset routes. */
  assetBaseUrl?: string;
  /** Public PWeb asset root used by the optional V02 equipped visuals. */
  pwebAssetRootUrl?: string;
  /** Optional V0.2 animation set; V0.1 retains its existing Stand/Walk loading path. */
  presentationProfile?: 'V01' | 'V02';
  signal?: AbortSignal;
};

export type PlayablePlayer = {
  setMotionContext?(context:{map?:number;itemCode?:string}):void;
  readonly object: THREE.Group;
  readonly packageCode: string;
  readonly family: PlayableCharacterFamily;
  readonly skeleton: string;
  readonly bones: number;
  /** Direct public PWeb job code only where a class profile was audited. */
  readonly publicJobCode: number | null;
  /** Head package loaded for this local visual profile; account-selected face may differ. */
  readonly visualHeadPackage: string | null;
  /** The exact metadata key used for playback; its semantic state is unknown. */
  readonly technicalClipId: string;
  readonly activeClipId: string;
  readonly technicalClipIds: readonly string[];
  readonly animationState: string | null;
  readonly motionEventsCrossed: readonly PWebCrossedMotionEvent[];
  readonly animationSample: PWebSampleSelection | null;
  readonly walkClipAvailable: boolean;
  readonly runClipAvailable: boolean;
  setPosition(x: number, y: number, z: number): void;
  setRotationY(radians: number): void;
  setLocomotionState(state: PlayableLocomotionState): void;
  playPWebPlayerAction?(state: PWebGoldenCharacterAction): string | null;
  requestTechnicalClip?(clipId: string): Promise<PWebCharacterAnimationResolution | null>;
  requestPWebSkillAction?(skill: string, selectors: PWebCharacterMotionSelectors): Promise<PWebCharacterAnimationResolution | null>;
  equipVisual?(slot: string, itemCode: string, state: string, visual: THREE.Object3D, itemRootPose: Float32Array): PWebAttachmentResult;
  unequipVisual?(slot: string): boolean;
  equipPWebItemVisual?(slot: string, itemCode: string, state: string): Promise<PWebAttachmentResult | null>;
  unequipPWebItemVisual?(slot: string): boolean;
  equipPWebArmorVisual?(slot: string, itemCode: string, state: string): Promise<string | null>;
  unequipPWebArmorVisual?(slot: string): boolean;
  replaceBody?(visual: THREE.Object3D): THREE.Object3D | null;
  replaceHead?(visual: THREE.Object3D): THREE.Object3D | null;
  /** Fator de velocidade da animação de ataque (source: GetAttackSpeedMainFrame). */
  setAttackSpeedScale?(scale: number): void;
  /** Duração, em segundos, do clip de ataque do pacote na velocidade 1,0; null se o clip não existir. */
  attackCycleSeconds?(): number | null;
  update(deltaSeconds: number): void;
  dispose(): void;
};

function closeTextureImage(texture: THREE.Texture): void {
  const image = texture.image as {close?: () => void} | undefined;
  image?.close?.();
}

type EquippedPWebItemResources = {geometry: THREE.BufferGeometry; textures: THREE.Texture[]; materials: THREE.Material[]; allocation: PWebBoneAllocation};
type EquippedPWebArmorResources = {packageCode: string; asset: Awaited<ReturnType<typeof loadPWebCharacterPackage>>; textures: THREE.Texture[]; materials: THREE.Material[]; visual: THREE.Mesh};

function disposeEquippedPWebItem(resources: EquippedPWebItemResources, pool: PWebBonePool): void {
  for (const material of resources.materials) material.dispose();
  for (const texture of resources.textures) {texture.dispose();closeTextureImage(texture);}
  resources.geometry.dispose();
  pool.release(resources.allocation);
}

function disposeEquippedPWebArmor(resources: EquippedPWebArmorResources): void {
  for (const material of resources.materials) material.dispose();
  for (const texture of resources.textures) {texture.dispose();closeTextureImage(texture);}
  resources.asset.geometry.dispose();
}

function selectorsForMotion(metadata: PWebSkeletonMetadata, clipId: string, state: string): PWebCharacterMotionSelectors | null {
  const motion = metadata.motions.find(item => item.clip === clipId && item.state === state);
  if (!motion) return null;
  const selectors: {map?: number; jobs?: number; item?: string} = {};
  if (motion.map !== undefined) selectors.map = motion.map;
  if (motion.jobs !== undefined) selectors.jobs = motion.jobs;
  if (motion.items !== undefined) selectors.item = motion.items.includes('none') ? 'none' : motion.items[0];
  return selectors;
}

/**
 * Builds a V0.1 visual player from an accepted PWeb character model package.
 * The caller owns the renderer, scene, movement controller, and camera.
 */
export async function createPlayablePlayer(options: PlayablePlayerOptions = {}): Promise<PlayablePlayer> {
  const classProfile=options.classId?getPWebClassProfile(options.classId,options.face):null;
  let motionMap=1,motionItem='none';
  const classMotion=(metadata:PWebSkeletonMetadata,state:string)=>classProfile?resolveClassMotion(metadata,classProfile,state,motionItem,motionMap):null;
  const packageCode = options.packageCode ?? V01_GOLDEN_PLAYER_PACKAGE;
  const catalogEntry = getPlayableCharacterPackage(packageCode);
  if (!catalogEntry || !['RUNTIME_PASS', 'STRUCTURAL_PASS_VISUAL_UNTESTED'].includes(catalogEntry.runtimeStatus)) {
    throw new RangeError(`Playable V0.1 character model package is not runtime-ready: ${packageCode}`);
  }
  const sourceTicksPerSecond = options.sourceTicksPerSecond ?? DEFAULTSOURCETICKSPERSECOND;
  if (!Number.isFinite(sourceTicksPerSecond) || sourceTicksPerSecond <= 0) {
    throw new RangeError('sourceTicksPerSecond must be a positive finite number');
  }

  let asset: Awaited<ReturnType<typeof loadPWebCharacterPackage>> | null = null;
  let headAsset: Awaited<ReturnType<typeof loadPWebCharacterPackage>> | null = null;
  let pool: PWebBonePool | null = null;
  const textures: THREE.Texture[] = [];
  const materials: THREE.Material[] = [];
  const headTextures: THREE.Texture[] = [];
  const headMaterials: THREE.Material[] = [];

  try {
    asset = await loadPWebCharacterPackage(packageCode, {
      assetBaseUrl: options.assetBaseUrl,localTextures:!!classProfile,
      signal: options.signal,
    });
    if (asset.metadata.skeleton !== catalogEntry.skeleton || asset.metadata.bones !== catalogEntry.bones ||
        asset.skeleton.metadata?.bones !== catalogEntry.bones) {
      throw new Error(`PWeb character package evidence mismatch for ${packageCode}: expected ${catalogEntry.skeleton}/${catalogEntry.bones}; received ${asset.metadata.skeleton}/${asset.metadata.bones}/${asset.skeleton.metadata?.bones}`);
    }
    const clipId = classMotion(asset.skeleton.metadata!, 'stand')?.clip ?? selectPlayableCharacterTechnicalClip(packageCode, asset.skeleton.metadata?.clips ?? {}, options.clipId);
    if (asset.textureUrls.length !== asset.metadata.materials.length) {
      throw new Error(`PWeb ${packageCode} material/texture count mismatch`);
    }

    for (const url of asset.textureUrls) {
      const loaded = await loadPWebTexture(url, options.signal);
      textures.push(loaded.texture);
    }

    const publicJobCode = classProfile?.jobCode ?? (options.presentationProfile === 'V02' && packageCode === PWEB_GOLDEN_CHARACTER.packageCode ? PWEB_GOLDEN_CHARACTER.publicJobCode : null);
    let visualHeadPackage: string | null = null;
    if (publicJobCode !== null) {
      const headPackageCode = classProfile?.headPackage ?? PWEB_GOLDEN_CHARACTER.firstConfiguredHeadPackage;
      const headEntry = getPlayableCharacterPackage(headPackageCode);
      if (!headEntry || headEntry.skeleton !== catalogEntry.skeleton || headEntry.bones !== catalogEntry.bones) {
        throw new Error(`PWeb Fighter first-face evidence is not available for ${headPackageCode}`);
      }
      headAsset = await loadPWebCharacterPackage(headPackageCode, {assetBaseUrl: options.assetBaseUrl,localTextures:!!classProfile, signal: options.signal});
      if (headAsset.metadata.skeleton !== catalogEntry.skeleton || headAsset.metadata.bones !== catalogEntry.bones ||
          headAsset.skeleton.metadata?.bones !== catalogEntry.bones || headAsset.textureUrls.length !== headAsset.metadata.materials.length) {
        throw new Error(`PWeb Fighter head evidence mismatch for ${headPackageCode}`);
      }
      for (const url of headAsset.textureUrls) {
        const loaded = await loadPWebTexture(url, options.signal);
        headTextures.push(loaded.texture);
      }
      visualHeadPackage = headPackageCode;
    }

    const clipData = await asset.skeleton.requestClip(clipId, options.signal);
    if (!clipData) throw new Error(`PWeb ${packageCode} skeleton has no metadata clip ${clipId}`);
    const clipDataById = new Map<string, PWebSkeletonClipData>([[clipId, clipData]]);
    const declaredClips = asset.skeleton.metadata?.clips ?? {};
    const hasGoldenM1Locomotion = packageCode === PWEB_GOLDEN_CHARACTER.packageCode &&
      Object.hasOwn(declaredClips, PWEB_CORE_CLIPS.stand.id) &&
      Object.hasOwn(declaredClips, PWEB_CORE_CLIPS.walk.id);
    let walkClipData: PWebSkeletonClipData | null = null;
    if (hasGoldenM1Locomotion) {
      try {
        walkClipData = await asset.skeleton.requestClip(PWEB_CORE_CLIPS.walk.id, options.signal);
        if (walkClipData) clipDataById.set(PWEB_CORE_CLIPS.walk.id, walkClipData);
      } catch (error) {
        if (options.signal?.aborted) throw error;
      }
    }
    let runClipData: PWebSkeletonClipData | null = null;
    if (options.presentationProfile === 'V02' && packageCode === PWEB_GOLDEN_CHARACTER.packageCode) {
      const optionalClipIds = [PWEB_GOLDEN_CHARACTER.clips.run, ...Object.values(PWEB_GOLDEN_ACTION_CLIPS)];
      await Promise.all(optionalClipIds.map(async optionalClipId => {
        if (!Object.hasOwn(declaredClips, optionalClipId)) return;
        try {
          const loaded = await asset!.skeleton.requestClip(optionalClipId, options.signal);
          if (loaded) {
            clipDataById.set(optionalClipId, loaded);
            if (optionalClipId === PWEB_GOLDEN_CHARACTER.clips.run) runClipData = loaded;
          }
        } catch (error) {
          if (options.signal?.aborted) throw error;
        }
      }));
    }
    if(classProfile){
      const declared=asset.skeleton.metadata!;
      await Promise.all(declared.motions.filter(m=>['stand','walk','run','attack','damage','dead'].includes(m.state)&&(!m.jobs||(m.jobs&classProfile.jobMask)!==0)).map(async m=>{if(!clipDataById.has(m.clip)){const loaded=await asset!.skeleton.requestClip(m.clip,options.signal);if(loaded)clipDataById.set(m.clip,loaded);}}));
      const walk=resolveClassMotion(declared,classProfile,'walk','none',2),run=resolveClassMotion(declared,classProfile,'run','none',2);
      walkClipData=walk?clipDataById.get(walk.clip)??null:null;runClipData=run?clipDataById.get(run.clip)??null:null;
    }
    const idleClipId = classProfile ? clipId : packageCode === PWEB_GOLDEN_CHARACTER.packageCode && clipId === PWEB_CORE_CLIPS.stand.id
      ? PWEB_CORE_CLIPS.stand.id
      : clipId;
    const locomotion = new PlayableCharacterLocomotion(
      idleClipId,
      walkClipData ? PWEB_CORE_CLIPS.walk.id : null,
      runClipData ? PWEB_GOLDEN_CHARACTER.clips.run : null,
      clipId,
    );
    let desiredLocomotionClipId = idleClipId;
    let oneShotAction: 'ATTACK' | 'DAMAGE' | 'DEAD' | null = null;
    let activeClipId = clipId;
    let activeClipData: PWebSkeletonClipData = clipData;
    let sourceTick = activeClipData.clip.startTick;
    let technicalRequestRevision = 0;
    let lastRequestedLocomotionState: PlayableLocomotionState | null = null;

    pool = new PWebBonePool();
    const allocation = pool.allocate(asset.metadata.bones, `${packageCode} player`);
    const headAllocation = headAsset ? pool.allocate(headAsset.metadata.bones, `${PWEB_GOLDEN_CHARACTER.firstConfiguredHeadPackage} head`) : null;
    const animation = new PWebAnimationPlayer(asset.skeleton, pool, allocation);
    animation.updateLoaded(activeClipId, sourceTick, activeClipData.clip, activeClipData.bytes, activeClipData.rangeStart);
    if (headAllocation) pool.copyPose(allocation, headAllocation);
    const characterAnimation = options.presentationProfile === 'V02'
      ? new PWebCharacterAnimationController(asset.skeleton.metadata!, animation, clipDataById, activeClipId, sourceTicksPerSecond)
      : null;
    if (characterAnimation && (classProfile || packageCode === V01_GOLDEN_PLAYER_PACKAGE && idleClipId === PWEB_CORE_CLIPS.stand.id)) {
      const selectors = selectorsForMotion(asset.skeleton.metadata!, idleClipId, 'stand');
      if (selectors) {characterAnimation.requestState('stand', selectors,{preferredClip:idleClipId});lastRequestedLocomotionState = 'IDLE';}
    }

    const playerMaterials = asset.metadata.materials.map((record, index) => {
      const material = createPWebFighterMaterial(textures[index], pool!.texture, allocation);
      material.name = `PWeb ${packageCode} material ${index}: ${record.texture}`;
      material.userData.pwebSourceMaterial = {...record};
      materials.push(material);
      return material;
    });
    const mesh = new THREE.Mesh(asset.geometry, playerMaterials);
    mesh.name = `pweb-character-${packageCode}`;
    mesh.frustumCulled = false;
    let headMesh: THREE.Mesh | null = null;
    if (headAsset && headAllocation) {
      const headMaterialSet = headAsset.metadata.materials.map((record, index) => {
        const material = createPWebFighterMaterial(headTextures[index], pool!.texture, headAllocation);
        material.name = `PWeb ${headAsset!.packageCode} material ${index}: ${record.texture}`;
        material.userData.pwebSourceMaterial = {...record};
        headMaterials.push(material);
        return material;
      });
      headMesh = new THREE.Mesh(headAsset.geometry, headMaterialSet);
      headMesh.name = `pweb-character-head-${headAsset.packageCode}`;
      headMesh.frustumCulled = false;
    }

    const object = new THREE.Group();
    object.name = `playable-player-${catalogEntry.family.toLowerCase()}-${packageCode}`;
    object.add(mesh);
    if (headMesh) object.add(headMesh);
    const equipmentRuntime = (classProfile || packageCode === V01_GOLDEN_PLAYER_PACKAGE) && asset.skeleton.metadata?.attach
      ? new PWebRigEquipmentRuntime({family: catalogEntry.family, bones: catalogEntry.bones, actorRoot: object, getPose: () => animation.pose, attachments: asset.skeleton.metadata.attach})
      : null;
    // Register the V02 baseline parts so a later public replacement (armor or
    // another evidenced face) can restore/swap the actual base meshes.
    if (options.presentationProfile === 'V02') {
      equipmentRuntime?.replaceBody(mesh);
      if (headMesh) equipmentRuntime?.replaceHead(headMesh);
    }
    let attackSpeedScale = 1;
    const equippedPWebItems = new Map<string, EquippedPWebItemResources>();
    let equippedPWebArmor: EquippedPWebArmorResources | null = null;
    const equipmentVisualRevisionBySlot = new Map<string, number>();
    let armorVisualRevision = 0;
    const nextEquipmentVisualRevision = (slot: string) => {
      const revision = (equipmentVisualRevisionBySlot.get(slot) ?? 0) + 1;
      equipmentVisualRevisionBySlot.set(slot, revision);
      return revision;
    };

    // Initial bone texture contents must be uploaded in full before a renderer
    // can sample its first palette; later updates use the pool's dirty range.
    pool.flushUploads();
    pool.texture.clearUpdateRanges();
    pool.texture.needsUpdate = true;

    let disposed = false;
    const assertActive = () => {
      if (disposed) throw new Error('Playable player has been disposed');
    };

    return {
      object,
      packageCode,
      family: catalogEntry.family,
      skeleton: catalogEntry.skeleton,
      bones: catalogEntry.bones,
      publicJobCode,
      visualHeadPackage: headAsset?.packageCode ?? null,
      technicalClipId: clipId,
      get activeClipId() {return characterAnimation?.currentClip ?? activeClipId;},
      get technicalClipIds() {return Object.freeze(Object.keys(asset!.skeleton.metadata?.clips ?? {}));},
      get animationState() {return characterAnimation?.currentState ?? null;},
      get motionEventsCrossed() {return characterAnimation?.eventsCrossed ?? Object.freeze([]);},
      get animationSample() {return characterAnimation?.currentSample ?? null;},
      walkClipAvailable: walkClipData !== null,
      runClipAvailable: runClipData !== null,
      setPosition(x, y, z) {
        assertActive();
        if (![x, y, z].every(Number.isFinite)) throw new TypeError('player position must be finite');
        object.position.set(x, y, z);
      },
      setRotationY(radians) {
        assertActive();
        if (!Number.isFinite(radians)) throw new TypeError('player rotation must be finite');
        object.rotation.y = radians;
      },
      setLocomotionState(state) {
        assertActive();
        if (characterAnimation) {
          if (lastRequestedLocomotionState === state) return;
          if(classProfile){const resolved=classMotion(asset!.skeleton.metadata!,state);if(resolved){characterAnimation.requestState(state==='IDLE'?'stand':state.toLowerCase(),resolved.selectors,{preferredClip:resolved.clip});lastRequestedLocomotionState=state;}return;}
          lastRequestedLocomotionState = state;
          technicalRequestRevision++;
          const stateName = state === 'IDLE' ? 'stand' : state.toLowerCase();
          const directClipId = state === 'IDLE'
            ? packageCode === PWEB_GOLDEN_CHARACTER.packageCode ? PWEB_CORE_CLIPS.stand.id : null
            : state === 'WALK'
              ? packageCode === PWEB_GOLDEN_CHARACTER.packageCode && walkClipData ? PWEB_CORE_CLIPS.walk.id : null
              : packageCode === PWEB_GOLDEN_CHARACTER.packageCode && runClipData ? PWEB_GOLDEN_CHARACTER.clips.run : null;
          const selectors = directClipId ? selectorsForMotion(asset!.skeleton.metadata!, directClipId, stateName) : null;
          // m10/m11 share stand selectors. Use the explicitly loaded idle clip;
          // an ambiguous semantic request otherwise leaves the previous RUN active forever.
          if (directClipId && selectors) characterAnimation.requestState(stateName, selectors, {oneShot: false,preferredClip:directClipId});
          else characterAnimation.requestState(stateName);
          return;
        }
        const selection = locomotion.setState(state);
        desiredLocomotionClipId = selection.clipId;
        if (!selection.changed || oneShotAction) return;
        const selectedClipData = clipDataById.get(selection.clipId);
        if (!selectedClipData) return;
        activeClipId = selection.clipId;
        activeClipData = selectedClipData;
        sourceTick = activeClipData.clip.startTick;
      },
      playPWebPlayerAction(state) {
        assertActive();
        technicalRequestRevision++;
        if (options.presentationProfile !== 'V02' || !classProfile && packageCode !== PWEB_GOLDEN_CHARACTER.packageCode) return null;
        const resolvedAction = classMotion(asset!.skeleton.metadata!,state);
        const actionClipId = resolvedAction?.clip ?? PWEB_GOLDEN_ACTION_CLIPS[state];
        if (characterAnimation) {
          const selectors = resolvedAction?.selectors ?? selectorsForMotion(asset!.skeleton.metadata!, actionClipId, state.toLowerCase());
          // dano não corta o ataque em andamento; o ataque interrompe o flinch de dano
          if (state === 'DAMAGE' && characterAnimation.currentState === 'attack') return null;
          const resolution = selectors
            ? characterAnimation.requestState(state.toLowerCase(), selectors, {oneShot: state !== 'DEAD', interrupt: state === 'ATTACK',preferredClip:actionClipId})
            : characterAnimation.setTechnicalClip(actionClipId);
          return resolution.evidence === 'PWEB_DIRECT' ? resolution.clip : null;
        }
        const actionClipData = clipDataById.get(actionClipId);
        if (!actionClipData) return null;
        activeClipId = actionClipId;
        activeClipData = actionClipData;
        sourceTick = activeClipData.clip.startTick;
        oneShotAction = state;
        return actionClipId;
      },
      async requestTechnicalClip(requestedClipId) {
        assertActive();
        if (!characterAnimation) return null;
        if (!Object.hasOwn(characterAnimation.metadata.clips, requestedClipId)) {
          return characterAnimation.setTechnicalClip(requestedClipId);
        }
        // Resetting to the loaded startup clip is used by the disposable V02
        // respawn replay. Keep this technical: duplicate PWeb stand rows may
        // not resolve to one semantic clip without additional selectors.
        if (requestedClipId === clipId) {
          lastRequestedLocomotionState=null;
          technicalRequestRevision++;
          return characterAnimation.setTechnicalClip(requestedClipId);
        }
        const requestRevision = ++technicalRequestRevision;
        const loaded = await asset!.skeleton.requestClip(requestedClipId, options.signal);
        if (!loaded) return characterAnimation.setTechnicalClip(requestedClipId);
        if (disposed || requestRevision !== technicalRequestRevision) {
          return Object.freeze({requestedState: 'technical', currentState: characterAnimation.currentState, clip: null,
            candidates: Object.freeze([requestedClipId]), evidence: 'PWEB_PARTIAL' as const,
            reason: disposed ? 'Character runtime disposed before the requested technical clip was activated.' : 'A newer Character state request superseded this clip load.'});
        }
        characterAnimation.registerClip(requestedClipId, loaded);
        return characterAnimation.setTechnicalClip(requestedClipId);
      },
      async requestPWebSkillAction(skill, selectors) {
        assertActive();
        if (options.presentationProfile !== 'V02' || (!classProfile && packageCode !== V01_GOLDEN_PLAYER_PACKAGE) || !skill.trim()) {
          return Object.freeze({requestedState: 'skill', currentState: characterAnimation?.currentState ?? null, clip: null,
            candidates: Object.freeze([]), evidence: 'PWEB_UNKNOWN' as const,
            reason: 'The local public skill-motion preview is restricted to the accepted b001/M1 V02 runtime.'});
        }
        const classMotion=classProfile?asset!.skeleton.metadata!.motions.find(m=>Array.isArray(m.skills)&&m.skills.includes(skill)&&(!m.jobs||(m.jobs&classProfile.jobMask)!==0)&&(!m.map||(m.map&motionMap)!==0)&&(!m.items?.length||m.items.includes(motionItem)||m.items.includes('none'))):null;
        const requestedSelectors=classMotion?{...(classMotion.map===undefined?{}:{map:classMotion.map}),...(classMotion.jobs===undefined?{}:{jobs:classMotion.jobs}),...(classMotion.items?.length?{item:classMotion.items.includes(motionItem)?motionItem:'none'}:{}),skill}:{...selectors,skill};
        const requestOptions={oneShot:true,interrupt:true,...(classMotion?{preferredClip:classMotion.clip}:{})};
        const firstResolution = characterAnimation!.requestState('skill', requestedSelectors, requestOptions);
        if (firstResolution.evidence === 'PWEB_DIRECT' || firstResolution.evidence === 'PWEB_UNKNOWN' ||
            firstResolution.reason !== 'The matching PWeb clip is declared but has not been loaded.' || firstResolution.candidates.length !== 1) {
          return firstResolution;
        }
        const clipId = firstResolution.candidates[0];
        const requestRevision = ++technicalRequestRevision;
        const loaded = await asset!.skeleton.requestClip(clipId, options.signal);
        if (disposed || requestRevision !== technicalRequestRevision) {
          return Object.freeze({requestedState: 'skill', currentState: characterAnimation!.currentState, clip: null,
            candidates: Object.freeze([clipId]), evidence: 'PWEB_PARTIAL' as const,
            reason: disposed ? 'Character runtime disposed before the skill motion loaded.' : 'A newer Character state request superseded this skill preview.'});
        }
        if (!loaded) return characterAnimation!.requestState('skill', requestedSelectors, requestOptions);
        characterAnimation!.registerClip(clipId, loaded);
        return characterAnimation!.requestState('skill', requestedSelectors, requestOptions);
      },
      ...(equipmentRuntime ? {
        equipVisual(slot: string, itemCode: string, state: string, visual: THREE.Object3D, itemRootPose: Float32Array) {
          assertActive();
          return equipmentRuntime.equipVisual(slot, itemCode, state, visual, itemRootPose);
        },
        unequipVisual(slot: string) {assertActive();return equipmentRuntime.unequipVisual(slot);},
        async equipPWebItemVisual(slot: string, itemCode: string, state: string) {
          assertActive();
          const code = itemCode.toUpperCase();
          const validVisualSlot = (slot === 'weapon' && /^W[A-Z]\d{3}$/.test(code)) || (slot === 'shield' && /^DS\d{3}$/.test(code));
          if (options.presentationProfile !== 'V02' || !validVisualSlot || !classProfile && packageCode !== PWEB_GOLDEN_CHARACTER.packageCode) {
            throw new RangeError(`PWeb equipped visual is not established for ${slot}/${code}/${packageCode}/${options.presentationProfile ?? 'V01'}`);
          }
          const requestRevision = nextEquipmentVisualRevision(slot);
          const loaded = await loadPWebRigidItemAsset(code as PWebRigidItemCode, {assetRootUrl: options.pwebAssetRootUrl??'/pweb-assets', signal: options.signal});
          assertActive();
          const geometry = createPWebRigidItemGeometry(loaded.metadata, loaded.bytes);
          const textures: THREE.Texture[] = [];
          const materials: THREE.Material[] = [];
          let allocation: PWebBoneAllocation | null = null;
          try {
            const loadedTextures = await Promise.all(loaded.metadata.materials.map(material => loadPWebTexture(
              resolvePWebRigidItemTextureUrl(material.texture, options.pwebAssetRootUrl??'/pweb-assets'), options.signal,
            )));
            textures.push(...loadedTextures.map(item => item.texture));
            assertActive();
            if (requestRevision !== equipmentVisualRevisionBySlot.get(slot)) {
              for (const texture of textures) {texture.dispose();closeTextureImage(texture);}
              geometry.dispose();
              return null;
            }
            const rootPose = decodePWebRigidItemPose(loaded.metadata, loaded.bytes);
            allocation = pool!.allocate(1, `PWeb ${code} item root`);
            pool!.write(allocation, rootPose);
            const itemMaterials = loaded.metadata.materials.map((record, index) => {
              const material = createPWebFighterMaterial(textures[index], pool!.texture, allocation!);
              material.name = `PWeb ${code} item material ${index}: ${record.texture}`;
              material.userData.pwebSourceMaterial = {...record};
              materials.push(material);
              return material;
            });
            const visual = new THREE.Mesh(geometry, itemMaterials);
            visual.name = `pweb-equipped-${code.toLowerCase()}`;
            visual.frustumCulled = false;
            const attachment = equipmentRuntime.equipVisual(slot, code, state, visual, rootPose);
            const previous = equippedPWebItems.get(slot);
            equippedPWebItems.set(slot, {geometry, textures, materials, allocation});
            if (previous) disposeEquippedPWebItem(previous, pool!);
            pool!.flushUploads();
            return attachment;
          } catch (error) {
            for (const material of materials) material.dispose();
            for (const texture of textures) {texture.dispose();closeTextureImage(texture);}
            geometry.dispose();
            if (allocation) pool!.release(allocation);
            throw error;
          }
        },
        unequipPWebItemVisual(slot: string) {
          assertActive();
          nextEquipmentVisualRevision(slot);
          const removed = equipmentRuntime.unequipVisual(slot);
          const resources = equippedPWebItems.get(slot);
          if (resources) {equippedPWebItems.delete(slot);disposeEquippedPWebItem(resources, pool!);}
          pool!.flushUploads();
          return removed || !!resources;
        },
        async equipPWebArmorVisual(slot: string, itemCode: string, state: string) {
          assertActive();
          const code = itemCode.toUpperCase();
          const jobCode = publicJobCode;
          if (slot !== 'armor' || !/^DA[12]\d\d$/.test(code) || jobCode === null) {
            throw new RangeError(`PWeb equipped armor visual is not established for ${slot}/${code}/${jobCode ?? 'unknown job'}`);
          }
          const requestRevision = ++armorVisualRevision;
          let armorAsset: Awaited<ReturnType<typeof loadPWebCharacterPackage>> | null = null;
          const armorTextures: THREE.Texture[] = [];
          const armorMaterials: THREE.Material[] = [];
          try {
            const armorCatalog = await loadPWebArmorCatalog({assetRootUrl: options.pwebAssetRootUrl??(classProfile?'/pweb-assets':undefined), signal: options.signal});
            let variant;
            try {
              variant = resolvePWebArmorVariant(armorCatalog, jobCode, code);
            } catch (error) {
              // sem linha para este código no job: o cliente público usa o corpo base do personagem (sem troca de corpo)
              if (error instanceof RangeError && /is absent/.test(error.message)) return null;
              throw error;
            }
            const armorEntry = getPlayableCharacterPackage(variant.packageCode);
            if (!armorEntry || armorEntry.family !== catalogEntry.family || armorEntry.bones !== catalogEntry.bones ||
                !['RUNTIME_PASS', 'STRUCTURAL_PASS_VISUAL_UNTESTED'].includes(armorEntry.runtimeStatus)) {
              throw new Error(`PWeb Fighter armor package is not runtime-ready: ${variant.packageCode}`);
            }
            armorAsset = await loadPWebCharacterPackage(variant.packageCode, {assetBaseUrl: options.assetBaseUrl,localTextures:!!classProfile, signal: options.signal});
            if (armorAsset.metadata.skeleton !== catalogEntry.skeleton || armorAsset.metadata.bones !== catalogEntry.bones ||
                armorAsset.skeleton.metadata?.bones !== catalogEntry.bones || armorAsset.textureUrls.length !== armorAsset.metadata.materials.length) {
              throw new Error(`PWeb Fighter armor model evidence mismatch for ${variant.packageCode}`);
            }
            for (const url of armorAsset.textureUrls) {
              const loaded = await loadPWebTexture(url, options.signal);
              armorTextures.push(loaded.texture);
            }
            assertActive();
            if (requestRevision !== armorVisualRevision) {
              for (const texture of armorTextures) {texture.dispose();closeTextureImage(texture);}
              armorAsset.geometry.dispose();
              return null;
            }
            const visualMaterials = armorAsset.metadata.materials.map((record, index) => {
              const material = createPWebFighterMaterial(armorTextures[index], pool!.texture, allocation);
              material.name = `PWeb ${code} body material ${index}: ${record.texture}`;
              material.userData.pwebSourceMaterial = {...record};
              armorMaterials.push(material);
              return material;
            });
            const visual = new THREE.Mesh(armorAsset.geometry, visualMaterials);
            visual.name = `pweb-armored-body-${variant.packageCode}`;
            visual.frustumCulled = false;
            visual.userData.pwebEquipmentCode = code;
            visual.userData.pwebEquipmentState = state;
            const previous = equippedPWebArmor;
            mesh.visible = false;
            equipmentRuntime.replaceBody(visual);
            equippedPWebArmor = {packageCode: variant.packageCode, asset: armorAsset, textures: armorTextures, materials: armorMaterials, visual};
            if (previous) disposeEquippedPWebArmor(previous);
            pool!.flushUploads();
            return variant.packageCode;
          } catch (error) {
            // Preserve the currently equipped body replacement if a subsequent
            // armor load/replacement fails before its commit point.
            mesh.visible = equippedPWebArmor === null;
            for (const material of armorMaterials) material.dispose();
            for (const texture of armorTextures) {texture.dispose();closeTextureImage(texture);}
            armorAsset?.geometry.dispose();
            throw error;
          }
        },
        unequipPWebArmorVisual(slot: string) {
          assertActive();
          armorVisualRevision++;
          if (slot !== 'armor' || !equippedPWebArmor) return false;
          const previous = equippedPWebArmor;
          equipmentRuntime.replaceBody(mesh);
          mesh.visible = true;
          equippedPWebArmor = null;
          disposeEquippedPWebArmor(previous);
          pool!.flushUploads();
          return true;
        },
        replaceBody(visual: THREE.Object3D) {assertActive();return equipmentRuntime.replaceBody(visual);},
        replaceHead(visual: THREE.Object3D) {assertActive();return equipmentRuntime.replaceHead(visual);},
      } : {}),
      setMotionContext(context){const nextMap=context.map??motionMap,nextItem=context.itemCode??motionItem;if(nextMap!==motionMap||nextItem!==motionItem){motionMap=nextMap;motionItem=nextItem;lastRequestedLocomotionState=null;}},
      setAttackSpeedScale(scale: number) {attackSpeedScale = Number.isFinite(scale) && scale > 0 ? scale : 1;},
      attackCycleSeconds() {
        const clip = asset?.skeleton.metadata?.clips[classMotion(asset!.skeleton.metadata!,'attack')?.clip??PWEB_GOLDEN_ACTION_CLIPS.ATTACK] as PWebClip | undefined;
        return clip ? (getPWebClipEndTick(clip) - clip.startTick) / sourceTicksPerSecond : null;
      },
      update(deltaSeconds) {
        assertActive();
        if (!Number.isFinite(deltaSeconds) || deltaSeconds < 0) throw new RangeError('deltaSeconds must be a non-negative finite number');
        if (characterAnimation) {
          // Andar/correr no ritmo do source (Character.cpp: FrameStep = 80*MoveSpeed/300 por tick de 14 ms), não no
          // relógio genérico de 2400/s: com ele as pernas iam na metade do passo e o personagem deslizava no chão.
          const state = characterAnimation.currentState;
          const scale = state === 'attack' ? attackSpeedScale : state === 'walk' || state === 'run' ? SOURCE_LOCOMOTION_TICKS_PER_SECOND / sourceTicksPerSecond : 1;
          characterAnimation.update(deltaSeconds * scale);
          if (headAllocation) pool!.copyPose(allocation, headAllocation);
          equipmentRuntime?.update();
          pool!.flushUploads();
          return;
        }
        sourceTick += deltaSeconds * sourceTicksPerSecond;
        const clip: PWebClip = activeClipData.clip;
        let returnToLocomotion = false;
        if (!clip.loop) {
          const lastSample = Math.max(0, clip.samples - 1);
          const endTick = clip.startTick + lastSample * clip.step * PWEB_SOURCE_TICKS_PER_FRAME;
          if (sourceTick >= endTick) {
            sourceTick = endTick;
            returnToLocomotion = oneShotAction !== null && oneShotAction !== 'DEAD';
          }
        }
        animation.updateLoaded(activeClipId, sourceTick, clip, activeClipData.bytes, activeClipData.rangeStart);
        if (headAllocation) pool!.copyPose(allocation, headAllocation);
        equipmentRuntime?.update();
        pool!.flushUploads();
        if (returnToLocomotion) {
          oneShotAction = null;
          const locomotionData = clipDataById.get(desiredLocomotionClipId);
          if (locomotionData) {
            activeClipId = desiredLocomotionClipId;
            activeClipData = locomotionData;
            sourceTick = activeClipData.clip.startTick;
            animation.updateLoaded(activeClipId, sourceTick, activeClipData.clip, activeClipData.bytes, activeClipData.rangeStart);
            if (headAllocation) pool!.copyPose(allocation, headAllocation);
            pool!.flushUploads();
          }
        }
      },
      dispose() {
        if (disposed) return;
        disposed = true;
        technicalRequestRevision++;
        for (const slot of equipmentVisualRevisionBySlot.keys()) nextEquipmentVisualRevision(slot);
        armorVisualRevision++;
        equipmentRuntime?.dispose();
        for (const resources of equippedPWebItems.values()) disposeEquippedPWebItem(resources, pool!);
        equippedPWebItems.clear();
        if (equippedPWebArmor) {disposeEquippedPWebArmor(equippedPWebArmor);equippedPWebArmor = null;}
        object.removeFromParent();
        object.clear();
        for (const material of materials) material.dispose();
        for (const material of headMaterials) material.dispose();
        for (const texture of textures) {
          texture.dispose();
          closeTextureImage(texture);
        }
        for (const texture of headTextures) {texture.dispose();closeTextureImage(texture);}
        asset!.geometry.dispose();
        headAsset?.geometry.dispose();
        pool!.dispose();
      },
    };
  } catch (error) {
    for (const material of materials) material.dispose();
    for (const material of headMaterials) material.dispose();
    for (const texture of textures) {
      texture.dispose();
      closeTextureImage(texture);
    }
    for (const texture of headTextures) {texture.dispose();closeTextureImage(texture);}
    asset?.geometry.dispose();
    headAsset?.geometry.dispose();
    pool?.dispose();
    throw error;
  }
}
