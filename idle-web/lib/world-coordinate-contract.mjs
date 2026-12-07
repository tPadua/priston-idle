import {
  SOURCE_FIXED_ONE,
  sourceFixedToWorld,
  worldToSourceFixed,
  worldToStageLocal,
  stageLocalToWorld,
  sourceFixedToStageLocal,
  stageLocalToSourcePosition
} from './stage-position.mjs';

/** @typedef {{x:number,y:number,z:number}} SourceFixedWorldPosition */
/** @typedef {{x:number,y:number,z:number}} RuntimeWorldPosition */
/** @typedef {{x:number,y:number,z:number}} StageLocalPosition */
/** @typedef {{x:number,y:number,z:number}} ModelLocalPosition */
/** @typedef {{x:number,y:number,z:number}} CameraTargetPosition */

export {SOURCE_FIXED_ONE, sourceFixedToWorld, worldToSourceFixed, worldToStageLocal, stageLocalToWorld, sourceFixedToStageLocal};
export const sourceFixedToStageLocalPosition = sourceFixedToStageLocal;
export const stageLocalToSourceFixed = stageLocalToSourcePosition;

/** Model-local conversion only; never use this for gameplay world coordinates. */
export function sourceFixedModelToThree(source) {
  return {x: source.x / SOURCE_FIXED_ONE, y: source.z / SOURCE_FIXED_ONE, z: source.y / SOURCE_FIXED_ONE};
}

export const WORLD_COORDINATE_CONTRACT = Object.freeze({
  canonicalWorldUnits: 'normalized source world units (fixed / 256)',
  sourceAxes: {x: 'horizontal', y: 'vertical', z: 'horizontal'},
  stageAxes: 'Priston [x,y,z] -> Three [x,y,z]',
  modelLocalAxes: 'source [x,y,z] -> Three [x,z,y] / 256'
});
