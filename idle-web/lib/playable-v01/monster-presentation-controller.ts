import type {PlayableMonsterInstance} from './monster-manager';
import type {PWebWorldDamageMessage} from './monster-world-protocol';
import type {MonsterActionKind, MonsterActionClipResolution} from './monster-action-controller';
import {decodePWebMonsterPose, selectPWebMonsterSample} from '../runtime-v2/pweb-monster-runtime';

export type MonsterPresentationStatus = 'PWEB_DIRECT' | 'PWEB_PARTIAL' | 'PWEB_UNKNOWN';
export type MonsterActionCompletionStatus = 'RUNNING' | 'COMPLETED' | 'UNKNOWN' | 'REJECTED';
export const PWEB_MONSTER_HOVER_TINT = [40 / 256, 60 / 256, 60 / 256] as const;

export type MonsterPresentationDamage = {
  readonly targetWorldId: number;
  readonly amount: number;
  readonly kind: string;
  readonly label: string;
  readonly currentHp: number;
  readonly maxHp: number | null;
  readonly flinchRequested: boolean;
  readonly flinchClip: string | null;
  readonly classification: MonsterPresentationStatus;
};

export type MonsterPresentationAction = {
  readonly kind: MonsterActionKind | 'damage';
  readonly clip: string;
  readonly sequence: number;
  readonly completion: MonsterActionCompletionStatus;
  readonly completionEvidence: MonsterPresentationStatus;
  readonly resolution?: MonsterActionClipResolution;
};

export type MonsterDeathPresentationResult = {
  readonly accepted: true;
  readonly classification: MonsterPresentationStatus;
  readonly retentionSeconds: 2.4;
  readonly deadClipPlayed: boolean;
  readonly reason: string;
};

export type PWebWorldMotionResult = {
  readonly requestedMotion: string;
  readonly selectedClip: string | null;
  readonly fallback: 'NONE' | 'RUN_TO_WALK' | 'DEFAULT_STAND' | 'UNDECLARED_RUN_TO_WALK';
  readonly applied: boolean;
  readonly replayed: boolean;
  readonly classification: MonsterPresentationStatus;
};

const PWEB_MONSTER_REMOVE_FADE_SECONDS = 2.4;
const PWEB_MONSTER_REMOVE_DISSOLVE_DELAY = 0.35;

type RemovalFade = {
  elapsed: number;
  startY: number;
  depth: number;
  dissolve: boolean;
  materials: Array<{material: {uniforms?: Record<string, {value: unknown}>; transparent?: boolean; needsUpdate?: boolean}; opacity: number; alphaRef: number; transparent: boolean}>;
};

/**
 * Presentation-only facade for an existing managed Monster instance.
 * It does not create instances, own GPU resources, or alter the manager's registry.
 */
export class PWebMonsterPresentationController {
  readonly instance: PlayableMonsterInstance;
  private selected = false;
  private hovered = false;
  private currentHpValue: number | null = null;
  private maxHpValue: number | null = null;
  private maxHpEvidenceValue: 'PWEB_UNKNOWN' | 'PWEB_DIRECT_CONSTRUCTOR_DEFAULT' | 'PWEB_DIRECT_WORLD_FIELD' | 'CALLER_SUPPLIED' = 'PWEB_UNKNOWN';
  private action: MonsterPresentationAction | null = null;
  private actionSequence = 0;
  private lastDamageSequence: number | null = null;
  private deathRequested = false;
  private worldMotion: string | null = null;
  private worldMotionSequence: number | undefined;
  private removalFade: RemovalFade | null = null;
  private disposed = false;

  constructor(instance: PlayableMonsterInstance, initialWorldHp?: {readonly hp?: number; readonly hpMax?: number}) {
    this.instance = instance;
    if (initialWorldHp) {
      // The current PWeb Monster state constructor applies `hp ?? 1` and
      // `hpMax ?? 1`; this mirrors that display default without claiming it is
      // the server's real gameplay maximum.
      this.currentHpValue = initialWorldHp.hp ?? 1;
      this.maxHpValue = initialWorldHp.hpMax ?? 1;
      this.maxHpEvidenceValue = initialWorldHp.hpMax == null ? 'PWEB_DIRECT_CONSTRUCTOR_DEFAULT' : 'PWEB_DIRECT_WORLD_FIELD';
      instance.root.userData.pwebMonsterPresentationHp = {
        currentHp: this.currentHpValue,
        maxHp: this.maxHpValue,
        maxHpEvidence: this.maxHpEvidenceValue,
      };
    }
  }

