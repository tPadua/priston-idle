import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const stageName = process.argv[2] ?? 'fore-2';
const originalIdByStage = {
  'fore-2': new Map([
    ['Tatu', 'bin/Server/GameServer/Monster/6_Arma.inf'],
    ['Imp', 'bin/Server/GameServer/Monster/11_Imp.INF'],
    ['Minigue', 'bin/Server/GameServer/Monster/10_MiniG.inf'],
    ['Doral', 'bin/Server/GameServer/Monster/12_Doral.inf'],
    ['Planta Assassina', 'bin/Server/GameServer/Monster/17_HauntingPlant.inf'],
    ['Wolverine de Bronze', 'bin/Server/GameServer/Monster/37_BronzeWolverine.inf'],
  ]),
  'fore-3': new Map([
    ['Cogumelo Fantasma', 'bin/Server/GameServer/Monster/5_MushroomGhost.inf'],
    ['Imp', 'bin/Server/GameServer/Monster/11_Imp.INF'],
    ['Doral', 'bin/Server/GameServer/Monster/12_Doral.inf'],
    ['Duende Macabro', 'bin/Server/GameServer/Monster/14_Hobgoblin.inf'],
    ['Planta Assassina', 'bin/Server/GameServer/Monster/17_HauntingPlant.inf'],
    ['Ciclope', 'bin/Server/GameServer/Monster/33_Cyclops.inf'],
    ['Wolverine de Prata', 'bin/Server/GameServer/Monster/38_SilverWolverine.inf'],
    ['Wolverine de Ouro', 'bin/Server/GameServer/Monster/41_GoldenWolverine.inf'],
  ]),
  'forever-fall-01': new Map([
    ['Coelho', 'bin/Server/GameServer/Monster/4_Rabie.inf'],
    ['Coelha', 'bin/Server/GameServer/Monster/4_Tobie.inf'],
    ['Cogumelo', 'bin/Server/GameServer/Monster/5_Mush.inf'],
    ['Zeldi', 'bin/Server/GameServer/Monster/5_Zeldy.inf'],
    ['Duende Selvagem', 'bin/Server/GameServer/Monster/14_NorthGoblin.inf'],
  ]),
  'forever-fall-02': new Map([
    ['Sen', 'bin/Server/GameServer/Monster/7_Sen.inf'],
    ['Doral', 'bin/Server/GameServer/Monster/12_Doral.inf'],
    ['Duende Mágico', 'bin/Server/GameServer/Monster/8_Egan.inf'],
    ['Planta Mutante', 'bin/Server/GameServer/Monster/12_MutantPlant.inf'],
    ['Arvore Mutante', 'bin/Server/GameServer/Monster/16_MutantTree.inf'],
  ]),
  'forever-fall-03': new Map([
    ['Cogumelo', 'bin/Server/GameServer/Monster/5_Mush.inf'],
    ['Doral', 'bin/Server/GameServer/Monster/12_Doral.inf'],
    ['Sen', 'bin/Server/GameServer/Monster/7_Sen.inf'],
    ['Duende Mágico', 'bin/Server/GameServer/Monster/8_Egan.inf'],
    ['Duende Selvagem', 'bin/Server/GameServer/Monster/14_NorthGoblin.inf'],
    ['Coelho Mutante', 'bin/Server/GameServer/Monster/15_MutantRabie.inf'],
    ['Planta Mortífera', 'bin/Server/GameServer/Monster/17_HauntingMaple.inf'],
  ]),
  'forever-fall-04': new Map([
    ['Duende Selvagem', 'bin/Server/GameServer/Monster/14_NorthGoblin.inf'],
    ['Coelho Mutante', 'bin/Server/GameServer/Monster/15_MutantRabie.inf'],
    ['Arvore Mutante', 'bin/Server/GameServer/Monster/16_MutantTree.inf'],
    ['Esqueleto do Mal', 'bin/Server/GameServer/Monster/18_Skeleton.inf'],
    ['Cao Abelha', 'bin/Server/GameServer/Monster/22_BeeDog.inf'],
    ['Arvore Demoníaca', 'bin/Server/GameServer/Monster/28_DevilishTree.inf'],
  ]),
  'ruin-4': new Map([
    ['Minigue', 'bin/Server/GameServer/Monster/10_MiniG.inf'],
    ['Duende Macabro', 'bin/Server/GameServer/Monster/14_Hobgoblin.inf'],
    ['Lorde das Arvores', 'bin/Server/GameServer/Monster/28_PlantLord.inf'],
    ['Escorpiao', 'bin/Server/GameServer/Monster/27_Scorpion.inf'],
    ['Esqueleto', 'bin/Server/GameServer/Monster/18_Skeleton.inf'],
    ['Zumbi', 'bin/Server/GameServer/Monster/19_Zombie.inf'],
  ]),
  'ruin-3': new Map([
    ['Lorde das Arvores', 'bin/Server/GameServer/Monster/28_PlantLord.inf'],
    ['Arvore Mutante', 'bin/Server/GameServer/Monster/16_MutantTree.inf'],
    ['Esqueleto', 'bin/Server/GameServer/Monster/18_Skeleton.inf'],
    ['Zumbi', 'bin/Server/GameServer/Monster/19_Zombie.inf'],
    ['Barata Gigante', 'bin/Server/GameServer/Monster/21_Cokris.inf'],
    ['Mephit', 'bin/Server/GameServer/Monster/23_Mephit.inf'],
  ]),
  'ruin-2': new Map([
    ['Lorde das Arvores', 'bin/Server/GameServer/Monster/28_PlantLord.inf'],
    ['Zumbi', 'bin/Server/GameServer/Monster/19_Zombie.inf'],
    ['Barata Gigante', 'bin/Server/GameServer/Monster/21_Cokris.inf'],
    ['Mephit', 'bin/Server/GameServer/Monster/23_Mephit.inf'],
    ['Decoy', 'bin/Server/GameServer/Monster/31_Decoy.inf'],
    ['Ciclope', 'bin/Server/GameServer/Monster/33_Cyclops.inf'],
  ]),
  'ruin-1': new Map([
    ['Escorpiao', 'bin/Server/GameServer/Monster/27_Scorpion.inf'],
    ['Parasita', 'bin/Server/GameServer/Monster/30_Leech.inf'],
    ['Decoy', 'bin/Server/GameServer/Monster/31_Decoy.inf'],
    ['Bargon', 'bin/Server/GameServer/Monster/40_Bargon.inf'],
    ['Ciclope', 'bin/Server/GameServer/Monster/33_Cyclops.inf'],
    ['Arqueiro do Mal', 'bin/Server/GameServer/Monster/37_SkeletonArcher.inf'],
  ]),
  'de-1': new Map([
    ['Bargon', 'bin/Server/GameServer/Monster/40_Bargon.inf'],
    ['Ghoul', 'bin/Server/GameServer/Monster/32_Ghoul.inf'],
    ['Ciclope', 'bin/Server/GameServer/Monster/33_Cyclops.inf'],
    ['Besouro Blindado', 'bin/Server/GameServer/Monster/35_ArmoredBettle.inf'],
    ['Buma', 'bin/Server/GameServer/Monster/36_Buma.inf'],
    ['Arqueiro do Mal', 'bin/Server/GameServer/Monster/37_SkeletonArcher.inf'],
    ['Cripto', 'bin/Server/GameServer/Monster/38_Crypt.inf'],
  ]),
  'village-1': new Map([
    ['Zumbi', 'bin/Server/GameServer/Monster/19_Zombie.inf'],
    ['Mephit', 'bin/Server/GameServer/Monster/23_Mephit.inf'],
    ['Minigue Prateado', 'bin/Server/GameServer/Monster/25_MinigSilver.inf'],
    ['Bargon', 'bin/Server/GameServer/Monster/40_Bargon.inf'],
    ['Ghoul', 'bin/Server/GameServer/Monster/32_Ghoul.inf'],
  ]),
  'de-2': new Map([
    ['Bargon', 'bin/Server/GameServer/Monster/40_Bargon.inf'],
    ['Duende Lider', 'bin/Server/GameServer/Monster/43_MightyGoblin.inf'],
    ['Patrulheiro do Mal', 'bin/Server/GameServer/Monster/44_SkeletonRanger.inf'],
    ['Titan', 'bin/Server/GameServer/Monster/53_Titan.inf'],
    ['Cavaleiro Ciclope', 'bin/Server/GameServer/Monster/47_CyclopsKnight.inf'],
    ['Decapitador', 'bin/Server/GameServer/Monster/59_HeadCutter.inf'],
  ]),
  'de-3': new Map([
    ['Patrulheiro do Mal', 'bin/Server/GameServer/Monster/44_SkeletonRanger.inf'],
    ['Titan', 'bin/Server/GameServer/Monster/53_Titan.inf'],
    ['Cavaleiro Ciclope', 'bin/Server/GameServer/Monster/47_CyclopsKnight.inf'],
    ['Decapitador', 'bin/Server/GameServer/Monster/59_HeadCutter.inf'],
    ['Griven', 'bin/Server/GameServer/Monster/50_Greven.inf'],
    ['Centauro-S', 'bin/Server/GameServer/Monster/56_Avelisk-S.inf'],
  ]),
};
const originalIdByPWebName = originalIdByStage[stageName];
if (!originalIdByPWebName) throw new Error(`Stage PWeb sem mapa de identidade Original explícito: ${stageName}`);

