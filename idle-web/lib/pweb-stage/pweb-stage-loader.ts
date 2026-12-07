import * as THREE from 'three';

export type PWebStageGroup = {material: number; start: number; count: number; [key: string]: unknown};
export type PWebStageLayer = {texture: string; op?: number; scroll?: number; [key: string]: unknown};
export type PWebStageMaterial = {
  texture?: string;
  blend?: number;
  twoSide?: boolean;
  opacity?: number;
  selfIllum?: number;
  scroll?: number;
  renderLater?: boolean;
  layers?: PWebStageLayer[];
  wind?: number;
  [key: string]: unknown;
};
export type PWebStageMeshJson = {
  vertexStride: number;
  materials: PWebStageMaterial[];
  groups: PWebStageGroup[];
  bounds?: {min: [number, number, number]; max: [number, number, number]};
  [key: string]: unknown;
};
export type PWebStageMapJson = {rect?: {left: number; top: number; right: number; bottom: number}; [key: string]: unknown};
export type PWebStagePackage = {
  stage: string;
  map: PWebStageMapJson;
  json: PWebStageMeshJson;
  bin: ArrayBuffer;
  vertexCount: number;
  bytes: number;
};
export type PWebStageObjectJson = {
  vertexCount: number;
  vertexStride: number;
  bones: number;
  materials: PWebStageMaterial[];
  groups: PWebStageGroup[];
  clips?: Record<string, {offset: number; samples: number; step: number; loop: boolean; startTick: number}>;
  [key: string]: unknown;
};
export type PWebStageObjectPackage = {
  name: string;
  json: PWebStageObjectJson;
  bin: ArrayBuffer;
  geometryBytes: number;
  bytes: number;
};
export type PWebTextureAsset = {texture: THREE.Texture; byteLength: number; hasAlpha: boolean | null};
export type PWebStageSceneAsset = PWebStagePackage & {
  geometry: THREE.BufferGeometry;
  materials: THREE.ShaderMaterial[];
  textures: Map<string, PWebTextureAsset>;
  missingTextureRefs: string[];
  dispose: () => void;
};

export class PWebStageLoadError extends Error {
  readonly code = 'PWEB_STAGE_LOAD_ERROR';
  constructor(message: string) {super(message); this.name = 'PWebStageLoadError';}
}

function ownBuffer(input: ArrayBuffer | Uint8Array): ArrayBuffer {
  return input instanceof ArrayBuffer ? input : input.buffer.slice(input.byteOffset, input.byteOffset + input.byteLength) as ArrayBuffer;
}

function fail(message: string): never {throw new PWebStageLoadError(message);}

function parseJson<T>(input: ArrayBuffer | Uint8Array, label: string): T {
  try {return JSON.parse(new TextDecoder('utf-8', {fatal: true}).decode(input)) as T;}
  catch (error) {return fail(`${label}: invalid JSON: ${error instanceof Error ? error.message : String(error)}`);}
}

function validateGroups(groups: unknown, materials: unknown, vertexCount: number, label: string): asserts groups is PWebStageGroup[] {
  if (!Array.isArray(materials) || !Array.isArray(groups) || groups.length === 0) fail(`${label}: materials/groups must be non-empty arrays`);
  for (const [index, group] of groups.entries()) {
    if (!group || !Number.isInteger(group.material) || !Number.isInteger(group.start) || !Number.isInteger(group.count)) fail(`${label}: invalid group ${index}`);
    if (group.material < 0 || group.material >= materials.length || group.start < 0 || group.count <= 0 || group.start + group.count > vertexCount) fail(`${label}: group ${index} is outside the vertex/material range`);
  }
}