  get id(): string {return this.instance.id;}
  get object() {return this.instance.root;}
  get currentHp(): number | null {return this.currentHpValue;}
  get maxHp(): number | null {return this.maxHpValue;}
  private localWalking = false;
  private localDamage = false;
  private localAction = false;
  private localWalkIdleSeconds = 0;
  get currentAction(): MonsterPresentationAction | null {return this.action;}
  get isSelected(): boolean {return this.selected;}
  get isHovered(): boolean {return this.hovered;}
  get isDeathRequested(): boolean {return this.deathRequested;}
  get isRemovalComplete(): boolean {return !!this.removalFade && this.removalFade.elapsed >= PWEB_MONSTER_REMOVE_FADE_SECONDS;}

  /**
   * Applies the public World `playMotion` clip selection contract. This is the single
   * visual-motion path used by movement updates, damage flinches, and dead state.
   */
  applyWorldMotion(motion: string | undefined, sequence?: number, force = false): PWebWorldMotionResult {
    this.assertLive();
    const requestedMotion = motion ?? 'stand';
    if (requestedMotion !== 'damage') this.localDamage = false;
    if (requestedMotion !== 'attack' && requestedMotion !== 'skill') this.localAction = false;
    const replayed = ['attack', 'damage'].includes(requestedMotion) && sequence !== undefined && sequence !== this.worldMotionSequence;
    if (!force && requestedMotion === this.worldMotion && !replayed) {
      return {requestedMotion, selectedClip: this.instance.root.userData.pwebWorldMonsterSelectedClip ?? null, fallback: 'NONE', applied: false, replayed: false, classification: 'PWEB_DIRECT'};
    }

    this.action = null;
    const exact = this.instance.technicalClipAvailable(requestedMotion);
    let selectedClip: string;
    let fallback: PWebWorldMotionResult['fallback'];
    if (exact) {
      selectedClip = requestedMotion;
      fallback = 'NONE';
    } else if (requestedMotion === 'run') {
      // The public consumer requests `walk` after a missing `run` without a
      // second membership check. If it is also absent, the actual play result is unknown.
      selectedClip = 'walk';
      fallback = this.instance.technicalClipAvailable('walk') ? 'RUN_TO_WALK' : 'UNDECLARED_RUN_TO_WALK';
    } else {
      selectedClip = 'stand';
      fallback = 'DEFAULT_STAND';
    }

    const declared = this.instance.technicalClipAvailable(selectedClip);
    if (declared) this.instance.setTechnicalClip(selectedClip);
    this.worldMotion = requestedMotion;
    this.worldMotionSequence = sequence;
    this.instance.root.userData.pwebWorldMonsterMotion = requestedMotion;
    this.instance.root.userData.pwebWorldMonsterSeq = sequence;
    this.instance.root.userData.pwebWorldMonsterSelectedClip = declared ? selectedClip : null;

    if (requestedMotion === 'dead') {
      this.deathRequested = true;
      this.setSelected(false);
      this.setHovered(false);
      // PWeb's public Monster updater sets clipScale=0 when motion is dead and
      // the loaded package has no declared dead clip. Keep its stand fallback
      // at the selected frame; the downward removal fade starts only on remove.
      if (!exact && declared) this.instance.animation?.pause();
    }
    if (requestedMotion !== 'dead') {
      this.deathRequested = false;
      this.restoreRemovalMaterials();
      this.removalFade = null;
    }
    return {
      requestedMotion, selectedClip: declared ? selectedClip : null, fallback,
      applied: declared, replayed,
      classification: fallback === 'UNDECLARED_RUN_TO_WALK' || !declared ? 'PWEB_UNKNOWN' : 'PWEB_DIRECT',
    };
  }

