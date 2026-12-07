#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { SOURCE_CLASSES } from '../../idle-web/lib/menu/local-menu-session.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const OUT = path.join(ROOT, 'tools/asset-research/output/prisonidle-brand-v1/class-runtime-qa.json');
const baseUrl = (process.env.MENU_QA_BASE_URL ?? 'http://localhost:3000').replace(/\/$/, '');
const sessionKey = 'priston.menu.local-qa.v1.qa';
const bootstrapKey = 'priston.menu.bootstrap.v1';
const order = ['fighter', 'mechanician', 'archer', 'pikeman', 'atalanta', 'knight', 'magician', 'priestess', 'assassin', 'shaman'];
const requestedClass = process.argv.find((value) => value.startsWith('--only-class='))?.split('=')[1];
const classes = order.map((id) => SOURCE_CLASSES.find((entry) => entry.id === id)).filter((entry) => !requestedClass || entry.id === requestedClass);
if (requestedClass && !classes.length) throw new Error(`Unknown class id: ${requestedClass}`);
const headManifest = JSON.parse(await fs.readFile(path.join(ROOT, 'idle-web/generated-assets/game/menu-character-head-variants.json'), 'utf8'));
const modulePath = process.env.MENU_QA_PLAYWRIGHT_MODULE;
const require = createRequire(import.meta.url);
const { chromium } = require(modulePath ?? 'playwright');
if (!process.env.MENU_QA_BROWSER_EXECUTABLE) throw new Error('Set MENU_QA_BROWSER_EXECUTABLE to the installed Chrome/Chromium path.');

