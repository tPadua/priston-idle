import {getPWebStagePresentation, PWEB_STAGE_ENVIRONMENT_CONTRACT, type PWebStageLightRecord, type PWebStagePresentationReference} from './pweb-stage-presentation';

export type PWebRgb = readonly [number, number, number];
export type PWebVec3 = readonly [number, number, number];
export type PWebDayNightState = Readonly<{
  minuteOfDay: number;
  darkLevel: number;
  lampIntensity: number;
  sunIntensity: number;
  back: PWebRgb;
  worldColor: PWebRgb;
  rainAmount: number | null;
  skyGrey: number | null;
  rainWorldColorDelta: PWebRgb | null;
  weatherContribution: 'NOT_ACTIVE' | 'NOT_SUPPLIED' | 'APPLIED';
}>;

function finite(value: number, name: string): void {
  if (!Number.isFinite(value)) throw new RangeError(`${name} must be finite`);
}

function modulo(value: number, divisor: number): number { return ((value % divisor) + divisor) % divisor; }
function smoothstep(value: number): number { return value * value * (3 - 2 * value); }

/** Evaluates the captured global schedule. Dungeon mode must come from resolved runtime field metadata. */
export function evaluatePWebDayNight(options: Readonly<{
  minuteOfDay: number;
  fieldId?: number;
  resolvedSky?: string;
  rainAmount?: number;
}>): PWebDayNightState {
  finite(options.minuteOfDay, 'minuteOfDay');
  const minuteOfDay = modulo(options.minuteOfDay, 1440);
  const schedule = PWEB_STAGE_ENVIRONMENT_CONTRACT.dayNight.schedule;
  let nextIndex = schedule.findIndex(record => record.minute > minuteOfDay);
  if (nextIndex < 0) nextIndex = schedule.length - 1;
  const next = schedule[nextIndex];
  const previous = schedule[Math.max(0, nextIndex - 1)];
  const span = next.minute - previous.minute;
  const t = span > 0 ? smoothstep(Math.max(0, Math.min(1, (minuteOfDay - previous.minute) / span))) : 0;
  const interpolate = (a: number, b: number) => a + (b - a) * t;
  let darkLevel = Math.round(interpolate(previous.dark, next.dark));
  let lampIntensity = Math.round(interpolate(previous.lamps, next.lamps) * 64) / 64;
  const sunIntensity = interpolate(previous.sun, next.sun);
  let back: [number, number, number] = previous.back.map((value, index) => interpolate(value, next.back[index])) as [number, number, number];

  const isDungeon = options.resolvedSky === 'dungeon';
  if (isDungeon) {
    const table = PWEB_STAGE_ENVIRONMENT_CONTRACT.dayNight.dungeonLightingOverrides;
    const override = options.fieldId === undefined ? undefined : table.byFieldId[options.fieldId as keyof typeof table.byFieldId];
    const selected = override ?? table.fallback;
    darkLevel = selected.dark;
    back = [...selected.back] as [number, number, number];
    lampIntensity = 1;
  }

  const worldColor: [number, number, number] = back.map(value => (value - darkLevel) / 256) as [number, number, number];
  let weatherContribution: PWebDayNightState['weatherContribution'] = 'NOT_ACTIVE';
  let rainAmount: number | null = null;
  let skyGrey: number | null = null;
  let rainWorldColorDelta: PWebRgb | null = null;
  if (!isDungeon && options.rainAmount !== undefined) {
    finite(options.rainAmount, 'rainAmount');
    rainAmount = options.rainAmount > 0 ? Math.min(1, options.rainAmount) : 0;
    const rainDarkness = Math.min(1, Math.max(0, darkLevel - 1) / 144);
    const delta = [-60 / 256, -54 / 256, -42 / 256].map(channel => channel * rainAmount! * (1 - 0.9 * rainDarkness)) as [number, number, number];
    rainWorldColorDelta = Object.freeze(delta);
    if (rainAmount > 0) {
      for (let channel = 0; channel < 3; channel++) worldColor[channel] += delta[channel];
      weatherContribution = 'APPLIED';
    }
    skyGrey = 0.85 * rainAmount;
  } else if (!isDungeon && options.rainAmount === undefined) {
    weatherContribution = 'NOT_SUPPLIED';
  } else {
    rainAmount = 0;
    skyGrey = 0;
    rainWorldColorDelta = Object.freeze([0, 0, 0]);
  }
  return Object.freeze({minuteOfDay, darkLevel, lampIntensity, sunIntensity, back: Object.freeze(back), worldColor: Object.freeze(worldColor), rainAmount, skyGrey, rainWorldColorDelta, weatherContribution});
}

