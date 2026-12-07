/** Public day/night contract captured for the PWeb stage runtime. */
export const PWEB_DAY_START_HOUR = 4;
export const PWEB_NIGHT_START_HOUR = 23;
export const PWEB_MINUTES_PER_REAL_SECOND = 1;
export const PWEB_MINUTES_PER_DAY = 24 * 60;

export function normalizePWebWorldMinute(minuteOfDay) {
  if (!Number.isFinite(minuteOfDay)) throw new RangeError('minuteOfDay must be finite');
  return ((Math.trunc(minuteOfDay) % PWEB_MINUTES_PER_DAY) + PWEB_MINUTES_PER_DAY) % PWEB_MINUTES_PER_DAY;
}

export function advancePWebWorldMinute(baseMinute, elapsedMilliseconds) {
  if (!Number.isFinite(elapsedMilliseconds) || elapsedMilliseconds < 0) throw new RangeError('elapsedMilliseconds must be finite and non-negative');
  return normalizePWebWorldMinute(baseMinute + Math.floor(elapsedMilliseconds / 1000) * PWEB_MINUTES_PER_REAL_SECOND);
}

/** PWeb's captured day interval is [04:00, 23:00); the remaining hours are night. */
export function isPWebNightMinute(minuteOfDay) {
  const minute = normalizePWebWorldMinute(minuteOfDay);
  return minute < PWEB_DAY_START_HOUR * 60 || minute >= PWEB_NIGHT_START_HOUR * 60;
}