const browser = await chromium.launch({
  headless: true,
  executablePath: process.env.MENU_QA_BROWSER_EXECUTABLE,
  args: ['--enable-webgl', '--ignore-gpu-blocklist', '--use-gl=angle', '--use-angle=swiftshader', '--disable-dev-shm-usage']
});
const failures = [];
const results = [];
try {
  for (const [index, definition] of classes.entries()) {
    if (!definition) throw new Error(`Missing source class ${order[index]}`);
    const page = await browser.newPage({ viewport: { width: 800, height: 600 }, deviceScaleFactor: 1, locale: 'en-US' });
    const browserErrors = [];
    const failedAssets = [];
    const httpFailures = [];
    const classRequests = [];
    page.on('pageerror', (error) => browserErrors.push(String(error)));
    page.on('console', (message) => { if (message.type() === 'error') browserErrors.push({ message: message.text(), location: message.location() }); });
    page.on('requestfailed', (request) => {
      if (request.failure()?.errorText !== 'net::ERR_ABORTED') browserErrors.push({ failure: request.failure()?.errorText, url: request.url() });
    });
    page.on('response', (response) => {
      if (response.status() >= 400) httpFailures.push({ url: response.url(), status: response.status() });
      if (!response.url().includes('/api/generated-character/')) return;
      classRequests.push({ url: new URL(response.url()).pathname, status: response.status() });
      if (response.status() >= 400) failedAssets.push({ url: response.url(), status: response.status() });
    });
    await page.addInitScript(({ key }) => localStorage.setItem(key, JSON.stringify({
      kind: 'LOCAL_QA_SESSION', authenticated: false, accountAlias: '', serverId: null, selectedCharacterId: null, characters: []
    })), { key: sessionKey });
    await page.goto(`${baseUrl}/?qa=1`, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForSelector('[data-testid="menu-runtime"][data-qa-mode="true"]');
    await page.locator('[data-menu-focus="opening"]').click();
    await page.waitForFunction(() => document.querySelector('[data-testid="menu-runtime"]')?.dataset.menuState === 'LOGIN');
    await page.locator('[aria-label="Account"]').fill(`Class${definition.id}`);
    await page.locator('[aria-label="Password"]').fill('RuntimeQA');
    await page.locator('.login-box button[aria-label="Login"]').click();
    await page.waitForFunction(() => document.querySelector('[data-testid="menu-runtime"]')?.dataset.menuState === 'SERVER_SELECT');
    await page.locator('.realm-actions button[aria-label="Connect"]').click();
    await page.waitForFunction(() => document.querySelector('[data-testid="menu-runtime"]')?.dataset.menuState === 'CHARACTER_SELECT');
    await page.waitForFunction(() => document.querySelector('[data-testid="menu-character-group"]')?.dataset.characterCount === '0');
    const emptySlotCount = await page.locator('.slot-strip button:disabled').count();
    await page.locator('.character-actions button[aria-label="New character"]').click();
    await page.waitForFunction(() => document.querySelector('[data-testid="menu-runtime"]')?.dataset.menuState === 'RACE_SELECT');
    await page.locator(`.faction-grid button:nth-child(${definition.faction === 'Tempskron' ? 1 : 2})`).click();
    await page.locator('.create-nav button[aria-label="OK"]').click();
    await page.waitForFunction(() => document.querySelector('[data-testid="menu-runtime"]')?.dataset.menuState === 'JOB_SELECT');
    const classButton = page.locator('.job-grid button').filter({ hasText: definition.name });
    await classButton.waitFor({ state: 'visible' });
    await classButton.click();
    await page.waitForFunction((id) => document.querySelector('.menu-character-preview')?.dataset.classId === id, definition.id);
    const preview = page.locator('.menu-character-preview .model-canvas');
    await page.waitForFunction(() => {
      const host = document.querySelector('.menu-character-preview .model-canvas');
      try { return Boolean(host?.dataset.combinedBounds && JSON.parse(host.dataset.combinedRuntime ?? 'null')?.finite); }
      catch { return false; }
    }, undefined, { timeout: 60000 });
    const previewState = await preview.evaluate((host) => ({
      classId: host.parentElement?.dataset.classId,
      headIndex: Number(host.parentElement?.dataset.headIndex ?? -1),
      transparent: getComputedStyle(host.querySelector('canvas')).backgroundColor === 'rgba(0, 0, 0, 0)',
      runtime: JSON.parse(host.dataset.combinedRuntime ?? 'null'),
      canvasCount: host.querySelectorAll('canvas').length
    }));
    if (previewState.classId !== definition.id || previewState.canvasCount !== 1 || !previewState.runtime?.finite) throw new Error(`${definition.id}: combined preview did not reach a finite render`);

    if (index === 0) {
      await page.locator('.create-nav button[aria-label="Back"]').click();
      await page.waitForFunction(() => document.querySelector('[data-testid="menu-runtime"]')?.dataset.menuState === 'RACE_SELECT');
      const factionKept = await page.locator('.faction-grid button[data-faction-selected="true"]').innerText();
      await page.locator('.create-nav button[aria-label="OK"]').click();
      await page.waitForFunction(() => document.querySelector('[data-testid="menu-runtime"]')?.dataset.menuState === 'JOB_SELECT');
      const selectedClassKept = await page.locator('.job-grid button[data-class-selected="true"] .class-name').innerText();
      if (!factionKept.toUpperCase().includes(definition.faction.toUpperCase()) || selectedClassKept !== definition.name) throw new Error('Creation back/forward selection was not preserved');
    }

    await page.locator('.create-nav button[aria-label="OK"]').click();
    await page.waitForFunction(() => document.querySelector('[data-testid="menu-runtime"]')?.dataset.menuState === 'FACE_SELECT');
    await page.waitForFunction((id) => document.querySelector('.menu-character-preview')?.dataset.classId === id, definition.id);
    const expectedFaces = headManifest.classes[definition.id]?.faces?.length ?? 0;
    const actualFaces = await page.locator('.face-options button').count();
    const baseHeadOnlyNote = await page.locator('.face-note').count();
    if (actualFaces !== expectedFaces || (expectedFaces === 0 ? baseHeadOnlyNote !== 1 : baseHeadOnlyNote !== 0)) throw new Error(`${definition.id}: source face controls mismatch (${actualFaces}/${expectedFaces})`);
    if (expectedFaces > 0) {
      for (let faceIndex = 0; faceIndex < expectedFaces; faceIndex++) {
        await page.locator('.face-options button').nth(faceIndex).click();
        const headIndex = Number(await page.locator('.menu-character-preview').getAttribute('data-head-index'));
        if (headIndex !== faceIndex) throw new Error(`${definition.id}: face ${faceIndex + 1} did not select its preview head`);
      }
    }
    const chosenFace = expectedFaces ? expectedFaces - 1 : 0;
    await page.locator('[aria-label="Character name"]').fill(`QA${definition.id.replace(/[^a-z0-9]/gi, '')}`);
    await page.locator('.create-nav button[aria-label="OK"]').click();
    await page.waitForFunction(() => document.querySelector('[data-testid="menu-runtime"]')?.dataset.menuState === 'CREATE_CONFIRM');
    if (index === 0) {
      await page.locator('[role="dialog"] button[aria-label="Cancel"]').click();
      await page.waitForFunction(() => document.querySelector('[data-testid="menu-runtime"]')?.dataset.menuState === 'FACE_SELECT');
      if (await page.locator('[aria-label="Character name"]').inputValue() !== `QA${definition.id}`) throw new Error('Create cancel lost the entered name');
      await page.locator('.create-nav button[aria-label="OK"]').click();
      await page.waitForFunction(() => document.querySelector('[data-testid="menu-runtime"]')?.dataset.menuState === 'CREATE_CONFIRM');
    }
    await page.locator('[role="dialog"] button[aria-label="Confirm"]').click();
    await page.waitForFunction(() => document.querySelector('[data-testid="menu-runtime"]')?.dataset.menuState === 'CHARACTER_SELECT');
    await page.waitForFunction(() => {
      const group = document.querySelector('[data-testid="menu-character-group"]');
      return group?.dataset.loadedCharacters === '1' && group?.dataset.characterRootCount === '1';
    }, undefined, { timeout: 60000 });
    const selectedCharacter = await page.evaluate((key) => {
      const selectedId = document.querySelector('[data-testid="menu-character-group"]')?.getAttribute('data-selected-id');
      const session = JSON.parse(localStorage.getItem(key) ?? 'null');
      return session?.characters?.find((entry) => entry.id === selectedId) ?? null;
    }, sessionKey);
    await page.evaluate(() => {
      const original = window.setTimeout.bind(window);
      window.setTimeout = (callback, delay, ...args) => original(callback, delay === 1000 ? 30000 : delay, ...args);
    });
    await page.locator('.character-actions button[aria-label="Select"]').click();
    await page.waitForFunction(() => document.querySelector('[data-testid="menu-runtime"]')?.dataset.menuState === 'LOADING');
    await page.waitForFunction(({ key, id }) => {
      const bootstrap = JSON.parse(sessionStorage.getItem(key) ?? 'null');
      return bootstrap?.classId === id && bootstrap?.characterId;
    }, { key: bootstrapKey, id: definition.id });
    const bootstrap = await page.evaluate((key) => JSON.parse(sessionStorage.getItem(key) ?? 'null'), bootstrapKey);
    const telemetry = await page.evaluate(() => window.__MENU_TELEMETRY__ ?? null);
    const classAssetRequests = classRequests.filter((entry) => entry.url.includes(`/api/generated-character/${definition.id}/`) || entry.url.includes(`/api/generated-character/recovery/${definition.id}/`));
    const result = {
      classId: definition.id,
      faction: definition.faction,
      emptySlotsVisible: emptySlotCount,
      preview: previewState,
      faceOptionsExpected: expectedFaces,
      faceOptionsShown: actualFaces,
      baseHeadOnlyNote: baseHeadOnlyNote === 1,
      chosenFaceIndex: chosenFace,
      createdAndSelected: selectedCharacter?.classId === definition.id && selectedCharacter?.id === bootstrap.characterId,
      bootstrap,
      classAssetRequests,
      browserErrors,
      failedAssets,
      httpFailures,
      telemetry,
      pass: emptySlotCount === 5 && selectedCharacter?.classId === definition.id && selectedCharacter?.id === bootstrap.characterId && bootstrap.classId === definition.id && previewState.transparent && classAssetRequests.length > 0 && browserErrors.length === 0 && failedAssets.length === 0 && telemetry?.events?.wrongBootstrapClassEvents === 0
    };
    results.push(result);
    console.log(`${definition.id}: ${result.pass ? 'PASS' : 'FAIL'}; faces=${actualFaces}; preview=${previewState.runtime?.finite}; bootstrap=${bootstrap.classId}`);
    await page.close();
  }
} catch (error) {
  failures.push(String(error?.stack ?? error));
  console.error(error);
} finally {
  await browser.close();
}

const report = {
  schemaVersion: 1,
  generatedAt: new Date().toISOString(),
  environment: { baseUrl: `${baseUrl}/?qa=1`, browser: 'installed Chrome', viewport: '800x600', session: 'empty local QA fixture per class' },
  results,
  failures,
  summary: { classes: results.length, expectedClasses: classes.length, passed: results.filter((entry) => entry.pass).length, allPass: results.length === classes.length && results.every((entry) => entry.pass) && failures.length === 0 }
};
await fs.mkdir(path.dirname(OUT), { recursive: true });
await fs.writeFile(OUT, `${JSON.stringify(report, null, 2)}\n`);
console.log(`Class runtime report: ${OUT}`);
if (!report.summary.allPass) process.exitCode = 1;