export type PWebStageNightLight = Readonly<{
  source: 'stage' | 'local-player';
  position: PWebVec3;
  color: PWebRgb;
  range: number;
  scale: number;
  distanceSquared: number;
  rawType?: number;
}>;

export type PWebStageNightSelection = Readonly<{
  stage: string;
  candidatesBeforeCap: number;
  lights: readonly PWebStageNightLight[];
  maxLights: 64;
  truncated: boolean;
}>;

export type PWebLocalStageNightLight = Readonly<{feetPosition: PWebVec3}>;

/** Selects the same clipped, camera-near light records as the observed stageNight consumer. */
export function selectPWebStageNightLights(options: Readonly<{
  stage: PWebStagePresentationReference;
  cameraPosition: PWebVec3;
  darkLevel: number;
  lampIntensity: number;
  resolvedSky?: string;
  localPlayer?: PWebLocalStageNightLight;
}>): PWebStageNightSelection | undefined {
  for (let i = 0; i < 3; i++) finite(options.cameraPosition[i], `cameraPosition[${i}]`);
  finite(options.darkLevel, 'darkLevel');
  finite(options.lampIntensity, 'lampIntensity');
  const presentation = getPWebStagePresentation(options.stage);
  if (!presentation) return undefined;
  const consumer = PWEB_STAGE_ENVIRONMENT_CONTRACT.stageNight.consumer;
  const requiredMask = PWEB_STAGE_ENVIRONMENT_CONTRACT.stageNight.rawTypeBits.dynamicPassRequiredMask;
  const excludedMask = PWEB_STAGE_ENVIRONMENT_CONTRACT.stageNight.rawTypeBits.dynamicPassExcludedMask;
  const darkLampMask = PWEB_STAGE_ENVIRONMENT_CONTRACT.stageNight.rawTypeBits.darkOrLampScaleMask;
  const candidateRows: Array<PWebStageNightLight & {sequence: number}> = [];
  for (let sequence = 0; sequence < presentation.lightRecords.length; sequence++) {
    const record: PWebStageLightRecord = presentation.lightRecords[sequence];
    if ((record.type & requiredMask) === 0 || (record.type & excludedMask) !== 0) continue;
    const dx = record.position[0] - options.cameraPosition[0];
    const dy = record.position[1] - options.cameraPosition[1];
    const dz = record.position[2] - options.cameraPosition[2];
    const distanceSquared = dx * dx + dy * dy + dz * dz;
    if (distanceSquared >= consumer.candidateDistanceSquaredLessThan || Math.abs(dx) >= consumer.candidateAbsDeltaXAndZLessThan || Math.abs(dz) >= consumer.candidateAbsDeltaXAndZLessThan) continue;
    const scale = (record.type & darkLampMask) !== 0 ? Math.max(options.darkLevel / 256, options.lampIntensity) : options.darkLevel / 256;
    if (scale <= consumer.minimumScaleExclusive) continue;
    candidateRows.push({...record, source: 'stage', distanceSquared, scale, sequence});
  }
  candidateRows.sort((a, b) => a.distanceSquared - b.distanceSquared || a.sequence - b.sequence);

  const localIncluded = !!options.localPlayer && options.darkLevel > 1;
  const selected: PWebStageNightLight[] = [];
  if (localIncluded && options.localPlayer) {
    const range = options.resolvedSky === 'dungeon' ? 400 : 260;
    const level = options.resolvedSky === 'dungeon' ? options.darkLevel : options.darkLevel * 0.6;
    const [x, y, z] = options.localPlayer.feetPosition;
    const dx = x - options.cameraPosition[0], dy = y - options.cameraPosition[1], dz = z - options.cameraPosition[2];
    const light = level / 256;
    selected.push(Object.freeze({source: 'local-player', position: Object.freeze([x, y + 32, z] as [number, number, number]), color: Object.freeze([light, light, light]) as PWebRgb, range, scale: 1, distanceSquared: dx * dx + dy * dy + dz * dz}));
  }
  const dynamicLimit = Math.max(0, consumer.maxPackedLights - selected.length);
  selected.push(...candidateRows.slice(0, dynamicLimit).map(({sequence: _sequence, ...record}) => record));
  return Object.freeze({stage: presentation.slug, candidatesBeforeCap: candidateRows.length + Number(localIncluded), lights: Object.freeze(selected), maxLights: consumer.maxPackedLights, truncated: candidateRows.length + Number(localIncluded) > consumer.maxPackedLights});
}

