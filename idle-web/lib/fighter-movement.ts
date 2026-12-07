export type Motion = 'STAND'|'WALK'|'RUN';
export type Input = {w:boolean;s:boolean;a:boolean;d:boolean;shift:boolean;heading?:number};
export type SourceActionKeys = {up:boolean;down:boolean;left:boolean;right:boolean;shift?:boolean};

// Source: src/character.cpp smCHAR::Main()/MoveAngle2 and src/Winmain.cpp.
// MoveSpeed=250+10*cnt; base Move_Speed=0 gives 250. The source loop is 70 Hz.
export const SOURCE_FIXED_ONE = 256;
export const SOURCE_TICK_RATE = 70;
export const SOURCE_ANGLE_360 = 4096;
export const SOURCE_ANGLE_45 = 512;
export const SOURCE_ANGLE_90 = 1024;
export const SOURCE_ANGLE_180 = 2048;
export const SOURCE_ANGLE_270 = 3072;
export const SOURCE_ANGLE_MASK = 4095;
export const SOURCE_MOVE_SPEED = 250;
export const SOURCE_WALK_FACTOR = 180;
export const SOURCE_RUN_FACTOR = 460;
export const PLAYER_MOVEMENT_STEP = Object.freeze({walk: (SOURCE_MOVE_SPEED * SOURCE_WALK_FACTOR) >> 8, run: (SOURCE_MOVE_SPEED * SOURCE_RUN_FACTOR) >> 8});
export const PLAYER_MOVEMENT_SPEED = Object.freeze({walk: PLAYER_MOVEMENT_STEP.walk * SOURCE_TICK_RATE, run: PLAYER_MOVEMENT_STEP.run * SOURCE_TICK_RATE});
export const PLAYER_MOVEMENT_WORLD_SPEED = Object.freeze({walk: PLAYER_MOVEMENT_SPEED.walk / SOURCE_FIXED_ONE, run: PLAYER_MOVEMENT_SPEED.run / SOURCE_FIXED_ONE});
// The standard source client does not use a radius constant to finish a
// mouse move.  It keeps MoveFlag active and MoveAngle2 stops when the next
// fixed-point step reaches the requested point (or collision rejects it).
// Keep the exported name for callers that used the old alias, but make the
// source rule explicit: there is no arbitrary epsilon.
export const TARGET_EPSILON = 0;

const TWO_PI = Math.PI * 2;
const sourceSinus = new Int32Array(SOURCE_ANGLE_360);
const sourceCosinus = new Int32Array(SOURCE_ANGLE_360);
for (let i = 0; i < SOURCE_ANGLE_360; i += 1) {
  const angle = i * TWO_PI / SOURCE_ANGLE_360;
  // src/smLib3d/smSin.cpp::initSinCos uses truncation to initialise the table.
  sourceSinus[i] = Math.trunc(Math.sin(angle) * 65536);
  sourceCosinus[i] = Math.trunc(Math.cos(angle) * 65536);
}

const angleIndex = (angle:number) => ((Math.trunc(angle) % SOURCE_ANGLE_360) + SOURCE_ANGLE_360) & SOURCE_ANGLE_MASK;

export function targetDistance(a:{x:number;z:number}, b:{x:number;z:number}) { return Math.hypot(a.x-b.x, a.z-b.z); }
export function isSelectedTargetValid(target:any) { return !!target && target.instanceId != null && Number.isFinite(target.position?.x) && Number.isFinite(target.position?.z); }
export function isTargetInBaseMeleeRange(fighter:{x:number;z:number;heading:number}, target:{x:number;z:number}) {
  // Source attack range: 50*256 fixed units; source arithmetic uses >>8.
  const attackRange = 50 * SOURCE_FIXED_ONE;
  const dx = target.x - fighter.x, dz = target.z - fighter.z;
  if (Math.abs(dx) >= attackRange || Math.abs(dz) >= 32 * SOURCE_FIXED_ONE) return false;
  const forwardX = sourceSinus[angleIndex(fighter.heading)] / 65536;
  const forwardZ = sourceCosinus[angleIndex(fighter.heading)] / 65536;
  return dx * forwardX + dz * forwardZ >= 0;
}
function inputDirection(input: Input) {
  return {x:(input.d?1:0)-(input.a?1:0),z:(input.s?1:0)-(input.w?1:0)};
}