/** Parses only the delivered PWeb stage records; it does not derive values from source SMD files. */
export function parsePWebStagePackage(stage: string, mapInput: ArrayBuffer | Uint8Array, jsonInput: ArrayBuffer | Uint8Array, binInput: ArrayBuffer | Uint8Array): PWebStagePackage {
  const map = parseJson<PWebStageMapJson>(mapInput, `${stage}.map.json`);
  const json = parseJson<PWebStageMeshJson>(jsonInput, `${stage}.mesh.json`);
  const bin = ownBuffer(binInput);
  if (!Number.isSafeInteger(json.vertexStride) || json.vertexStride < 24 || json.vertexStride % 4 !== 0) fail(`${stage}.mesh.json: unsupported vertexStride ${String(json.vertexStride)}`);
  if (bin.byteLength % json.vertexStride !== 0) fail(`${stage}.mesh.bin: byteLength ${bin.byteLength} is not divisible by stride ${json.vertexStride}`);
  const vertexCount = bin.byteLength / json.vertexStride;
  validateGroups(json.groups, json.materials, vertexCount, `${stage}.mesh.json`);
  for (const [index, material] of json.materials.entries()) {
    if (!material || typeof material !== 'object') fail(`${stage}.mesh.json: invalid material ${index}`);
    if (material.texture !== undefined && typeof material.texture !== 'string') fail(`${stage}.mesh.json: materials[${index}].texture must remain a string`);
    if (material.layers !== undefined && (!Array.isArray(material.layers) || material.layers.some(layer => !layer || typeof layer.texture !== 'string'))) fail(`${stage}.mesh.json: materials[${index}].layers has an invalid texture reference`);
  }
  if (json.bounds && (!['min', 'max'].every(key => Array.isArray(json.bounds?.[key as 'min' | 'max']) && json.bounds[key as 'min' | 'max']?.length === 3))) fail(`${stage}.mesh.json: bounds are malformed`);
  return {stage, map, json, bin, vertexCount, bytes: mapInput.byteLength + jsonInput.byteLength + bin.byteLength};
}

/** PWeb stage records are expanded triangles with XYZ/UV floats, four normalized light bytes, then optional UV sets. */
export function createPWebStageGeometry(asset: PWebStagePackage): THREE.BufferGeometry {
  const {bin, json, vertexCount} = asset;
  const stride = json.vertexStride;
  if (stride < 24) fail(`${asset.stage}: stage geometry requires at least the observed 24-byte position/UV/light layout`);
  const floatRecords = new THREE.InterleavedBuffer(new Float32Array(bin), stride / 4);
  const byteRecords = new THREE.InterleavedBuffer(new Uint8Array(bin), stride);
  floatRecords.setUsage(THREE.StaticDrawUsage);
  byteRecords.setUsage(THREE.StaticDrawUsage);

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.InterleavedBufferAttribute(floatRecords, 3, 0, false));
  geometry.setAttribute('uv', new THREE.InterleavedBufferAttribute(floatRecords, 2, 3, false));
  geometry.setAttribute('light', new THREE.InterleavedBufferAttribute(byteRecords, 4, 20, true));
  geometry.setAttribute('layerUv1', stride >= 32 ? new THREE.InterleavedBufferAttribute(floatRecords, 2, 6, false) : new THREE.BufferAttribute(new Float32Array(vertexCount * 2), 2));
  geometry.setAttribute('layerUv2', stride >= 40 ? new THREE.InterleavedBufferAttribute(floatRecords, 2, 8, false) : new THREE.BufferAttribute(new Float32Array(vertexCount * 2), 2));
  for (const group of json.groups) geometry.addGroup(group.start, group.count, group.material);
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  geometry.userData.pwebStage = {stage: asset.stage, stride, vertexCount, expandedTriangles: vertexCount / 3, sourceBytes: bin.byteLength};
  return geometry;
}

/** Parses the PWeb model package used by a Ricarten v-ani object, retaining its inline clip descriptors. */
export function parsePWebStageObjectPackage(name: string, jsonInput: ArrayBuffer | Uint8Array, binInput: ArrayBuffer | Uint8Array): PWebStageObjectPackage {
  const json = parseJson<PWebStageObjectJson>(jsonInput, `${name}.model.json`);
  const bin = ownBuffer(binInput);
  if (!Number.isSafeInteger(json.vertexCount) || json.vertexCount <= 0 || json.vertexStride !== 24 || !Number.isSafeInteger(json.bones) || json.bones <= 0) fail(`${name}: unsupported PWeb model vertex/bone layout`);
  const geometryBytes = json.vertexCount * json.vertexStride;
  if (!Number.isSafeInteger(geometryBytes) || bin.byteLength < geometryBytes) fail(`${name}.model.bin: geometry stream is truncated`);
  validateGroups(json.groups, json.materials, json.vertexCount, `${name}.model.json`);
  for (const [index, material] of json.materials.entries()) {
    if (!material || typeof material !== 'object' || typeof material.texture !== 'string' || typeof material.twoSide !== 'boolean' || !Number.isFinite(material.blend) || !Number.isFinite(material.opacity) || !Number.isFinite(material.selfIllum)) fail(`${name}.model.json: malformed material ${index}`);
  }
  for (const [clipName, clip] of Object.entries(json.clips ?? {})) {
    const end = clip.offset + clip.samples * json.bones * 24;
    if (!Number.isSafeInteger(clip.offset) || clip.offset < geometryBytes || !Number.isSafeInteger(clip.samples) || clip.samples <= 0 || !Number.isSafeInteger(clip.step) || clip.step <= 0 || typeof clip.loop !== 'boolean' || !Number.isFinite(clip.startTick) || end > bin.byteLength) fail(`${name}.model.bin: clip ${clipName} exceeds or violates the inline clip layout`);
  }
  return {name, json, bin, geometryBytes, bytes: jsonInput.byteLength + bin.byteLength};
}

