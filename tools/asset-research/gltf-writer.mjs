import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { originalRendererFaceIndices, evaluateSmbFrame0 } from './smd-v062.mjs';
const align4 = value => (value + 3) & ~3;
const pad = (buffer, fill = 0) => Buffer.concat([buffer, Buffer.alloc(align4(buffer.length) - buffer.length, fill)]);
const bounds = values => { const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity]; for (const value of values) for (let axis = 0; axis < 3; axis++) { min[axis] = Math.min(min[axis], value[axis]); max[axis] = Math.max(max[axis], value[axis]); } return { min, max, centroid: min.map((value, axis) => (value + max[axis]) / 2) }; };
const flatPositionBounds = values => { const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity]; for (let index = 0; index < values.length; index += 3) for (let axis = 0; axis < 3; axis++) { min[axis] = Math.min(min[axis], values[index + axis]); max[axis] = Math.max(max[axis], values[index + axis]); } return { min, max }; };
/** Literal port of smOBJ3D::WorldForm's non-Physique vertex position path. */
export function sourceWorldForm(vertex, fixed) { const rx = vertex.x * fixed[0] + vertex.y * fixed[4] + vertex.z * fixed[8], ry = vertex.x * fixed[1] + vertex.y * fixed[5] + vertex.z * fixed[9], rz = vertex.x * fixed[2] + vertex.y * fixed[6] + vertex.z * fixed[10]; return [(rx >> 8) + fixed[12], (rz >> 8) + fixed[14], (ry >> 8) + fixed[13]]; }
/** Literal smOBJ3D::WorldForm Physique branch; mWorld is converted to the source fixed matrix first. */
export const worldFormPhysiqueVertex=(vertex,mWorld)=>sourceWorldForm(vertex,mWorld.map(value=>Math.trunc(value*256)));
export const converterWorldPosition = (vertex, localMatrix) => sourceWorldForm(vertex, localMatrix.fixed);
export function computeTmResultAtFrame(object, frame = 0, worldMatrix = object.localMatrix.values) { return { frame, fixed: worldMatrix.map(value => Math.trunc(value * 256)), source: 'TmAnimation source frame 0 evaluator' }; }
/** Source triangle order before the explicit glTF handedness winding conversion. */
export const sourceFaceIndices=face=>originalRendererFaceIndices(face);

