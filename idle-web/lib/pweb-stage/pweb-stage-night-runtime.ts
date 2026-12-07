import * as THREE from 'three';
import {selectPWebStageNightLights, type PWebDayNightState, type PWebLocalStageNightLight, type PWebStageNightSelection} from './pweb-stage-environment-runtime';
import type {PWebStagePresentationReference} from './pweb-stage-presentation';

const MAX_LIGHTS = 64;
const REACH_WEIGHT = 2 / 256;

export type PWebStageNightRuntimeOptions = Readonly<{
  enabled?: boolean;
  tint?: readonly [number, number, number];
  resolvedSky?: string;
  localPlayer?: PWebLocalStageNightLight;
  stageTime?: number;
}>;

export type PWebStageNightRuntimeFrame = Readonly<{
  selection: PWebStageNightSelection;
  checkedGroups: number;
  activeGroups: number;
  activeMaterials: number;
  worldColor: readonly [number, number, number];
}>;

type StageMaterial = THREE.ShaderMaterial & {userData: {pwebDescriptor?: Record<string, unknown>}};
type GroupRange = {
  source: THREE.Mesh;
  output: THREE.Mesh;
  geometry: THREE.BufferGeometry;
  sourceGroupIndex: number;
  start: number;
  count: number;
  materialIndex: number;
  material: StageMaterial;
  localBounds: THREE.Box3;
  worldBounds: THREE.Box3;
};
type PassMesh = {source: THREE.Mesh; output: THREE.Mesh; geometry: THREE.BufferGeometry; materials: (THREE.ShaderMaterial | THREE.Material)[]};

const STAGE_NIGHT_VERTEX_SHADER = `
  attribute vec4 light;
  attribute vec2 layerUv1;
  attribute vec2 layerUv2;
  uniform vec3 tint;
  uniform vec3 worldColor;
  uniform vec4 lightPos[64];
  uniform vec3 lightCol[64];
  uniform int nLights;
  uniform float stageTime;
  uniform float scroll;
  uniform float scroll1;
  uniform float scroll2;
  varying vec2 vUv;
  varying vec2 vLayerUv1;
  varying vec2 vLayerUv2;
  varying vec3 vDyn;
  varying vec3 vBase;
  varying float vAlpha;
  #include <fog_pars_vertex>
  void main() {
    vUv = uv;
    if (scroll > 0.0) vUv.x += stageTime * scroll;
    vLayerUv1 = layerUv1;
    vLayerUv2 = layerUv2;
    if (scroll1 > 0.0) vLayerUv1.x += stageTime * scroll1;
    if (scroll2 > 0.0) vLayerUv2.x += stageTime * scroll2;
    vec3 worldPosition = (modelMatrix * vec4(position, 1.0)).xyz;
    vec3 dynamicLight = vec3(0.0);
    for (int i = 0; i < 64; i++) {
      if (i >= nLights) break;
      vec3 delta = worldPosition - lightPos[i].xyz;
      float rangeSquared = lightPos[i].w * lightPos[i].w;
      float distanceSquared = dot(delta, delta);
      if (distanceSquared < rangeSquared) dynamicLight += lightCol[i] * (1.0 - distanceSquared / rangeSquared);
    }
    vDyn = dynamicLight;
    vBase = max(light.rgb * 2.0 + tint + worldColor, vec3(0.0));
    vAlpha = light.a * 2.0;
    vec3 displacedPosition = position;
    vec4 mvPosition = modelViewMatrix * vec4(displacedPosition, 1.0);
    gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
  }
`;