export function resolveMotion(input: Input): Motion { const direction=inputDirection(input), moving=direction.x!==0||direction.z!==0; return !moving?'STAND':input.shift?'RUN':'WALK'; }

/**
 * WASD is a development alias; these keys are not read by the original
 * client.  The alias deliberately uses the same eight source headings as the
 * ActionGame arrow equivalents, in world space (camera yaw is not involved).
 */
export function sourceHeadingForInput(input: Input) {
  const {x,z}=inputDirection(input);
  if (!x && !z) return null;
  if (x === 0 && z < 0) return 0;
  if (x > 0 && z < 0) return SOURCE_ANGLE_45;
  if (x > 0 && z === 0) return SOURCE_ANGLE_90;
  if (x > 0 && z > 0) return SOURCE_ANGLE_90 + SOURCE_ANGLE_45;
  if (x === 0 && z > 0) return SOURCE_ANGLE_180;
  if (x < 0 && z > 0) return SOURCE_ANGLE_180 + SOURCE_ANGLE_45;
  if (x < 0 && z === 0) return SOURCE_ANGLE_270;
  return SOURCE_ANGLE_360 - SOURCE_ANGLE_45;
}

/** Source ActionGame.cpp::ActionGameMain heading table. */
export function sourceHeadingForActionKeys(currentHeading:number, input: SourceActionKeys) {
  const up = !!input.up, down = !!input.down, right = !!input.right, left = !!input.left;
  const keyBits = (up ? 1 : down ? 2 : 0) | (right ? 4 : left ? 8 : 0);
  switch (keyBits) {
    case 1: return currentHeading < SOURCE_ANGLE_180 ? 1 : SOURCE_ANGLE_MASK;
    case 2: return currentHeading < SOURCE_ANGLE_180 ? SOURCE_ANGLE_180 - 1 : SOURCE_ANGLE_180 + 1;
    case 4: return SOURCE_ANGLE_90;
    case 5: return SOURCE_ANGLE_45;
    case 6: return SOURCE_ANGLE_90 + SOURCE_ANGLE_45;
    case 8: return SOURCE_ANGLE_270;
    case 9: return SOURCE_ANGLE_270 + SOURCE_ANGLE_45;
    case 10: return SOURCE_ANGLE_270 - SOURCE_ANGLE_45;
    default: return null;
  }
}

/** Winmain.cpp::GetPlayMouseAngle, with browser coordinates as input. */
export function sourceHeadingForMouse(screenX:number, screenY:number, viewportWidth:number, viewportHeight:number, cameraYaw:number) {
  const ax = Math.trunc(screenX - viewportWidth / 2);
  const az = Math.trunc(screenY - viewportHeight / 2);
  return angleIndex(sourceGetRadian2D(0, 0, ax, -az) + cameraYaw);
}

export function sourceHeadingForVector(x:number, z:number) {
  if (!x && !z) return 0;
  return sourceGetRadian2D(0, 0, Math.trunc(x), Math.trunc(z));
}

