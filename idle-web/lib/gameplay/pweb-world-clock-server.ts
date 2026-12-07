import {advancePWebWorldMinute, isPWebNightMinute} from './pweb-world-clock.mjs';

type PWebClockAnchor = Readonly<{minuteOfDay: number; startedAt: number}>;
type PWebClockGlobal = typeof globalThis & {[key: symbol]: PWebClockAnchor | undefined};
const CLOCK_KEY = Symbol.for('priston-idle.pweb-world-clock.v1');

function getAnchor(): PWebClockAnchor {
  const root = globalThis as PWebClockGlobal;
  if (!root[CLOCK_KEY]) {
    const now = new Date();
    const configuredStart = process.env.PRISTON_PWEB_CLOCK_START_MINUTE;
    const configuredMinute = configuredStart === undefined ? undefined : Number(configuredStart);
    if (configuredMinute !== undefined && (!Number.isSafeInteger(configuredMinute) || configuredMinute < 0 || configuredMinute >= 1440)) {
      throw new RangeError('PRISTON_PWEB_CLOCK_START_MINUTE must be an integer from 0 through 1439');
    }
    root[CLOCK_KEY] = Object.freeze({
      minuteOfDay: configuredMinute ?? now.getHours() * 60 + now.getMinutes(),
      startedAt: performance.now(),
    });
  }
  return root[CLOCK_KEY]!;
}

export function getPWebWorldClockSnapshot() {
  const anchor = getAnchor();
  const minuteOfDay = advancePWebWorldMinute(anchor.minuteOfDay, Math.max(0, performance.now() - anchor.startedAt));
  return Object.freeze({schema: 'PRISTON_PWEB_WORLD_CLOCK_V1' as const, minuteOfDay, isNight: isPWebNightMinute(minuteOfDay), serverEpochMs: Date.now()});
}

export function getPWebWorldMinuteOfDay(): number {
  return getPWebWorldClockSnapshot().minuteOfDay;
}
