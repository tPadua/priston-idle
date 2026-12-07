export type PWebStageColorVariant = 'RAW' | 'SRGB_INPUT' | 'SRGB_OUTPUT';

export type PWebStageColorEnhancement = Readonly<{
  saturation: number;
  contrast: number;
  brightness: number;
  gamma: number;
  sharpness: number;
}>;

export type PWebStageColorStats = Readonly<{
  width: number;
  height: number;
  pixels: number;
  meanRgb: readonly [number, number, number];
  meanLuminance: number;
  luminancePercentiles: Readonly<{p05: number; p10: number; p50: number; p90: number; p95: number; p99: number}>;
  clippedPixels: number;
  clippedLowPixels: number;
  clippedHighPixels: number;
  luminanceHistogram16: readonly number[];
  domain: '8-bit WebGL readback; values shown as encoded display channel values';
}>;

const SRGB_HELPERS = `
vec3 pwebDiagnosticSrgbToLinear(vec3 c) {
  vec3 low = c / 12.92;
  vec3 high = pow((c + 0.055) / 1.055, vec3(2.4));
  return mix(low, high, step(vec3(0.04045), c));
}
vec3 pwebDiagnosticLinearToSrgb(vec3 c) {
  c = max(c, vec3(0.0));
  vec3 low = c * 12.92;
  vec3 high = 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055;
  return mix(low, high, step(vec3(0.0031308), c));
}`;

function addColorHelpers(shader: string): string {
  return shader.replace('void main() {', `${SRGB_HELPERS}\nvoid main() {`);
}

/**
 * Color-only probes for the Ricarten lab. RAW is the current local PWeb-compatible
 * shader path. The other variants are deliberate diagnostics and are not PWeb modes.
 */
export function applyPWebStageColorDiagnosticShader(shader: string, variant: PWebStageColorVariant): string {
  if (variant === 'RAW') return shader;
  let result = addColorHelpers(shader);
  if (variant === 'SRGB_INPUT') {
    result = result
      .replace('vec4 base = hasMap ? texture2D(map, vUv) : vec4(1.0);', 'vec4 base = hasMap ? texture2D(map, vUv) : vec4(1.0);\n    base.rgb = pwebDiagnosticSrgbToLinear(base.rgb);')
      .replace('layer1 = texture2D(map1, vLayerUv1);', 'layer1 = texture2D(map1, vLayerUv1);\n      layer1.rgb = pwebDiagnosticSrgbToLinear(layer1.rgb);')
      .replace('layer2 = texture2D(map2, vLayerUv2);', 'layer2 = texture2D(map2, vLayerUv2);\n      layer2.rgb = pwebDiagnosticSrgbToLinear(layer2.rgb);')
      .replace('vec4 texel = texture2D(map, vUv);', 'vec4 texel = texture2D(map, vUv);\n    texel.rgb = pwebDiagnosticSrgbToLinear(texel.rgb);')
      .replace('vec4 layer1 = texture2D(map1, vLayerUv1);', 'vec4 layer1 = texture2D(map1, vLayerUv1);\n      layer1.rgb = pwebDiagnosticSrgbToLinear(layer1.rgb);')
      .replace('vec4 layer2 = texture2D(map2, vLayerUv2);', 'vec4 layer2 = texture2D(map2, vLayerUv2);\n      layer2.rgb = pwebDiagnosticSrgbToLinear(layer2.rgb);');
    return result;
  }

  return result
    .replace('gl_FragColor = vec4(color, alpha);', 'gl_FragColor = vec4(pwebDiagnosticLinearToSrgb(clamp(color, 0.0, 1.0)), alpha);')
    .replace(
      'gl_FragColor = vec4(max(additive, vec3(0.0)) * alpha, 1.0);',
      'gl_FragColor = vec4(pwebDiagnosticLinearToSrgb(clamp(max(additive, vec3(0.0)) * alpha, 0.0, 1.0)), 1.0);',
    );
}

export function arePWebStageColorPixelsEqual(left: Uint8Array, right: Uint8Array): boolean {
  if (left.length !== right.length) return false;
  for (let index = 0; index < left.length; index++) if (left[index] !== right[index]) return false;
  return true;
}

export const NEUTRAL_PWEB_STAGE_ENHANCEMENT: PWebStageColorEnhancement = Object.freeze({
  saturation: 1, contrast: 1, brightness: 1, gamma: 1, sharpness: 0,
});

function clamp01(value: number): number {return Math.min(1, Math.max(0, value));}

