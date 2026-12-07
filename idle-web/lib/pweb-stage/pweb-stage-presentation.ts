import {PWEB_STAGE_PRESENTATION_DATA} from './pweb-stage-presentation-data';
import {PWEB_STAGE_SKY_ASSET_PACKAGES} from './pweb-stage-sky-assets';
import {PWEB_DAY_START_HOUR, PWEB_NIGHT_START_HOUR} from '../gameplay/pweb-world-clock.mjs';
export {PWEB_STAGE_RENDERER_CONTRACT} from './pweb-stage-renderer-contract';
export {PWEB_STAGE_SKY_ASSET_PACKAGES} from './pweb-stage-sky-assets';

type PWebStagePresentationRaw = typeof PWEB_STAGE_PRESENTATION_DATA.stages[number];
export type PWebStageLightRecord = Readonly<{
  type: number;
  position: readonly [number, number, number];
  range: number;
  color: readonly [number, number, number];
}>;
export type PWebStagePresentation = Omit<PWebStagePresentationRaw, 'lightRecordsRaw'> & Readonly<{
  lightRecords: readonly PWebStageLightRecord[];
}>;
export type PWebStagePresentationReference = number | string;
export type PWebEvidenceValue<T> = Readonly<{
  status: 'VALUE_UNKNOWN' | 'VALUE_KNOWN';
  value?: T;
  evidenceOffset?: number;
  reason?: string;
}>;

const lightTypeCounts = new Map<number, number>();
const lightRanges = {x: [Infinity, -Infinity], y: [Infinity, -Infinity], z: [Infinity, -Infinity], range: [Infinity, -Infinity], red: [Infinity, -Infinity], green: [Infinity, -Infinity], blue: [Infinity, -Infinity]};
let lightRecordCount = 0;
let stagesWithLights = 0;
for (const stage of PWEB_STAGE_PRESENTATION_DATA.stages) {
  if (stage.lightRecordsRaw.length) stagesWithLights++;
  for (const [type, x, y, z, range, red, green, blue] of stage.lightRecordsRaw) {
    lightRecordCount++;
    lightTypeCounts.set(type, (lightTypeCounts.get(type) ?? 0) + 1);
    for (const [key, value] of Object.entries({x, y, z, range, red, green, blue})) {
      const bounds = lightRanges[key as keyof typeof lightRanges];
      bounds[0] = Math.min(bounds[0], value);
      bounds[1] = Math.max(bounds[1], value);
    }
  }
}

/** Deterministic summary derived from the delivered stage mesh records. Coordinates here are raw JSON coordinates. */
export const PWEB_STAGE_NIGHT_LIGHT_DATA = Object.freeze({
  recordFields: Object.freeze(['type', 'x', 'y', 'z', 'range', 'red', 'green', 'blue']),
  recordCount: lightRecordCount,
  stagesWithRecords: stagesWithLights,
  typeCounts: Object.freeze(Object.fromEntries([...lightTypeCounts.entries()].sort(([a], [b]) => a - b))),
  rawCoordinateAndColorRanges: Object.freeze(Object.fromEntries(Object.entries(lightRanges).map(([key, bounds]) => [key, Object.freeze([...bounds])]))),
});

