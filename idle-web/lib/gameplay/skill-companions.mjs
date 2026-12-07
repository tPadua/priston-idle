import {GroundChase} from './ground-chase.mjs';
import {rollPlayerAttack,rollMonsterAttack} from './combat-rolls-source.mjs';

export const COMPANION_NAMES={golem:'Golem Metálico',wolverine:'Wolverine',elemental:'Chama Elemental',hawk:'Falcão Vigia',falcon:'Falcão',golden_falcon:'Falcão Dourado',muspell:'Muspell',sword:'Espada Dançante',hopy:'Hopy',hobgoblin:'Duende Macabro'};
const grounded=kind=>['golem','wolverine','elemental','hopy','hobgoblin'].includes(kind);
const crystalKinds=new Set(['hopy','hobgoblin']);
/** Local summon policy; stat tables come from the original source, movement/AI timing is local. */
export class SkillCompanions{
  actors=new Map();serial=0;
  summon(plan,owner,now){
    for(const [id,actor]of this.actors)if(actor.kind===plan.companion||(crystalKinds.has(actor.kind)&&crystalKinds.has(plan.companion))||(['hawk','falcon','golden_falcon'].includes(actor.kind)&&['hawk','falcon','golden_falcon'].includes(plan.companion)))this.actors.delete(id);
    const actor={id:'summon-'+(++this.serial),kind:plan.companion,name:COMPANION_NAMES[plan.companion],code:plan.code,plan,position:{x:owner.x,y:owner.y,z:owner.z},hp:plan.petLife||null,maxHp:plan.petLife||null,grounded:grounded(plan.companion),expiresAt:now+plan.durationMs,readyAt:now+plan.intervalMs,state:'stand',targetId:null,chase:new GroundChase({cellSize:64,margin:1500,maxExpanded:7000,maxGroundQueries:400000,maxDrop:10})};this.actors.set(actor.id,actor);return actor;
  }
  damage(id,monster,rng){const actor=this.actors.get(id);if(!actor||!actor.hp)return null;const hit=rollMonsterAttack({monster,player:{level:actor.level??1,defence:actor.plan.petDefence,absorption:actor.plan.petAbsorption??0},rng});actor.hp=Math.max(0,actor.hp-hit.damage);actor.state=actor.hp?'damage':'dead';if(!actor.hp)this.actors.delete(id);return hit;}
  tick({owner,alive,level,monsters,selectedId,now,dt,getGroundHeight,rng,hit}){
    if(!alive){this.actors.clear();return;}
    for(const [id,a]of this.actors){
      if(now>=a.expiresAt){this.actors.delete(id);continue;}a.level=a.plan.petLevel??level;
      if(!a.grounded)a.position.y=owner.y;
      const enemies=monsters.filter(m=>m.alive&&!m.loading&&!m.friendly&&Math.hypot(m.position.x-owner.x,m.position.z-owner.z)<400);
      const target=enemies.find(m=>m.id===selectedId)??enemies.sort((x,y)=>Math.hypot(x.position.x-a.position.x,x.position.z-a.position.z)-Math.hypot(y.position.x-a.position.x,y.position.z-a.position.z))[0];
      a.lookAt=target?.position??owner;
      a.targetId=a.plan.petDamage>0?target?.id??null:null;
      const desired=a.grounded&&target?target.position:{x:owner.x+35,y:owner.y,z:owner.z+30};
      const distance=Math.hypot(desired.x-a.position.x,desired.z-a.position.z),reach=a.plan.petAttackRange??(a.grounded?38:260);
      const needsMove=a.grounded?distance>(target?reach:60):Math.hypot(a.position.x-owner.x,a.position.z-owner.z)>70;
      a.state='stand';
      if(needsMove){const budget=Math.min(100*dt,Math.max(0,distance-(target?reach*.65:30)));const next=a.grounded?a.chase.next(a.position,desired,budget,now,getGroundHeight):{x:a.position.x+(desired.x-a.position.x)*Math.min(1,budget/Math.max(1,distance)),y:owner.y,z:a.position.z+(desired.z-a.position.z)*Math.min(1,budget/Math.max(1,distance))};if(next){a.position=next;a.state='walk';}}
      if(target&&a.plan.petDamage>0&&Math.hypot(target.position.x-a.position.x,target.position.z-a.position.z)<=reach&&now>=a.readyAt){
        a.readyAt=now+a.plan.intervalMs;a.state='attack';const spawn=target.fieldSpawn;
        const damage=spawn?rollPlayerAttack({attacker:{level:a.level,attackRating:a.plan.petHit||5000,damageRange:[Math.floor(a.plan.petDamage),Math.ceil(a.plan.petDamage)]},target:{level:spawn.level,defence:spawn.combat.defence,absorption:spawn.combat.absorption,maxHp:target.maxHp},rng}).damage:a.plan.petDamage;
        hit(target.id,damage,now,undefined,['SKILL_METAL_GOLEM','SKILL_RECALL_WOLVERIN','SKILL_FIRE_ELEMENTAL'].includes(a.code)?a.code:undefined);
      }
    }
  }
  clear(){this.actors.clear();}
}