/** Per-light attenuation is the captured linear falloff in squared-distance space. */
export function samplePWebStageNightLight(light: PWebStageNightLight, point: PWebVec3): PWebRgb {
  for (let i = 0; i < 3; i++) finite(point[i], `point[${i}]`);
  if (!Number.isFinite(light.range) || light.range <= 0) return Object.freeze([0, 0, 0]);
  const dx = point[0] - light.position[0], dy = point[1] - light.position[1], dz = point[2] - light.position[2];
  const distanceSquared = dx * dx + dy * dy + dz * dz;
  const attenuation = Math.max(0, 1 - distanceSquared / (light.range * light.range));
  return Object.freeze(light.color.map(channel => channel * light.scale * attenuation) as [number, number, number]);
}

/** Sum of the selected stageNight lights at a point before the fragment pass. */
export function sumPWebStageNightLights(lights: readonly PWebStageNightLight[], point: PWebVec3): PWebRgb {
  const total: [number, number, number] = [0, 0, 0];
  for (const light of lights) {
    const contribution = samplePWebStageNightLight(light, point);
    for (let channel = 0; channel < 3; channel++) total[channel] += contribution[channel];
  }
  return Object.freeze(total);
}

export function pwebStageNightVertexBase(vertexLight: PWebRgb, stageTint: PWebRgb, worldColor: PWebRgb): PWebRgb {
  return Object.freeze([0, 1, 2].map(index => Math.max(vertexLight[index] * 2 + stageTint[index] + worldColor[index], 0)) as [number, number, number]);
}

export type PWebStageNightFragmentResult = Readonly<{discarded: boolean; color: readonly [number, number, number, number]}>;

/** Ports the captured additive night-fold fragment math; inputs are interpolated shader values. */
export function foldPWebStageNightFragment(options: Readonly<{
  base: PWebRgb;
  dynamic: PWebRgb;
  textureRgb: PWebRgb;
  textureAlpha: number;
  vertexAlpha: number;
  alphaRef: number;
}>): PWebStageNightFragmentResult {
  for (const [index, value] of [...options.base, ...options.dynamic, ...options.textureRgb].entries()) finite(value, `rgb[${index}]`);
  finite(options.textureAlpha, 'textureAlpha');
  finite(options.vertexAlpha, 'vertexAlpha');
  finite(options.alphaRef, 'alphaRef');
  const alpha = options.textureAlpha * Math.max(0, Math.min(1, options.vertexAlpha));
  if (options.dynamic[0] + options.dynamic[1] + options.dynamic[2] < 0.002 || alpha < options.alphaRef) {
    return Object.freeze({discarded: true, color: Object.freeze([0, 0, 0, 1]) as readonly [number, number, number, number]});
  }
  const maxNight = 540 / 256;
  const add = [0, 1, 2].map(index => {
    const base = options.base[index];
    const lit = Math.min(base + options.dynamic[index], maxNight);
    return Math.max(options.textureRgb[index] * (Math.min(lit, 1) - Math.min(base, 1)) + Math.max(Math.max(lit - 1, 0) - Math.max(base - 1, 0), 0), 0) * alpha;
  }) as [number, number, number];
  return Object.freeze({discarded: false, color: Object.freeze([...add, 1]) as readonly [number, number, number, number]});
}
