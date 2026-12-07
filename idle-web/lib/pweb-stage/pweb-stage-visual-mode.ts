export type PWebStageVisualMode = 'pweb-strict' | 'enhanced';
export type PWebStageAnisotropy = 'OFF' | 'AUTO' | 'MAX_SUPPORTED';
export type PWebStageEnhancedPreset = 'NEUTRAL' | 'VIVID' | 'CRISP' | 'CUSTOM';

export type PWebStageEnhancedSettings = Readonly<{
  saturation: number;
  contrast: number;
  brightness: number;
  gamma: number;
  sharpness: number;
  anisotropy: PWebStageAnisotropy;
}>;

export const PWEB_STAGE_ENHANCED_PRESETS: Readonly<Record<Exclude<PWebStageEnhancedPreset, 'CUSTOM'>, PWebStageEnhancedSettings>> = Object.freeze({
  NEUTRAL: Object.freeze({saturation: 1, contrast: 1, brightness: 1, gamma: 1, sharpness: 0, anisotropy: 'OFF'}),
  VIVID: Object.freeze({saturation: 1.12, contrast: 1.06, brightness: 1.02, gamma: 1, sharpness: 0, anisotropy: 'AUTO'}),
  CRISP: Object.freeze({saturation: 1.02, contrast: 1.06, brightness: 1, gamma: 1, sharpness: 0.16, anisotropy: 'AUTO'}),
});

let visualMode: PWebStageVisualMode = 'pweb-strict';
let enhancedSettings: PWebStageEnhancedSettings = PWEB_STAGE_ENHANCED_PRESETS.NEUTRAL;
let enhancedPreset: PWebStageEnhancedPreset = 'NEUTRAL';
const listeners = new Set<() => void>();

function publish(): void {for (const listener of [...listeners]) listener();}

function validateSettings(value: PWebStageEnhancedSettings): PWebStageEnhancedSettings {
  const limits: Readonly<Record<'saturation' | 'contrast' | 'brightness' | 'gamma' | 'sharpness', readonly [number, number]>> = {
    saturation: [0, 2], contrast: [0, 2], brightness: [0.5, 1.5], gamma: [0.4, 2.5], sharpness: [0, 0.5],
  };
  for (const [key, [min, max]] of Object.entries(limits) as [keyof typeof limits, readonly [number, number]][]) {
    const current = value[key];
    if (!Number.isFinite(current) || current < min || current > max) throw new RangeError(`${key} must be between ${min} and ${max}`);
  }
  if (!['OFF', 'AUTO', 'MAX_SUPPORTED'].includes(value.anisotropy)) throw new RangeError('anisotropy must be OFF, AUTO, or MAX_SUPPORTED');
  return Object.freeze({...value});
}

export function setVisualMode(mode: PWebStageVisualMode): PWebStageVisualMode {
  if (mode !== 'pweb-strict' && mode !== 'enhanced') throw new RangeError(`Unknown stage visual mode: ${String(mode)}`);
  if (visualMode !== mode) {visualMode = mode; publish();}
  return visualMode;
}

export function getVisualMode(): PWebStageVisualMode {return visualMode;}

export function setEnhancedSettings(settings: Partial<PWebStageEnhancedSettings>): PWebStageEnhancedSettings {
  const next = validateSettings({...enhancedSettings, ...settings});
  enhancedSettings = next;
  enhancedPreset = 'CUSTOM';
  publish();
  return enhancedSettings;
}

export function getEnhancedSettings(): PWebStageEnhancedSettings {return Object.freeze({...enhancedSettings});}
export function getEnhancedPreset(): PWebStageEnhancedPreset {return enhancedPreset;}

export function resetEnhancedSettings(): PWebStageEnhancedSettings {
  enhancedSettings = PWEB_STAGE_ENHANCED_PRESETS.NEUTRAL;
  enhancedPreset = 'NEUTRAL';
  publish();
  return getEnhancedSettings();
}

export function setEnhancedPreset(preset: PWebStageEnhancedPreset): PWebStageEnhancedSettings {
  if (preset === 'CUSTOM') {
    enhancedPreset = 'CUSTOM';
    publish();
    return getEnhancedSettings();
  }
  const next = PWEB_STAGE_ENHANCED_PRESETS[preset];
  if (!next) throw new RangeError(`Unknown enhanced stage preset: ${String(preset)}`);
  enhancedSettings = next;
  enhancedPreset = preset;
  publish();
  return getEnhancedSettings();
}

export function subscribePWebStageVisualMode(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function isPWebStageEnhancedColorNeutral(settings: PWebStageEnhancedSettings): boolean {
  return settings.saturation === 1 && settings.contrast === 1 && settings.brightness === 1 && settings.gamma === 1 && settings.sharpness === 0;
}
