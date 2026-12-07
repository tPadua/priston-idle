// Skills do Fighter a partir do source (game-data/skills-fighter.json, gerado por tools/priston-data/build-fighter-skills.mjs).
// Regras do source: aprender/subir uma skill gasta 1 ponto de skill (CheckLevel dá pontos nos níveis pares a partir do 10);
// nível exigido por skill; dano é um acréscimo percentual sobre o ataque (Power += Power*Tabela[Point-1]/100, Svr_Damge.cpp:2989);
// custo de mana por nível (Tabela_UseMana[Point-1]).
// LOCAL_TUNING: o tempo de recarga (cooldown) não está nos dados locais; usa um valor fixo.
// LACUNA: Raiva (SKILL_RAVING, buff com perda de HP), Rugido, Concentração, Machado Veloz (contínua) e as passivas não entram na barra ainda.

export const FIGHTER_ACTIVE_ATTACK_CODES = Object.freeze([
  'SKILL_IMPACT', 'SKILL_TRIPLE_IMPACT', 'SKILL_BRUTAL_SWING', 'SKILL_AVANGING_CRASH', 'SKILL_BONE_CRASH',
]);
export const SKILL_MAX_POINT = 10;
export const SKILL_COOLDOWN_MS = 1200; // LOCAL_TUNING

/** Skills de ataque que entram na barra, na ordem do source. */
export function fighterAttackSkills(skills) {
  return skills.filter(skill => FIGHTER_ACTIVE_ATTACK_CODES.includes(skill.skillCode) && Array.isArray(skill.damagePercent) && Array.isArray(skill.mana));
}

/** Skill que o personagem pode aprender agora: nível exigido atingido, pontos disponíveis e nível da skill abaixo do máximo. */
export function canLearnSkill({skill, level, skillPoints, currentPoint}) {
  if (!skill) return {ok: false, reason: 'Skill desconhecida.'};
  if (level < skill.reqLevel) return {ok: false, reason: `Requer nível ${skill.reqLevel}.`};
  if (skillPoints < 1) return {ok: false, reason: 'Sem pontos de skill.'};
  if (currentPoint >= SKILL_MAX_POINT) return {ok: false, reason: 'Skill no nível máximo.'};
  return {ok: true};
}

/** Dano médio da skill: ataque médio do personagem com o acréscimo percentual do nível aprendido (0 = sem skill). */
export function skillDamage({averageAttack, damagePercent, point}) {
  if (!point) return 0;
  const percent = damagePercent[Math.min(point, SKILL_MAX_POINT) - 1] ?? 0;
  return Math.round(averageAttack * (1 + percent / 100));
}

export function skillManaCost({mana, point}) {
  if (!point) return 0;
  return mana[Math.min(point, SKILL_MAX_POINT) - 1] ?? mana[mana.length - 1];
}

/**
 * Barra de skills do personagem: até 4 skills de ataque aprendidas (point >= 1), na ordem do source.
 * Devolve o formato que a tela usa: {slot, code, label, damage, manaCost, cooldownMs, point}.
 */
export function buildSkillBar({skills, skillLevels, averageAttack}) {
  return fighterAttackSkills(skills)
    .filter(skill => (skillLevels?.[skill.skillCode] ?? 0) >= 1)
    .slice(0, 4)
    .map((skill, index) => {
      const point = skillLevels[skill.skillCode];
      return Object.freeze({
        slot: index + 1,
        code: skill.skillCode,
        label: skill.name,
        damage: skillDamage({averageAttack, damagePercent: skill.damagePercent, point}),
        skillPercent: skill.damagePercent[Math.min(point, SKILL_MAX_POINT) - 1] ?? 0,
        manaCost: skillManaCost({mana: skill.mana, point}),
        cooldownMs: SKILL_COOLDOWN_MS,
        point,
      });
    });
}
