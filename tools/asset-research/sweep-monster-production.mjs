import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {performance} from 'node:perf_hooks';
import {convertMonster} from './convert-first-asset.mjs';
import {processMapMonster} from './build-map-monster-assets.mjs';
import {globalAssetIsValid} from './global-monster-cache.mjs';

const here = path.dirname(fileURLToPath(import.meta.url)), root = path.resolve(here, '../..');
const generated = path.join(root, 'idle-web/generated-assets'), globalDir = path.join(generated, 'game/monsters');
const inventory = JSON.parse(fs.readFileSync(path.join(here, 'output/monster-inventory.json'), 'utf8'));
const audit = JSON.parse(fs.readFileSync(path.join(here, 'output/monster-batch-audit.json'), 'utf8'));
const inventoryById = new Map(inventory.candidates.map(candidate => [candidate.candidateId, candidate]));
const auditById = new Map(audit.results.map(result => [result.id, result]));
const indexPath = path.join(generated, 'game/monster-production-index.json'), reportPath = path.join(here, 'output/monster-production-sweep.json');
const readJson = file => fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : null;
function percentile(values, p) { if (!values.length) return 0; const sorted = [...values].sort((a, b) => a - b), position = (sorted.length - 1) * p, lower = Math.floor(position), upper = Math.ceil(position); return sorted[lower] + (sorted[upper] - sorted[lower]) * (position - lower); }
function capabilityStats(results) { const stats = {}; for (const capability of ['ANIMATED_WITH_MOTIONS', 'ANIMATED_NO_INX', 'STATIC']) stats[capability] = {attempted: 0, built: 0, failed: 0, blocked: 0}; for (const result of results) { const stat = stats[result.capability]; if (!stat) continue; if (result.attempted) stat.attempted++; if (result.status === 'BUILT') stat.built++; if (result.status === 'FAILED') stat.failed++; if (result.status === 'BLOCKED_SOURCE_ASSET') stat.blocked++; } return stats; }
function failureGroups(results) { const groups = new Map(); for (const result of results.filter(item => item.status === 'FAILED')) { const key = `${result.stage}|${result.code}|${result.message}`; const group = groups.get(key) ?? {stage: result.stage, code: result.code, message: result.message, count: 0, candidateIds: []}; group.count++; group.candidateIds.push(result.candidateId); groups.set(key, group); } return [...groups.values()]; }

function makeEntry(candidateId, status, runtimeMode, valid, source, mapsUsing = [], extra = {}) { return {candidateId, auditStatus: auditById.get(candidateId)?.status ?? null, runtimeMode: runtimeMode ?? null, assetRoot: `monsters/${candidateId}`, valid, status, source, mapsUsing: [...new Set(mapsUsing)].sort((a, b) => a - b), ...extra}; }

function persistIndex(entries) { const index = {version: 1, root: 'game/monsters', entries: [...entries.values()].sort((a, b) => a.candidateId.localeCompare(b.candidateId))}; fs.writeFileSync(indexPath, JSON.stringify(index, null, 2) + '\n'); return index; }
function buildReport(results, status, startedAt, attemptedIds) {
  const attempted = new Set(attemptedIds), current = results.filter(item => attempted.has(item.candidateId)), durations = current.filter(item => item.attempted).map(item => item.durationMs), built = current.filter(item => item.status === 'BUILT'), failed = current.filter(item => item.status === 'FAILED'), blocked = current.filter(item => item.status === 'BLOCKED_SOURCE_ASSET');
  const before = audit.results.filter(item => item.status === 'PASS').length - attemptedIds.length;
  const validAfter = new Set(results.filter(item => item.status === 'BUILT' || item.status === 'REUSED_GLOBAL').map(item => item.candidateId));
  const existingValid = (readJson(indexPath)?.entries ?? []).filter(item => item.valid).length;
  return {phase: '7.5', status, startedAt, updatedAt: new Date().toISOString(), strictPassTotal: audit.results.filter(item => item.status === 'PASS').length, alreadyReadyBefore: 64, workItems: attemptedIds.length, attemptedThisRun: attemptedIds.length, builtThisRun: built.length, failedThisRun: failed.length, blockedThisRun: blocked.length, productionReadyAfter: existingValid, failureGroups: failureGroups(results), capabilityStats: capabilityStats(results), performance: {totalDurationMs: Math.round(performance.now() - startedAt), averageMs: durations.length ? durations.reduce((a, b) => a + b, 0) / durations.length : 0, medianMs: percentile(durations, .5), p95Ms: percentile(durations, .95)}, results};
}

