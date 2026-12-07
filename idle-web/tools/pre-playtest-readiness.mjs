import {spawnSync} from 'node:child_process';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const testFiles=[
  'tests/locomotion-source-parity-v2.test.mjs',
  'tests/movement-intent-owner.test.mjs',
  'tests/monster-runtime-contract.test.mjs',
  'tests/manual-playtest-v2-integration.test.mjs',
  'tests/manual-playtest-v3-integration.test.mjs',
  'tests/combat-xp.test.mjs',
  'tests/currency-pipeline.test.mjs',
  'tests/auto-hunt-v1.test.mjs',
  'tests/runtime-event-trace.test.mjs',
  'tests/manual-playtest-v5-sequence.test.mjs'
];

function run(label,command,args){
  process.stdout.write(`\n[PRE-PLAYTEST] ${label}\n`);
  const result=spawnSync(command,args,{cwd:root,encoding:'utf8',windowsHide:true});
  if(result.stdout)process.stdout.write(result.stdout);
  if(result.stderr)process.stderr.write(result.stderr);
  if(result.error){process.stderr.write(`${result.error.message}\n`);return false;}
  return result.status===0;
}

const testsPass=run('CPU production-contract tests (no browser/gameplay automation)',process.execPath,['--test',...testFiles]);
const typescriptPass=run('TypeScript',process.execPath,[path.join(root,'node_modules/typescript/bin/tsc'),'--noEmit']);
const pass=testsPass&&typescriptPass;
process.stdout.write(`\nPRE-PLAYTEST READINESS: ${pass?'PASS':'FAIL'}\n`);
process.stdout.write(`Focused tests: ${testsPass?'PASS':'FAIL'}\nTypeScript: ${typescriptPass?'PASS':'FAIL'}\n`);
process.exitCode=pass?0:1;
