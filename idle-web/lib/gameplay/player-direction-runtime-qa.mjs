// Long, source-terrain-validated Map 19 routes for browser QA only. These
// destinations do not change PlayerEntity movement or its source speeds.
export const MAP19_DIRECTION_RUNTIME_QA = Object.freeze([
  { id: '+X-WALK', direction: '+X', mode: 'WALK', start: {x:-475008,y:209982,z:13317248}, destination: {x:-449508,y:211698,z:13317248} },
  { id: '-X-WALK', direction: '-X', mode: 'WALK', start: {x:-475008,y:209982,z:13317248}, destination: {x:-500508,y:200456,z:13317248} },
  { id: '+Z-WALK', direction: '+Z', mode: 'WALK', start: {x:-475008,y:210743,z:13337248}, destination: {x:-475008,y:210354,z:13362748} },
  { id: '-Z-WALK', direction: '-Z', mode: 'WALK', start: {x:-475008,y:209982,z:13317248}, destination: {x:-475008,y:206236,z:13291748} },
  { id: 'X+Z+-WALK', direction: 'X+Z+', mode: 'WALK', start: {x:-475008,y:210743,z:13337248}, destination: {x:-456976,y:211998,z:13355279} },
  { id: 'X+Z--WALK', direction: 'X+Z-', mode: 'WALK', start: {x:-475008,y:209982,z:13317248}, destination: {x:-456976,y:208870,z:13299216} },
  { id: 'X-Z+-WALK', direction: 'X-Z+', mode: 'WALK', start: {x:-475008,y:209982,z:13317248}, destination: {x:-493039,y:203001,z:13335279} },
  { id: 'X-Z--WALK', direction: 'X-Z-', mode: 'WALK', start: {x:-475008,y:209982,z:13317248}, destination: {x:-493039,y:202681,z:13299216} },
  { id: '+X-RUN', direction: '+X', mode: 'RUN', start: {x:-475008,y:209982,z:13317248}, destination: {x:-409508,y:211754,z:13317248} },
  { id: '-X-RUN', direction: '-X', mode: 'RUN', start: {x:-475008,y:209982,z:13317248}, destination: {x:-540508,y:200443,z:13317248} },
  { id: '+Z-RUN', direction: '+Z', mode: 'RUN', start: {x:-435008,y:212394,z:13317248}, destination: {x:-435008,y:212847,z:13382748} },
  { id: '-Z-RUN', direction: '-Z', mode: 'RUN', start: {x:-475008,y:209982,z:13317248}, destination: {x:-475008,y:210944,z:13251748} },
  { id: 'X+Z+-RUN', direction: 'X+Z+', mode: 'RUN', start: {x:-475008,y:210743,z:13337248}, destination: {x:-428692,y:211801,z:13383563} },
  { id: 'X+Z--RUN', direction: 'X+Z-', mode: 'RUN', start: {x:-435008,y:212008,z:13357248}, destination: {x:-388692,y:211065,z:13310932} },
  { id: 'X-Z+-RUN', direction: 'X-Z+', mode: 'RUN', start: {x:-475008,y:209982,z:13317248}, destination: {x:-521323,y:203541,z:13363563} },
  { id: 'X-Z--RUN', direction: 'X-Z-', mode: 'RUN', start: {x:-475008,y:209982,z:13317248}, destination: {x:-521323,y:200436,z:13270932} },
]);

export function horizontalDirectionMeasurement(start, end) {
  const x = end.x - start.x;
  const z = end.z - start.z;
  const length = Math.hypot(x, z);
  return Object.freeze({x, z, length, normalized: Object.freeze({x: length ? x / length : 0, z: length ? z / length : 0})});
}

export function angularErrorDegrees(a, b) {
  const aLength = Math.hypot(a.x, a.z), bLength = Math.hypot(b.x, b.z);
  if (!Number.isFinite(aLength) || !Number.isFinite(bLength) || aLength === 0 || bLength === 0) return null;
  const dot = Math.max(-1, Math.min(1, (a.x * b.x + a.z * b.z) / (aLength * bLength)));
  return Math.acos(dot) * 180 / Math.PI;
}