  /** Routes a public monsterAct event through the shared, evidence-aware action resolver. */
  requestWorldAction(kind: string, sequence: number, variantIndex: number) {
    this.assertLive();
    if (!Number.isSafeInteger(sequence) || sequence < 0) throw new RangeError('World Monster action sequence must be a non-negative safe integer');
    const previousSequence = this.worldMotionSequence;
    const currentIsAction = this.worldMotion === 'attack' && this.action !== null;
    const resolved = this.instance.resolveAction(kind, {policy: 'STRICT_PWEB', variantIndex});
    if (previousSequence !== undefined && sequence <= previousSequence) {
      return {...resolved, policyAllowed: false, transitionApplied: false, reason: `Stale Monster action sequence ${sequence}; current world sequence is ${previousSequence}.`};
    }
    if (this.deathRequested) {
      return {...resolved, policyAllowed: false, transitionApplied: false, reason: 'The presentation has an explicit death request; PWeb world actions require an alive Monster.'};
    }
    const resolution = this.instance.visualState.playResolvedAction(resolved, {restartPending: true});
    if (resolution.transitionApplied) {
      this.worldMotion = 'attack';
      this.worldMotionSequence = sequence;
      this.instance.root.userData.pwebWorldMonsterMotion = 'attack';
      this.instance.root.userData.pwebWorldMonsterSeq = sequence;
      this.instance.root.userData.pwebWorldMonsterActionSeq = sequence;
      this.instance.root.userData.pwebWorldMonsterSelectedClip = resolution.clip;
      this.actionSequence = Math.max(this.actionSequence + 1, sequence);
      this.action = {
        kind: kind as MonsterActionKind,
        clip: resolution.clip!,
        sequence,
        completion: resolution.nextStateKnown ? 'RUNNING' : 'UNKNOWN',
        completionEvidence: resolution.nextStateKnown ? 'PWEB_DIRECT' : 'PWEB_UNKNOWN',
        resolution,
      };
      this.instance.root.userData.pwebMonsterPresentationAction = {kind, clip: resolution.clip, sequence};
      if (currentIsAction) {
        return {...resolution, reason: `${resolution.reason} A newer world sequence restarted the action; cross-action interruption parity remains PWEB_UNKNOWN.`};
      }
    }
    return resolution;
  }

  /** Starts the public removed-dead-object fade (2.4s; optional dissolve begins at 35%). */
  beginRemovalFade(dissolve = true): void {
    this.assertLive();
    if (this.removalFade) return;
    const mesh = this.instance.entity.mesh;
    const materialValue = mesh.material;
    const materials = (Array.isArray(materialValue) ? materialValue : [materialValue]).flatMap(value => {
      const material = value as {uniforms?: Record<string, {value: unknown}>; transparent?: boolean; needsUpdate?: boolean};
      const opacity = numericUniform(material, 'opacity');
      const alphaRef = numericUniform(material, 'alphaRef');
      if (opacity === null || alphaRef === null) return [];
      return [{material, opacity, alphaRef, transparent: !!material.transparent}];
    });
    if (dissolve) {
      for (const saved of materials) {
        saved.material.transparent = true;
        saved.material.needsUpdate = true;
      }
    }
    const modelTop = pwebMonsterStandTop(this.instance) * this.instance.root.scale.y;
    const depth = Math.max(10, modelTop) + 10;
    this.removalFade = {elapsed: 0, startY: this.instance.root.position.y, depth, dissolve, materials};
  }

  /** Selection is exposed to the existing target integrator; this does not draw an unproven 3D marker. */
  setSelected(selected: boolean): void {
    this.assertLive();
    this.selected = selected;
    this.instance.setSelected(selected);
    this.instance.root.userData.pwebMonsterPresentationSelected = selected;
  }

  /** Applies the public world hover tint. Target selection itself has no proven 3D marker. */
  setHovered(hovered: boolean): void {
    this.assertLive();
    this.hovered = hovered;
    const [r, g, b] = hovered ? PWEB_MONSTER_HOVER_TINT : [0, 0, 0];
    const meshMaterial = this.instance.entity.mesh.material;
    const materials = Array.isArray(meshMaterial) ? meshMaterial : [meshMaterial];
    for (const material of materials) {
      const tint = (material as {uniforms?: {tint?: {value?: {set?: (r: number, g: number, b: number) => unknown}}}}).uniforms?.tint?.value;
      tint?.set?.(r, g, b);
    }
    this.instance.root.userData.pwebMonsterPresentationHovered = hovered;
  }

