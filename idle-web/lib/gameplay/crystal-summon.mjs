const CRYSTALS=Object.freeze({
  GP101:Object.freeze({kind:'hopy',name:'Hopy',requiredLevel:1,petLevel:4,damage:Object.freeze([3,4]),attackRating:190,defence:50,baseHp:150,absorption:5,attackRange:30}),
  GP102:Object.freeze({kind:'hobgoblin',name:'Duende Macabro',requiredLevel:8,petLevel:14,damage:Object.freeze([8,12]),attackRating:450,defence:90,baseHp:260,absorption:4,attackRange:45}),
});

/** Source-backed monster crystal facts; duration and HP scale with the user's level. */
export function crystalSummonProfile(code,userLevel){
  const crystal=CRYSTALS[String(code).toUpperCase()];
  if(!crystal)return {ok:false,error:'CRYSTAL_UNSUPPORTED'};
  if(!Number.isSafeInteger(userLevel)||userLevel<crystal.requiredLevel)return {ok:false,error:'LEVEL_TOO_LOW',requiredLevel:crystal.requiredLevel};
  return {ok:true,itemCode:String(code).toUpperCase(),kind:crystal.kind,name:crystal.name,petLevel:crystal.petLevel,damage:[...crystal.damage],attackRating:crystal.attackRating,defence:crystal.defence,maxHp:crystal.baseHp+userLevel*3,absorption:crystal.absorption,attackRange:crystal.attackRange,durationMs:(240+userLevel*2)*1000};
}

export function crystalCodes(){return Object.keys(CRYSTALS);}
