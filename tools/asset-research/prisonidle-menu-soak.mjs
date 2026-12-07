#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const OUT = path.join(ROOT, 'tools/asset-research/output/prisonidle-brand-v1/menu-soak.json');
const modulePath = process.env.MENU_QA_PLAYWRIGHT_MODULE;
const require = createRequire(import.meta.url);
const { chromium } = require(modulePath ?? 'playwright');
const executablePath = process.env.MENU_QA_BROWSER_EXECUTABLE;
if (!executablePath) throw new Error('Set MENU_QA_BROWSER_EXECUTABLE to the installed Chrome/Chromium path.');
const sessionKey = 'priston.menu.local-qa.v1.qa';
const bootstrapKey = 'priston.menu.bootstrap.v1';
const characters = [
  { id: 'matrix-fighter', name: 'MatrixFighter', classId: 'fighter', level: 25, head: 0, body: 0 },
  { id: 'matrix-archer', name: 'MatrixArcher', classId: 'archer', level: 25, head: 1, body: 0 },
  { id: 'matrix-knight', name: 'MatrixKnight', classId: 'knight', level: 25, head: 2, body: 0 },
  { id: 'matrix-magician', name: 'MatrixMage', classId: 'magician', level: 25, head: 0, body: 0 }
];
const diagnostics = ['consoleErrors', 'uncaughtExceptions', 'unhandledRejections', 'transitionRaceEvents', 'duplicateCharacterRoots', 'duplicateSceneRoots', 'duplicateAudioEvents', 'staleSelectionEvents', 'stalePreviewEvents', 'wrongBootstrapClassEvents', 'brokenHitboxEvents', 'blankScreenEvents'];
const resourcesToCheck = ['webglContexts', 'canvases', 'activeRafLoops', 'activeAudioNodes', 'characterRoots', 'sceneRoots', 'eventListeners', 'runtimeAssetFailures'];
const durationArg = process.argv.find((value) => value.startsWith('--duration-ms='));
const requestedDuration = durationArg ? Number(durationArg.split('=')[1]) : 600000;
const durationMs = Math.max(600000, Number.isFinite(requestedDuration) ? requestedDuration : 600000);
const browser = await chromium.launch({ headless: true, executablePath, args: ['--enable-webgl', '--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=swiftshader', '--disable-dev-shm-usage'] });
const context = await browser.newContext({ viewport: { width: 800, height: 600 }, deviceScaleFactor: 1, locale: 'en-US', timezoneId: 'America/Sao_Paulo' });
const page = await context.newPage();
const baseUrl = (process.env.MENU_QA_BASE_URL ?? 'http://localhost:3000').replace(/\/$/, '');
const browserErrors = [];
const failedAssets = [];
const cycles = [];
const totals = Object.fromEntries([...diagnostics, 'assetFailureEvents', 'layoutErrors', 'brokenHitboxEvents', 'blankScreenEvents', 'wrongBootstrapEvents', 'resourceLeakEvents'].map((name) => [name, 0]));
const resourceSamples = [];
let cycleNumber = 0;
let fatalError = null;

page.on('pageerror', (error) => { browserErrors.push({ type: 'pageerror', message: String(error) }); totals.uncaughtExceptions++; });
page.on('console', (message) => {
  if (message.type() !== 'error') return;
  const location = message.location();
  if (/favicon\.ico$/i.test(location.url ?? '') || /favicon\.ico/i.test(message.text())) return;
  browserErrors.push({ type: 'console', message: message.text(), location }); totals.consoleErrors++;
});
page.on('requestfailed', (request) => {
  const failure = request.failure()?.errorText ?? 'unknown';
  if (failure !== 'net::ERR_ABORTED') browserErrors.push({ type: 'requestfailed', url: request.url(), failure });
});
page.on('response', (response) => {
  if (response.status() >= 400 && /menu-assets|menu-scenes|generated-character|brand\/prisonidle/.test(response.url())) {
    failedAssets.push({ url: response.url(), status: response.status() });
  }
});