  /** Stores only the supplied current HP; max HP remains unknown unless the caller supplies it. */
  setCurrentHp(currentHp: number, maxHp?: number | null): void {
    this.assertLive();
    assertNonNegativeFinite(currentHp, 'currentHp');
    if (maxHp !== undefined && maxHp !== null && (!Number.isFinite(maxHp) || maxHp <= 0)) {
      throw new RangeError('maxHp must be positive and finite when supplied');
    }
    this.currentHpValue = currentHp;
    if (maxHp !== undefined) {
      this.maxHpValue = maxHp;
      this.maxHpEvidenceValue = maxHp === null ? 'PWEB_UNKNOWN' : 'CALLER_SUPPLIED';
    }
    this.instance.root.userData.pwebMonsterPresentationHp = {
      currentHp,
      maxHp: this.maxHpValue,
      maxHpEvidence: this.maxHpEvidenceValue,
    };
  }

  /** Uses only the generic PWeb attack/skill action contract and reports unknown completion honestly. */
  requestAction(kind: MonsterActionKind, variantIndex = 0): MonsterActionClipResolution {
    this.assertLive();
    if (this.deathRequested) {
      const resolution = this.instance.resolveAction(kind, {policy: 'STRICT_PWEB', variantIndex});
      return {...resolution, policyAllowed: false, transitionApplied: false, reason: 'The presentation has an explicit death request; PWeb world actions require an alive Monster.'};
    }
    const resolution = this.instance.requestAction(kind, {policy: 'STRICT_PWEB', variantIndex});
    if (resolution.transitionApplied && resolution.clip) {
      this.localDamage = false;
      const sequence = ++this.actionSequence;
      this.action = {
        kind,
        clip: resolution.clip,
        sequence,
        completion: resolution.nextStateKnown ? 'RUNNING' : 'UNKNOWN',
        completionEvidence: resolution.nextStateKnown ? 'PWEB_DIRECT' : 'PWEB_UNKNOWN',
        resolution,
      };
      this.instance.root.userData.pwebMonsterPresentationAction = {kind, clip: resolution.clip, sequence};
    } else {
      this.action = {...(this.action ?? {kind, clip: '', sequence: this.actionSequence}), completion: 'REJECTED', completionEvidence: 'PWEB_UNKNOWN'};
    }
    return resolution;
  }

  /**
   * Projects a public `damage` message. PWeb emits the number from the message and flinches only
   * for a positive remaining HP plus a new mseq. HP zero does not imply the `dead` motion.
   */
  applyDamage(event: PWebWorldDamageMessage): MonsterPresentationDamage {
    this.assertLive();
    assertNonNegativeFinite(event.hp, 'damage.hp');
    assertNonNegativeFinite(event.amount, 'damage.amount');
    this.setCurrentHp(event.hp);
    const label = formatPWebDamageLabel(event.kind, event.amount);
    const existingWorldSequence = this.instance.root.userData.pwebWorldMonsterSeq;
    const existingWorldMotion = this.instance.root.userData.pwebWorldMonsterMotion;
    const flinchRequested = event.hp > 0
      && event.mseq !== undefined
      && event.mseq !== this.lastDamageSequence
      && event.mseq !== existingWorldSequence
      && existingWorldMotion !== 'dead'
      && !this.deathRequested;
    let flinchClip: string | null = null;
    if (event.mseq !== undefined) this.lastDamageSequence = event.mseq;
    if (flinchRequested) {
      // The public world renderer plays "damage" when declared and otherwise follows its normal
      // missing-motion fallback to "stand". It does not manufacture a damage effect here.
      flinchClip = this.instance.technicalClipAvailable('damage')
        ? 'damage'
        : this.instance.technicalClipAvailable('stand') ? 'stand' : null;
      if (flinchClip) {
        this.applyWorldMotion('damage', event.mseq, true);
        this.action = {
          kind: 'damage', clip: flinchClip, sequence: event.mseq!, completion: 'UNKNOWN',
          completionEvidence: 'PWEB_UNKNOWN',
        };
      }
    }
    return {
      targetWorldId: event.to,
      amount: event.amount,
      kind: event.kind,
      label,
      currentHp: event.hp,
      maxHp: this.maxHpValue,
      flinchRequested,
      flinchClip,
      classification: 'PWEB_PARTIAL',
    };
  }

  /** Selects an explicitly declared technical clip; semantic completion is not inferred. */
  requestTechnicalClip(clip: string): boolean {
    this.assertLive();
    if (!this.instance.technicalClipAvailable(clip)) return false;
    this.instance.setTechnicalClip(clip);
    if (clip === 'stand') this.action = null;
    return true;
  }

