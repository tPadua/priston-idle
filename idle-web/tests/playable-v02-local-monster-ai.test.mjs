import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {registerHooks} from 'node:module';
import ts from 'typescript';

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith('.') && context.parentURL?.startsWith('file:') && !path.extname(specifier)) {
      try {return nextResolve(`${specifier}.ts`, context);} catch {}
    }
    return nextResolve(specifier);
  },
  load(url, context, nextLoad) {
    if (url.endsWith('.ts')) {
      const source = fs.readFileSync(fileURLToPath(url), 'utf8');
      const output = ts.transpileModule(source, {compilerOptions: {module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022}}).outputText;
      return {format: 'module', source: output, shortCircuit: true};
    }
    return nextLoad(url, context);
  },
});

const {getV02LocalMonsterAiState} = await import('../lib/playable-v01/playable-v02-local-monster-ai.ts');

test('V02 local Monster state reducer models acquisition, chase, attack, damage and respawn', () => {
  const common = {alive: true, respawning: false, distance: 300, aggroRadius: 640, attackRange: 72, nowMs: 1000};
  assert.equal(getV02LocalMonsterAiState({...common, distance: 700}), 'IDLE');
  assert.equal(getV02LocalMonsterAiState(common), 'AGGRO');
  assert.equal(getV02LocalMonsterAiState({...common, previousState: 'AGGRO'}), 'CHASE');
  assert.equal(getV02LocalMonsterAiState({...common, distance: 70, previousState: 'CHASE'}), 'ATTACK');
  assert.equal(getV02LocalMonsterAiState({...common, distance: 70, previousState: 'ATTACK', damageUntilMs: 1200}), 'ATTACK');
  assert.equal(getV02LocalMonsterAiState({...common, distance: 70, previousState: 'DAMAGE', damageUntilMs: 1200}), 'DAMAGE');
  assert.equal(getV02LocalMonsterAiState({...common, distance: 70, nowMs: 1200, previousState: 'DAMAGE', damageUntilMs: 1200}), 'ATTACK');
  assert.equal(getV02LocalMonsterAiState({...common, alive: false, deathPresentationRetained: true}), 'DEAD');
  assert.equal(getV02LocalMonsterAiState({...common, alive: false}), 'REMOVE');
  assert.equal(getV02LocalMonsterAiState({...common, alive: false, respawning: true}), 'RESPAWN');
  assert.equal(getV02LocalMonsterAiState({...common, alive: true, loading: true}), 'IDLE');
});

test('V02 local Monster state reducer rejects invalid distances and time', () => {
  assert.throws(() => getV02LocalMonsterAiState({alive: true, respawning: false, distance: -1, aggroRadius: 10, attackRange: 1, nowMs: 0}), /finite non-negative/);
  assert.throws(() => getV02LocalMonsterAiState({alive: true, respawning: false, distance: 1, aggroRadius: 10, attackRange: 1, nowMs: Number.NaN}), /finite non-negative/);
});