const STAGE_NIGHT_FRAGMENT_SHADER = `
  uniform sampler2D map;
  uniform sampler2D map1;
  uniform sampler2D map2;
  uniform int op1;
  uniform int op2;
  uniform float alphaRef;
  varying vec2 vUv;
  varying vec2 vLayerUv1;
  varying vec2 vLayerUv2;
  varying vec3 vDyn;
  varying vec3 vBase;
  varying float vAlpha;
  #include <fog_pars_fragment>
  vec3 stageNightOp(int op, vec3 layerColor, vec3 currentColor) {
    if (op == 2) return layerColor;
    if (op == 3) return currentColor;
    if (op == 5) return layerColor * currentColor * 2.0;
    if (op == 6) return layerColor * currentColor * 4.0;
    if (op == 7) return layerColor + currentColor;
    if (op == 8) return layerColor + currentColor - 0.5;
    if (op == 9) return (layerColor + currentColor - 0.5) * 2.0;
    if (op == 10) return layerColor - currentColor;
    return layerColor * currentColor;
  }
  void main() {
    if (vDyn.r + vDyn.g + vDyn.b < 0.002) discard;
    vec4 texel = texture2D(map, vUv);
    vec3 albedo = texel.rgb;
    float alpha = texel.a;
    #if LAYERS > 0
      vec4 layer1 = texture2D(map1, vLayerUv1);
      alpha *= layer1.a;
      albedo = clamp(stageNightOp(op1, layer1.rgb, albedo), 0.0, 1.0);
    #endif
    #if LAYERS > 1
      vec4 layer2 = texture2D(map2, vLayerUv2);
      alpha *= layer2.a;
      albedo = clamp(stageNightOp(op2, layer2.rgb, albedo), 0.0, 1.0);
    #endif
    alpha *= clamp(vAlpha, 0.0, 1.0);
    if (alpha < alphaRef) discard;
    vec3 baseLight = vBase;
    vec3 litLight = min(baseLight + vDyn, vec3(540.0 / 256.0));
    vec3 additive = albedo * (min(litLight, vec3(1.0)) - min(baseLight, vec3(1.0)))
      + max(max(litLight - 1.0, vec3(0.0)) - max(baseLight - 1.0, vec3(0.0)), vec3(0.0));
    gl_FragColor = vec4(max(additive, vec3(0.0)) * alpha, 1.0);
    #include <fog_fragment>
  }
`;

function materialsOf(mesh: THREE.Mesh): THREE.Material[] {
  return Array.isArray(mesh.material) ? mesh.material : [mesh.material];
}

function makePassMaterial(source: THREE.Material): StageMaterial | null {
  if (!(source instanceof THREE.ShaderMaterial)) return null;
  const descriptor = source.userData.pwebDescriptor as Record<string, unknown> | undefined;
  const uniforms = source.uniforms;
  const texture = uniforms.map?.value;
  if (!descriptor || !(texture instanceof THREE.Texture) || Number(descriptor.selfIllum ?? uniforms.selfIllum?.value ?? 0) > 0) return null;
  if (Number(descriptor.wind ?? source.defines?.WIND ?? 0) !== 0 || source.blending !== THREE.NormalBlending) return null;
  const material = new THREE.ShaderMaterial({
    vertexShader: STAGE_NIGHT_VERTEX_SHADER,
    fragmentShader: STAGE_NIGHT_FRAGMENT_SHADER,
    uniforms: {
      map: {value: texture},
      alphaRef: {value: Number(uniforms.alphaRef?.value ?? 60 / 255)},
      map1: {value: uniforms.map1?.value ?? null},
      map2: {value: uniforms.map2?.value ?? null},
      op1: {value: Number(uniforms.op1?.value ?? 0)},
      op2: {value: Number(uniforms.op2?.value ?? 0)},
      tint: {value: new THREE.Vector3()},
      worldColor: {value: new THREE.Vector3()},
      lightPos: {value: new Float32Array(MAX_LIGHTS * 4)},
      lightCol: {value: new Float32Array(MAX_LIGHTS * 3)},
      nLights: {value: 0},
      stageTime: {value: 0},
      scroll: {value: Number(uniforms.scroll?.value ?? 0)},
      scroll1: {value: Number(uniforms.scroll1?.value ?? 0)},
      scroll2: {value: Number(uniforms.scroll2?.value ?? 0)},
    },
    defines: {LAYERS: Math.min(Number(source.defines?.LAYERS ?? 0), 2)},
    fog: true,
    side: source.side,
    transparent: true,
    depthTest: true,
    depthWrite: false,
    depthFunc: THREE.LessEqualDepth,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
    blending: THREE.CustomBlending,
    blendEquation: THREE.AddEquation,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneFactor,
    blendEquationAlpha: THREE.AddEquation,
    blendSrcAlpha: THREE.ZeroFactor,
    blendDstAlpha: THREE.OneFactor,
    toneMapped: false,
  }) as StageMaterial;
  material.name = `PWeb StageNight pass ${source.name}`;
  material.userData.pwebDescriptor = descriptor;
  material.userData.pwebStageNightPass = {source: 'public stageNight lightVert/lightFrag', eligibility: 'mapped, normal blend, non-wind, non-selfIllum'};
  return material;
}