const stage = JSON.parse(fs.readFileSync(path.join(root, `public/data/pweb/stages/${stageName}.json`), 'utf8'));
const monsters = JSON.parse(fs.readFileSync(path.join(root, 'game-data/monsters.json'), 'utf8'));
const combat = JSON.parse(fs.readFileSync(path.join(root, 'game-data/monster-combat.json'), 'utf8')).monsters;
const active = stage.population.monsters.filter(monster => monster.pct > 0);
const totalPct = active.reduce((sum, mob) => sum + mob.pct, 0);
if (stage.field.stage !== stageName || active.length !== originalIdByPWebName.size || active.some(mob => !Number.isInteger(mob.pct) || mob.pct < 0 || mob.pct > 100) || Math.abs(totalPct - 100) > active.length * 0.5) {
  throw new Error(`Roster PWeb de ${stageName} divergiu; atualize vínculos antes de gerar. Percentual ativo: ${totalPct}%.`);
}

const response = await fetch('https://pweb.world/api/wiki', {signal: AbortSignal.timeout(20000)});
if (!response.ok) throw new Error(`PWeb /api/wiki HTTP ${response.status}`);
const api = await response.json();
if (api.ok !== true || !Array.isArray(api.wiki?.monsters)) throw new Error('Formato inesperado no endpoint público PWeb /api/wiki.');

