import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import {register} from 'node:module';

register(new URL('./pweb-typescript-extension-loader.mjs',import.meta.url),import.meta.url);
const traits=JSON.parse(fs.readFileSync(new URL('../game-data/pweb-monster-combat-traits.json',import.meta.url),'utf8'));
const wiki=JSON.parse(fs.readFileSync(new URL('../../../PWEB_LIVE/2026-11-06/files/pweb.world/api/wiki.json',import.meta.url),'utf8')).wiki.monsters;
const {getMonsterCombatTraits}=await import('../lib/gameplay/monster-combat-traits.mjs');
const {findClassSkill,skillPlan,skillDamageAgainst}=await import('../lib/gameplay/class-skills.mjs');
const {skillTargetCondition}=await import('../lib/gameplay/skill-targets.mjs');

test('índice preserva os 208 campos públicos de afinidade e resistência por ID PWeb',()=>{
 const bytes=fs.readFileSync(new URL('../../../PWEB_LIVE/2026-11-06/files/pweb.world/api/wiki.json',import.meta.url));
 assert.equal(traits.snapshotSha256,crypto.createHash('sha256').update(bytes).digest('hex'));
 assert.equal(Object.keys(traits.monsters).length,208);
 assert.equal(Object.values(traits.monsters).filter(row=>row.undead).length,40);
 for(const row of wiki.filter(monster=>typeof monster.undead==='boolean'&&monster.resist)){
  assert.deepEqual(traits.monsters[row.id],{name:row.name,maps:row.maps,undead:row.undead,resist:row.resist},row.id);
 }
});

test('skills resolvem mortos-vivos e resistência PWeb sem inventar tipo demoníaco',()=>{
 const ashMiner=getMonsterCombatTraits('dn-monster-178');
 assert.equal(ashMiner.source,'PWEB_WIKI');assert.equal(ashMiner.kind,'undead');assert.equal(ashMiner.resistances.fire,50);assert.equal(ashMiner.resistances.ice,100);
 const iceSerpent=getMonsterCombatTraits('dn-monster-179');
 assert.equal(iceSerpent.source,'PWEB_WIKI');assert.equal(iceSerpent.kind,undefined);assert.equal(iceSerpent.resistances.ice,100);
 const extinction={code:'SKILL_EXTINCTION'},target={hp:100,maxHp:100};
 assert.equal(skillTargetCondition(extinction,target,ashMiner.kind),true);
 assert.equal(skillTargetCondition(extinction,target,iceSerpent.kind),false);
 const fire=skillPlan(findClassSkill('magician','SKILL_FIRE_BOLT'),1,100),spawn={level:118,combat:{defence:0,absorption:0}},stats={level:90,attackRating:5000,skillModifiers:{}};
 const minimumRng={nextIntInclusive:(_name,min)=>min};
 const neutral=skillDamageAgainst(fire,stats,spawn,10000,minimumRng,'undead',{});
 const resisted=skillDamageAgainst(fire,stats,spawn,10000,minimumRng,'undead',ashMiner.resistances);
 assert.ok(resisted<neutral,'Fire Bolt honors the PWeb fire resistance');
});

test('ficha Original prevalece quando o ator também tem identidade pública PWeb',()=>{
 const source=getMonsterCombatTraits('bin/Server/GameServer/Monster/4_ZZangPy.inf','dn-monster-178');
 assert.equal(source.source,'ORIGINAL_INF');assert.equal(source.kind,'other');assert.notEqual(source.resistances.fire,50);
});