/** Public-bundle contracts for environment presentation; per-stage runtime values are not inferred. */
export const PWEB_STAGE_ENVIRONMENT_CONTRACT = Object.freeze({
  runtimeFieldMetadata: Object.freeze({
    sourceMessage: 'fields',
    stageCollection: 'message.stages',
    startupFallback: 'world.enter',
    consumedKeys: Object.freeze(['id', 'stage', 'name', 'sky', 'village', 'bgm']),
    keyRoles: Object.freeze({
      identity: Object.freeze(['id', 'stage']),
      label: Object.freeze(['name']),
      visualEnvironment: Object.freeze(['sky']),
      presentationAudio: Object.freeze(['bgm']),
      fieldBehavior: Object.freeze(['village']),
    }),
    bundleEvidence: Object.freeze({
      sha256: 'c504d0afcdb771d9886488e75b0d7e8649966f49f2fb83d19abf54c2c7c8bc0a',
      fieldsCollectionOffset: 2628998,
      skyConsumerOffset: 2669758,
      bgmConsumerOffsets: Object.freeze([2589985, 2670194]),
      villageConsumerOffset: 2630396,
    }),
    skyHiddenWhen: 'resolvedField.sky === "dungeon"',
    perStageRuntimeValues: 'NOT_CAPTURED',
    perStageMoodValues: 'NOT_CAPTURED',
  }),
  sky: Object.freeze({
    assets: Object.freeze([
      'effect/sky/space_mo_day',
      'effect/sky/sky05/day/05daysky',
      'effect/sky/sky05/day/05dayhill',
    ]),
    loadedWith: Object.freeze({ambient: 1, diffuse: 0}),
    separateScene: true,
    gameSceneLateFlag: true,
    normalRenderOrder: Object.freeze(['clear', 'sky-scene', 'clear-depth', 'field-scene']),
    lateRenderCondition: 'sky.late && CKe.enabled && sky.scene.visible',
    layers: Object.freeze({renderOrder: 'global asset-list index', depthWrite: false, side: 'DoubleSide (public bundle k0 = 2)', fog: false, skyGreyUniform: 'bound to runtime skyGrey state'}),
    camera: Object.freeze({
      fovDegreesAtConstruction: 180 / 4.4,
      nearAtConstruction: 20,
      farAtConstruction: 4000,
      farAtLoad: 20000,
      quaternion: 'copied from field camera each update',
      position: 'world x/z = 0; y = field camera y / 8',
    }),
    colorUpdate: 'skyTint and skyGrey follow field time/weather lighting state',
    verifiedPackages: PWEB_STAGE_SKY_ASSET_PACKAGES,
  }),
  fog: Object.freeze({
    stageShaderCapable: true,
    stageNightReceives: 'fieldScene.fog',
    assignmentFoundInMainFieldPath: false,
    perStageColorOrRange: 'PWEB_UNKNOWN',
  }),
  lighting: Object.freeze({
    vertexBase: 'max(vertexLight.rgb * 2 + stageTint + worldColor, 0)',
    lightRecordShape: Object.freeze(['type', 'x', 'y', 'z', 'range', 'red', 'green', 'blue']),
    positionTransform: Object.freeze(['x', 'y', '-z']),
    colorScale: 'rgb / 256',
    dynamicLightFalloff: 'linear in squared distance inside range',
    dynamicLightCap: 540 / 256,
    contributionOrder: 'after stage fog; alpha follows vertex light and texture alpha',
    updateInputs: Object.freeze(['field camera', 'dark level', 'lamp level', 'optional local player light']),
    localPlayerLightRange: Object.freeze({field: 260, dungeon: 400}),
  }),
  dayNight: Object.freeze({
    gameClock: 'clockBase + floor((performance.now() - clockAt) / 1000), modulo 1440 minutes',
    dayWindowHours: Object.freeze({startInclusive: PWEB_DAY_START_HOUR, endExclusive: PWEB_NIGHT_START_HOUR}),
    curve: 'smoothstep t*t*(3-2*t) between neighboring schedule records',
    darkLevel: 'interpolated then Math.round; dungeon override uses runtime field-id table',
    lampLevel: 'interpolated then rounded to 1/64; dungeon override remains 1',
    worldColor: '(backRGB - darkLevel) / 256, then add weather contribution when rain is active',
    weather: Object.freeze({rainAmount: 'clamp positive runtime rain to 1; dungeon forces rain to 0', worldColorDelta: '[-60,-54,-42]/256 * rainAmount * (1 - 0.9 * clamp((darkLevel - 1)/144, 0, 1))', skyGrey: '0.85 * rainAmount'}),
    schedule: Object.freeze([
      Object.freeze({minute: 0, dark: 145, back: Object.freeze([-30, -5, 40]), lamps: 1, sun: 0}),
      Object.freeze({minute: 210, dark: 145, back: Object.freeze([-30, -5, 40]), lamps: 1, sun: 0}),
      Object.freeze({minute: 240, dark: 70, back: Object.freeze([18, -2, -6]), lamps: 0.4, sun: 0}),
      Object.freeze({minute: 270, dark: 1, back: Object.freeze([0, 0, -10]), lamps: 0, sun: 1}),
      Object.freeze({minute: 1170, dark: 1, back: Object.freeze([0, 0, -10]), lamps: 0, sun: 1}),
      Object.freeze({minute: 1230, dark: 22, back: Object.freeze([26, 2, -24]), lamps: 0.05, sun: 0.7}),
      Object.freeze({minute: 1290, dark: 72, back: Object.freeze([-4, -8, 22]), lamps: 0.45, sun: 0.15}),
      Object.freeze({minute: 1335, dark: 110, back: Object.freeze([-18, -6, 34]), lamps: 0.85, sun: 0}),
      Object.freeze({minute: 1380, dark: 145, back: Object.freeze([-30, -5, 40]), lamps: 1, sun: 0}),
      Object.freeze({minute: 1440, dark: 145, back: Object.freeze([-30, -5, 40]), lamps: 1, sun: 0}),
    ]),
    dungeonLightingOverrides: Object.freeze({
      byFieldId: Object.freeze({
        22: Object.freeze({dark: 40, back: Object.freeze([0, 0, 0])}),
        23: Object.freeze({dark: 40, back: Object.freeze([0, 0, 0])}),
        24: Object.freeze({dark: 60, back: Object.freeze([0, 10, 40])}),
        25: Object.freeze({dark: 60, back: Object.freeze([10, 0, -20])}),
        26: Object.freeze({dark: 40, back: Object.freeze([0, 10, 40])}),
        40: Object.freeze({dark: 40, back: Object.freeze([0, 10, 40])}),
        41: Object.freeze({dark: 40, back: Object.freeze([0, 10, 40])}),
      }),
      fallback: Object.freeze({dark: 110, back: Object.freeze([0, 0, 0])}),
      onlyUsedWhen: 'resolved field sky metadata equals "dungeon"',
    }),
  }),
  stageNight: Object.freeze({
    source: 'stage mesh userData.lights',
    data: PWEB_STAGE_NIGHT_LIGHT_DATA,
    rawTypeBits: Object.freeze({
      dynamicPassRequiredMask: 524288,
      dynamicPassExcludedMask: 8,
      darkOrLampScaleMask: 1,
      glowSpriteMask: 2,
      masksDescribeBundleBranchesNotNamedPWebEnums: true,
    }),
    consumer: Object.freeze({
      classRole: 'builds a clipped stage light pass from serialized records',
      maxPackedLights: 64,
      ordering: 'ascending squared distance from camera',
      candidateDistanceSquaredLessThan: 3145728,
      candidateAbsDeltaXAndZLessThan: 8192,
      minimumScaleExclusive: 0.001,
      darkScale: 'darkLevel / 256',
      flaggedScale: 'max(darkLevel / 256, lampLevel)',
      fragment: 'vertex sums dynamic light color * max(0, 1 - d2 / range2); fragment discards sum(vDyn) < 0.002 or alpha < alphaRef, caps min(base + vDyn, 540/256), and adds the nonnegative texture/specular difference after the stage fog step',
      localLight: Object.freeze({condition: 'darkLevel > day.dark (1)', packedFirst: true, fieldRange: 260, dungeonRange: 400, fieldLevel: 'darkLevel * 0.6', dungeonLevel: 'darkLevel', color: 'grayscale level / 256, no additional scale', position: 'drawn feet; packed Y adds 32'}),
    }),
  }),
  stageObjectAnimation: Object.freeze({
    tickDivisor: 160,
    setTick: 'clamp((tick - clip.startTick) / 160, 0, (samples - 1) * step)',
    update: 'frame += delta * speed; wrap modulo last frame only when clip.loop is true',
    stageObjectClock: Object.freeze({runtimeTimeInitial: 0, clockStep: 'field tick advances by P1 = 1/70 seconds', multiplier: 5600, effectiveFramesPerSecond: 35, formula: 'setTick((gameTime * 5600) % durationTicks)', durationTicks: 'max((samples - 1) * step * 160, 1)', loopEvenWhenClipLoopFalse: true, lateLoad: 'newly loaded objects sample the current shared field clock; their tick is not reset to zero on insertion', evidenceOffsets: Object.freeze({clockStepP1: 2558592, multiplier5600: 2561403, fieldClockInitialZero: 2562742, modelDivisor160: 1463064, modelSetTick: 1501677, stageObjectCaller: 2751300})}),
    initialTick: 'PWEB_MATCH_SHARED_FIELD_CLOCK_ORIGIN_ZERO: the field clock initializes at zero; static stage objects sample the current shared clock each frame, with no per-instance offset or server pose input',
    speed: 'PWEB_MATCH: gameTime * 5600 / 160 gives 35 clip units per second; setTick is the stage-object caller',
    initialTickEvidence: 'The public field class initializes time=0; tick() advances by P1=1/70; the stage-object frame loop evaluates a=this.time*5600 and calls setTick(a%durationTicks). Asset insertion does not reset the object clock, so later-loaded packages use current field time.',
    placement: 'PWEB_MATCH: world stage refs select packages; the public model.bin decoder produces per-bone 3x4 matrices, the rig shader consumes the bone texture, and static field insertion applies no separate instance transform',
    placementStatus: 'PWEB_MATCH_PUBLIC_BONE_POSE_MATRIX_CONSUMER',
    placementEvidence: 'Public bundle VMe decodes the signed-int16 3x4 pose stream using rotScale/tScale; VSe uploads it to the bone texture consumed by the vertex shader; loadObjects adds each referenced object to the field scene without setting root position, rotation, or scale. Bone-0 bounds checks are validation only: 314 assignments fall inside mesh bounds and 3 remain public-data outliers.',
  }),
} as const);

