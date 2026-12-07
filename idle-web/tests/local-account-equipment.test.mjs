import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {computePlayerStats, sourceAttackRating} from '../lib/gameplay/player-stats-source.mjs';
import {register} from 'node:module';

register(new URL('./pweb-typescript-extension-loader.mjs', import.meta.url), import.meta.url);
const isolated = await fs.mkdtemp(path.join(os.tmpdir(), 'priston-equipment-'));
process.env.PRISTON_LOCAL_DATA_DIR = isolated;
const accounts = await import('../lib/local-accounts.ts');
const itemTemplates = new Map(JSON.parse(await fs.readFile(new URL('../game-data/item-runtime-catalog.json', import.meta.url), 'utf8')).map(item => [item.code, item]));
test.after(() => fs.rm(isolated, {recursive: true, force: true}));

test('novo Cavaleiro recebe o acerto e crítico do Dagger WS201 no resumo de equipamento', async () => {
  const stamp = Date.now().toString(36).slice(-7);
  const username = `eq_${stamp}`;
  const password = `fixture-${stamp}`;
  const account = await accounts.registerAccount(username, password);
  assert.equal(account.ok, true);

  const created = await accounts.createCharacter(username, password, {
    name: `Knight${stamp}`,
    tribe: 'morion',
    classId: 'knight',
    face: 1,
  });
  assert.equal(created.ok, true);
  assert.deepEqual(created.account.characters[0].equipment, {
    weapon: {min: 1.5, max: 3},
    armorDefence: 10,
    attackSpeed: 7,
    weaponClass: 1,
    twoHand: false,
    attackRating: 53,
    critical: 1,
  });
  const character = created.account.characters[0];
  const combat = computePlayerStats({classId: character.classId, level: character.level, attributes: character.attributes, equipment: character.equipment});
  assert.equal(combat.attackRating, 139); // 86 dos atributos + 53 do item
  assert.equal(combat.critical, 1);
});

test('todas as classes recebem acerto, crítico e velocidade da arma inicial', async () => {
  const stamp = Date.now().toString(36).slice(-6);
  const groups = [
    {tribe: 'tempskron', classes: ['fighter', 'mechanician', 'archer', 'pikeman']},
    {tribe: 'morion', classes: ['knight', 'atalanta', 'priestess', 'magician']},
  ];
  let index = 0;
  for (const group of groups) {
    const username = `all_${index}_${stamp}`;
    const password = `fixture-${stamp}-${index}`;
    assert.equal((await accounts.registerAccount(username, password)).ok, true);
    for (const classId of group.classes) {
      const created = await accounts.createCharacter(username, password, {
        name: `C${index}${stamp}`,
        tribe: group.tribe,
        classId,
        face: 1,
      });
      assert.equal(created.ok, true, classId);
      const character = created.account.characters.at(-1);
      const weapon = character.items.find(item => item.equipped && item.category === 'WEAPON');
      const template = itemTemplates.get(weapon.code);
      const ratingRange = template.statRanges.attackRating;
      const expectedRating = Array.isArray(ratingRange) && ratingRange.length === 2
        ? Math.trunc((ratingRange[0] + ratingRange[1]) / 2)
        : 0;
      assert.equal(character.equipment.attackRating, expectedRating, classId);
      assert.equal(character.equipment.critical, template.stats?.critical ?? 0, classId);
      assert.equal(character.equipment.attackSpeed, template.stats?.attackSpeed ?? 0, classId);
      const stats = computePlayerStats({classId, level: character.level, attributes: character.attributes, equipment: character.equipment});
      assert.equal(stats.attackRating, sourceAttackRating({level: character.level, talent: character.attributes.talent, dex: character.attributes.dex}) + expectedRating, classId);
      assert.equal(stats.critical, template.stats?.critical ?? 0, classId);
      index++;
    }
  }
});
