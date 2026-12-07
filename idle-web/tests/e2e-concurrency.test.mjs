// Regressão de concorrência do servidor local: muitas requisições da mesma conta chegando juntas não podem
// perder alterações (antes, cada uma lia o arquivo de contas antes da anterior gravar e a última apagava as outras).
// Precisa do servidor no ar (PRISONIDLE_E2E_URL, padrão http://127.0.0.1:3000); sem servidor, o teste é pulado.
import test from 'node:test';
import assert from 'node:assert/strict';

const BASE = process.env.PRISONIDLE_E2E_URL ?? 'http://127.0.0.1:3000';
const API = `${BASE}/api/local-account`;

let serverUp = false;
try { serverUp = (await fetch(BASE, {signal: AbortSignal.timeout(3000)})).ok; } catch { serverUp = false; }
const maybe = serverUp ? test : test.skip;

async function post(body) {
  const response = await fetch(API, {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(body)});
  return response.json();
}

maybe('ganhos de XP simultâneos na mesma conta somam sem perder nenhum', async () => {
  const stamp = `${Date.now().toString(36).slice(-5)}${Math.random().toString(36).slice(2, 4)}`;
  const username = `cc_${stamp}`;
  const password = 'cctest123';
  const reg = await post({action: 'register', username, password});
  assert.equal(reg.ok, true, reg.error);
  const created = await post({action: 'createCharacter', username, password, name: `Cc${stamp}`, tribe: 'morion', classId: 'archer', face: 1});
  assert.equal(created.ok, true, created.error);
  const characterId = created.account.characters[0].id;

  // 15 pedidos de XP ao mesmo tempo (monstro de nível baixo para não subir de nível demais e poupar o teste)
  const monsterId = 'bin/Server/GameServer/Monster/17_HauntingPlant.inf';
  const results = await Promise.all(Array.from({length: 15}, () => post({action: 'awardExp', username, password, characterId, monsterId})));
  const oks = results.filter(result => result.ok);
  assert.equal(oks.length, results.length, results.find(result => !result.ok)?.error);
  const gained = oks.reduce((sum, result) => sum + result.gained, 0);
  assert.ok(gained > 0);

  // o estado final gravado precisa refletir todos os ganhos, não só o último
  const login = await post({action: 'login', username, password});
  const final = login.account.characters.find(entry => entry.id === characterId);
  const before = created.account.characters[0].exp;
  assert.equal(final.exp - before, gained, `XP final ${final.exp} - inicial ${before} deveria ser ${gained}`);
});
