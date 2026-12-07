// Teste de ponta a ponta pela API do servidor local: conta, personagem, compra, equipar, XP/drop, morte, respawn e missão.
// Precisa do servidor no ar (padrão http://127.0.0.1:3000; mude com PRISONIDLE_E2E_URL). Sem servidor, os testes são pulados.
import test from 'node:test';
import assert from 'node:assert/strict';

const BASE = process.env.PRISONIDLE_E2E_URL ?? 'http://127.0.0.1:3000';
const API = `${BASE}/api/local-account`;
const stamp = Date.now().toString(36).slice(-6);
const username = `e2e_${stamp}`;
const password = 'e2etest1';

// Repete em falha de conexão (suíte inteira em paralelo pode derrubar um socket antes da resposta).
async function post(body) {
  for (let attempt = 1; ; attempt++) {
    try {
      const response = await fetch(API, {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({username, password, ...body})});
      return await response.json();
    } catch (error) {
      if (attempt >= 4) throw error;
      await new Promise(resolve => setTimeout(resolve, 300 * attempt));
    }
  }
}

let serverUp = false;
try { serverUp = (await fetch(BASE, {signal: AbortSignal.timeout(3000)})).ok; } catch { serverUp = false; }
const maybe = serverUp ? test : test.skip;
let characterId = null;
const mine = account => account.characters.find(entry => entry.id === characterId);

maybe('cria conta e rejeita senha errada', async () => {
  assert.equal((await post({action: 'register'})).ok, true);
  const wrong = await fetch(API, {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({action: 'login', username, password: 'errada123'})}).then(r => r.json());
  assert.equal(wrong.ok, false);
});

maybe('cria personagem com kit inicial e zero ouro', async () => {
  const created = await post({action: 'createCharacter', name: `E2e${stamp}`, tribe: 'tempskron', classId: 'archer', face: 1});
  assert.equal(created.ok, true, created.error);
  characterId = created.account.characters[0].id;
  const character = mine(created.account);
  assert.equal(character.level, 1);
  assert.equal(character.gold,0);
  assert.ok(character.items.some(item => item.equipped), 'kit inicial deve ter item equipado');
  assert.equal(character.items.some(item => item.code === 'PL101'), false, 'poções iniciais são obtidas pelo tutorial, não pelo kit de equipamento');
});

maybe('usuário comum não vira admin nem lista contas', async () => {
  const list = await post({action: 'adminList'});
  assert.equal(list.ok, false);
  const command = await post({action: 'adminCommand', target: {username, characterId}, command: '/gold 999999'});
  assert.equal(command.ok, false);
});

maybe('XP e drop do servidor creditam no personagem', async () => {
  const before = mine((await post({action: 'login'})).account).exp;
  const award = await post({action: 'awardExp', characterId, monsterId: 'bin/Server/GameServer/Monster/17_HauntingPlant.inf'});
  assert.equal(award.ok, true, award.error);
  assert.ok(award.gained > 0);
  assert.ok(mine(award.account).exp > before);
});

maybe('poção: rejeita item que não é poção e PL101 ausente', async () => {
  const bad = await post({action: 'usePotion', characterId, code: 'WA101'});
  assert.equal(bad.ok, false);
  const missing = await post({action: 'usePotion', characterId, code: 'PL101'});
  assert.equal(missing.ok, false);
  assert.match(missing.error, /não tem essa poção/i);
});

maybe('equipar exige nível e desequipar devolve à bolsa', async () => {
  const tooHigh = await post({action: 'equipItem', characterId, code: 'DA118'});
  assert.equal(tooHigh.ok, false);
  const equipped = mine((await post({action: 'login'})).account).items.find(item => item.equipped && item.category === 'WEAPON');
  assert.ok(equipped, 'kit deve ter arma equipada');
  const off = await post({action: 'unequipItem', characterId, code: equipped.code});
  assert.equal(off.ok, true, off.error);
  assert.ok(!mine(off.account).items.some(item => item.equipped && item.category === 'WEAPON'));
  const on = await post({action: 'equipItem', characterId, code: equipped.code});
  assert.equal(on.ok, true, on.error);
});

