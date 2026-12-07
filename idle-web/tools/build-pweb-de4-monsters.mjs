import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const stage = JSON.parse(fs.readFileSync(path.join(root, 'public/data/pweb/stages/de-4.json'), 'utf8'));
const original = JSON.parse(fs.readFileSync(path.join(root, 'game-data/monsters.json'), 'utf8'));
const originalCombat = JSON.parse(fs.readFileSync(path.join(root, 'game-data/monster-combat.json'), 'utf8')).monsters;
const mapping = new Map([
  ['Cripto', {originalId: 'bin/Server/GameServer/Monster/38_Crypt.inf', slug: 'monclip', package: 'monclip'}],
  ['Figon', {originalId: 'bin/Server/GameServer/Monster/69_Figon.inf', slug: 'figon', package: 'figon'}],
  ['Gigante de Pedra', {originalId: 'bin/Server/GameServer/Monster/73_StoneGiant.inf', slug: 'monstonegolem', package: 'monstonegolem'}],
  ['Carniceiro', {originalId: 'bin/Server/GameServer/Monster/66_Slaughter.inf', slug: 'headcut', package: 'headcutaxe'}],
  ['Golem de Areia', {originalId: 'bin/Server/GameServer/Monster/55_Sandlem.inf', slug: 'sandlem', package: 'sandlem'}],
  ['Centauro-L', {originalId: 'bin/Server/GameServer/Monster/61_Avelisk-L.inf', slug: 'monavelrisk', package: 'monavelrisk-spear'}],
]);

if (stage.field.stage !== 'de-4') throw new Error('Snapshot PWeb não é Terra Proibida.');
const active = stage.population.monsters.filter(monster => monster.pct > 0);
if (active.length !== mapping.size) throw new Error(`Esperadas ${mapping.size} relações ativas; snapshot tem ${active.length}.`);

const entries = active.map(roster => {
  const relation = mapping.get(roster.name);
  if (!relation) throw new Error(`Relação Original/modelo sem vínculo explícito para ${roster.name}.`);
  const originalMonster = original.find(monster => monster.id.toLowerCase() === relation.originalId.toLowerCase());
  const combat = originalCombat[relation.originalId];
  const manifestPath = path.join(root, '..', 'MOBS', 'RAW', relation.package, 'manifest.json');
  if (!originalMonster || !combat || !fs.existsSync(manifestPath)) throw new Error(`Fonte Original ou pacote PWeb ausente para ${roster.name}.`);
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8').replace(/^\uFEFF/, ''));
  if (!manifest.complete) throw new Error(`Manifesto incompleto: ${relation.package}`);
  return {
    name: roster.name,
    level: roster.level,
    pct: roster.pct,
    model: `char\\monster\\${relation.slug}\\${relation.package}.ini`,
    slug: relation.slug,
    package: relation.package,
    originalMonsterId: relation.originalId,
    originalLevel: originalMonster.level,
    originalExp: originalMonster.exp,
    originalRuntime: {
      attackRating: combat.attackRating,
      attackRange: combat.attackRange,
      attackSpeed: combat.attackSpeed,
      sight: combat.sight,
      movePower: combat.movePower ?? null, moveSpeed: combat.moveSpeed ?? null,
    },
    hp: combat.life,
    attack: combat.damage,
    defense: combat.defence,
    absorb: combat.absorption,
    block: combat.block,
    combatEvidence: 'ORIGINAL_LOCAL_INF; PWeb wiki stats unavailable in the current source capture',
    modelEvidence: `${manifest.modelJson.url}; identity selected by explicit Original model-family relation`,
  };
});

const output = {
  schema: 'PWEB_STAGE_MONSTERS_V1',
  stage: 'de-4',
  source: 'PWeb public stage snapshot (map population) + PWeb CDN model package + explicit Original .inf join',
  capturedAt: stage.capturedAt,
  percentageTotal: active.reduce((sum, monster) => sum + monster.pct, 0),
  note: 'Roster names, stage levels, percentages and zones come from the captured PWeb stage snapshot. The model packages were fetched from the PWeb CDN and tied to explicit Original model families. HP, attack, defense, absorb, block, EXP and AI fields are Original-local values because this capture has no live PWeb wiki/server combat tables; do not treat them as PWeb-identical.',
  monsters: entries,
};
const outputPath = path.join(root, 'game-data/pweb-de-4-monsters.json');
fs.writeFileSync(outputPath, JSON.stringify(output, null, 2) + '\n');
console.log(JSON.stringify({path: outputPath, stage: output.stage, capturedAt: output.capturedAt, percentageTotal: output.percentageTotal, monsters: entries.map(({name, level, slug, package: packageName, originalMonsterId, originalLevel}) => ({name, level, identity: `${slug}/${packageName}`, originalMonsterId, originalLevel}))}, null, 2));