function groupBounds(mesh: THREE.Mesh, start: number, count: number): THREE.Box3 {
  const box = new THREE.Box3().makeEmpty();
  const position = mesh.geometry.getAttribute('position');
  const index = mesh.geometry.getIndex();
  if (!position || count <= 0) return box;
  const end = Math.min(start + count, index?.count ?? position.count);
  const point = new THREE.Vector3();
  for (let element = Math.max(0, start); element < end; element++) {
    const vertex = index ? index.getX(element) : element;
    point.fromBufferAttribute(position, vertex);
    box.expandByPoint(point);
  }
  return box;
}

function sharedAttributeGeometry(source: THREE.BufferGeometry): THREE.BufferGeometry {
  const geometry = new THREE.BufferGeometry();
  if (source.index) geometry.setIndex(source.index);
  for (const [name, attribute] of Object.entries(source.attributes)) geometry.setAttribute(name, attribute);
  const morphAttributes = geometry.morphAttributes as unknown as Record<string, THREE.BufferAttribute[]>;
  for (const [name, attributes] of Object.entries(source.morphAttributes) as [string, THREE.BufferAttribute[]][]) morphAttributes[name] = attributes;
  geometry.morphTargetsRelative = source.morphTargetsRelative;
  geometry.boundingBox = source.boundingBox?.clone() ?? null;
  geometry.boundingSphere = source.boundingSphere?.clone() ?? null;
  geometry.userData.pwebStageNightGeometry = {attributeBuffersShared: true, indexBufferShared: true};
  return geometry;
}

function maxLightWeight(light: PWebStageNightSelection['lights'][number]): number {
  return Math.max(0, light.color[0] * light.scale, light.color[1] * light.scale, light.color[2] * light.scale);
}

function lightReaches(box: THREE.Box3, light: PWebStageNightSelection['lights'][number]): boolean {
  if (light.range <= 0) return false;
  const [x, y, z] = light.position;
  const dx = x < box.min.x ? box.min.x - x : x > box.max.x ? x - box.max.x : 0;
  const dy = y < box.min.y ? box.min.y - y : y > box.max.y ? y - box.max.y : 0;
  const dz = z < box.min.z ? box.min.z - z : z > box.max.z ? z - box.max.z : 0;
  return dx * dx + dy * dy + dz * dz < light.range * light.range;
}

/**
 * Builds a separate light-pass scene. The pass meshes share the source vertex/index buffers;
 * only eligible material groups are submitted, matching the public StageNight pass topology.
 */
export class PWebStageNightRuntime {
  readonly scene = new THREE.Scene();
  private readonly stage: PWebStagePresentationReference;
  private readonly passMeshes: PassMesh[] = [];
  private readonly groups: GroupRange[] = [];
  private readonly positions = new Float32Array(MAX_LIGHTS * 4);
  private readonly colors = new Float32Array(MAX_LIGHTS * 3);
  private readonly cameraPosition = new THREE.Vector3();
  private disposed = false;
  private enabled = true;

