// Teste de navegador (Playwright + Chromium) do fluxo principal: conta nova, personagem nível 1, entrar no mundo,
// conferir o campo inicial. Morte e respawn ficam atrás de PRISONIDLE_E2E_DEATH=1 (demora, depende de monstros).
// Precisa do servidor no ar (PRISONIDLE_E2E_URL, padrão http://127.0.0.1:3000) e de um navegador compatível.
// Defina PRISONIDLE_E2E_BROWSER_CHANNEL=msedge para usar o Edge instalado sem baixar Chromium.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';

const BASE = process.env.PRISONIDLE_E2E_URL ?? 'http://127.0.0.1:3000';
const BROWSER_CHANNEL = process.env.PRISONIDLE_E2E_BROWSER_CHANNEL;
const stamp = Date.now().toString(36).slice(-6);
const username = `pw_${stamp}`;
const password = 'pwtest123';

let chromium = null;
let serverUp = false;
try { ({chromium} = await import('playwright')); } catch { chromium = null; }
try { serverUp = (await fetch(BASE, {signal: AbortSignal.timeout(3000)})).ok; } catch { serverUp = false; }
const runnable = chromium && serverUp;
const maybe = runnable ? test : test.skip;
const launchBrowser = () => chromium.launch({headless: true, ...(BROWSER_CHANNEL ? {channel: BROWSER_CHANNEL} : {})});

// Repete em falha de conexão (suíte inteira em paralelo pode derrubar um socket antes da resposta).
async function api(body) {
  for (let attempt = 1; ; attempt++) {
    try {
      const response = await fetch(`${BASE}/api/local-account`, {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(body)});
      return await response.json();
    } catch (error) {
      if (attempt >= 4) throw error;
      await new Promise(resolve => setTimeout(resolve, 300 * attempt));
    }
  }
}

maybe('completa a chegada e a tela do tutorial sem exigir poções antes de caçar', async () => {
  const reg = await api({action: 'register', username, password});
  assert.equal(reg.ok, true, reg.error);
  const created = await api({action: 'createCharacter', username, password, name: `Pw${stamp}`, tribe: 'tempskron', classId: 'archer', face: 1});
  assert.equal(created.ok, true, created.error);

  const browser = await launchBrowser();
  try {
    const page = await browser.newPage({viewport: {width: 1280, height: 800}});
    await page.goto(`${BASE}/playable-v02`, {waitUntil: 'domcontentloaded'});
    // sob carga a hidratação pode apagar os campos preenchidos antes dela: repete o login até o salão aparecer
    const enterButton = page.getByRole('button', {name: 'Entrar no mundo'});
    for (let attempt = 1; ; attempt++) {
      await page.getByLabel('Usuário').fill(username);
      await page.locator('input[type=password]').fill(password);
      await page.locator('button[type=submit]').click();
      // 60 s no total: com a suíte inteira em paralelo o salão de personagens demora mais para montar a cena 3D
      if (await enterButton.waitFor({timeout: 20000}).then(() => true, () => false)) break;
      if (attempt >= 3) await enterButton.waitFor({timeout: 5000});
    }
    await page.getByRole('button', {name: 'Entrar no mundo'}).click();
    await page.waitForFunction(
      () => [...document.querySelectorAll('canvas')].some(canvas => canvas.dataset.worldStage === 'ricarten')
        && !document.querySelector('[data-load-state]'),
      null,
      {timeout: 90000},
    );
    const hud = await page.locator('body').innerText();
    assert.match(hud, /Lv 1|Lv 1 /);
    assert.match(hud, /Bem-vindo, aventureiro/);
    assert.match(hud, /Fale com Skadi em Ricarten/);
    assert.match(hud, /HP \d+ \/ \d+|HP \d+/);
    await page.screenshot({path: path.resolve(import.meta.dirname, '../tools/asset-research/output/playwright-world.png')});

    // A primeira missão só pede falar com Skadi; falta de poção não pode parar a rota segura até o NPC.
    await page.getByRole('button', {name: 'Ir / cumprir automaticamente'}).click();
    await page.getByRole('button', {name: 'Concluir e receber recompensa'}).waitFor({timeout: 90000});
    assert.doesNotMatch(await page.locator('body').innerText(), /Sem poções de vida/);
    await page.getByRole('button', {name: 'Concluir e receber recompensa'}).click();
    await page.getByText('Conheça a sua tela', {exact: true}).waitFor({timeout: 15000});

    // As quatro teclas correspondem às quatro ações ensinadas; M também abre o mapa e salva o progresso.
    await page.locator('canvas[data-world-stage]').focus();
    for (const key of ['v', 'c', 's', 'm']) {
      await page.keyboard.press(key);
      await new Promise(resolve => setTimeout(resolve, 500));
    }
    await page.waitForFunction(async ({username, password}) => {
      const response = await fetch('/api/local-account', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({action: 'login', username, password})});
      const result = await response.json();
      const progress = result.account?.characters?.[0]?.pwebTutorial?.progress;
      return Array.isArray(progress) && progress.length === 4 && progress.every(value => value === 1);
    }, {username, password}, {timeout: 30000});

    await page.getByRole('button', {name: 'Concluir e receber recompensa'}).click();
    const account = await api({action: 'login', username, password});
    assert.equal(account.ok, true, account.error);
    assert.equal(account.account.characters[0].inventory.find(item => item.code === 'PL101')?.qty, 10, 'são 5 da recompensa da tela e mais 5 ao aceitar Poções e cinto');
  } finally {
    await browser.close();
  }
});