  /** Applies the explicit public dead-motion resolver; world removal/retention stays bridge-owned. */
  beginDeathPresentation(): MonsterDeathPresentationResult {
    this.assertLive();
    this.localDamage = false;
    const resolution = this.applyWorldMotion('dead', this.worldMotionSequence, true);
    const deadClipPlayed = resolution.selectedClip === 'dead';
    this.instance.root.userData.pwebMonsterPresentationDeath = {
      requested: true,
      deadClipPlayed,
      retentionSeconds: 2.4,
    };
    return {
      accepted: true,
      classification: resolution.classification,
      retentionSeconds: 2.4,
      deadClipPlayed,
      reason: deadClipPlayed
        ? 'The explicit World dead state selects this package-declared dead clip; the bridge owns target removal and the 2.4-second removal fade.'
        : resolution.selectedClip === 'stand'
          ? 'This package does not declare dead, so the observed World resolver requests stand; the bridge owns target removal and the 2.4-second removal fade.'
          : 'The package has no declared clip for the observed dead fallback; no unsupported technical clip was played.',
    };
  }

  /** Advances the managed instance and observes only completion already proven by its action resolution. */
  /**
   * V02_LOCAL: o mapeamento PWeb do estado "walk" do Monster é desconhecido (STRICT_PWEB não o toca), mas o chase local
   * precisa mover o monstro. Toca o clip técnico "walk" quando o pacote o declara, só a partir de stand/walk
   * (não interrompe ataque ou dano) e volta para stand quando o monstro para de se mover.
   */
  playLocalWalk(): boolean {
    this.assertLive();
    if (this.deathRequested || !this.instance.technicalClipAvailable('walk')) return false;
    const current = this.instance.animation.currentTechnicalClip;
    this.localWalkIdleSeconds = 0;
    if (current === 'walk') return true;
    if (current && current !== 'stand') return false;
    this.instance.setTechnicalClip('walk');
    this.localWalking = true;
    return true;
  }

  /** O servidor local não envia a próxima pose: usa o clipe público de dano e retorna ao repouso ao terminar. */
  playLocalDamage(): boolean {
    this.assertLive();
    if (this.deathRequested) return false;
    this.localWalking = false;
    const result = this.applyWorldMotion('damage', undefined, true);
    this.localDamage = result.selectedClip === 'damage';
    return result.applied;
  }

  /** A IA local fornece a próxima pose ao terminar o clipe original; eventos remotos continuam independentes. */
  requestLocalAction(kind: MonsterActionKind): MonsterActionClipResolution {
    const result=this.requestAction(kind);
    if(result.transitionApplied)this.localAction=true;
    return result;
  }

  update(deltaSeconds: number): number {
    this.assertLive();
    if (!Number.isFinite(deltaSeconds) || deltaSeconds < 0) throw new RangeError('Monster presentation delta must be finite and non-negative');
    if (this.localWalking) {
      this.localWalkIdleSeconds += deltaSeconds;
      if (this.localWalkIdleSeconds > 0.35) {
        this.localWalking = false;
        if (this.instance.animation.currentTechnicalClip === 'walk' && this.instance.technicalClipAvailable('stand')) this.instance.setTechnicalClip('stand');
      }
    }
    const uploaded = this.instance.update(deltaSeconds);
    if(this.localAction && !this.deathRequested && (this.instance.animation.completedOneShotLastUpdate || this.instance.animation.currentTechnicalClip==='stand')) {
      this.localAction=false;
      if(this.instance.animation.currentTechnicalClip!=='stand')this.applyWorldMotion('stand',undefined,true);
    }
    if (this.localDamage && this.instance.animation.currentTechnicalClip === 'damage' && this.instance.animation.completedOneShotLastUpdate) {
      this.localDamage = false;
      this.applyWorldMotion('stand', undefined, true);
    }
    if (this.removalFade) this.advanceRemovalFade(deltaSeconds);
    if (this.action?.completion === 'RUNNING' && this.instance.visualState.currentState === 'stand') {
      this.action = {...this.action, completion: 'COMPLETED'};
    }
    return uploaded;
  }

