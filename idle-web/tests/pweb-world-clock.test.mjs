import test from 'node:test';
import assert from 'node:assert/strict';
import {advancePWebWorldMinute,isPWebNightMinute,normalizePWebWorldMinute,PWEB_DAY_START_HOUR,PWEB_NIGHT_START_HOUR} from '../lib/gameplay/pweb-world-clock.mjs';

test('relógio PWeb avança um minuto por segundo, envolve meia-noite e valida entradas',()=>{
  assert.equal(advancePWebWorldMinute(1379,999),1379);
  assert.equal(advancePWebWorldMinute(1379,1000),1380);
  assert.equal(advancePWebWorldMinute(1439,1000),0);
  assert.equal(normalizePWebWorldMinute(-1),1439);
  assert.throws(()=>normalizePWebWorldMinute(Number.NaN),/finite/);
  assert.throws(()=>advancePWebWorldMinute(0,-1),/non-negative/);
});

test('janela PWeb de dia é [04:00,23:00) e Navisko fica restrita ao restante',()=>{
  assert.equal(PWEB_DAY_START_HOUR,4);assert.equal(PWEB_NIGHT_START_HOUR,23);
  assert.equal(isPWebNightMinute(239),true);assert.equal(isPWebNightMinute(240),false);
  assert.equal(isPWebNightMinute(1379),false);assert.equal(isPWebNightMinute(1380),true);
  assert.equal(isPWebNightMinute(0),true);assert.equal(isPWebNightMinute(1440),true);
});