/** Export the confirmed static path: source row-vector Tm then WorldForm's (x,z,y). */
export function writeStaticGlb(parsed, pngPath, output, options = {}) {
  const pngPaths = options.texturePaths ?? [pngPath];
  const positionScale = options.positionScale ?? 1;
  if (!Number.isFinite(positionScale) || positionScale <= 0) throw new TypeError('positionScale must be a positive finite number');
  const scalePosition = position => positionScale === 1 ? position : position.map(value => value * positionScale);
  const materialStates = options.materialStates ?? [];
  const materialTextureIndices = options.materialTextureIndices ?? {};
  const parts = [], views = [], accessors = [], meshes = [], nodes = [];
  const append = (data, target) => { const offset = parts.reduce((total, part) => total + part.length, 0); parts.push(pad(data)); views.push({ buffer: 0, byteOffset: offset, byteLength: data.length, ...(target ? { target } : {}) }); return views.length - 1; };
  const accessor = (view, componentType, count, type, min, max) => { const entry = { bufferView: view, componentType, count, type }; if (min) entry.min = min; if (max) entry.max = max; accessors.push(entry); return accessors.length - 1; };
  const rawObjectBounds = [], worldObjectBounds = [];
  let evaluated;
  try { evaluated = parsed.objects.every(object => Array.isArray(object.rotationKeys) && Array.isArray(object.positionKeys)) ? evaluateSmbFrame0(parsed.objects) : []; }
  catch { evaluated = []; }
  for (const object of parsed.objects) {
    const evaluatedObject = evaluated[object.index] ?? evaluated.find(entry => entry.name === object.name);
    const tmResult=object.physiquePositions ? null : computeTmResultAtFrame(object,0,evaluatedObject?.worldMatrix ?? object.localMatrix.values);
    const raw = object.vertices.map(vertex => [vertex.x, vertex.y, vertex.z]); rawObjectBounds.push(bounds(raw));
    const converted = (object.physiquePositions??object.vertices.map(vertex => sourceWorldForm(vertex, tmResult.fixed))).map(scalePosition); worldObjectBounds.push(bounds(converted));
    const groups = new Map();
    for (const face of object.faces) {
      const materialIndex = Number.isInteger(face.materialIndex) ? face.materialIndex : 0;
      const group = groups.get(materialIndex) ?? { positions: [], normals: [], uvs: [], indices: [] };
      groups.set(materialIndex, group);
      for (const sourceIndex of [0, 2, 1]) {
        const sourceVertexIndex = sourceFaceIndices(face)[sourceIndex], vertex = object.vertices[sourceVertexIndex], divisor = Math.hypot(vertex.nx, vertex.ny, vertex.nz) || 1;
        group.positions.push(...scalePosition(object.physiquePositions?.[sourceVertexIndex] ?? sourceWorldForm(vertex, tmResult.fixed))); const normal = object.physiqueNormals?.[sourceVertexIndex] ?? [vertex.nx / divisor, vertex.nz / divisor, vertex.ny / divisor], length = Math.hypot(...normal); const unit = length === 0 ? [0, 1, 0] : normal.map(value => value / length); group.normals.push(unit[0], unit[1], unit[2]);
        const uv = face.uv === null ? [0, 0] : face.uv[sourceIndex]; group.uvs.push(uv[0], uv[1]); group.indices.push(group.indices.length);
      }
    }
    const primitives = [...groups.entries()].map(([materialIndex, group]) => {
      const groupBounds = flatPositionBounds(group.positions);
      const positionView = append(Buffer.from(Float32Array.from(group.positions).buffer), 'ARRAY_BUFFER'), normalView = append(Buffer.from(Float32Array.from(group.normals).buffer), 'ARRAY_BUFFER'), uvView = append(Buffer.from(Float32Array.from(group.uvs).buffer), 'ARRAY_BUFFER'), indexView = append(Buffer.from(Uint32Array.from(group.indices).buffer), 'ELEMENT_ARRAY_BUFFER');
      return { attributes: { POSITION: accessor(positionView, 5126, group.positions.length / 3, 'VEC3', groupBounds.min, groupBounds.max), NORMAL: accessor(normalView, 5126, group.normals.length / 3, 'VEC3'), TEXCOORD_0: accessor(uvView, 5126, group.uvs.length / 2, 'VEC2') }, indices: accessor(indexView, 5125, group.indices.length, 'SCALAR'), material: Math.min(materialTextureIndices[materialIndex] ?? materialIndex, pngPaths.length - 1), mode: 4 };
    });
    const meshIndex = meshes.length;
    meshes.push({ name: object.name, primitives });
    nodes.push({ name: object.name, mesh: meshIndex, extras: { sourceObjectIndex: object.index, sourceParent: object.parentName, sourceTransform: 'POSE_WORLDFORM frame 0: TmResult then WorldForm result in POSITION' } });
  }
  const imageViews = pngPaths.map(file => append(fs.readFileSync(file))), bin = Buffer.concat(parts);
  const images = imageViews.map((imageView, index) => ({ bufferView: imageView, mimeType: 'image/png', name: path.basename(pngPaths[index]) }));
  const textures = imageViews.map((_, index) => ({ sampler: 0, source: index }));
  const materials = textures.map((_, index) => ({ name: `SMD material ${index}`, pbrMetallicRoughness: { baseColorTexture: { index }, metallicFactor: 0, roughnessFactor: 1 }, alphaMode: materialStates[index]?.alphaMode ?? 'OPAQUE', alphaCutoff: materialStates[index]?.alphaCutoff, doubleSided: materialStates[index]?.doubleSided ?? false, extras: materialStates[index]?.extras })).map(material => { if (material.alphaCutoff === undefined) delete material.alphaCutoff; if (material.extras === undefined) delete material.extras; return material; });
  const json = { asset: { version: '2.0', generator: 'priston-idle SMD v0.62 POSE_WORLDFORM converter 1.3.0' }, scene: 0, scenes: [{ nodes: nodes.map((_, index) => index) }], nodes, meshes, buffers: [{ byteLength: bin.length }], bufferViews: views, accessors, images, samplers: [{ magFilter: 9729, minFilter: 9987, wrapS: 10497, wrapT: 10497 }], textures, materials };
  const jsonChunk = pad(Buffer.from(JSON.stringify(json), 'utf8'), 0x20), header = Buffer.alloc(12), jsonHeader = Buffer.alloc(8), binHeader = Buffer.alloc(8), total = 12 + 8 + jsonChunk.length + 8 + bin.length;
  header.writeUInt32LE(0x46546c67); header.writeUInt32LE(2, 4); header.writeUInt32LE(total, 8); jsonHeader.writeUInt32LE(jsonChunk.length); jsonHeader.writeUInt32LE(0x4e4f534a, 4); binHeader.writeUInt32LE(bin.length); binHeader.writeUInt32LE(0x004e4942, 4);
  const glb = Buffer.concat([header, jsonHeader, jsonChunk, binHeader, bin]); fs.mkdirSync(path.dirname(output), { recursive: true }); fs.writeFileSync(output, glb);
  return { outputPath: output, outputSize: glb.length, outputSHA256: crypto.createHash('sha256').update(glb).digest('hex'), vertexCount: parsed.objects.reduce((total, object) => total + object.vertexCount, 0), faceCount: parsed.objects.reduce((total, object) => total + object.faceCount, 0), triangleCount: parsed.objects.reduce((total, object) => total + object.faceCount, 0), indexCount: parsed.objects.reduce((total, object) => total + object.faceCount * 3, 0), objectCount: parsed.objects.length, materialCount: parsed.materials.length, rawObjectBounds, worldObjectBounds, positionScale, geometryHandling: 'source TmAnimation frame 0 evaluator -> WorldForm; separate identity glTF nodes', transformEvaluation: 'evaluateSmbFrame0 with parent composition; no double transform', axisConversion: 'included literally in WorldForm output [x,z,y]', windingConversion: '[0,1,2] -> [0,2,1]', normalsStatus: 'ORIGINAL_AXIS_CONVERTED' };
}
export function validateGlb(file) { const bytes = fs.readFileSync(file); if (bytes.length < 20 || bytes.readUInt32LE(0) !== 0x46546c67 || bytes.readUInt32LE(4) !== 2 || bytes.readUInt32LE(8) !== bytes.length) throw Error('invalid GLB header'); const jsonLength = bytes.readUInt32LE(12), jsonType = bytes.readUInt32LE(16); if (jsonType !== 0x4e4f534a || 20 + jsonLength > bytes.length) throw Error('invalid JSON chunk'); const json = JSON.parse(bytes.subarray(20, 20 + jsonLength).toString('utf8').trim()); if (json.asset?.version !== '2.0' || !json.nodes?.length || json.nodes.length !== json.meshes?.length) throw Error('required separate node meshes missing'); for (const mesh of json.meshes) for (const primitive of mesh.primitives) { if (primitive.indices === undefined || primitive.attributes.POSITION === undefined) throw Error('primitive missing geometry'); for (const index of [primitive.indices, ...Object.values(primitive.attributes)]) { const entry = json.accessors[index], view = json.bufferViews[entry?.bufferView]; if (!entry || !view || view.byteOffset + view.byteLength > json.buffers[0].byteLength) throw Error('invalid accessor/buffer view'); } } return { valid: true, version: json.asset.version, primitiveCount: json.meshes.length, nodeCount: json.nodes.length, hasTexture: !!json.textures?.length }; }
