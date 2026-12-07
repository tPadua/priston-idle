import * as THREE from 'three';
import type {PWebStageAnisotropy, PWebStageEnhancedSettings} from './pweb-stage-visual-mode';

const FRAGMENT_SHADER = `
precision highp float;
uniform sampler2D tDiffuse;
uniform vec2 resolution;
uniform float saturation;
uniform float contrast;
uniform float brightness;
uniform float gamma;
uniform float sharpness;
varying vec2 vUv;
void main() {
  vec4 source = texture2D(tDiffuse, vUv);
  vec3 color = source.rgb;
  float luma = dot(color, vec3(0.2126, 0.7152, 0.0722));
  color = mix(vec3(luma), color, saturation);
  color = (color - vec3(0.5)) * contrast + vec3(0.5);
  color *= brightness;
  color = pow(max(color, vec3(0.0)), vec3(1.0 / gamma));
  if (sharpness > 0.0) {
    vec2 px = 1.0 / resolution;
    vec3 blur = texture2D(tDiffuse, vUv + vec2(px.x, 0.0)).rgb;
    blur += texture2D(tDiffuse, vUv - vec2(px.x, 0.0)).rgb;
    blur += texture2D(tDiffuse, vUv + vec2(0.0, px.y)).rgb;
    blur += texture2D(tDiffuse, vUv - vec2(0.0, px.y)).rgb;
    blur *= 0.25;
    color += sharpness * (color - blur);
  }
  gl_FragColor = vec4(clamp(color, 0.0, 1.0), source.a);
}`;

const VERTEX_SHADER = `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}`;

export function needsPWebStageEnhancedPass(settings: PWebStageEnhancedSettings): boolean {
  return settings.saturation !== 1 || settings.contrast !== 1 || settings.brightness !== 1 || settings.gamma !== 1 || settings.sharpness > 0;
}

function horizontalSurfaceRatios(geometry: THREE.BufferGeometry): Map<number, number> {
  const position = geometry.getAttribute('position');
  if (!position) return new Map();
  const index = geometry.getIndex();
  const totals = new Map<number, number>();
  const horizontal = new Map<number, number>();
  for (const group of geometry.groups) {
    const materialIndex = group.materialIndex ?? 0;
    const end = Math.min(group.start + group.count, index?.count ?? position.count);
    for (let start = group.start; start + 2 < end; start += 3) {
      const ia = index ? index.getX(start) : start;
      const ib = index ? index.getX(start + 1) : start + 1;
      const ic = index ? index.getX(start + 2) : start + 2;
      const ax = position.getX(ia), ay = position.getY(ia), az = position.getZ(ia);
      const ux = position.getX(ib) - ax, uy = position.getY(ib) - ay, uz = position.getZ(ib) - az;
      const vx = position.getX(ic) - ax, vy = position.getY(ic) - ay, vz = position.getZ(ic) - az;
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      const area2 = Math.hypot(nx, ny, nz);
      if (!Number.isFinite(area2) || area2 <= 1e-8) continue;
      totals.set(materialIndex, (totals.get(materialIndex) ?? 0) + area2);
      if (ny / area2 >= 0.82) horizontal.set(materialIndex, (horizontal.get(materialIndex) ?? 0) + area2);
    }
  }
  return new Map([...totals].map(([materialIndex, total]) => [materialIndex, (horizontal.get(materialIndex) ?? 0) / total]));
}

/** Returns only texture objects bound to PWeb materials dominated by upward-facing horizontal triangles. */
export function collectPWebStageGroundTextures(root: THREE.Object3D): Set<THREE.Texture> {
  const textures = new Set<THREE.Texture>();
  root.traverse(object => {
    if (!(object instanceof THREE.Mesh)) return;
    const materials = Array.isArray(object.material) ? object.material : [object.material];
    for (const [materialIndex, ratio] of horizontalSurfaceRatios(object.geometry)) {
      if (ratio < 0.6) continue;
      const material = materials[materialIndex];
      if (!(material instanceof THREE.ShaderMaterial) || !material.userData.pwebDescriptor) continue;
      for (const key of ['map', 'map1', 'map2']) {
        const texture = material.uniforms[key]?.value;
        if (texture instanceof THREE.Texture) textures.add(texture);
      }
    }
  });
  return textures;
}

export type PWebStageAnisotropyReport = Readonly<{
  capabilityMax: number;
  appliedValue: number;
  affectedTextures: number;
  mode: PWebStageAnisotropy;
}>;

