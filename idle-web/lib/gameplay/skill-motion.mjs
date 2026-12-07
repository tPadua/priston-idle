import catalog from '../../public/data/pweb-skills-v1.json' with {type:'json'};
// SkillSub.cpp calls CHRMOTION_STATE_ATTACK / RetryPlayAttack for these skills.
const basic=new Set(['RAVING','CRITICAL_HIT','EXPANSION','WIND_ARROW','PERFECT_AIM','AVALANCHE','FARINA','VIGOR_SPEAR','FIRE_JAVELIN'].map(s=>'SKILL_'+s));
const exact={SKILL_TRIPLE_IMPACT:'TripleImpact',SKILL_ELEMENTAL_SHOT:'ElementalShot',SKILL_BOMB_SHOT:'BombShot',SKILL_PERFORATION:'Perforation',SKILL_DIVINE_PIERCING:'DIVINEPIERCING'};
export function skillMotionRequest(code){return basic.has(code)?{type:'attack',label:null}:{type:'skill',label:exact[code]??catalog.rows.find(r=>r.code===code)?.publicVisualMotion??null};}