// Source: src/smLib3d/smgeosub.cpp::GetRadian2D. This is the integer slope/
// quadrant lookup used by MoveAngle2 and click/target heading updates.
export function sourceGetRadian2D(x1:number, y1:number, x2:number, y2:number) {
  let a = Math.trunc(x1), b = Math.trunc(y1), c = Math.trunc(x2), d = Math.trunc(y2), flag = 0;
  if (a > c) { flag |= 1; [a, c] = [c, a]; }
  if (b > d) { flag |= 2; [b, d] = [d, b]; }
  c -= a - 1; d -= b - 1;
  if (d > c) { flag |= 4; [d, c] = [c, d]; }
  if (c === 0) return 0;
  let angle = ((d << 8) / c) | 0;
  angle = (angle * SOURCE_ANGLE_45) >> 8;
  switch (flag) {
    case 2: angle += SOURCE_ANGLE_90; break;
    case 3: angle = SOURCE_ANGLE_270 - angle; break;
    case 0: angle = SOURCE_ANGLE_90 - angle; break;
    case 1: angle += SOURCE_ANGLE_270; break;
    case 6: angle = SOURCE_ANGLE_180 - angle; break;
    case 7: angle += SOURCE_ANGLE_180; break;
    case 5: angle = SOURCE_ANGLE_360 - angle; break;
    default: break;
  }
  return angleIndex(angle);
}

/** MoveAngle2's cardinal/diagonal fixed-point delta for one source tick. */
export function sourceDeltaForHeading(heading:number, step:number) {
  const index=angleIndex(heading);
  return {x: ((sourceSinus[index] >> 8) * step) >> 8, z: ((sourceCosinus[index] >> 8) * step) >> 8};
}

export function movementVector(input: Input) {
  const heading=sourceHeadingForInput(input);
  if(heading===null)return {x:0,z:0};
  const delta=sourceDeltaForHeading(heading, SOURCE_FIXED_ONE);
  const length=Math.hypot(delta.x,delta.z)||SOURCE_FIXED_ONE;
  return {x:delta.x/length,z:delta.z/length};
}

function sourceStepForMotion(motion: Motion) { return motion === 'RUN' ? PLAYER_MOVEMENT_STEP.run : PLAYER_MOVEMENT_STEP.walk; }
export function stepMovement(state:{x:number;y:number;z:number;heading:number}, input:Input, dt:number, getHeight:(x:number,z:number)=>number|null) {
  const motion=resolveMotion(input);
  if(motion==='STAND') return {...state,motion};
  const heading=input.heading == null ? (sourceHeadingForInput(input) ?? angleIndex(state.heading)) : angleIndex(input.heading), perTick=sourceDeltaForHeading(heading, sourceStepForMotion(motion));
  const ticks=Math.max(0,dt*SOURCE_TICK_RATE), x=state.x+perTick.x*ticks, z=state.z+perTick.z*ticks, y=getHeight(x,z);
  if(y===null||!Number.isFinite(y)) return {...state,motion,heading,terrainValid:false};
  return {x,y,z,heading,motion,terrainValid:true};
}

export function stepToTarget(state:any,target:any,dt:number,getHeight:(x:number,z:number)=>number|null){
  const dx=target.sourceX-state.x,dz=target.sourceZ-state.z,dist=Math.hypot(dx,dz);
  const heading=sourceHeadingForVector(dx,dz), perTick=sourceDeltaForHeading(heading,sourceStepForMotion(target.moveMode==='RUN'?'RUN':'WALK'));
  const stepLength=Math.hypot(perTick.x,perTick.z), maxLength=stepLength*Math.max(0,dt*SOURCE_TICK_RATE);
  if (dist === 0) return {...state,motion:'STAND',heading,targetReached:true,terrainValid:true};
  if (dist <= maxLength) {
    const y = getHeight(target.sourceX, target.sourceZ);
    if (y === null || !Number.isFinite(y)) return {...state,motion:'STAND',heading,terrainValid:false,targetCancelled:true};
    return {...state,x:target.sourceX,y,z:target.sourceZ,motion:'STAND',heading,targetReached:true,terrainValid:true};
  }
  const length=Math.min(dist,maxLength), ratio=length/(stepLength||1);
  const x=state.x+perTick.x*ratio,z=state.z+perTick.z*ratio,y=getHeight(x,z);
  if(y===null||!Number.isFinite(y))return {...state,motion:'STAND',terrainValid:false,targetCancelled:true};
  return {x,y,z,heading,motion:target.moveMode==='RUN'?'RUN':'WALK',targetReached:false};
}