const stageById = new Map<number, PWebStagePresentationRaw>();
const stageBySlug = new Map<string, PWebStagePresentationRaw>();
const decodedById = new Map<number, PWebStagePresentation>();
for (const stage of PWEB_STAGE_PRESENTATION_DATA.stages) {
  stageById.set(stage.id, stage);
  stageBySlug.set(stage.slug, stage);
}

/** Returns captured PWeb presentation data; fields absent from public records stay absent. */
export function getPWebStagePresentation(reference: PWebStagePresentationReference): PWebStagePresentation | undefined {
  const raw = typeof reference === 'number' ? stageById.get(reference) : stageBySlug.get(reference);
  if (!raw) return undefined;
  const cached = decodedById.get(raw.id);
  if (cached) return cached;
  const {lightRecordsRaw, ...fields} = raw;
  const presentation = Object.freeze({
    ...fields,
    lightRecords: Object.freeze(lightRecordsRaw.map(([type, x, y, z, range, red, green, blue]) => Object.freeze({
      type,
      position: Object.freeze([x, y, -z]) as readonly [number, number, number],
      range,
      color: Object.freeze([red / 256, green / 256, blue / 256]) as readonly [number, number, number],
    }))),
  });
  decodedById.set(raw.id, presentation);
  return presentation;
}

