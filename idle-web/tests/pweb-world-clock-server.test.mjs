import {register} from 'node:module';
import test from 'node:test';
import assert from 'node:assert/strict';
register(new URL('./pweb-typescript-extension-loader.mjs', import.meta.url), import.meta.url);
const {getPWebWorldClockSnapshot} = await import('../lib/gameplay/pweb-world-clock-server.ts');
const anchorKey = Symbol.for('priston-idle.pweb-world-clock.v1');

test('server clock accepts an isolated QA start minute and rejects an invalid override', () => {
  const originalAnchor = globalThis[anchorKey];
  const originalStart = process.env.PRISTON_PWEB_CLOCK_START_MINUTE;
  try {
    delete globalThis[anchorKey];
    process.env.PRISTON_PWEB_CLOCK_START_MINUTE = '1380';
    const start = getPWebWorldClockSnapshot();
    assert.equal(start.minuteOfDay, 1380);
    assert.equal(start.isNight, true);

    delete globalThis[anchorKey];
    process.env.PRISTON_PWEB_CLOCK_START_MINUTE = '1440';
    assert.throws(() => getPWebWorldClockSnapshot(), /integer from 0 through 1439/);
  } finally {
    delete globalThis[anchorKey];
    if (originalAnchor) globalThis[anchorKey] = originalAnchor;
    if (originalStart === undefined) delete process.env.PRISTON_PWEB_CLOCK_START_MINUTE;
    else process.env.PRISTON_PWEB_CLOCK_START_MINUTE = originalStart;
  }
});
