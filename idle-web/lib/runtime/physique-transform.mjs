export const FLOATNS = 8;
export const fONE = 1 << FLOATNS;
// smOBJ3D::WorldForm returns character vertices in the engine's fixed-point
// world domain. The browser stage is exported as fixed / fONE, so character
// positions must use the same conversion before entering Three.js.
export const CHARACTER_FIXED_TO_WORLD = 1 / fONE;
const shifted = value => value >> FLOATNS;

// Literal integer implementation of smMatrixInvert from src/smLib3d/smmatrix.cpp.
export function invertSmMatrix(a) {
  const q = Array(16).fill(0);
  const at = (row, column) => a[row * 4 + column];
  const set = (row, column, value) => { q[row * 4 + column] = value; };
  if (Math.abs(at(3, 3) - fONE) > 1 || Math.abs(at(0, 3)) > 1 || Math.abs(at(1, 3)) > 1 || Math.abs(at(2, 3)) > 1) throw Error('smMatrixInvert requires an affine fONE matrix');
  let determinantInverse = shifted(at(0, 0) * shifted(at(1, 1) * at(2, 2) - at(1, 2) * at(2, 1)) - at(0, 1) * shifted(at(1, 0) * at(2, 2) - at(1, 2) * at(2, 0)) + at(0, 2) * shifted(at(1, 0) * at(2, 1) - at(1, 1) * at(2, 0)));
  if (determinantInverse) determinantInverse = (fONE << FLOATNS) / determinantInverse | 0;
  set(0, 0, shifted(determinantInverse * shifted(at(1, 1) * at(2, 2) - at(1, 2) * at(2, 1))));
  set(0, 1, -shifted(determinantInverse * shifted(at(0, 1) * at(2, 2) - at(0, 2) * at(2, 1))));
  set(0, 2, shifted(determinantInverse * shifted(at(0, 1) * at(1, 2) - at(0, 2) * at(1, 1))));
  set(1, 0, -shifted(determinantInverse * shifted(at(1, 0) * at(2, 2) - at(1, 2) * at(2, 0))));
  set(1, 1, shifted(determinantInverse * shifted(at(0, 0) * at(2, 2) - at(0, 2) * at(2, 0))));
  set(1, 2, -shifted(determinantInverse * shifted(at(0, 0) * at(1, 2) - at(0, 2) * at(1, 0))));
  set(2, 0, shifted(determinantInverse * shifted(at(1, 0) * at(2, 1) - at(1, 1) * at(2, 0))));
  set(2, 1, -shifted(determinantInverse * shifted(at(0, 0) * at(2, 1) - at(0, 1) * at(2, 0))));
  set(2, 2, shifted(determinantInverse * shifted(at(0, 0) * at(1, 1) - at(0, 1) * at(1, 0))));
  set(3, 0, -shifted(at(3, 0) * q[0] + at(3, 1) * q[4] + at(3, 2) * q[8]));
  set(3, 1, -shifted(at(3, 0) * q[1] + at(3, 1) * q[5] + at(3, 2) * q[9]));
  set(3, 2, -shifted(at(3, 0) * q[2] + at(3, 1) * q[6] + at(3, 2) * q[10]));
  q[15] = fONE;
  return q;
}