async function visitOpening(first = false) {
  if (first) await page.goto(`${baseUrl}/?qa=1`, { waitUntil: 'domcontentloaded', timeout: 60000 });
  else await page.reload({ waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.addStyleTag({ content: '[data-testid="menu-qa-panel"]{display:none!important}' });
  await page.waitForSelector('[data-testid="menu-runtime"][data-qa-mode="true"]', { timeout: 30000 });
  await page.waitForFunction(() => Boolean(document.querySelector('.menu-logical')));
}

async function state() { return page.locator('[data-testid="menu-runtime"]').getAttribute('data-menu-state'); }
async function waitState(expected) {
  await page.waitForFunction((value) => document.querySelector('[data-testid="menu-runtime"]')?.getAttribute('data-menu-state') === value, expected, { timeout: 20000 });
}
async function hit(selector, expectedState = null) {
  const target = page.locator(selector).first();
  await target.waitFor({ state: 'visible', timeout: 15000 });
  const box = await target.boundingBox();
  if (!box) throw new Error(`No bounds: ${selector}`);
  const point = { x: Math.round(box.x + box.width / 2), y: Math.round(box.y + box.height / 2) };
  const top = await page.evaluate(({ x, y, selector }) => {
    const element = document.querySelector(selector);
    const hit = document.elementFromPoint(x, y);
    return Boolean(element && hit && (element === hit || element.contains(hit)));
  }, { ...point, selector });
  if (!top) totals.brokenHitboxEvents++;
  await page.mouse.click(point.x, point.y);
  if (expectedState) await waitState(expectedState);
  else await page.waitForTimeout(100);
  if (!(await page.locator('.menu-logical').isVisible())) totals.blankScreenEvents++;
  return { selector, hitbox: top, state: await state() };
}

async function inspectLayout() {
  const result = await page.evaluate(() => {
    const root = document.querySelector('.menu-logical');
    if (!root) return { errors: 1, textOverflow: 1, documentOverflow: true };
    const rootRect = root.getBoundingClientRect();
    let errors = 0;
    const all = [...document.querySelectorAll('.menu-logical button:not(:disabled),.menu-logical input,.menu-logical [role="dialog"]')].filter((element) => {
      const style = getComputedStyle(element); return style.display !== 'none' && style.visibility !== 'hidden' && Number(style.opacity) !== 0;
    });
    for (const element of all) {
      const r = element.getBoundingClientRect();
      if (r.left < rootRect.left - 1 || r.top < rootRect.top - 1 || r.right > rootRect.right + 1 || r.bottom > rootRect.bottom + 1) errors++;
    }
    const texts = [...document.querySelectorAll('.menu-logical button,.menu-logical label,.menu-logical span,.menu-logical strong,.menu-logical p,.menu-logical h2')].filter((element) => {
      const style = getComputedStyle(element); return style.display !== 'none' && style.visibility !== 'hidden' && Number(style.opacity) !== 0;
    });
    let textOverflow = 0;
    for (const element of texts) if (element.scrollWidth > element.clientWidth + 1 || element.scrollHeight > element.clientHeight + 1) textOverflow++;
    const documentOverflow = document.documentElement.scrollWidth > innerWidth + 1 || document.documentElement.scrollHeight > innerHeight + 1;
    return { errors, textOverflow, documentOverflow };
  });
  const count = result.errors + result.textOverflow + Number(result.documentOverflow);
  totals.layoutErrors += count;
  return result;
}

async function captureDiagnostics() {
  await page.waitForTimeout(350);
  const data = await page.evaluate(() => window.__MENU_TELEMETRY__ ?? null);
  if (!data) { totals.blankScreenEvents++; return { events: {}, resources: {} }; }
  for (const name of diagnostics) totals[name] += Number(data.events?.[name] ?? 0);
  totals.wrongBootstrapEvents += Number(data.events?.wrongBootstrapClassEvents ?? 0);
  const snapshot = Object.fromEntries(resourcesToCheck.map((name) => [name, Number(data.resources?.[name] ?? 0)]));
  resourceSamples.push(snapshot);
  totals.assetFailureEvents += snapshot.runtimeAssetFailures;
  return { events: data.events, resources: snapshot, state: data.state };
}

async function runCycle() {
  cycleNumber++;
  const actions = [];
  await hit('[data-menu-focus="opening"]', 'LOGIN'); actions.push('opening');
  await page.locator('[aria-label="Account"]').fill('SoakAccount');
  await page.locator('[aria-label="Password"]').fill('SoakPassword');
  await hit('.login-box button[aria-label="Login"]', 'SERVER_SELECT'); actions.push('login');
  await hit('.realm-list .realm-row:nth-child(2)', null); actions.push('realm');
  await hit('.realm-actions button[aria-label="Connect"]', 'CHARACTER_SELECT'); actions.push('connect');
  await page.waitForFunction(() => document.querySelector('[data-testid="menu-character-group"]')?.dataset.loadedCharacters === '4', undefined, { timeout: 60000 });
  const initialSlotCount = await page.locator('.slot-strip button').count();
  if (initialSlotCount !== 5) throw new Error(`Expected five slots, got ${initialSlotCount}`);
  await hit('.character-actions button[aria-label="New character"]', 'RACE_SELECT'); actions.push('race');
  await hit('.create-nav button[aria-label="OK"]', 'JOB_SELECT'); actions.push('class');
  const chosenClass = await page.locator('.job-grid button[data-class-selected="true"] .class-name').innerText();
  await hit('.create-nav button[aria-label="Back"]', 'RACE_SELECT');
  await hit('.create-nav button[aria-label="OK"]', 'JOB_SELECT');
  if (await page.locator('.job-grid button[data-class-selected="true"] .class-name').innerText() !== chosenClass) throw new Error('Selected class changed after back/forward');
  await hit('.create-nav button[aria-label="OK"]', 'FACE_SELECT'); actions.push('face');
  const faceCount = await page.locator('.face-options button').count();
  if (faceCount) await hit(`.face-options button:nth-child(${faceCount})`, null);
  const characterName = `Soak${String(cycleNumber).padStart(4, '0')}`;
  await page.locator('[aria-label="Character name"]').fill(characterName);
  await hit('.create-nav button[aria-label="OK"]', 'CREATE_CONFIRM');
  await hit('[role="dialog"] button[aria-label="Cancel"]', 'FACE_SELECT'); actions.push('create-cancel');
  if (await page.locator('[aria-label="Character name"]').inputValue() !== characterName) throw new Error('Character name did not survive confirmation cancel');
  await hit('.create-nav button[aria-label="OK"]', 'CREATE_CONFIRM');
  await hit('[role="dialog"] button[aria-label="Confirm"]', 'CHARACTER_SELECT'); actions.push('create');
  await page.waitForFunction(() => document.querySelector('[data-testid="menu-character-group"]')?.dataset.loadedCharacters === '5' && document.querySelector('[data-testid="menu-character-group"]')?.dataset.characterRootCount === '5', undefined, { timeout: 60000 });
  await hit('.character-actions button[aria-label="Delete"]', 'DELETE_CONFIRM');
  await hit('[role="dialog"] button[aria-label="Cancel"]', 'CHARACTER_SELECT'); actions.push('delete-cancel');
  await hit('.character-actions button[aria-label="Delete"]', 'DELETE_CONFIRM');
  await hit('[role="dialog"] button[aria-label="Confirm"]', 'CHARACTER_SELECT'); actions.push('delete-confirm');
  await page.waitForFunction(() => document.querySelector('[data-testid="menu-character-group"]')?.dataset.loadedCharacters === '4', undefined, { timeout: 60000 });
  await page.evaluate(() => {
    const original = window.setTimeout.bind(window);
    window.setTimeout = (callback, delay, ...args) => original(callback, delay === 1000 ? 60000 : delay, ...args);
  });
  await hit('.character-actions button[aria-label="Select"]', 'LOADING'); actions.push('loading/bootstrap');
  const bootstrap = await page.evaluate((keys) => {
    const payload = JSON.parse(sessionStorage.getItem(keys.bootstrap) ?? 'null');
    const session = JSON.parse(localStorage.getItem(keys.session) ?? 'null');
    const selected = session?.characters?.find((entry) => entry.id === session?.selectedCharacterId);
    return { ...payload, selectedClassId: selected?.classId ?? null, selectedCharacterId: selected?.id ?? null };
  }, { bootstrap: bootstrapKey, session: sessionKey });
  if (!bootstrap?.classId || !bootstrap?.characterId) totals.wrongBootstrapEvents++;
  const layout = await inspectLayout();
  const diagnosticsSnapshot = await captureDiagnostics();
  return { cycle: cycleNumber, actions, characterName, createdClass: chosenClass, selectedBootstrap: bootstrap, layout, diagnostics: diagnosticsSnapshot };
}

const startedAt = new Date();
const deadline = Date.now() + durationMs;
try {
  await page.addInitScript(({ key, seeds }) => localStorage.setItem(key, JSON.stringify({
    kind: 'LOCAL_QA_SESSION', authenticated: false, accountAlias: '', serverId: null, selectedCharacterId: seeds[0].id, characters: seeds
  })), { key: sessionKey, seeds: characters });
  await visitOpening(true);
  while (Date.now() < deadline) {
    try {
      const result = await runCycle();
      cycles.push(result);
      const compactCounters = Object.fromEntries([...diagnostics, 'layoutErrors', 'brokenHitboxEvents', 'wrongBootstrapEvents'].map((name) => [name, totals[name]]));
      console.log(`soak cycle ${cycleNumber}; ${JSON.stringify(compactCounters)}`);
      await visitOpening(false);
    } catch (error) {
      fatalError = String(error?.stack ?? error);
      console.error(`cycle ${cycleNumber} recovery: ${fatalError}`);
      try { await visitOpening(false); } catch (recoveryError) { fatalError += `\nRecovery failed: ${String(recoveryError)}`; break; }
    }
  }
} finally {
  await browser.close();
}

const elapsedMs = Date.now() - startedAt.getTime();
const trackedResources = ['webglContexts', 'canvases', 'activeRafLoops', 'activeAudioNodes', 'characterRoots', 'sceneRoots', 'eventListeners'];
const resourceBaseline = resourceSamples[0] ?? Object.fromEntries(resourcesToCheck.map((name) => [name, 0]));
const leakSamples = resourceSamples.slice(1).filter((sample) => trackedResources.some((key) => Number(sample[key] ?? 0) > Number(resourceBaseline[key] ?? 0)));
totals.resourceLeakEvents += leakSamples.length;
const uniqueResources = [...new Map(resourceSamples.map((sample) => [JSON.stringify(sample), sample])).values()];
const resourceCountersStable = uniqueResources.length <= 1;
const unexpectedErrorCount = browserErrors.length + failedAssets.length;
const report = {
  schemaVersion: 1,
  generatedAt: new Date().toISOString(),
  environment: { baseUrl: `${baseUrl}/?qa=1`, browser: 'installed Chrome', viewport: '800x600', session: 'four source-backed QA fixture characters' },
  requestedDurationMs: durationMs,
  elapsedMs,
  startedAt: startedAt.toISOString(),
  endedAt: new Date().toISOString(),
  resourceContract: {
    samplePoint: 'selected-character loading/bootstrap after each full interaction cycle',
    baseline: resourceBaseline,
    stabilityRule: 'all fixed-point snapshots must match; a resource count above the first snapshot is recorded as drift',
    activeAudioNodes: 'transient one-shot menu sounds can still be playing at the fixed sample point; stable counts are not treated as accumulated leaks'
  },
  cycles,
  diagnosticTotals: totals,
  uniqueResourceSnapshots: uniqueResources,
  resourceSamples,
  browserErrors,
  failedAssets,
  fatalError,
  summary: {
    minimumTenMinutes: elapsedMs >= 600000,
    cycles: cycles.length,
    unexpectedErrors: unexpectedErrorCount,
    allCountersZero: Object.values(totals).every((value) => value === 0),
    resourceCountersStable: resourceCountersStable && totals.resourceLeakEvents === 0,
    pass: elapsedMs >= 600000 && cycles.length > 0 && unexpectedErrorCount === 0 && Object.values(totals).every((value) => value === 0) && !fatalError
  }
};
await fs.mkdir(path.dirname(OUT), { recursive: true });
await fs.writeFile(OUT, `${JSON.stringify(report, null, 2)}\n`);
console.log(`Soak report: ${OUT}`);
console.log(`Summary: ${JSON.stringify(report.summary)}`);
if (!report.summary.pass) process.exitCode = 1;
