import {PWEB_STAGE_ENHANCED_PRESETS, type PWebStageEnhancedSettings} from './pweb-stage-visual-mode';

export const PWEB_STAGE_CUSTOM_PRESET_STORAGE_KEY = 'pweb-stage-enhanced-custom-v1';
export type PWebStageCustomPresetBase = 'VIVID' | 'CRISP';
export type PWebStageCustomPresetRecord = Readonly<{
  classification: 'A&T_LOCAL_VISUAL_ENHANCEMENT_NON_PWEB';
  preset: 'CUSTOM';
  basePreset: PWebStageCustomPresetBase;
  settings: PWebStageEnhancedSettings;
}>;
export type PWebStagePresetStorage = Pick<Storage, 'getItem' | 'setItem'>;

const COLOR_RANGES = {saturation: [0, 2], contrast: [0, 2], brightness: [0.5, 1.5], gamma: [0.4, 2.5], sharpness: [0, 0.5]} as const;
type ColorKey = keyof typeof COLOR_RANGES;

function normalizeSettings(value: unknown, basePreset: PWebStageCustomPresetBase): PWebStageEnhancedSettings {
  const settings = value && typeof value === 'object' ? value as Record<string, unknown> : {};
  const defaults = PWEB_STAGE_ENHANCED_PRESETS[basePreset];
  const colorSettings = {} as {-readonly [Key in ColorKey]: PWebStageEnhancedSettings[Key]};
  for (const [key, [min, max]] of Object.entries(COLOR_RANGES) as [ColorKey, readonly [number, number]][]) {
    const current = settings[key];
    colorSettings[key] = typeof current === 'number' && Number.isFinite(current) && current >= min && current <= max
      ? current
      : defaults[key];
  }
  const anisotropy = settings.anisotropy;
  const resolvedAnisotropy = anisotropy === 'OFF' || anisotropy === 'AUTO' || anisotropy === 'MAX_SUPPORTED'
    ? anisotropy
    : defaults.anisotropy;
  return Object.freeze({...colorSettings, anisotropy: resolvedAnisotropy});
}

function validSettings(value: unknown): value is PWebStageEnhancedSettings {
  if (!value || typeof value !== 'object') return false;
  const settings = value as Record<string, unknown>;
  for (const [key, [min, max]] of Object.entries(COLOR_RANGES) as [ColorKey, readonly [number, number]][]) {
    const current = settings[key];
    if (typeof current !== 'number' || !Number.isFinite(current) || current < min || current > max) return false;
  }
  return settings.anisotropy === 'OFF' || settings.anisotropy === 'AUTO' || settings.anisotropy === 'MAX_SUPPORTED';
}

export function loadPWebStageCustomPreset(storage: PWebStagePresetStorage): PWebStageCustomPresetRecord | null {
  try {
    const raw = storage.getItem(PWEB_STAGE_CUSTOM_PRESET_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (parsed.classification !== 'A&T_LOCAL_VISUAL_ENHANCEMENT_NON_PWEB' || parsed.preset !== 'CUSTOM'
      || (parsed.basePreset !== 'VIVID' && parsed.basePreset !== 'CRISP')) return null;
    return Object.freeze({
      classification: 'A&T_LOCAL_VISUAL_ENHANCEMENT_NON_PWEB', preset: 'CUSTOM',
      basePreset: parsed.basePreset, settings: normalizeSettings(parsed.settings, parsed.basePreset),
    });
  } catch {return null;}
}

export function savePWebStageCustomPreset(
  storage: PWebStagePresetStorage,
  settings: PWebStageEnhancedSettings,
  basePreset: PWebStageCustomPresetBase,
): PWebStageCustomPresetRecord {
  if (!validSettings(settings)) throw new RangeError('Custom preset settings are outside the supported ranges');
  const record = Object.freeze({classification: 'A&T_LOCAL_VISUAL_ENHANCEMENT_NON_PWEB' as const, preset: 'CUSTOM' as const, basePreset, settings: Object.freeze({...settings})});
  storage.setItem(PWEB_STAGE_CUSTOM_PRESET_STORAGE_KEY, JSON.stringify(record));
  return record;
}