  /** Releases presentation metadata only; the manager that created the instance owns its disposal. */
  dispose(): void {
    if (this.disposed) return;
    this.setHovered(false);
    this.restoreRemovalMaterials();
    this.disposed = true;
    if (this.instance.alive && this.instance.root.parent) this.instance.setSelected(false);
    delete this.instance.root.userData.pwebMonsterPresentationSelected;
    delete this.instance.root.userData.pwebMonsterPresentationHovered;
    delete this.instance.root.userData.pwebMonsterPresentationHp;
    delete this.instance.root.userData.pwebMonsterPresentationAction;
    delete this.instance.root.userData.pwebMonsterPresentationDeath;
  }

  private assertLive(): void {if (this.disposed) throw new Error('Monster presentation controller is disposed');}

  private advanceRemovalFade(deltaSeconds: number): void {
    const fade = this.removalFade;
    if (!fade) return;
    fade.elapsed = Math.min(PWEB_MONSTER_REMOVE_FADE_SECONDS, fade.elapsed + deltaSeconds);
    const progress = fade.elapsed / PWEB_MONSTER_REMOVE_FADE_SECONDS;
    const eased = progress < .5
      ? 4 * progress * progress * progress
      : 1 - Math.pow(2 - 2 * progress, 3) / 2;
    this.instance.root.position.y = fade.startY - fade.depth * eased;
    if (!fade.dissolve || progress <= PWEB_MONSTER_REMOVE_DISSOLVE_DELAY) return;
    const opacity = 1 - (progress - PWEB_MONSTER_REMOVE_DISSOLVE_DELAY) / (1 - PWEB_MONSTER_REMOVE_DISSOLVE_DELAY);
    for (const saved of fade.materials) {
      setNumericUniform(saved.material, 'alphaRef', .01);
      setNumericUniform(saved.material, 'opacity', saved.opacity * Math.max(0, opacity));
    }
  }

  private restoreRemovalMaterials(): void {
    const fade = this.removalFade;
    if (!fade) return;
    for (const saved of fade.materials) {
      setNumericUniform(saved.material, 'opacity', saved.opacity);
      setNumericUniform(saved.material, 'alphaRef', saved.alphaRef);
      saved.material.transparent = saved.transparent;
      saved.material.needsUpdate = true;
    }
  }

}

export function formatPWebDamageLabel(kind: string, amount: number): string {
  if (kind === 'miss') return 'Miss';
  if (kind === 'block') return 'Block';
  if (kind === 'evade') return 'Evade';
  if (kind === 'defense' && amount <= 0) return 'Defense';
  if (kind === 'critical') return `${amount}!`;
  return String(amount);
}

function assertNonNegativeFinite(value: number, field: string): void {
  if (!Number.isFinite(value) || value < 0) throw new RangeError(`${field} must be non-negative and finite`);
}

function numericUniform(material: {uniforms?: Record<string, {value: unknown}>}, name: string): number | null {
  const value = material.uniforms?.[name]?.value;
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function setNumericUniform(material: {uniforms?: Record<string, {value: unknown}>}, name: string, value: number): void {
  const uniform = material.uniforms?.[name];
  if (uniform) uniform.value = value;
}

/** Mirrors the public Mge standBox sampling used to derive `top` for removal depth. */
function pwebMonsterStandTop(instance: PlayableMonsterInstance): number {
  const asset = instance.entity.asset;
  const clips = asset.metadata.clips ?? {};
  const clip = clips.stand ?? clips[Object.keys(clips)[0]];
  const positions = instance.entity.geometry.getAttribute('position');
  const bones = instance.entity.geometry.getAttribute('bone');
  if (!clip || !positions || !bones) return instance.boundsLocal.max.y;
  const extent = Math.max(0, (clip.samples - 1) * clip.step);
  let maxY = Number.NEGATIVE_INFINITY;
  for (let sampleIndex = 0; sampleIndex < 4; sampleIndex++) {
    const pose = decodePWebMonsterPose(asset, clip, selectPWebMonsterSample(clip, extent * sampleIndex / 4));
    for (let vertex = 0; vertex < positions.count; vertex++) {
      const bone = Math.round(bones.getX(vertex));
      const offset = bone * 12;
      const y = pose[offset + 4] * positions.getX(vertex)
        + pose[offset + 5] * positions.getY(vertex)
        + pose[offset + 6] * positions.getZ(vertex)
        + pose[offset + 7];
      if (Number.isFinite(y)) maxY = Math.max(maxY, y);
    }
  }
  return maxY > 0 ? maxY : instance.boundsLocal.max.y;
}
