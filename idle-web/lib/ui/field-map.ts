import * as THREE from 'three';

// Mapa de campo: o próprio terreno carregado, renderizado de cima uma vez por região (câmera ortográfica).
// Serve ao minimapa e ao mapa-múndi. Nada é desenhado à mão: é a cena que já está na memória.
//
// Orientação: norte (+Z) para cima e leste (-X) para a direita, que é a vista de cima sem espelhar
// (câmera olhando para -Y com "up" em +Z). Use fieldMapPoint para converter coordenadas do mundo.

export type FieldBounds = Readonly<{minX: number; maxX: number; minZ: number; maxZ: number}>;

export type FieldMap = Readonly<{
  slug: string;
  /** Imagem do terreno; fundo transparente fora da malha. */
  canvas: HTMLCanvasElement;
  bounds: FieldBounds;
  capturedAt: number;
}>;

export type FieldThumb = Readonly<{slug: string; dataUrl: string; bounds: FieldBounds}>;

type StageLike = Readonly<{slug: string; bounds: FieldBounds; object: THREE.Object3D}>;

const MAX_SIDE = 1024;
const THUMB_SIDE = 320;
const PAD = 0.04;
const THUMB_KEY = 'padavium:fieldmap:';

const maps = new Map<string, FieldMap>();
const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) listener();
}

export function subscribeFieldMaps(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getFieldMap(slug: string | null | undefined): FieldMap | null {
  return slug ? maps.get(slug) ?? null : null;
}

/** Posição de um ponto do mundo na imagem do mapa, de 0 a 1 (u para a direita, v para baixo). */
export function fieldMapPoint(bounds: FieldBounds, x: number, z: number): {u: number; v: number} {
  return {u: (bounds.maxX - x) / (bounds.maxX - bounds.minX), v: (bounds.maxZ - z) / (bounds.maxZ - bounds.minZ)};
}

/** Inverso de fieldMapPoint: ponto da imagem (0..1) para coordenadas do mundo. */
export function fieldMapWorld(bounds: FieldBounds, u: number, v: number): {x: number; z: number} {
  return {x: bounds.maxX - u * (bounds.maxX - bounds.minX), z: bounds.maxZ - v * (bounds.maxZ - bounds.minZ)};
}

/** Direção da frente do personagem no mapa, como ângulo de rotação a partir do "para cima" da tela. */
export function fieldMapHeading(facingX: number, facingZ: number): number {
  return Math.atan2(-facingX, facingZ);
}

/** Miniatura salva neste navegador (só conveniência: some se o armazenamento for limpo). */
export function readFieldThumb(slug: string): FieldThumb | null {
  try {
    const raw = window.localStorage.getItem(THUMB_KEY + slug);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as FieldThumb;
    return parsed && typeof parsed.dataUrl === 'string' && parsed.bounds ? parsed : null;
  } catch {
    return null;
  }
}

function saveThumb(map: FieldMap) {
  try {
    const scale = THUMB_SIDE / Math.max(map.canvas.width, map.canvas.height);
    const thumb = document.createElement('canvas');
    thumb.width = Math.max(1, Math.round(map.canvas.width * scale));
    thumb.height = Math.max(1, Math.round(map.canvas.height * scale));
    const context = thumb.getContext('2d');
    if (!context) return;
    // fundo de pergaminho escuro: JPEG não guarda transparência
    context.fillStyle = '#2a2116';
    context.fillRect(0, 0, thumb.width, thumb.height);
    context.drawImage(map.canvas, 0, 0, thumb.width, thumb.height);
    const value: FieldThumb = {slug: map.slug, dataUrl: thumb.toDataURL('image/jpeg', 0.72), bounds: map.bounds};
    window.localStorage.setItem(THUMB_KEY + map.slug, JSON.stringify(value));
  } catch {
    // sem armazenamento (aba privada, cota cheia): o mapa da sessão continua valendo
  }
}

/**
 * Renderiza o terreno do Stage visto de cima num render target e guarda a imagem.
 * Esconde o resto da cena (personagem, monstros, NPCs, marcadores) só durante esta chamada.
 */
export function captureFieldMap(renderer: THREE.WebGLRenderer, scene: THREE.Scene, stage: StageLike): FieldMap | null {
  const {minX, maxX, minZ, maxZ} = stage.bounds;
  const spanX = maxX - minX, spanZ = maxZ - minZ;
  if (!(spanX > 0 && spanZ > 0)) return null;
  const bounds: FieldBounds = {minX: minX - spanX * PAD, maxX: maxX + spanX * PAD, minZ: minZ - spanZ * PAD, maxZ: maxZ + spanZ * PAD};
  const width = bounds.maxX - bounds.minX, depth = bounds.maxZ - bounds.minZ;
  const scale = MAX_SIDE / Math.max(width, depth);
  const pixelsW = Math.max(64, Math.round(width * scale)), pixelsH = Math.max(64, Math.round(depth * scale));

  const box = new THREE.Box3().setFromObject(stage.object);
  const top = Number.isFinite(box.max.y) ? box.max.y : 4000;
  const bottom = Number.isFinite(box.min.y) ? box.min.y : -4000;
  const camera = new THREE.OrthographicCamera(-width / 2, width / 2, depth / 2, -depth / 2, 1, top - bottom + 2000);
  const centerX = (bounds.minX + bounds.maxX) / 2, centerZ = (bounds.minZ + bounds.maxZ) / 2;
  camera.position.set(centerX, top + 1000, centerZ);
  camera.up.set(0, 0, 1);
  camera.lookAt(centerX, bottom, centerZ);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld(true);

  const target = new THREE.WebGLRenderTarget(pixelsW, pixelsH, {depthBuffer: true});
  const previousTarget = renderer.getRenderTarget();
  const previousClear = renderer.getClearColor(new THREE.Color());
  const previousAlpha = renderer.getClearAlpha();
  const previousFog = scene.fog;
  const previousBackground = scene.background;
  const hidden: THREE.Object3D[] = [];
  for (const child of scene.children) {
    if (child !== stage.object && child.visible) {
      child.visible = false;
      hidden.push(child);
    }
  }
  const pixels = new Uint8Array(pixelsW * pixelsH * 4);
  try {
    scene.fog = null;
    scene.background = null;
    renderer.setRenderTarget(target);
    renderer.setClearColor(0x000000, 0);
    renderer.clear(true, true, true);
    renderer.render(scene, camera);
    renderer.readRenderTargetPixels(target, 0, 0, pixelsW, pixelsH, pixels);
  } finally {
    for (const child of hidden) child.visible = true;
    scene.fog = previousFog;
    scene.background = previousBackground;
    renderer.setRenderTarget(previousTarget);
    renderer.setClearColor(previousClear, previousAlpha);
    target.dispose();
  }

  const canvas = document.createElement('canvas');
  canvas.width = pixelsW;
  canvas.height = pixelsH;
  const context = canvas.getContext('2d');
  if (!context) return null;
  const image = context.createImageData(pixelsW, pixelsH);
  // a origem do WebGL fica embaixo: inverte as linhas
  const row = pixelsW * 4;
  for (let y = 0; y < pixelsH; y++) image.data.set(pixels.subarray((pixelsH - 1 - y) * row, (pixelsH - y) * row), y * row);
  context.putImageData(image, 0, 0);

  const map: FieldMap = {slug: stage.slug, canvas, bounds, capturedAt: Date.now()};
  maps.set(stage.slug, map);
  saveThumb(map);
  emit();
  return map;
}
