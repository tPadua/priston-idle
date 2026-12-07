// src/field.cpp::AddGate adds this link in both directions. PWeb mirrors source Z.
export const RICARTEN_GARDEN_GATE = Object.freeze({x: 2275, z: 14828, source: 'src/field.cpp:532'});
export const FIRST_MAP_ENTRIES = Object.freeze({ricarten: Object.freeze({x: 2592, z: 18566}), pilai:Object.freeze({x:2287,z:-74131}), 'fore-1': Object.freeze({x: 1350, z: 13672}), 'fore-2':Object.freeze({x:-2272,z:10314})});
// Known V02 starting points. Mine's entrance comes from the published PWeb
// stage snapshot; all other entries here retain their Original source mapping.
export const PLAYABLE_V02_STAGE_STARTS = Object.freeze({...FIRST_MAP_ENTRIES, 'mine-1':Object.freeze({x:18659,z:36596})});
export const INITIAL_FIELD_GATES=Object.freeze([
  {a:'ricarten',b:'fore-1',...RICARTEN_GARDEN_GATE,axis:'z',towardB:-1},
  {a:'fore-1',b:'fore-2',x:-292,z:9548,axis:'x',towardB:-1,source:'src/field.cpp:506'},
]);
export function nearestFieldGate(stage,position){
  const candidates=INITIAL_FIELD_GATES.filter(g=>g.a===stage||g.b===stage);
  if(position)candidates.sort((a,b)=>Math.hypot(position.x-a.x,position.z-a.z)-Math.hypot(position.x-b.x,position.z-b.z));
  const gate=candidates[0];return gate?{...gate,next:stage===gate.a?gate.b:gate.a,direction:stage===gate.a?gate.towardB:-gate.towardB}:null;
}
export function firstMapNeighbour(stage,position) {
  return nearestFieldGate(stage,position)?.next??null;
}

/** Local handoff policy over the real source connection and overlapping PWeb collision.
 * No destination search or X/Z relocation: both terrains must accept the current point.
 */
export function firstMapCrossing(stage, position, heading, moving, neighbourHeight) {
  const gate=nearestFieldGate(stage,position),next=gate?.next;
  if (!next || !moving || ![position.x, position.y, position.z, heading, neighbourHeight].every(Number.isFinite)) return null;
  if (Math.hypot(position.x - gate.x, position.z - gate.z) > 256) return null;
  const movement = (gate.axis==='x'?Math.sin:Math.cos)(heading * Math.PI * 2 / 4096);
  if(movement*gate.direction<=0.1)return null;
  // A model's highest floor can be a different bridge/roof. Do not jump between levels.
  if (Math.abs(neighbourHeight - position.y) >= 10) return null;
  return {stage: next, entry: {x: position.x, y: position.y, z: position.z, maxHeightDelta: 10}};
}
