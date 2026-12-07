import type {MonsterVisualState, MonsterVisualStateOptions} from './monster-visual-state-controller';
import type {PlayableMonster, PlayableMonsterOptions, PlayableMonsterDetailedVisualEvidence, PlayableMonsterVisualEvidence} from './monster-adapter';
import type {PlayableMonsterManager} from './monster-manager';
import {actorIdleHeight,actorIdleGroundOffset} from './actor-presentation';

/** Thin V0.1 slot adapter around the shared Monster manager; the manager owns identity, assets and disposal. */
export async function spawnManagedPlayableMonster(
  manager: PlayableMonsterManager,
  options: PlayableMonsterOptions,
): Promise<PlayableMonster> {
  const instance = await manager.spawn({
    slug: options.slug,
    package: options.package,
    x: options.x,
    y: options.y,
    z: options.z,
  });
  const targetId = options.logicalId?.trim() || instance.id;
  const visualEvidence = Object.freeze(Object.fromEntries(
    Object.entries(instance.visualState.resolveAll()).map(([state, value]) => [state, value.status]),
  )) as PlayableMonsterVisualEvidence;
  const visualStateEvidence = Object.freeze(Object.fromEntries(
    (['stand', 'walk', 'attack', 'damage', 'dead', 'skill'] as const).map(state => [state, instance.getVisualStateEvidence(state)]),
  )) as PlayableMonsterDetailedVisualEvidence;
  instance.root.userData.playableMonsterSlotId = targetId;
  instance.root.userData.actorHeight=actorIdleHeight(instance.entity.asset);
  instance.entity.mesh.userData.idleGroundOffset=actorIdleGroundOffset(instance.entity.asset);
  instance.entity.mesh.userData.playableMonsterSlotId = targetId;
  instance.root.userData.pwebVisualStateEvidence = visualEvidence;
  instance.entity.mesh.userData.pwebVisualStateEvidence = visualEvidence;
  instance.root.userData.pwebVisualStateEvidenceDetail = visualStateEvidence;
  instance.entity.mesh.userData.pwebVisualStateEvidenceDetail = visualStateEvidence;

  return {
    id: instance.id,
    targetId,
    slug: instance.slug,
    package: instance.package,
    object: instance.root,
    visualObject: instance.entity.mesh,
    visualEvidence,
    visualStateEvidence,
    availableAnimations: ['stand', 'walk'].filter(clip => instance.animation.availableTechnicalClips.includes(clip)),
    availableClips: instance.animation.availableTechnicalClips,
    get technicalClipId() {return instance.animation.currentTechnicalClip ?? instance.animation.initialPoseClip ?? '';},
    get animation() {return instance.animation.currentTechnicalClip ?? instance.animation.initialPoseClip ?? '';},
    setAnimation(animation) {instance.setTechnicalClip(animation);},
    getVisualStateEvidence(state) {return instance.getVisualStateEvidence(state);},
    requestVisualState(state, options: MonsterVisualStateOptions = {}) {return instance.requestVisualState(state, options);},
    setTechnicalClip(clip) {instance.setTechnicalClip(clip);},
    getCurrentMotionEvents() {return instance.getCurrentMotionEvents();},
    setSelected(selected) {instance.setSelected(selected);},
    playVisualState(state: MonsterVisualState, options: MonsterVisualStateOptions = {}) {
      const played = instance.requestVisualState(state, options);
      instance.root.userData.pwebVisualStateLastTransition = Object.freeze({
        state,
        classification: played.classification,
        policy: played.policy,
        clip: played.transitionApplied ? played.clip : null,
        activated: played.transitionApplied,
      });
      return played;
    },
    update(deltaSeconds) {instance.update(deltaSeconds);},
    dispose() {manager.remove(instance.id);},
  };
}