export function createPWebStageObjectGeometry(asset: PWebStageObjectPackage): THREE.BufferGeometry {
  const count = asset.json.vertexCount;
  const positions = new Float32Array(count * 3), uvs = new Float32Array(count * 2), normals = new Int8Array(count * 3), bones = new Uint8Array(count);
  const view = new DataView(asset.bin, 0, asset.geometryBytes);
  for (let vertex = 0; vertex < count; vertex++) {
    const base = vertex * 24, p = vertex * 3, uv = vertex * 2;
    positions[p] = view.getFloat32(base, true); positions[p + 1] = view.getFloat32(base + 4, true); positions[p + 2] = view.getFloat32(base + 8, true);
    uvs[uv] = view.getFloat32(base + 12, true); uvs[uv + 1] = view.getFloat32(base + 16, true);
    normals[p] = view.getInt8(base + 20); normals[p + 1] = view.getInt8(base + 21); normals[p + 2] = view.getInt8(base + 22);
    bones[vertex] = view.getUint8(base + 23);
    if (bones[vertex] >= asset.json.bones) fail(`${asset.name}.model.bin: vertex ${vertex} references undeclared bone ${bones[vertex]}`);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geometry.setAttribute('normal', new THREE.BufferAttribute(normals, 3, true));
  geometry.setAttribute('bone', new THREE.BufferAttribute(bones, 1));
  for (const group of asset.json.groups) geometry.addGroup(group.start, group.count, group.material);
  geometry.computeBoundingBox(); geometry.computeBoundingSphere();
  geometry.userData.pwebStageObject = {name: asset.name, stride: 24, vertexCount: count, bones: asset.json.bones, clips: Object.keys(asset.json.clips ?? {})};
  return geometry;
}

export function pwebTextureUrl(apiRoot: string, reference: string): string {
  // Encode path segments for HTTP while preserving the descriptor's literal spelling and segment boundaries.
  return `${apiRoot}/${reference.split('/').map(segment => encodeURIComponent(segment)).join('/')}`;
}

export function pwebStageScrollRate(value: number | undefined): number {
  const x = value ?? 0;
  if (x === 4) return 1 / 16.384;
  if (x >= 6 && x <= 14) return (x - 4) / 16.384;
  if (x >= 15 && x <= 18) return 1000 / (64 * (65535 >> (18 - x + 4)));
  return 0;
}

function stageBlend(blend: number | undefined): Pick<THREE.ShaderMaterialParameters, 'blending' | 'blendEquation' | 'blendSrc' | 'blendDst' | 'premultipliedAlpha'> {
  switch (blend) {
    case 2: return {blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.SrcColorFactor, blendDst: THREE.OneMinusSrcColorFactor};
    case 3: return {blending: THREE.MultiplyBlending, premultipliedAlpha: true};
    case 4: return {blending: THREE.AdditiveBlending};
    case 5: return {blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.SrcColorFactor, blendDst: THREE.OneFactor};
    case 6: return {blending: THREE.SubtractiveBlending, premultipliedAlpha: true};
    default: return {blending: THREE.NormalBlending};
  }
}

const STAGE_VERTEX_SHADER = `
  attribute vec4 light;
  attribute vec2 layerUv1;
  attribute vec2 layerUv2;
  attribute vec2 waterPhase;
  uniform float stageTime;
  uniform float scroll;
  uniform float scroll1;
  uniform float scroll2;
  uniform float windCos;
  uniform float waterCycle;
  uniform vec3 tint;
  varying vec2 vUv;
  varying vec2 vLayerUv1;
  varying vec2 vLayerUv2;
  varying vec4 vLight;
  void main() {
    vUv = uv + vec2(stageTime * scroll, 0.0);
    vLayerUv1 = layerUv1 + vec2(stageTime * scroll1, 0.0);
    vLayerUv2 = layerUv2 + vec2(stageTime * scroll2, 0.0);
    vLight = vec4(light.rgb * 2.0 + tint, light.a * 2.0);
    vec3 p = position;
    #if WIND == 128
      p.x -= windCos * 8.0;
    #elif WIND == 256
      p.x -= windCos * 32.0;
    #elif WIND == 32
      p.z += windCos * 8.0;
    #elif WIND == 64
      p.z += windCos * 32.0;
    #elif WIND == 512
      p.x += sin(6.2831853 * (waterPhase.x + waterCycle)) * 16.0;
      p.z -= sin(6.2831853 * (waterPhase.y + waterCycle)) * 16.0;
    #endif
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }
`;

const STAGE_FRAGMENT_SHADER = `
  uniform sampler2D map;
  uniform sampler2D map1;
  uniform sampler2D map2;
  uniform bool hasMap;
  uniform int op1;
  uniform int op2;
  uniform float opacity;
  uniform float selfIllum;
  uniform float alphaRef;
  uniform vec3 worldColor;
  varying vec2 vUv;
  varying vec2 vLayerUv1;
  varying vec2 vLayerUv2;
  varying vec4 vLight;
  vec3 stageOp(int op, vec3 t, vec3 c) {
    if (op == 2) return t;
    if (op == 3) return c;
    if (op == 5) return t * c * 2.0;
    if (op == 6) return t * c * 4.0;
    if (op == 7) return t + c;
    if (op == 8) return t + c - 0.5;
    if (op == 9) return (t + c - 0.5) * 2.0;
    if (op == 10) return t - c;
    return t * c;
  }
  void main() {
    vec4 base = hasMap ? texture2D(map, vUv) : vec4(1.0);
    float alpha = base.a;
    vec4 layer1 = vec4(1.0);
    vec4 layer2 = vec4(1.0);
    #if LAYERS > 0
      layer1 = texture2D(map1, vLayerUv1);
      alpha *= layer1.a;
    #endif
    #if LAYERS > 1
      layer2 = texture2D(map2, vLayerUv2);
      alpha *= layer2.a;
    #endif
    alpha *= clamp(vLight.a, 0.0, 1.0);
    if (alpha < alphaRef) discard;
    vec3 lightValue = selfIllum > 0.0 ? max(vLight.rgb + worldColor, vec3(1.0)) : max(vLight.rgb + worldColor, vec3(0.0));
    vec3 color = base.rgb * min(lightValue, vec3(1.0));
    #if LAYERS > 0
      color = clamp(stageOp(op1, layer1.rgb, color), 0.0, 1.0);
    #endif
    #if LAYERS > 1
      color = clamp(stageOp(op2, layer2.rgb, color), 0.0, 1.0);
    #endif
    color += max(lightValue - 1.0, vec3(0.0));
    gl_FragColor = vec4(color, alpha);
  }
`;

function waterPhaseAttribute(geometry: THREE.BufferGeometry): void {
  const position = geometry.getAttribute('position');
  const values = new Float32Array(position.count * 2);
  for (let i = 0; i < position.count; i++) {
    values[i * 2] = (Math.round(position.getX(i) * 256) * 4 & 4095) / 4096;
    values[i * 2 + 1] = (Math.round(-position.getZ(i) * 256) * 4 & 4095) / 4096;
  }
  geometry.setAttribute('waterPhase', new THREE.BufferAttribute(values, 2));
}

export function createPWebStageMaterials(asset: PWebStagePackage, textures: Map<string, PWebTextureAsset>): THREE.ShaderMaterial[] {
  const layerCount = (material: PWebStageMaterial) => (material.layers ?? []).length;
  return asset.json.materials.map((material, index) => {
    const base = material.texture ? textures.get(material.texture)?.texture ?? null : null;
    const layers = material.layers ?? [];
    const layerMaps = layers.map(layer => textures.get(layer.texture)?.texture ?? null);
    const wind = Number(material.wind ?? 0);
    const shader = new THREE.ShaderMaterial({
      vertexShader: STAGE_VERTEX_SHADER,
      fragmentShader: STAGE_FRAGMENT_SHADER,
      defines: {LAYERS: Math.min(layerCount(material), 2), WIND: wind},
      uniforms: {
        map: {value: base}, hasMap: {value: !!base}, map1: {value: layerMaps[0] ?? null}, map2: {value: layerMaps[1] ?? null},
        op1: {value: Number(layers[0]?.op ?? 0)}, op2: {value: Number(layers[1]?.op ?? 0)},
        stageTime: {value: 0}, scroll: {value: pwebStageScrollRate(Number(material.scroll ?? 0))},
        scroll1: {value: pwebStageScrollRate(Number(layers[0]?.scroll ?? 0))}, scroll2: {value: pwebStageScrollRate(Number(layers[1]?.scroll ?? 0))},
        windCos: {value: 1}, waterCycle: {value: 0}, opacity: {value: Number(material.opacity ?? 1)},
        tint: {value: new THREE.Vector3()}, worldColor: {value: new THREE.Vector3()},
        selfIllum: {value: Number(material.selfIllum ?? 0)}, alphaRef: {value: Number(material.blend ?? 1) > 1 ? 0.02 : 60 / 255},
      },
      side: material.twoSide ? THREE.DoubleSide : THREE.FrontSide,
      transparent: true,
      depthTest: true,
      depthWrite: Number(material.opacity ?? 1) >= 0.8 && ![2, 3, 4, 5, 6].includes(Number(material.blend ?? 1)),
      toneMapped: false,
      ...stageBlend(Number(material.blend ?? 1)),
    });
    shader.name = `PWeb stage material ${index}`;
    shader.userData.pwebDescriptor = material;
    return shader;
  });
}

export function orderPWebStageGroups(asset: PWebStagePackage, textures: Map<string, PWebTextureAsset>): PWebStageGroup[] {
  const alpha = (ref: string | undefined) => {
    const texture = ref ? textures.get(ref) : undefined;
    return texture ? texture.hasAlpha !== false : false;
  };
  const keys = asset.json.materials.map(material => {
    const refs = [material.texture, ...(material.layers ?? []).map(layer => layer.texture)];
    const hasAlpha = refs.some(ref => alpha(ref));
    return (material.renderLater ? 4 : 0) + (Number(material.blend ?? 1) > 1 || Number(material.opacity ?? 1) < 1 ? 2 : hasAlpha ? 1 : 0);
  });
  return asset.json.groups.map((group, order) => ({group, order})).sort((a, b) => keys[a.group.material] - keys[b.group.material] || a.order - b.order).map(x => x.group);
}

export function applyPWebStageGroupOrder(geometry: THREE.BufferGeometry, groups: PWebStageGroup[]): void {
  geometry.clearGroups();
  for (const group of groups) geometry.addGroup(group.start, group.count, group.material);
}

export async function fetchPWebJson(url: string, fetcher: typeof fetch = fetch, signal?: AbortSignal): Promise<{value: unknown; bytes: number}> {
  const response = await fetcher(url, {cache: 'no-store', signal});
  if (!response.ok) fail(`PWeb JSON request failed (${response.status}): ${url}`);
  const bytes = await response.arrayBuffer();
  return {value: parseJson(bytes, url), bytes: bytes.byteLength};
}

export async function loadPWebStagePackage(stage: string, apiRoot: string, fetcher: typeof fetch = fetch, signal?: AbortSignal): Promise<PWebStagePackage> {
  const prefix = `${apiRoot}/meshes/${encodeURIComponent(stage)}`;
  let lastError: unknown;
  for (let attempt = 0; attempt < 3; attempt++) {
    const cache: RequestCache = attempt === 0 ? 'force-cache' : 'reload';
    const [mapResponse, jsonResponse, binResponse] = await Promise.all([
      fetcher(`${prefix}.map.json`, {cache, signal}),
      fetcher(`${prefix}.mesh.json`, {cache, signal}),
      fetcher(`${prefix}.mesh.bin`, {cache, signal}),
    ]);
    for (const [label, response] of [['map.json', mapResponse], ['mesh.json', jsonResponse], ['mesh.bin', binResponse]] as const) if (!response.ok) fail(`${stage}.${label} request failed (${response.status})`);
    const [map, json, bin] = await Promise.all([mapResponse.arrayBuffer(), jsonResponse.arrayBuffer(), binResponse.arrayBuffer()]);
    try {return parsePWebStagePackage(stage, map, json, bin);}
    catch (error) {lastError = error; if (attempt === 2) throw error;}
  }
  throw lastError instanceof Error ? lastError : new PWebStageLoadError(`${stage}: package load failed after three attempts`);
}

export async function loadPWebStageTexture(reference: string, apiRoot: string, fetcher: typeof fetch = fetch, signal?: AbortSignal): Promise<PWebTextureAsset> {
  const url = pwebTextureUrl(apiRoot, reference);
  // a rota pweb-stage manda cache imutável de um ano: o navegador guarda as texturas entre visitas
  const response = await fetcher(url, {cache: 'force-cache', signal});
  if (!response.ok) fail(`PWeb texture request failed (${response.status}): ${reference}`);
  const payload = await response.arrayBuffer();
  const bytes = new Uint8Array(payload);
  let hasAlpha: boolean | null = null;
  if (bytes.length >= 33 && bytes[0] === 137 && bytes[1] === 80 && bytes[2] === 78 && bytes[3] === 71) {
    const colorType = bytes[25];
    if (colorType === 4 || colorType === 6) hasAlpha = true;
    else {
      hasAlpha = false;
      for (let offset = 8; offset + 8 <= bytes.length;) {
        const length = (bytes[offset] * 0x1000000 + (bytes[offset + 1] << 16) + (bytes[offset + 2] << 8) + bytes[offset + 3]) >>> 0;
        const type = String.fromCharCode(bytes[offset + 4], bytes[offset + 5], bytes[offset + 6], bytes[offset + 7]);
        if (type === 'tRNS') {hasAlpha = true; break;}
        if (type === 'IDAT' || type === 'IEND') break;
        offset += 12 + length;
      }
    }
  }
  const bitmap = await createImageBitmap(new Blob([payload], {type: response.headers.get('content-type') ?? 'image/png'}), {imageOrientation: 'none', premultiplyAlpha: 'none', colorSpaceConversion: 'none'});
  const texture = new THREE.Texture(bitmap);
  texture.flipY = false;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.colorSpace = THREE.NoColorSpace;
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  texture.userData.pwebAlpha = hasAlpha;
  return {texture, byteLength: payload.byteLength, hasAlpha};
}

export async function loadPWebStageSceneAsset(stage: string, apiRoot: string, fetcher: typeof fetch = fetch, signal?: AbortSignal): Promise<PWebStageSceneAsset> {
  const asset = await loadPWebStagePackage(stage, apiRoot, fetcher, signal);
  const geometry = createPWebStageGeometry(asset);
  if (asset.json.materials.some(material => Number(material.wind ?? 0) === 512)) waterPhaseAttribute(geometry);
  const refs = [...new Set(asset.json.materials.flatMap(material => [material.texture, ...(material.layers ?? []).map(layer => layer.texture)].filter((ref): ref is string => typeof ref === 'string' && ref.length > 0)))];
  const textures = new Map<string, PWebTextureAsset>();
  const settled = await Promise.allSettled(refs.map(async reference => [reference, await loadPWebStageTexture(reference, apiRoot, fetcher, signal)] as const));
  const missingTextureRefs: string[] = [];
  for (let index = 0; index < settled.length; index++) {
    const item = settled[index];
    if (item.status === 'fulfilled') textures.set(item.value[0], item.value[1]);
    else missingTextureRefs.push(refs[index]);
  }
  const materials = createPWebStageMaterials(asset, textures);
  applyPWebStageGroupOrder(geometry, orderPWebStageGroups(asset, textures));
  let disposed = false;
  return {...asset, geometry, materials, textures, missingTextureRefs, dispose() {
    if (disposed) return;
    disposed = true;
    geometry.dispose(); materials.forEach(material => material.dispose());
    for (const item of textures.values()) {item.texture.dispose(); (item.texture.image as ImageBitmap | null)?.close?.();}
  }};
}

/** PWeb's 2-second stage wind clock: this is the public bundle's jzt() update expressed in readable form. */
export function pwebStageWindClock(seconds: number): {windCos: number; waterCycle: number} {
  const tick = Math.floor(seconds * 1000);
  let index = (tick >> 2) & 255;
  if (!((tick >> 10) & 1)) index = 255 - index;
  return {windCos: Math.cos((index + 256) * Math.PI / 2048), waterCycle: ((tick >> 1) & 4095) / 4096};
}
