export const PLAYER_RUNTIME_V2_CORE_CLIPS = Object.freeze({
  STAND: 'stand-10',
  WALK: 'walk-16',
  RUN: 'run-24',
  ATTACK: 'attack-43',
  DAMAGE: 'damage-41',
  DEAD: 'dead-42'
});

export function resolvePlayerRuntimeV2Clip(motion, sourceTick, clips) {
  const clipId = PLAYER_RUNTIME_V2_CORE_CLIPS[String(motion).toUpperCase()];
  if (!clipId || !clips?.[clipId]) return {status: 'V1_FALLBACK', requestedMotion: String(motion), clipId: clipId ?? null, reason: clipId ? 'CORE_CLIP_UNAVAILABLE' : 'MOTION_HAS_NO_APPROVED_CORE_MAPPING'};
  const clip = clips[clipId];
  const tick = Number.isFinite(sourceTick) ? sourceTick : 0;
  return {status: 'V2', clipId, sourceTick: tick, v2SourceTick: clip.startTick + Math.max(0, tick), localTick: Math.max(0, tick)};
}

export function runtimeV2PlayerFlag(value) {
  return value === '1';
}

/** @param {{armor?:string, armorReady?:boolean, attachments?:Array<{hand:string,code:string}>, weaponReady?:boolean}} [options] */
export function resolvePlayerRuntimeV2Equipment({armor = 'NONE', armorReady = false, attachments = [], weaponReady = false} = {}) {
  if (armor !== 'NONE' && armor !== 'DA118') return {status:'V1_FALLBACK',reason:'EQUIPMENT_UNSUPPORTED_BY_V2'};
  if (armor === 'DA118' && !armorReady) return {status:'V1_FALLBACK',reason:'DA118_ASSET_NOT_READY'};
  if (attachments.some(({hand,code}) => hand === 'LHAND' || code !== 'WA108')) return {status:'V1_FALLBACK',reason:'HAND_ATTACHMENT_UNSUPPORTED_BY_V2'};
  if (attachments.some(({hand,code}) => hand === 'RHAND' && code === 'WA108') && !weaponReady) return {status:'V1_FALLBACK',reason:'WA108_ASSET_NOT_READY'};
  return {status:'V2',reason:null};
}