/** Resolves public field metadata keys without inventing runtime-authenticated per-stage values. */
export function resolvePWebStageRuntimeField(reference: PWebStagePresentationReference) {
  const stage = getPWebStagePresentation(reference);
  if (!stage) return undefined;
  const unknown = <T,>(): PWebEvidenceValue<T> => Object.freeze({
    status: 'VALUE_UNKNOWN',
    reason: 'The public fields.stages consumer is known, but this stage’s runtime metadata value was not captured.',
  });
  return Object.freeze({
    worldId: stage.id,
    stage: stage.slug,
    name: unknown<string>(),
    sky: unknown<string>(),
    village: unknown<boolean>(),
    bgm: unknown<string>(),
    ambient: unknown<number>(),
    fog: unknown<Readonly<{color: number; near: number; far: number}>>(),
    weather: unknown<string>(),
    background: unknown<string>(),
  });
}

export type PWebStageCameraSupport = Readonly<{
  source: 'TECHNICAL_BOUNDS';
  bounds: PWebStagePresentation['meshBounds'];
  center: readonly [number, number, number];
  extent: readonly [number, number, number];
  height: Readonly<{min: number; max: number; span: number}>;
  boundingSphereRadius: number;
  safeDistance: (options?: {verticalFovDegrees?: number; aspect?: number; padding?: number}) => number;
}>;

/** Computes technical framing support from captured geometry bounds, not a PWeb camera pose. */
export function getPWebStageCameraSupport(reference: PWebStagePresentationReference): PWebStageCameraSupport | undefined {
  const stage = getPWebStagePresentation(reference);
  if (!stage) return undefined;
  const {min, max} = stage.meshBounds;
  const extent = [max[0] - min[0], max[1] - min[1], max[2] - min[2]] as const;
  const center = [
    (min[0] + max[0]) / 2,
    (min[1] + max[1]) / 2,
    (min[2] + max[2]) / 2,
  ] as const;
  const radius = Math.hypot(extent[0], extent[1], extent[2]) / 2;
  return Object.freeze({
    source: 'TECHNICAL_BOUNDS' as const,
    bounds: stage.meshBounds,
    center,
    extent,
    height: Object.freeze({min: min[1], max: max[1], span: extent[1]}),
    boundingSphereRadius: radius,
    safeDistance: ({verticalFovDegrees = 45, aspect = 16 / 9, padding = 1.15} = {}) => {
      if (!Number.isFinite(verticalFovDegrees) || verticalFovDegrees <= 0 || verticalFovDegrees >= 179) throw new RangeError('verticalFovDegrees must be between 0 and 179');
      if (!Number.isFinite(aspect) || aspect <= 0) throw new RangeError('aspect must be positive');
      if (!Number.isFinite(padding) || padding < 1) throw new RangeError('padding must be at least 1');
      const verticalHalf = verticalFovDegrees * Math.PI / 360;
      const horizontalHalf = Math.atan(Math.tan(verticalHalf) * aspect);
      const limitingHalf = Math.min(verticalHalf, horizontalHalf);
      return radius / Math.sin(limitingHalf) * padding;
    },
  });
}