maybe('morte e respawn: nível baixo não perde nada', async () => {
  const death = await post({action: 'death', characterId});
  assert.equal(death.ok, true, death.error);
  const respawn = await post({action: 'respawn', characterId});
  assert.equal(respawn.ok, true, respawn.error);
  assert.equal(respawn.expLost, 0);
  assert.equal(respawn.goldLost, 0);
});

maybe('missão exige nível 90 e rejeita pular passos', async () => {
  const early = await post({action: 'quest', questAction: 'accept', characterId});
  assert.equal(early.ok, false);
  const skip = await post({action: 'quest', questAction: 'turnIn', characterId});
  assert.equal(skip.ok, false);
});

maybe('HaQuest rejeita pular predecessoras e não concede itens por entregar missão não aceita', async () => {
  const early = await post({action: 'lowQuest', questAction: 'turnIn', questId: 'goblin_1', characterId});
  assert.equal(early.ok, false);
  const accepted = await post({action: 'lowQuest', questAction: 'accept', questId: 'goblin_1', characterId});
  assert.equal(accepted.ok,false);assert.match(accepted.error,/anteriores/);
  const turned = await post({action: 'lowQuest', questAction: 'turnIn', questId: 'goblin_1', characterId});
  assert.equal(turned.ok,false);
});

maybe('loja de Ricarten: ferreiro compra armadura, mercearia vende e consome poção', async () => {
  const current=mine((await post({action:'login'})).account);
  const armor=current.items.find(item=>item.equipped&&item.category==='ARMOR');
  assert.ok(armor,'personagem inicial deve ter armadura equipada');
  const unequipped=await post({action:'unequipItem',code:armor.code,instanceId:armor.instanceId,characterId});
  assert.equal(unequipped.ok,true,unequipped.error);
  const bagArmor=mine(unequipped.account).items.find(item=>item.instanceId===armor.instanceId&&!item.equipped);
  assert.ok(bagArmor,'armadura deve voltar à bolsa antes da venda');
  const sold=await post({action:'sellItem',npcId:'ricarden-equip1',code:armor.code,qty:1,instanceId:bagArmor.instanceId,characterId});assert.equal(sold.ok,true,sold.error);
  const bought = await post({action: 'buyItem', npcId: 'ricarden-store', code: 'PL101', qty: 1, characterId});
  assert.equal(bought.ok, true, bought.error);
  const potion=mine(bought.account).items.find(item=>item.code==='PL101'&&!item.equipped);
  assert.ok(potion,'PL101 deve entrar na bolsa após a compra');
  const used=await post({action:'usePotion',characterId,code:'PL101'});
  assert.equal(used.ok,true,used.error);
  assert.ok(used.restored.hp>=60&&used.restored.hp<70,'PL101 segue a faixa PWeb 60–70 com limite superior exclusivo do cliente Original');
  const after=mine(used.account).items.find(item=>item.code==='PL101'&&!item.equipped);
  assert.equal((after?.qty??0),potion.qty-1);
  const wrongNpc = await post({action: 'buyItem', npcId: 'ricarden-store', code: 'WA102', qty: 1, characterId});
  assert.equal(wrongNpc.ok, false);
});

maybe('skill do Fighter: recusa outra classe, nível baixo e habilidade desconhecida', async () => {
  const otherClass=await post({action:'learnSkill',skillCode:'SKILL_IMPACT',characterId});
  assert.equal(otherClass.ok,false);assert.match(otherClass.error,/outra classe/i);
  const created=await post({action:'createCharacter',name:`Ftr${stamp}`,tribe:'tempskron',classId:'fighter',face:1});
  assert.equal(created.ok,true);const fighterId=created.account.characters.find(character=>character.name===`Ftr${stamp}`).id;
  const low = await post({action: 'learnSkill', skillCode: 'SKILL_IMPACT', characterId:fighterId});
  assert.equal(low.ok, false);
  assert.match(low.error, /nível 17/);
  const unknown = await post({action: 'learnSkill', skillCode: 'SKILL_NAO_EXISTE', characterId:fighterId});
  assert.equal(unknown.ok, false);
});