/** Applies optional, display-only tuning to screenshot bytes; never changes stage assets or shaders. */
export function applyPWebStageColorEnhancement(
  source: Uint8Array,
  width: number,
  height: number,
  settings: PWebStageColorEnhancement,
): Uint8Array {
  if (source.length !== width * height * 4) throw new RangeError(`Expected ${width * height * 4} RGBA bytes, received ${source.length}`);
  const colorValues = {
    saturation: settings.saturation,
    contrast: settings.contrast,
    brightness: settings.brightness,
    gamma: settings.gamma,
    sharpness: settings.sharpness,
  };
  for (const [key, value] of Object.entries(colorValues)) {
    if (!Number.isFinite(value)) throw new RangeError(`${key} must be finite`);
  }
  if (settings.saturation < 0 || settings.contrast < 0 || settings.brightness < 0 || settings.gamma <= 0 || settings.sharpness < 0) {
    throw new RangeError('Saturation, contrast, brightness and sharpness must be non-negative; gamma must be positive');
  }
  if (settings.saturation === 1 && settings.contrast === 1 && settings.brightness === 1 && settings.gamma === 1 && settings.sharpness === 0) return source.slice();
  const result = source.slice();
  const amount = settings.sharpness;
  const base = source.slice();
  const channel = (index: number, x: number, y: number): number => {
    const cx = Math.min(width - 1, Math.max(0, x));
    const cy = Math.min(height - 1, Math.max(0, y));
    return base[(cy * width + cx) * 4 + index] / 255;
  };
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const offset = (y * width + x) * 4;
    const input = [0, 1, 2].map(index => base[offset + index] / 255);
    const luma = input[0] * 0.2126 + input[1] * 0.7152 + input[2] * 0.0722;
    for (let c = 0; c < 3; c++) {
      const blurred = (channel(c, x - 1, y) + channel(c, x + 1, y) + channel(c, x, y - 1) + channel(c, x, y + 1)) / 4;
      let value = luma + (input[c] - luma) * settings.saturation;
      value = (value - 0.5) * settings.contrast + 0.5;
      value *= settings.brightness;
      value = Math.pow(clamp01(value), 1 / settings.gamma);
      value += amount * (value - blurred);
      result[offset + c] = Math.round(clamp01(value) * 255);
    }
  }
  return result;
}

export function summarizePWebStageColorPixels(rgba: Uint8Array, width: number, height: number): PWebStageColorStats {
  const pixels = width * height;
  if (!Number.isSafeInteger(width) || !Number.isSafeInteger(height) || width <= 0 || height <= 0 || rgba.length !== pixels * 4) {
    throw new RangeError('Pixel dimensions must be positive integers and match the RGBA byte count');
  }
  const sums = [0, 0, 0];
  const luma = new Float32Array(pixels);
  const histogram = new Array<number>(16).fill(0);
  let clippedLowPixels = 0, clippedHighPixels = 0, clippedPixels = 0;
  for (let pixel = 0; pixel < pixels; pixel++) {
    const offset = pixel * 4;
    const r = rgba[offset], g = rgba[offset + 1], b = rgba[offset + 2];
    sums[0] += r; sums[1] += g; sums[2] += b;
    const y = r * 0.2126 + g * 0.7152 + b * 0.0722;
    luma[pixel] = y;
    histogram[Math.min(15, Math.floor(y / 16))]++;
    const low = r <= 1 && g <= 1 && b <= 1;
    const high = r >= 254 || g >= 254 || b >= 254;
    if (low) clippedLowPixels++;
    if (high) clippedHighPixels++;
    if (low || high) clippedPixels++;
  }
  const sorted = Array.from(luma).sort((a, b) => a - b);
  const percentile = (percent: number) => sorted[Math.min(pixels - 1, Math.floor((pixels - 1) * percent))] / 255;
  return Object.freeze({
    width, height, pixels,
    meanRgb: Object.freeze(sums.map(value => value / pixels / 255) as [number, number, number]),
    meanLuminance: luma.reduce((sum, value) => sum + value, 0) / pixels / 255,
    luminancePercentiles: Object.freeze({p05: percentile(0.05), p10: percentile(0.1), p50: percentile(0.5), p90: percentile(0.9), p95: percentile(0.95), p99: percentile(0.99)}),
    clippedPixels,
    clippedLowPixels,
    clippedHighPixels,
    luminanceHistogram16: Object.freeze(histogram),
    domain: '8-bit WebGL readback; values shown as encoded display channel values',
  });
}