const morionUsername = `pw_m_${stamp}`;
maybe('Morion completa a primeira caça real antes de avançar ao Vale Tranquilo', async () => {
  const reg = await api({action: 'register', username: morionUsername, password});
  assert.equal(reg.ok, true, reg.error);
  const created = await api({action: 'createCharacter', username: morionUsername, password, name: `Mo${stamp}`, tribe: 'morion', classId: 'knight', face: 1});
  assert.equal(created.ok, true, created.error);

  const browser = await launchBrowser();
  try {
    const page = await browser.newPage({viewport: {width: 1280, height: 800}});
    await page.goto(`${BASE}/playable-v02`, {waitUntil: 'domcontentloaded'});
    const enterButton = page.getByRole('button', {name: 'Entrar no mundo'});
    for (let attempt = 1; ; attempt++) {
      await page.getByLabel('Usuário').fill(morionUsername);
      await page.locator('input[type=password]').fill(password);
      await page.locator('button[type=submit]').click();
      if (await enterButton.waitFor({timeout: 20000}).then(() => true, () => false)) break;
      if (attempt >= 3) await enterButton.waitFor({timeout: 5000});
    }
    await enterButton.click();
    await page.waitForFunction(
      () => [...document.querySelectorAll('canvas')].some(canvas => canvas.dataset.worldStage === 'pilai')
        && !document.querySelector('[data-load-state]'),
      null,
      {timeout: 90000},
    );
    assert.match(await page.locator('body').innerText(), /Lv 1|Lv 1 /);

    // A chegada em Pillai e o tutorial de teclas precedem a primeira caçada nos dois ramos.
    await page.getByRole('button', {name: 'Ir / cumprir automaticamente'}).click();
    await page.getByRole('button', {name: 'Concluir e receber recompensa'}).waitFor({timeout: 90000});
    await page.getByRole('button', {name: 'Concluir e receber recompensa'}).click();
    await page.getByText('Conheça a sua tela', {exact: true}).waitFor({timeout: 15000});
    await page.locator('canvas[data-world-stage]').focus();
    for (const key of ['v', 'c', 's', 'm']) {
      await page.keyboard.press(key);
      await new Promise(resolve => setTimeout(resolve, 500));
    }
    await page.waitForFunction(async ({username, password}) => {
      const response = await fetch('/api/local-account', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({action: 'login', username, password})});
      const result = await response.json();
      const progress = result.account?.characters?.[0]?.pwebTutorial?.progress;
      return Array.isArray(progress) && progress.length === 4 && progress.every(value => value === 1);
    }, {username: morionUsername, password}, {timeout: 30000});
    await page.getByRole('button', {name: 'Concluir e receber recompensa'}).click();

    // Tutorial 04 é manual: colocar PL101 no cinto e consumir duas, inclusive com HP cheio.
    await page.locator('canvas[data-world-stage]').focus();
    await page.keyboard.press('m'); // Fecha o mapa aberto no passo de controles.
    await page.keyboard.press('v');
    const bagOptions = page.locator('[aria-label="Inventário"] [aria-label="Itens na bolsa"] [role="option"]');
    const potion = bagOptions.first();
    await potion.waitFor({timeout: 15000});
    await potion.click();
    await page.getByRole('button', {name: 'Colocar no cinto'}).click();
    const placementMessage = await page.getByRole('status').filter({hasText: /colocada no atalho/}).innerText();
    const potionSlot = Number(/F(\d+)/.exec(placementMessage)?.[1]);
    assert.ok(Number.isInteger(potionSlot) && potionSlot >= 1 && potionSlot <= 3, `atalho incompatível com a instrução do tutorial: ${placementMessage}`);
    await page.getByRole('button', {name: 'Fechar inventário'}).click();
    await page.locator('canvas[data-world-stage]').focus();
    await page.keyboard.press(String(potionSlot));
    await new Promise(resolve => setTimeout(resolve, 1000));
    await page.keyboard.press(String(potionSlot));
    await page.getByRole('button', {name: 'Concluir e receber recompensa'}).waitFor({timeout: 30000});
    await page.getByRole('button', {name: 'Concluir e receber recompensa'}).click();

    // Tutorial 05 concede o bracelete OA201; equipá-lo pela bolsa confirma a etapa.
    await page.locator('canvas[data-world-stage]').focus();
    await page.keyboard.press('v');
    const bracelet = bagOptions.last();
    await bracelet.waitFor({timeout: 15000});
    await bracelet.click();
    await page.getByRole('button', {name: 'Equipar'}).click();
    await page.getByRole('button', {name: 'Concluir e receber recompensa'}).waitFor({timeout: 30000});
    await page.getByRole('button', {name: 'Concluir e receber recompensa'}).click();
    await page.locator('canvas[data-world-stage]').focus();

    await page.getByRole('button', {name: 'Ir / cumprir automaticamente'}).click();
    const huntQuestId = 'tutorial.03-primeira-cacada';
    const huntDeadline = Date.now() + 420000;
    let huntProgressText = '';
    let huntReady = false;
    while (Date.now() < huntDeadline) {
      const current = await api({action: 'login', username: morionUsername, password});
      assert.equal(current.ok, true, current.error);
      const character = current.account.characters[0];
      const progress = character.pwebTutorial.byQuest[huntQuestId] ?? [];
      const nextProgressText = progress.join('/');
      if (nextProgressText !== huntProgressText) {
        console.log(`[Morion E2E] primeira caça: ${nextProgressText || 'sem progresso'}; nível ${character.level}`);
        huntProgressText = nextProgressText;
      }
      huntReady = (progress[0] ?? 0) >= 1 && (progress[1] ?? 0) >= 3 && (progress[2] ?? 0) >= 1;
      if (huntReady) break;
      await new Promise(resolve => setTimeout(resolve, 5000));
    }
    assert.ok(huntReady, `primeira caça não concluiu em 7 min; progresso salvo=${huntProgressText || 'nenhum'}`);
    await page.getByRole('button', {name: 'Concluir e receber recompensa'}).waitFor({timeout: 30000});
    await page.getByRole('button', {name: 'Concluir e receber recompensa'}).click();

    const account = await api({action: 'login', username: morionUsername, password});
    assert.equal(account.ok, true, account.error);
    assert.ok(account.account.characters[0].pwebTutorial.completed.includes('tutorial.03-primeira-cacada'));
    assert.deepEqual(account.account.characters[0].pwebTutorial.byQuest['tutorial.03-primeira-cacada'], [1, 3, 1]);
    assert.ok(account.account.characters[0].inventory.some(item => item.code === 'OA201' && item.equipped));
    assert.ok(account.account.characters[0].inventory.some(item => item.code === 'PL101' && item.qty > 0));
  } finally {
    await browser.close();
  }
});

const deathMaybe = runnable && process.env.PRISONIDLE_E2E_DEATH === '1' ? test : test.skip;
deathMaybe('morte aparece na tela e o respawn devolve a vida (lento: depende de monstros)', async () => {
  const browser = await launchBrowser();
  try {
    const page = await browser.newPage({viewport: {width: 1280, height: 800}});
    await page.goto(`${BASE}/playable-v02`, {waitUntil: 'domcontentloaded'});
    await page.getByLabel('Usuário').fill(username);
    await page.locator('input[type=password]').fill(password);
    await page.locator('button[type=submit]').click();
    await page.getByRole('button', {name: 'Entrar no mundo'}).click({timeout: 20000});
    await page.getByText('JARDIM DA LIBERDADE', {exact: false}).waitFor({timeout: 90000});
    await page.keyboard.press('Tab');
    await page.keyboard.down('Space');
    await page.waitForFunction(() => document.body.innerText.includes('Morreu'), null, {timeout: 240000});
    await page.keyboard.up('Space');
    await page.waitForFunction(() => document.body.innerText.includes('Renasceu'), null, {timeout: 30000});
  } finally {
    await browser.close();
  }
});
