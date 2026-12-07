const LEGACY_OPENING_BGM = 'StartImage/Opening/Intro.wav';
const LEGACY_SELECT_BGM = 'StartImage/Login/CharacterSelect.wav';
const PRISONIDLE_MARK = '/brand/prisonidle/logos/iron-gate-sigil.svg';
const GATE_OF_ASH = '/brand/prisonidle/backgrounds/gate-of-ash.png';

const sourceOriginal = Object.freeze({
  gameName: 'Priston Tale',
  shortName: 'PT',
  documentTitle: 'Priston Tale',
  gameTitle: 'Priston Tale',
  browserTitle: 'Priston Tale',
  logicalResolution: Object.freeze({ width: 800, height: 600 }),
  openingLogoParts: Object.freeze([
    'StartImage/Opening/GameLogo1.tga',
    'StartImage/Opening/GameLogo2.tga',
    'StartImage/Opening/GameLogo3.tga',
    'StartImage/Opening/GameLogo4.tga',
    'StartImage/Opening/GameLogo5.tga',
    'StartImage/Opening/GameLogo6.tga'
  ]),
  openingWordmark: 'StartImage/Opening/priston_txt.tga',
  openingSceneOverlay: null,
  logo: null,
  compactLogo: null,
  openingLogo: null,
  openingBackdrop: 'cSelect/bg_CHECK.BMP',
  loginBackdrop: 'cSelect/bg_CHECK.BMP',
  serverBackdrop: 'cSelect/bg_CHECK.BMP',
  characterSelectBackdrop: 'cSelect/bg_CHECK.BMP',
  characterCreateBackdrop: 'cSelect/bg_CHECK.BMP',
  backgroundArtwork: 'cSelect/bg_CHECK.BMP',
  loadingArtwork: 'StartImage/Login/Loading/map-all-all.bmp',
  menuBgm: Object.freeze({ opening: LEGACY_OPENING_BGM, characterSelect: LEGACY_SELECT_BGM, volume: 0.35 }),
  mainBgm: Object.freeze({ asset: LEGACY_OPENING_BGM, status: 'SOURCE_ORIGINAL' }),
  characterSelectBgm: Object.freeze({ asset: LEGACY_SELECT_BGM, status: 'SOURCE_ORIGINAL' }),
  buttonSfx: Object.freeze({ default: 3, select: 7, confirm: 12, create: 4, delete: 5, back: 6, enter: 11 }),
  fontMetadata: Object.freeze({ display: 'Georgia', ui: 'Arial', status: 'SYSTEM_FALLBACK' }),
  uiTextureFamily: Object.freeze({ name: 'SOURCE_ORIGINAL', principalMaterial: 'painted source panels' }),
  colorTokens: Object.freeze({}),
  geometryTokens: Object.freeze({}),
  footerMetadata: Object.freeze({ environmentLabel: null, copyright: null, links: Object.freeze([]) }),
  serverDisplayConfiguration: Object.freeze({ fixtureLabel: null, showPopulation: false, showLatency: false }),
  openingStage: '/menu-scenes/opening/stage.glb',
  openingCamera: '/menu-scenes/opening/camera.json',
  characterSelectStage: '/menu-scenes/character-select/stage.glb',
  serverDisplayNames: Object.freeze({ alpha: 'Alpha', beta: 'Beta' }),
  footerText: null,
  copyrightText: null,
  websiteLinks: Object.freeze([]),
  favicon: null
});

const projectBrandOverrides = Object.freeze({
  gameName: 'PadaviumPT',
  shortName: 'PI',
  documentTitle: 'PadaviumPT · Mundo Local',
  gameTitle: 'PadaviumPT',
  browserTitle: 'PadaviumPT · Mundo Local',
  logo: PRISONIDLE_MARK,
  compactLogo: PRISONIDLE_MARK,
  openingLogo: PRISONIDLE_MARK,
  openingBackdrop: GATE_OF_ASH,
  loginBackdrop: GATE_OF_ASH,
  serverBackdrop: GATE_OF_ASH,
  characterSelectBackdrop: GATE_OF_ASH,
  characterCreateBackdrop: GATE_OF_ASH,
  backgroundArtwork: GATE_OF_ASH,
  loadingArtwork: GATE_OF_ASH,
  mainBgm: Object.freeze({ asset: LEGACY_OPENING_BGM, volume: 0.35, status: 'TEMPORARY_SOURCE_AUDIO' }),
  characterSelectBgm: Object.freeze({ asset: LEGACY_SELECT_BGM, volume: 0.35, status: 'TEMPORARY_SOURCE_AUDIO' }),
  fontMetadata: Object.freeze({ display: 'Cormorant Garamond', ui: 'Source Sans 3', status: 'BUNDLED_VARIABLE_FONTS' }),
  uiTextureFamily: Object.freeze({ name: 'FORGED_IRON_AND_BASALT', principalMaterial: 'blackened forged iron over weathered basalt', accentMaterial: 'aged brass' }),
  colorTokens: Object.freeze({
    background: '#090C0D',
    surface: '#14191A',
    surfaceRaised: '#202728',
    border: '#4A5350',
    textPrimary: '#F0E5CA',
    textSecondary: '#CABC9B',
    accent: '#B58B55',
    accentMuted: '#77552F',
    danger: '#944738',
    success: '#708C72',
    selected: '#D0AF79',
    focus: '#F0E5CA'
  }),
  geometryTokens: Object.freeze({ spacing: Object.freeze([4, 8, 12, 16, 24, 32, 48]), radius: Object.freeze([2, 4]) }),
  footerMetadata: Object.freeze({ environmentLabel: 'AMBIENTE LOCAL · TESTE', copyright: null, links: Object.freeze([]) }),
  serverDisplayConfiguration: Object.freeze({ fixtureLabel: 'AMBIENTE LOCAL · TESTE', showPopulation: false, showLatency: false }),
  menuBgm: Object.freeze({ opening: LEGACY_OPENING_BGM, characterSelect: LEGACY_SELECT_BGM, volume: 0.35 }),
  serverDisplayNames: Object.freeze({ alpha: 'Alpha', beta: 'Beta' }),
  footerText: 'AMBIENTE LOCAL · TESTE',
  copyrightText: null,
  websiteLinks: Object.freeze([]),
  favicon: PRISONIDLE_MARK,
  openingLogoParts: null,
  openingWordmark: null,
  openingSceneOverlay: null
});

