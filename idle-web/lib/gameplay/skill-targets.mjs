const elementGroups={fire:['FIRE_BOLT','FIRE_BALL','FIRE_JAVELIN','RAGE_OF_ZECRAM','ELEMENTAL_SHOT','FLAME_WAVE','M_METEO','BOMB_SHOT'],ice:['GROUND_PIKE','GLACIAL_SPIKE','FROST_JAVELIN'],lightning:['SPARK','IMPULSION','DIVINE_LIGHTNING','CHAIN_LIGHTNING','LIGHTNING_JAVELIN'],poison:['VENOM_SPEAR']};
export function skillElement(code){const token=code.replace(/^SKILL_/,'');return Object.entries(elementGroups).find(([,list])=>list.includes(token))?.[0]??null;}
export function skillTargetCondition(plan,target,affinity){
 if(plan.code==='SKILL_SOUL_SUCKER')return Number.isFinite(target?.hp)&&Number.isFinite(target?.maxHp)&&target.hp>target.maxHp/2&&affinity!=='undead';
 if(plan.code==='SKILL_EXTINCTION')return affinity==='undead';
 return true;
}
export function selectSkillTargets(plan,monsters,caster,target){
 const eligible=monsters.filter(m=>m.alive&&!m.loading&&!m.friendly),centre=plan.selfArea?caster:target?.position??caster;
 const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
 if(plan.code==='SKILL_SOUL_SUCKER'&&target){
   const dx=target.position.x-caster.x,dz=target.position.z-caster.z,length=Math.hypot(dx,dz)||1,ux=dx/length,uz=dz/length;
   return eligible.filter(m=>{const x=m.position.x-caster.x,z=m.position.z-caster.z,along=x*ux+z*uz,side=Math.abs(x*uz-z*ux);return along>=0&&along<=200&&side<=30;}).sort((a,b)=>distance(a.position,caster)-distance(b.position,caster)).slice(0,plan.targets);
 }
 if(plan.code==='SKILL_CHAIN_LIGHTNING'){
   const selected=[];let at=target;
   while(at&&selected.length<plan.targets){selected.push(at);at=eligible.filter(m=>!selected.includes(m)&&distance(m.position,at.position)<=plan.area).sort((a,b)=>distance(a.position,at.position)-distance(b.position,at.position))[0];}return selected;
 }
 if(['SKILL_PERFORATION','SKILL_PHOENIX_SHOT','SKILL_FLAME_WAVE'].includes(plan.code)&&target){
   const dx=centre.x-caster.x,dz=centre.z-caster.z,length=Math.hypot(dx,dz)||1,ux=dx/length,uz=dz/length;
   return eligible.filter(m=>{const x=m.position.x-caster.x,z=m.position.z-caster.z,along=x*ux+z*uz,side=Math.abs(x*uz-z*ux);return along>=0&&along<=Math.max(plan.range,length)+plan.area&&side<=Math.max(20,plan.area*.5);}).sort((a,b)=>distance(a.position,caster)-distance(b.position,caster)).slice(0,plan.targets);
 }
 return (plan.area?eligible.filter(m=>distance(m.position,centre)<=plan.area):target?[target]:[]).sort((a,b)=>distance(a.position,centre)-distance(b.position,centre)).slice(0,plan.targets);
}