export class PWebStageAnisotropyController {
  private readonly originals = new Map<THREE.Texture, number>();
  private appliedMode: PWebStageAnisotropy = 'OFF';
  readonly capabilityMax: number;

  constructor(private readonly renderer: THREE.WebGLRenderer, textures: Iterable<THREE.Texture>) {
    this.capabilityMax = Math.max(1, renderer.capabilities.getMaxAnisotropy());
    for (const texture of textures) this.originals.set(texture, texture.anisotropy);
  }

  apply(mode: PWebStageAnisotropy): PWebStageAnisotropyReport {
    if (mode !== 'OFF' && mode !== 'AUTO' && mode !== 'MAX_SUPPORTED') throw new RangeError('anisotropy must be OFF, AUTO, or MAX_SUPPORTED');
    const appliedValue = mode === 'OFF' ? 1 : mode === 'AUTO' ? Math.min(4, this.capabilityMax) : this.capabilityMax;
    let affectedTextures = 0;
    if (mode !== this.appliedMode) {
      for (const [texture, original] of this.originals) {
        const next = mode === 'OFF' ? original : appliedValue;
        if (texture.anisotropy !== next) {texture.anisotropy = next; texture.needsUpdate = true;}
      }
      this.appliedMode = mode;
    }
    if (mode !== 'OFF') affectedTextures = [...this.originals.keys()].filter(texture => texture.anisotropy > 1).length;
    return Object.freeze({capabilityMax: this.capabilityMax, appliedValue, affectedTextures, mode});
  }

  restore(): void {
    if (this.appliedMode === 'OFF') return;
    for (const [texture, original] of this.originals) {
      if (texture.anisotropy !== original) {texture.anisotropy = original; texture.needsUpdate = true;}
    }
    this.appliedMode = 'OFF';
  }
}

/** One optional post-render pass. Callers bypass this class completely for Strict and neutral mode. */
export class PWebStageEnhancedCompositor {
  private readonly target: THREE.WebGLRenderTarget;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private readonly material: THREE.ShaderMaterial;
  private width = 0;
  private height = 0;
  private disposed = false;

  constructor() {
    this.target = new THREE.WebGLRenderTarget(1, 1, {format: THREE.RGBAFormat, type: THREE.UnsignedByteType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: true, stencilBuffer: false, generateMipmaps: false});
    this.target.texture.colorSpace = THREE.NoColorSpace;
    this.material = new THREE.ShaderMaterial({
      vertexShader: VERTEX_SHADER,
      fragmentShader: FRAGMENT_SHADER,
      uniforms: {
        tDiffuse: {value: this.target.texture}, resolution: {value: new THREE.Vector2(1, 1)},
        saturation: {value: 1}, contrast: {value: 1}, brightness: {value: 1}, gamma: {value: 1}, sharpness: {value: 0},
      },
      depthTest: false, depthWrite: false, toneMapped: false,
    });
    this.scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.material));
  }

  get renderTargetCount(): number {return this.disposed ? 0 : 1;}

  render(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera, afterScene?: () => void, settings?: PWebStageEnhancedSettings): void {
    if (this.disposed) throw new Error('PWebStageEnhancedCompositor is disposed');
    if (!settings) throw new Error('Enhanced settings are required');
    const size = renderer.getDrawingBufferSize(new THREE.Vector2());
    const width = Math.max(1, Math.round(size.x)), height = Math.max(1, Math.round(size.y));
    if (width !== this.width || height !== this.height) {this.width = width; this.height = height; this.target.setSize(width, height);}
    this.material.uniforms.resolution.value.set(width, height);
    this.material.uniforms.saturation.value = settings.saturation;
    this.material.uniforms.contrast.value = settings.contrast;
    this.material.uniforms.brightness.value = settings.brightness;
    this.material.uniforms.gamma.value = settings.gamma;
    this.material.uniforms.sharpness.value = settings.sharpness;
    const previousTarget = renderer.getRenderTarget();
    try {
      renderer.setRenderTarget(this.target);
      renderer.clear(true, true, true);
      renderer.render(scene, camera);
      afterScene?.();
      renderer.setRenderTarget(previousTarget);
      renderer.clear(true, true, true);
      renderer.render(this.scene, this.camera);
    } finally {
      renderer.setRenderTarget(previousTarget);
    }
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    const mesh = this.scene.children[0] as THREE.Mesh | undefined;
    mesh?.geometry.dispose();
    this.material.dispose();
    this.target.dispose();
    this.scene.clear();
  }
}