export const BRANDING_MODES = Object.freeze({
  SOURCE_ORIGINAL: 'SOURCE_ORIGINAL',
  PROJECT_BRAND: 'PROJECT_BRAND'
});

// LOCAL_QA changes diagnostics and storage only; it keeps the active presentation brand.
export const MENU_RUNTIME_PROFILES = Object.freeze({
  SOURCE_ORIGINAL: Object.freeze({ brandingMode: 'SOURCE_ORIGINAL', diagnostics: false }),
  PROJECT_BRAND: Object.freeze({ brandingMode: 'PROJECT_BRAND', diagnostics: false }),
  LOCAL_QA: Object.freeze({ brandingMode: 'PROJECT_BRAND', diagnostics: true, sessionAdapter: 'LOCAL_QA_SESSION' })
});

export function resolveMenuBranding(mode = BRANDING_MODES.PROJECT_BRAND, overrides = {}) {
  const brandingMode = mode === 'LOCAL_QA' ? BRANDING_MODES.PROJECT_BRAND : mode;
  if (!Object.values(BRANDING_MODES).includes(brandingMode)) {
    throw new Error(`Unknown menu branding mode: ${mode}`);
  }

  const configured = brandingMode === BRANDING_MODES.PROJECT_BRAND ? projectBrandOverrides : {};
  const merged = { ...sourceOriginal, ...configured, ...overrides };
  if (overrides.gameTitle && !overrides.gameName) merged.gameName = overrides.gameTitle;
  if (overrides.browserTitle && !overrides.documentTitle) merged.documentTitle = overrides.browserTitle;
  if (overrides.documentTitle && !overrides.browserTitle) merged.browserTitle = overrides.documentTitle;
  if (overrides.gameName && !overrides.gameTitle) merged.gameTitle = overrides.gameName;
  if (overrides.menuBgm) merged.menuBgm = Object.freeze({ ...overrides.menuBgm });
  if (overrides.menuBgm && !overrides.mainBgm) merged.mainBgm = Object.freeze({ ...merged.mainBgm, asset: overrides.menuBgm.opening ?? merged.mainBgm.asset, volume: overrides.menuBgm.volume ?? merged.mainBgm.volume });
  if (overrides.menuBgm && !overrides.characterSelectBgm) merged.characterSelectBgm = Object.freeze({ ...merged.characterSelectBgm, asset: overrides.menuBgm.characterSelect ?? merged.characterSelectBgm.asset, volume: overrides.menuBgm.volume ?? merged.characterSelectBgm.volume });
  if (overrides.logicalResolution) merged.logicalResolution = Object.freeze({ ...overrides.logicalResolution });
  if (overrides.serverDisplayNames) merged.serverDisplayNames = Object.freeze({ ...overrides.serverDisplayNames });
  if (overrides.websiteLinks) merged.websiteLinks = Object.freeze([...overrides.websiteLinks]);
  if (overrides.buttonSfx) merged.buttonSfx = Object.freeze({ ...overrides.buttonSfx });
  if (overrides.colorTokens) merged.colorTokens = Object.freeze({ ...overrides.colorTokens });
  if (overrides.footerMetadata) merged.footerMetadata = Object.freeze({ ...overrides.footerMetadata, links: Object.freeze([...(overrides.footerMetadata.links ?? [])]) });
  if (overrides.serverDisplayConfiguration) merged.serverDisplayConfiguration = Object.freeze({ ...overrides.serverDisplayConfiguration });
  return Object.freeze({ ...merged, brandingMode, profile: mode });
}

export const MENU_BRANDING = resolveMenuBranding(BRANDING_MODES.PROJECT_BRAND);

export const menuAssetPath = source => {
  if (typeof source !== 'string' || !source) return '';
  if (source.startsWith('/brand/prisonidle/')) return source;
  return `/menu-assets/${source.replace(/\.(tga|bmp)$/i, '.png')}`;
};