export function selectSweepWorkItems({index = readJson(indexPath), previous = readJson(reportPath), retryFailed = false} = {}) {
  const valid = new Set((index?.entries ?? []).filter(entry => entry.valid === true).map(entry => entry.candidateId));
  const previousFailures = new Set((previous?.results ?? []).filter(result => result.status === 'FAILED').map(result => result.candidateId));
  return audit.results.filter(result => result.status === 'PASS').filter(result => retryFailed ? previousFailures.has(result.id) : !valid.has(result.id)).map(result => ({candidateId: result.id, capability: result.capability, auditStatus: result.status, candidate: inventoryById.get(result.id)}));
}

export async function runSweep({retryFailed = false} = {}) {
  fs.mkdirSync(globalDir, {recursive: true});
  const indexData = readJson(indexPath) ?? {version: 1, root: 'game/monsters', entries: []}, entries = new Map(indexData.entries.map(entry => [entry.candidateId, entry]));
  for (const result of audit.results.filter(item => item.status === 'SOURCE_ASSET_TEXTURE_ISSUE')) if (!entries.has(result.id)) entries.set(result.id, makeEntry(result.id, 'BLOCKED_SOURCE_ASSET', null, false, {sourceModel: inventoryById.get(result.id)?.smd?.[0] ?? null}, [], {sourceAssetIssue: result.sourceAssetIssue ?? null}));
  persistIndex(entries);
  const previous = readJson(reportPath), work = selectSweepWorkItems({index: {entries: [...entries.values()]}, previous, retryFailed}), startedAt = performance.now(), startedIso = new Date().toISOString();
  const results = retryFailed ? (previous?.results ?? []).filter(result => !work.some(item => item.candidateId === result.candidateId)) : [];
  for (let i = 0; i < work.length; i++) {
    const item = work[i], candidate = item.candidate, begin = performance.now(); let result;
    try {
      const entry = {monsterName: candidate.stem, monsterId: candidate.candidateId}, mapping = {status: 'RESOLVED', candidate, auditStatus: 'PASS'};
      const originalLog = console.log; console.log = () => {};
      try { result = processMapMonster(entry, mapping, globalDir, convertMonster, globalDir); } finally { console.log = originalLog; }
      const durationMs = performance.now() - begin, status = result.buildStatus === 'SKIPPED' ? 'REUSED_GLOBAL' : result.buildStatus;
      result = {candidateId: item.candidateId, sourceDir: candidate.sourceDir, capability: item.capability, status, attempted: true, durationMs: Math.round(durationMs * 100) / 100, runtimeMode: result.runtimeMode ?? null, stage: result.stage ?? null, code: result.code ?? null, message: result.message ?? null, stackLocation: result.stackLocation ?? result.stage ?? null, asset: result.output ?? null};
    } catch (error) { result = {candidateId: item.candidateId, sourceDir: candidate.sourceDir, capability: item.capability, status: 'FAILED', attempted: true, durationMs: Math.round((performance.now() - begin) * 100) / 100, runtimeMode: null, stage: error.stage ?? 'SWEEP', code: error.code ?? error.name, message: error.message, stackLocation: error.stack?.split('\n')[1]?.trim() ?? null, asset: null}; }
    results.push(result);
    if (result.status === 'BUILT' || result.status === 'REUSED_GLOBAL') { const record = readJson(path.join(globalDir, item.candidateId, 'asset.json')); entries.set(item.candidateId, makeEntry(item.candidateId, result.status, result.runtimeMode ?? record?.runtimeMode, globalAssetIsValid(path.join(globalDir, item.candidateId), item.candidateId, record?.sourceHash ?? null), {sourceHash: record?.sourceHash ?? null, sourceModel: candidate.smd[0]}, entries.get(item.candidateId)?.mapsUsing ?? [])); }
    else entries.set(item.candidateId, makeEntry(item.candidateId, result.status, null, false, {sourceModel: candidate.smd[0]}, entries.get(item.candidateId)?.mapsUsing ?? [], {stage: result.stage, code: result.code, message: result.message}));
    persistIndex(entries); fs.writeFileSync(reportPath, JSON.stringify(buildReport(results, 'RUNNING', startedAt, work.map(item => item.candidateId)), null, 2) + '\n'); console.log(`[${i + 1}/${work.length}] ${item.candidateId} ${result.status} ${result.durationMs}ms`);
  }
  const final = buildReport(results, 'COMPLETE', startedAt, work.map(item => item.candidateId)); fs.writeFileSync(reportPath, JSON.stringify(final, null, 2) + '\n'); return final;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) runSweep({retryFailed: process.argv.includes('--retry-failed')}).then(report => console.log(JSON.stringify({status: report.status, attempted: report.attemptedThisRun, built: report.builtThisRun, failed: report.failedThisRun, blocked: report.blockedThisRun}, null, 2))).catch(error => { console.error(error); process.exitCode = 1; });