  constructor(root: THREE.Object3D, stage: PWebStagePresentationReference) {
    this.stage = stage;
    this.scene.background = null;
    root.traverse(object => {
      if (!(object instanceof THREE.Mesh)) return;
      const sourceMaterials = materialsOf(object);
      const passMaterials = sourceMaterials.map(material => makePassMaterial(material) ?? new THREE.MeshBasicMaterial({visible: false}));
      const sourceGeometry = object.geometry;
      const geometry = sharedAttributeGeometry(sourceGeometry);
      geometry.clearGroups();
      const passMesh = new THREE.Mesh(geometry, passMaterials);
      passMesh.name = `${object.name || 'stage'}:stageNight-pass`;
      passMesh.matrixAutoUpdate = false;
      passMesh.matrixWorldAutoUpdate = false;
      passMesh.frustumCulled = false;
      passMesh.renderOrder = 0;
      passMesh.visible = false;
      this.scene.add(passMesh);
      this.passMeshes.push({source: object, output: passMesh, geometry, materials: passMaterials});
      for (const [sourceGroupIndex, group] of sourceGeometry.groups.entries()) {
        const sourceMaterial = sourceMaterials[group.materialIndex ?? 0];
        const passMaterial = passMaterials[group.materialIndex ?? 0];
        if (!(sourceMaterial instanceof THREE.ShaderMaterial) || !(passMaterial instanceof THREE.ShaderMaterial)) continue;
        const localBounds = groupBounds(object, group.start, group.count);
        if (localBounds.isEmpty()) continue;
        this.groups.push({source: object, output: passMesh, geometry, sourceGroupIndex, start: group.start, count: group.count, materialIndex: group.materialIndex ?? 0, material: passMaterial as StageMaterial, localBounds, worldBounds: localBounds.clone()});
      }
      if (!sourceGeometry.groups.length && sourceMaterials[0] instanceof THREE.ShaderMaterial && passMaterials[0] instanceof THREE.ShaderMaterial) {
        const position = sourceGeometry.getAttribute('position');
        const localBounds = groupBounds(object, 0, position?.count ?? 0);
        if (!localBounds.isEmpty()) this.groups.push({source: object, output: passMesh, geometry, sourceGroupIndex: 0, start: 0, count: position!.count, materialIndex: 0, material: passMaterials[0] as StageMaterial, localBounds, worldBounds: localBounds.clone()});
      }
    });
  }

  update(camera: THREE.Camera, environment: PWebDayNightState, options: PWebStageNightRuntimeOptions = {}): PWebStageNightRuntimeFrame | undefined {
    if (this.disposed) throw new Error('PWebStageNightRuntime is disposed');
    if (options.tint) options.tint.forEach((value, index) => {if (!Number.isFinite(value)) throw new RangeError(`stage tint channel ${index} must be finite`);});
    if (options.stageTime !== undefined && !Number.isFinite(options.stageTime)) throw new RangeError('stageTime must be finite');
    for (const pass of this.passMeshes) {
      pass.source.updateWorldMatrix(true, false);
      pass.output.matrix.copy(pass.source.matrixWorld);
      pass.output.matrixWorld.copy(pass.source.matrixWorld);
      pass.output.matrixWorldNeedsUpdate = false;
    }
    camera.getWorldPosition(this.cameraPosition);
    const selection = selectPWebStageNightLights({
      stage: this.stage,
      cameraPosition: [this.cameraPosition.x, this.cameraPosition.y, this.cameraPosition.z],
      darkLevel: environment.darkLevel,
      lampIntensity: environment.lampIntensity,
      resolvedSky: options.resolvedSky,
      localPlayer: options.localPlayer,
    });
    if (!selection) return undefined;
    this.enabled = options.enabled !== false;
    this.positions.fill(0);
    this.colors.fill(0);
    const lights = this.enabled ? selection.lights : [];
    lights.forEach((light, index) => {
      const positionOffset = index * 4;
      const colorOffset = index * 3;
      this.positions[positionOffset] = light.position[0];
      this.positions[positionOffset + 1] = light.position[1];
      this.positions[positionOffset + 2] = light.position[2];
      this.positions[positionOffset + 3] = light.range;
      this.colors[colorOffset] = light.color[0] * light.scale;
      this.colors[colorOffset + 1] = light.color[1] * light.scale;
      this.colors[colorOffset + 2] = light.color[2] * light.scale;
    });
    const worldColor = this.enabled ? environment.worldColor : [0, 0, 0] as const;
    const tint = this.enabled ? options.tint ?? [0, 0, 0] as const : [0, 0, 0] as const;
    for (const pass of this.passMeshes) {
      for (const material of pass.materials) {
        if (!(material instanceof THREE.ShaderMaterial)) continue;
        material.uniforms.lightPos.value = this.positions;
        material.uniforms.lightCol.value = this.colors;
        material.uniforms.nLights.value = lights.length;
        material.uniforms.worldColor.value.set(worldColor[0], worldColor[1], worldColor[2]);
        material.uniforms.tint.value.set(tint[0], tint[1], tint[2]);
        material.uniforms.stageTime.value = options.stageTime ?? 0;
      }
    }
    let activeGroups = 0;
    const activeByMesh = new Map<THREE.Mesh, GroupRange[]>();
    for (const group of this.groups) {
      group.worldBounds.copy(group.localBounds).applyMatrix4(group.source.matrixWorld);
      let accumulatedWeight = 0;
      for (const light of lights) {
        if (lightReaches(group.worldBounds, light)) accumulatedWeight += maxLightWeight(light);
        if (accumulatedWeight >= REACH_WEIGHT) break;
      }
      if (accumulatedWeight < REACH_WEIGHT) continue;
      activeGroups++;
      const list = activeByMesh.get(group.output) ?? [];
      list.push(group);
      activeByMesh.set(group.output, list);
    }
    const activeMaterials = new Set<StageMaterial>();
    for (const pass of this.passMeshes) {
      const active = activeByMesh.get(pass.output) ?? [];
      pass.geometry.clearGroups();
      for (const group of active) {
        pass.geometry.addGroup(group.start, group.count, group.materialIndex);
        activeMaterials.add(group.material);
      }
      pass.output.visible = this.enabled && active.length > 0;
    }
    for (const pass of this.passMeshes) for (const material of pass.materials) {
      if (material instanceof THREE.ShaderMaterial) material.visible = this.enabled && activeMaterials.has(material as StageMaterial);
    }
    return Object.freeze({
      selection,
      checkedGroups: this.groups.length,
      activeGroups,
      activeMaterials: activeMaterials.size,
      worldColor: Object.freeze([worldColor[0], worldColor[1], worldColor[2]] as [number, number, number]),
    });
  }