const localMonsterById = new Map(monsters.map(monster => [monster.id.toLowerCase(), monster]));
const entries = active.map(roster => {
  const publicMonster = api.wiki.monsters.find(monster => monster.name === roster.name);
  const originalMonsterId = originalIdByPWebName.get(roster.name);
  const originalMonster = localMonsterById.get(originalMonsterId.toLowerCase());
  const originalCombat = combat[originalMonsterId];
  if (!publicMonster || !originalMonster || !originalCombat) throw new Error(`Fonte incompleta para ${stageName}/${roster.name}.`);
  if (publicMonster.level !== roster.level) throw new Error(`Nível PWeb divergente em ${stageName}/${roster.name}.`);
  const parts = publicMonster.model.replaceAll('\\', '/').split('/');
  if (parts.length !== 4 || parts[0].toLowerCase() !== 'char' || parts[1].toLowerCase() !== 'monster' || !parts[3].toLowerCase().endsWith('.ini')) {
    throw new Error(`Caminho de modelo PWeb inesperado para ${roster.name}: ${publicMonster.model}`);
  }
  return {
    id: publicMonster.id,
    name: publicMonster.name,
    level: publicMonster.level,
    hp: publicMonster.hp,
    attack: publicMonster.attack,
    defense: publicMonster.defense,
    absorb: publicMonster.absorb,
    block: publicMonster.block,
    model: publicMonster.model,
    slug: parts[2].toLowerCase(),
    package: parts[3].slice(0, -4).toLowerCase(),
    originalMonsterId,
    originalExp: originalMonster.exp,
    originalRuntime: {
      attackRating: originalCombat.attackRating,
      attackRange: originalCombat.attackRange,
      attackSpeed: originalCombat.attackSpeed,
      sight: originalCombat.sight,
      movePower: originalCombat.movePower ?? null, moveSpeed: originalCombat.moveSpeed ?? null,
    },
  };
});

const output = {
  schema: 'PWEB_STAGE_MONSTERS_V1',
  stage: stageName,
  source: 'https://pweb.world/api/wiki and https://pweb.world/api/map-spawns',
  capturedAt: new Date().toISOString(),
  percentageTotal: totalPct,
  note: 'PWeb supplies identity, combat values and model path. originalExp and originalRuntime are explicitly joined from the local Original client/server corpus by verified monster INF identity.',
  monsters: entries,
};
const outputPath = path.join(root, `game-data/${stageName === 'fore-2' ? 'pweb-bamboo-monsters' : `pweb-${stageName}-monsters`}.json`);
fs.writeFileSync(outputPath, JSON.stringify(output, null, 2) + '\n');
console.log(JSON.stringify({path: outputPath, stage: stageName, capturedAt: output.capturedAt, percentageTotal: totalPct, monsters: entries.map(({name, level, slug, package: pkg, originalMonsterId}) => ({name, level, identity: `${slug}/${pkg}`, originalMonsterId}))}));
