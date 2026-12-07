// Validação visual da família de armaduras DA1xx no jogo em modo dev (precisa de window.__pristonSession).
// Cria conta + personagem, eleva o nível pelo admin, dá todas as armas WA da game-data/items.json,
// entra no mundo e equipa cada armadura pela tela de inventário. Para cada uma confere se o nó
// "pweb-equipped-<code>" existe na cena do personagem e se o log não mostra erro de visual.
// Saída: tools/asset-research/output/weapon-visual-validation.json e um print por arma com erro.
// Uso: node tools/validate-weapons-visual.mjs [url]   (padrão http://127.0.0.1:3001)
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BASE = process.argv[2] ?? 'http://127.0.0.1:3000';
const items = JSON.parse(fs.readFileSync(path.join(root, 'game-data', 'items.json'), 'utf8'));
const only = process.env.ONLY ? process.env.ONLY.split(',') : null;
const weapons = [...new Map(items.filter(item => /^DA1\d{2}$/.test(item.code) && (!only || only.includes(item.code))).map(item => [item.code, item])).values()];
const stamp = Date.now().toString(36).slice(-6);
const user = `wv_${stamp}`;
const pass = 'wvtest123';
const adminUser = 'tales_test';
const adminPass = '1234';

async function api(body) {
  const response = await fetch(`${BASE}/api/local-account`, {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(body)});
  return response.json();
}
const adminCmd = (characterId, command) => api({action: 'adminCommand', username: adminUser, password: adminPass, target: {username: user, characterId}, command});

const reg = await api({action: 'register', username: user, password: pass});
if (!reg.ok) throw new Error(`register: ${reg.error}`);
const created = await api({action: 'createCharacter', username: user, password: pass, name: `Wv${stamp}`, tribe: 'morion', classId: 'fighter', face: 1});
if (!created.ok) throw new Error(`create: ${created.error}`);
const characterId = created.account.characters[0].id;
const lv = await adminCmd(characterId, '/level 120');
if (!lv.ok) throw new Error(`level: ${lv.error}`);
for (const weapon of weapons) await adminCmd(characterId, `/give ${weapon.code} 1`);

const browser = await chromium.launch({headless: true});
const results = [];
try {
  const page = await browser.newPage({viewport: {width: 1280, height: 800}});
  page.consoleErrors = [];
  page.on('console', message => { if (message.type() === 'error' || message.type() === 'warning') page.consoleErrors.push(message.text().slice(0, 300)); });
  page.on('pageerror', error => page.consoleErrors.push(`pageerror: ${error.message.slice(0, 300)}`));
  await page.goto(`${BASE}/playable-v02`, {waitUntil: 'domcontentloaded'});
  await page.getByLabel('Usuário').fill(user);
  await page.locator('input[type=password]').fill(pass);
  await page.locator('button[type=submit]').click();
  await page.getByRole('button', {name: 'Entrar no mundo'}).click({timeout: 180000});
  await page.getByText('Mata das', {exact: false}).or(page.getByText('JARDIM DA LIBERDADE', {exact: false})).first().waitFor({timeout: 240000});
  await page.keyboard.press('i');
  await page.waitForTimeout(800);

  for (const weapon of weapons) {
    const code = weapon.code;
    const row = {code, name: weapon.name, equipped: false, sceneNode: false, log: ''};
    try {
      const slot = page.locator(`[title="${weapon.name}"]`).first();
      if (!(await slot.count())) { row.error = 'item não está na bolsa'; results.push(row); continue; }
      await slot.click();
      await page.getByRole('button', {name: 'Equipar', exact: true}).click({timeout: 5000});
      row.equipped = true;
      await page.waitForTimeout(2000);
      const scene = await page.evaluate(code2 => {
        if (!window.__pristonSession) return {node: null};
        const player = window.__pristonSession?.currentPlayer;
        if (!player) return {node: false};
        const names = []; player.object.traverse(o => { if (o.name) names.push(o.name); });
        return {node: names.includes(`pweb-equipped-${code2.toLowerCase()}`)};
      }, code);
      row.sceneNode = scene.node;
      await page.waitForFunction(c => document.body.innerText.includes(`${c} resolvido pelo armor.json para`) || new RegExp(`${c}[^\n]*indispon`, 'i').test(document.body.innerText), code, {timeout: 25000}).catch(() => null);
      const body = await page.evaluate(() => document.body.innerText);
      row.toast = (body.match(/(Equipado: [^\n]*|Não foi possível[^\n]*|Nível insuficiente[^\n]*)/g) ?? []).slice(-1)[0] ?? '';
      row.visualOk = body.includes(`${code} resolvido pelo armor.json para`);
      if (!row.visualOk && process.env.RETRY === '1') {
        // tentativa de confirmar se é corrida na primeira equipagem: desequipa e equipa de novo
        await page.getByRole('button', {name: 'Desequipar', exact: false}).first().click({timeout: 5000}).catch(() => null);
        await page.waitForTimeout(1500);
        const again = page.locator(`[title="${weapon.name}"]`).first();
        if (await again.count()) { await again.click(); await page.getByRole('button', {name: 'Equipar', exact: true}).click({timeout: 5000}).catch(() => null); }
        await page.waitForFunction(c => document.body.innerText.includes(`${c} resolvido pelo armor.json para`), code, {timeout: 25000}).catch(() => null);
        const retryBody = await page.evaluate(() => document.body.innerText);
        row.visualOk = retryBody.includes(`${code} resolvido pelo armor.json para`);
        row.retried = true;
      }
      row.log = row.visualOk ? `${code} resolvido pelo armor.json para` : ((body.match(new RegExp(`[^\n]*${code}[^\n]*indispon[^\n]*`, 'i')) ?? [''])[0]);
      row.noBody = body.includes(`${code}: sem troca de corpo`);
      if (!row.visualOk && !row.noBody) row.error = row.log || 'sem mensagem de visual para este código';
    } catch (error) {
      row.error = error instanceof Error ? error.message.split('\n')[0] : String(error);
    }
    row.consoleErrors = page.consoleErrors.slice(-5);
    results.push(row);
  }
  await page.screenshot({path: path.join(root, 'tools', 'asset-research', 'output', 'armor-validation-last.png')});
} finally {
  await browser.close();
}

const summary = {total: results.length, equipped: results.filter(r => r.equipped).length, visualOk: results.filter(r => r.visualOk).length, semCorpo: results.filter(r => r.noBody).length, errors: results.filter(r => r.error).length};
const outFile = path.join(root, 'tools', 'asset-research', 'output', 'armor-visual-validation.json');
fs.mkdirSync(path.dirname(outFile), {recursive: true});
fs.writeFileSync(outFile, JSON.stringify({schema: 'WEAPON_VISUAL_VALIDATION_V1', url: BASE, date: new Date().toISOString(), summary, results}, null, 1));
console.log(JSON.stringify(summary, null, 1));