  /** Compile every eligible group/material signature without adding it to the base field render. */
  async compile(renderer: THREE.WebGLRenderer, camera: THREE.Camera, fog: THREE.Scene['fog'] = null): Promise<void> {
    if (this.disposed) throw new Error('PWebStageNightRuntime is disposed');
    const saved = this.passMeshes.map(pass => ({
      visible: pass.output.visible,
      groups: [...pass.geometry.groups],
      materialVisibility: pass.materials.map(material => material.visible),
    }));
    try {
      this.scene.fog = fog;
      for (const pass of this.passMeshes) {
        pass.geometry.clearGroups();
        for (const group of this.groups.filter(candidate => candidate.output === pass.output)) pass.geometry.addGroup(group.start, group.count, group.materialIndex);
        pass.output.visible = true;
        for (const material of pass.materials) material.visible = true;
      }
      await renderer.compileAsync(this.scene, camera);
    } finally {
      this.passMeshes.forEach((pass, index) => {
        pass.output.visible = saved[index].visible;
        pass.geometry.clearGroups();
        for (const group of saved[index].groups) pass.geometry.addGroup(group.start, group.count, group.materialIndex);
        pass.materials.forEach((material, materialIndex) => {material.visible = saved[index].materialVisibility[materialIndex];});
      });
    }
  }

  /** Draw after the base stage render, preserving its color and depth buffers. */
  render(renderer: THREE.WebGLRenderer, camera: THREE.Camera, fog: THREE.Scene['fog'] = null): void {
    if (this.disposed) throw new Error('PWebStageNightRuntime is disposed');
    if (!this.enabled || !this.passMeshes.some(pass => pass.output.visible)) return;
    this.scene.fog = fog;
    const previousAutoClear = renderer.autoClear;
    renderer.autoClear = false;
    try {renderer.render(this.scene, camera);}
    finally {renderer.autoClear = previousAutoClear;}
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.positions.fill(0);
    this.colors.fill(0);
    for (const pass of this.passMeshes) {
      pass.output.removeFromParent();
      pass.geometry.setIndex(null);
      for (const name of Object.keys(pass.geometry.attributes)) pass.geometry.deleteAttribute(name);
      const morphAttributes = pass.geometry.morphAttributes as unknown as Record<string, THREE.BufferAttribute[]>;
      for (const name of Object.keys(pass.geometry.morphAttributes)) delete morphAttributes[name];
      pass.geometry.dispose();
      for (const material of new Set(pass.materials)) {
        if (material instanceof THREE.ShaderMaterial && material.userData.pwebDescriptor) material.dispose();
        else if (material instanceof THREE.MeshBasicMaterial && material.visible === false) material.dispose();
      }
    }
    this.passMeshes.length = 0;
    this.groups.length = 0;
    this.scene.clear();
  }
}

export function createPWebStageNightRuntime(root: THREE.Object3D, stage: PWebStagePresentationReference): PWebStageNightRuntime {
  return new PWebStageNightRuntime(root, stage);
}