// Matches ReformPhysique's point branch exactly: p × inverse(pBone->Tm).
export function reformPhysiqueToBoneLocal(vertex, boneTm) { return transformPoint(vertex, invertSmMatrix(boneTm)); }
// The exact affine inverse pairing used for the bind/reference reconstruction: p × pBone->Tm.
export function restorePhysiqueReferenceVertex(vertex, boneTm) { return transformPoint(vertex, boneTm); }
export function transformPoint(vertex, matrix) {
  const x = vertex.x * matrix[0] + vertex.y * matrix[4] + vertex.z * matrix[8];
  const y = vertex.x * matrix[1] + vertex.y * matrix[5] + vertex.z * matrix[9];
  const z = vertex.x * matrix[2] + vertex.y * matrix[6] + vertex.z * matrix[10];
  return { x: shifted(x) + matrix[12], y: shifted(y) + matrix[13], z: shifted(z) + matrix[14] };
}
export const sourceAxisPosition = vertex => [vertex.x, vertex.z, vertex.y];
const identity = () => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
const multiply = (a, b) => Array.from({ length: 16 }, (_, index) => { const row = Math.floor(index / 4), column = index % 4; return a[row * 4] * b[column] + a[row * 4 + 1] * b[4 + column] + a[row * 4 + 2] * b[8 + column] + a[row * 4 + 3] * b[12 + column]; });
const matrixFromQuaternion = ({ x, y, z, w }) => [1 - 2 * (y * y + z * z), 2 * (x * y - w * z), 2 * (x * z + w * y), 0, 2 * (x * y + w * z), 1 - 2 * (x * x + z * z), 2 * (y * z - w * x), 0, 2 * (x * z - w * y), 2 * (y * z + w * x), 1 - 2 * (x * x + y * y), 0, 0, 0, 0, 1];
const sourceSlerpFromZero = (b, alpha) => {
  let { x: bx, y: by, z: bz, w: bw } = b;
  let ax = 0, ay = 0, az = 0, aw = 0, cosine = 0;
  let scale1, scale2;
  if (cosine + 1 > .05) { if (1 - cosine < .05) { scale1 = 1 - alpha; scale2 = alpha; } else { const theta = Math.acos(cosine), sine = Math.sin(theta); scale1 = Math.sin(theta * (1 - alpha)) / sine; scale2 = Math.sin(theta * alpha) / sine; } } else { bx = -ay; by = ax; bz = -aw; bw = az; scale1 = Math.sin(Math.PI * (.5 - alpha)); scale2 = Math.sin(Math.PI * alpha); }
  return { x: scale1 * ax + scale2 * bx, y: scale1 * ay + scale2 * by, z: scale1 * az + scale2 * bz, w: scale1 * aw + scale2 * bw };
};
const spanAt = (keys, frame) => { if (!keys.length || keys[0].frame > frame) return null; for (let index = 0; index < keys.length - 1; index++) if (keys[index].frame <= frame && keys[index + 1].frame > frame) return { index, previous: keys[index], next: keys[index + 1], alpha: (frame - keys[index].frame) / (keys[index + 1].frame - keys[index].frame) }; return { index: keys.length - 1, previous: keys.at(-1), next: keys.at(-1), alpha: 0 }; };
const inverseFloatAffine = matrix => { const fixed = matrix.map(value => Math.trunc(value * fONE)); return invertSmMatrix(fixed).map(value => value / fONE); };
export function literalSourceTmAnimation(objects, frame, components = { rotation: true, position: true }) {
  const byName = new Map(objects.map(object => [object.name, object])); const cache = new Map();
  const qmat = object => {
    const rotation = spanAt(object.rotationKeys, frame), position = spanAt(object.positionKeys, frame);
    const hasRotation = Boolean(rotation && components.rotation), hasPosition = Boolean(position && components.position), animated = hasRotation || hasPosition;
    if (!animated) return { qmat: object.localMatrix.values.slice(), rotation, position, animated };
    const matrix = hasRotation ? multiply(object.prevRotationMatrices[rotation.index], matrixFromQuaternion(sourceSlerpFromZero(rotation.next, rotation.alpha))) : object.baseRotationMatrix.values.slice();
    const translation = hasPosition ? [position.previous.x + (position.next.x - position.previous.x) * position.alpha, position.previous.y + (position.next.y - position.previous.y) * position.alpha, position.previous.z + (position.next.z - position.previous.z) * position.alpha] : object.basePosition.values;
    matrix[12] = translation[0]; matrix[13] = translation[1]; matrix[14] = translation[2]; matrix[15] = 1;
    return { qmat: matrix, rotation, position, animated };
  };
  const world = object => { if (cache.has(object.name)) return cache.get(object.name); const current = qmat(object), parent = object.parentName ? byName.get(object.parentName) : null; const parentResult = parent ? world(parent) : null; const localMatrix = parent && !current.animated ? multiply(current.qmat, parent.inverseMatrix.values) : current.qmat; const tmResult = parent ? multiply(localMatrix, parentResult.tmResult) : current.qmat; const result = { name: object.name, qmat: current.qmat, localMatrix, tmResult, worldMatrix: tmResult, parentTmResult: parentResult?.tmResult ?? null, rotation: current.rotation, position: current.position, animated: current.animated }; cache.set(object.name, result); return result; };
  return objects.map(world);
}
export const evaluateSmbAtFrame = literalSourceTmAnimation;
export const worldFormPhysique = (vertex, matrix) => sourceAxisPosition(transformPoint(vertex, matrix.map(value => Math.trunc(value * fONE))));
export const worldFormPhysiqueWeb = (vertex, matrix) => worldFormPhysique(vertex, matrix).map(value => value * CHARACTER_FIXED_TO_WORLD);
export const worldFormPhysiqueNormal = (normal, matrix) => sourceAxisPosition(transformPoint(normal, matrix.map(value => Math.trunc(value * fONE))));
