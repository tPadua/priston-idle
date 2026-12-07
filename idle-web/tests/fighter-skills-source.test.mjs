// Skills do Fighter: dados do source (game-data/skills-fighter.json), regra de aprender e fórmula de dano/mana.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {canLearnSkill, fighterAttackSkills, buildSkillBar, skillDamage, skillManaCost, SKILL_MAX_POINT} from '../lib/gameplay/skills-source.mjs';

const file = JSON.parse(await readFile(new URL('../game-data/skills-fighter.json', import.meta.url), 'utf8'));
const impact = file.skills.find(skill => skill.skillCode === 'SKILL_IMPACT');

test('dados do Impacto vêm do source: nível 17, mana e dano por nível', () => {
  assert.equal(impact.name, 'Impacto');
  assert.equal(impact.reqLevel, 17);
  assert.equal(impact.mana[0], 18);
  assert.equal(impact.damagePercent[0], 20);
  assert.equal(impact.damagePercent[9], 55);
});

test('nomes em pt-BR sem caracteres trocados', () => {
  assert.ok(file.skills.some(skill => skill.name === 'Resistência a Fogo'));
  assert.ok(!file.skills.some(skill => /�/.test(skill.name)));
});

test('barra de ataque: só skills ativas de dano, na ordem do source', () => {
  const codes = fighterAttackSkills(file.skills).map(skill => skill.skillCode);
  assert.deepEqual(codes, ['SKILL_IMPACT', 'SKILL_TRIPLE_IMPACT', 'SKILL_BRUTAL_SWING', 'SKILL_AVANGING_CRASH', 'SKILL_BONE_CRASH']);
});

test('aprender exige nível, ponto disponível e não passa do máximo', () => {
  assert.equal(canLearnSkill({skill: impact, level: 16, skillPoints: 1, currentPoint: 0}).ok, false);
  assert.equal(canLearnSkill({skill: impact, level: 17, skillPoints: 0, currentPoint: 0}).ok, false);
  assert.equal(canLearnSkill({skill: impact, level: 17, skillPoints: 1, currentPoint: SKILL_MAX_POINT}).ok, false);
  assert.equal(canLearnSkill({skill: impact, level: 17, skillPoints: 1, currentPoint: 0}).ok, true);
});

test('dano é acréscimo percentual sobre o ataque médio; mana vem da tabela por nível', () => {
  assert.equal(skillDamage({averageAttack: 100, damagePercent: impact.damagePercent, point: 1}), 120);
  assert.equal(skillDamage({averageAttack: 100, damagePercent: impact.damagePercent, point: 0}), 0);
  assert.equal(skillManaCost({mana: impact.mana, point: 3}), 22);
});

test('barra monta slots com as skills aprendidas, máximo 4', () => {
  const skillLevels = {SKILL_IMPACT: 1, SKILL_TRIPLE_IMPACT: 2, SKILL_BRUTAL_SWING: 3, SKILL_AVANGING_CRASH: 1, SKILL_BONE_CRASH: 1};
  const bar = buildSkillBar({skills: file.skills, skillLevels, averageAttack: 50});
  assert.equal(bar.length, 4);
  assert.deepEqual(bar.map(entry => entry.slot), [1, 2, 3, 4]);
  assert.equal(bar[0].code, 'SKILL_IMPACT');
  assert.equal(bar[0].damage, 60);
});
