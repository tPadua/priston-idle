/** Renderer settings copied from the captured public PWeb field renderer contract. */
export const PWEB_STAGE_RENDERER_CONTRACT = Object.freeze({
  source: Object.freeze({
    bundleUrl: 'https://pweb.world/_app/index-Y9t2HBNV.js',
    sha256: 'c504d0afcdb771d9886488e75b0d7e8649966f49f2fb83d19abf54c2c7c8bc0a',
    fetchedAt: '2026-10-06',
  }),
  renderer: Object.freeze({
    antialias: false,
    alpha: true,
    powerPreference: 'high-performance',
    outputColorSpace: 'srgb-linear',
    clearAlpha: 1,
    clearColor: 'THREE_DEFAULT_BLACK',
    toneMapping: 'THREE_DEFAULT_NO_TONE_MAPPING',
    customMsaaSupportedSamples: Object.freeze([2, 4]),
  }),
  fieldScene: Object.freeze({
    background: null,
    skyIsSeparateScene: true,
    dungeonSkyVisibility: 'hidden-from-runtime-field-metadata',
    stageMaterialFog: true,
    stageNightLightPass: true,
    mainFieldFogAssignment: 'NOT_FOUND_IN_AUDITED_GAME_FIELD_PATH',
    fieldCameraFarAtLoad: 6000,
    skyCameraFarAtLoad: 20000,
  }),
  evidence: Object.freeze({
    staticWorldRegistryFields: Object.freeze(['id', 'stage', 'objects']),
    mapJsonFields: Object.freeze(['rect']),
    meshJsonFields: Object.freeze(['bounds', 'groups', 'lights', 'materials', 'vertexStride']),
    perStageFogBackgroundAmbientWeather: 'ABSENT_FROM_STATIC_PUBLIC_METADATA',
    runtimeFieldMood: 'NOT_CAPTURED_IN_STATIC_STAGE_CORPUS',
  }),
} as const);
