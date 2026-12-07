import * as THREE from 'three';
import {PWEB_STAGE_ENHANCED_PRESETS, type PWebStageEnhancedPreset, type PWebStageEnhancedSettings} from '../pweb-stage/pweb-stage-visual-mode';
import {PWEB_STAGE_RENDERER_CONTRACT} from '../pweb-stage/pweb-stage-renderer-contract';

export type PlayableV02VisualMode = 'pweb-strict' | 'enhanced';
export type PlayableV02EnhancedProfile = PWebStageEnhancedSettings;
export type PlayableV02VisualPreferences = Readonly<{
  mode: PlayableV02VisualMode;
  enhanced: PlayableV02EnhancedProfile;
  enhancedPreset: PWebStageEnhancedPreset;
}>;

export const PLAYABLE_V02_VISUAL_MODE_DEFAULT: PlayableV02VisualMode = 'pweb-strict';
export const PLAYABLE_V02_VISUAL_PREFERENCES_KEY = 'prisonidle.playable-v02.visual-preferences.v1';
export const PLAYABLE_V02_ENHANCED_PROFILE_NEUTRAL: PlayableV02EnhancedProfile = Object.freeze({
  saturation: 1,
  contrast: 1,
  brightness: 1,
  gamma: 1,
  sharpness: 0,
  anisotropy: 'OFF',
});

function parseEnhancedPreset(value: unknown): PWebStageEnhancedPreset | null {
  return value === 'NEUTRAL' || value === 'VIVID' || value === 'CRISP' || value === 'CUSTOM' ? value : null;
}

function detectEnhancedPreset(profile: PlayableV02EnhancedProfile): PWebStageEnhancedPreset {
  for (const preset of ['NEUTRAL', 'VIVID', 'CRISP'] as const) {
    const candidate = PWEB_STAGE_ENHANCED_PRESETS[preset];
    if (Object.keys(candidate).every(key => candidate[key as keyof typeof candidate] === profile[key as keyof typeof profile])) return preset;
  }
  return 'CUSTOM';
}

const clamp = (value: number, min: number, max: number): number => Math.min(max, Math.max(min, value));

export function parsePlayableV02VisualMode(value: string | null | undefined): PlayableV02VisualMode {
  return value === 'enhanced' ? 'enhanced' : PLAYABLE_V02_VISUAL_MODE_DEFAULT;
}

export function getPlayableV02VisualModeFromSearch(search: string): PlayableV02VisualMode {
  return parsePlayableV02VisualMode(new URLSearchParams(search).get('visualMode'));
}

export function normalizePlayableV02EnhancedProfile(value: unknown): PlayableV02EnhancedProfile {
  if (!value || typeof value !== 'object') return PLAYABLE_V02_ENHANCED_PROFILE_NEUTRAL;
  const profile = value as Record<string, unknown>;
  const read = (key: keyof PlayableV02EnhancedProfile, fallback: number, min: number, max: number) =>
    typeof profile[key] === 'number' && Number.isFinite(profile[key])
      ? clamp(profile[key] as number, min, max)
      : fallback;
  return Object.freeze({
    saturation: read('saturation', 1, 0, 2),
    contrast: read('contrast', 1, 0, 2),
    brightness: read('brightness', 1, 0.5, 1.5),
    gamma: read('gamma', 1, 0.4, 2.5),
    sharpness: read('sharpness', 0, 0, 0.5),
    anisotropy: profile.anisotropy === 'AUTO' || profile.anisotropy === 'MAX_SUPPORTED' ? profile.anisotropy : 'OFF',
  });
}

export function loadPlayableV02VisualPreferences(
  storage: Pick<Storage, 'getItem'> | null,
  search: string,
): PlayableV02VisualPreferences {
  let saved: Partial<PlayableV02VisualPreferences> = {};
  try {
    const serialized = storage?.getItem(PLAYABLE_V02_VISUAL_PREFERENCES_KEY);
    if (serialized) saved = JSON.parse(serialized) as Partial<PlayableV02VisualPreferences>;
  } catch { /* unavailable or malformed browser-local preference */ }

  const params = new URLSearchParams(search);
  const hasUrlMode = params.has('visualMode');
  const enhanced = normalizePlayableV02EnhancedProfile(saved.enhanced);
  return Object.freeze({
    mode: hasUrlMode ? getPlayableV02VisualModeFromSearch(search) : parsePlayableV02VisualMode(saved.mode),
    enhanced,
    enhancedPreset: parseEnhancedPreset(saved.enhancedPreset) ?? detectEnhancedPreset(enhanced),
  });
}

export function savePlayableV02VisualPreferences(
  storage: Pick<Storage, 'setItem'> | null,
  preferences: PlayableV02VisualPreferences,
): boolean {
  try {
    storage?.setItem(PLAYABLE_V02_VISUAL_PREFERENCES_KEY, JSON.stringify({
      mode: parsePlayableV02VisualMode(preferences.mode),
      enhanced: normalizePlayableV02EnhancedProfile(preferences.enhanced),
      enhancedPreset: parseEnhancedPreset(preferences.enhancedPreset) ?? detectEnhancedPreset(normalizePlayableV02EnhancedProfile(preferences.enhanced)),
    }));
    return storage !== null;
  } catch {return false;}
}

/** Central V02 renderer contract; ENHANCED delegates to the Stage local compositor, never PWeb parity. */
export function getPlayableV02VisualModeContract(
  mode: PlayableV02VisualMode,
  enhanced: PlayableV02EnhancedProfile = PLAYABLE_V02_ENHANCED_PROFILE_NEUTRAL,
) {
  const renderer = PWEB_STAGE_RENDERER_CONTRACT.renderer;
  const profile = normalizePlayableV02EnhancedProfile(enhanced);
  return Object.freeze({
    mode,
    evidence: mode === 'pweb-strict' ? 'PWEB_DIRECT_RENDERER_CONTRACT' : 'V02_LOCAL_STAGE_ENHANCED_COMPOSITOR_NON_PWEB',
    overrides: Object.freeze(mode === 'pweb-strict' ? [] as string[] : ['saturation', 'contrast', 'brightness', 'gamma', 'sharpness', 'anisotropy']),
    profile,
    certificationDefault: mode === 'pweb-strict',
    renderer: Object.freeze({
      antialias: renderer.antialias,
      alpha: renderer.alpha,
      powerPreference: renderer.powerPreference,
      outputColorSpace: renderer.outputColorSpace,
      clearAlpha: renderer.clearAlpha,
      clearColor: renderer.clearColor,
      toneMapping: renderer.toneMapping,
    }),
  });
}

export function applyPlayableV02VisualModeRenderer(
  renderer: THREE.WebGLRenderer,
  mode: PlayableV02VisualMode,
  enhanced: PlayableV02EnhancedProfile = PLAYABLE_V02_ENHANCED_PROFILE_NEUTRAL,
): ReturnType<typeof getPlayableV02VisualModeContract> {
  const contract = getPlayableV02VisualModeContract(mode, enhanced);
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  renderer.setClearColor(0x000000, contract.renderer.clearAlpha);
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.domElement.dataset.visualMode = mode;
  renderer.domElement.dataset.visualModeEvidence = contract.evidence;
  renderer.domElement.dataset.visualModeProfile = JSON.stringify(contract.profile);
  // Both modes render through WebGL; Enhanced is applied by the Stage compositor in the frame loop.
  renderer.domElement.style.filter = '';
  return contract;
}
