import {createAuthorityRngFromAdapter,createAuthorityStoreWithAdapters} from './runtime-authority-core.mjs';

const FIGHTER_37=Object.freeze({classification:'QA_CANONICAL_CHARACTER_FIXTURE',classId:'fighter',level:37,
  allocatedStats:Object.freeze({strength:72,spirit:0,talent:35,dexterity:0,health:0})});
const FIGHTER_80=Object.freeze({classification:'QA_CANONICAL_CHARACTER_FIXTURE',classId:'fighter',level:80,
  allocatedStats:Object.freeze({strength:152,spirit:0,talent:59,dexterity:0,health:0})});
const exactDefinitionId=code=>`bin/Server/GameServer/OpenItem/${code}.txt`;

export function createDeterministicAuthorityRng({streamValues={}}={}) {
  const streams=['accuracy','damage','critical','server','item','combat','potion','starterGold'];
  const queues=Object.fromEntries(streams.map(stream=>[stream,[...(streamValues[stream]??[])]]));
  const indices=Object.fromEntries(streams.map(stream=>[stream,0]));
  const scriptedResults=Object.fromEntries(streams.map(stream=>[stream,[]]));
  const observedCounts=Object.fromEntries(streams.map(stream=>[stream,0]));
  const adapter=createAuthorityRngFromAdapter(stream=>{
    const queue=queues[stream],index=indices[stream]++;
    return queue[index]??0;
  });
  const nextIntInclusive=(stream,min,max)=>{
    if(!Object.hasOwn(scriptedResults,stream))throw new TypeError('Unknown QA RNG stream');
    if(!Number.isInteger(min)||!Number.isInteger(max)||max<min)throw new RangeError('QA RNG interval must be ordered and inclusive');
    const direct=scriptedResults[stream];
    if(direct.length){
      const value=direct.shift();
      if(value<min||value>max)throw new RangeError(`Scripted QA ${stream} result ${value} is outside ${min}..${max}`);
      observedCounts[stream]+=1;return value;
    }
    const before=adapter.streamCounts()[stream],value=adapter.nextIntInclusive(stream,min,max);
    observedCounts[stream]+=adapter.streamCounts()[stream]-before;return value;
  };
  const setNextResults=values=>{
    if(!values||typeof values!=='object'||Array.isArray(values))return {status:'INVALID_QA_RNG_SCRIPT'};
    for(const [stream,results] of Object.entries(values)){
      if(!Object.hasOwn(scriptedResults,stream)||!Array.isArray(results)||!results.every(Number.isInteger))return {status:'INVALID_QA_RNG_SCRIPT',stream};
      scriptedResults[stream]=[...results];
    }
    return {status:'QA_RNG_RESULTS_SCRIPTED',remaining:Object.fromEntries(streams.map(stream=>[stream,scriptedResults[stream].length]))};
  };
  return Object.freeze({nextIntInclusive,streamCounts:()=>Object.freeze({...observedCounts}),setNextResults});
}

let qaStoreSequence=0;
/** @param {{session:object,itemCatalog:object[],rng?:Readonly<{nextIntInclusive:(stream:string,min:number,max:number)=>number}>,sourceClock?:()=>number,groundTerrainResolver?:(position:{x:number,y:number,z:number},objHeight:number)=>number|null}} options */
export function createQaAuthorityStore({session,itemCatalog,rng=createDeterministicAuthorityRng(),sourceClock=()=>0,groundTerrainResolver}={}) {
  const nonce=`qa-${++qaStoreSequence}`;
  let id=0;
  return createAuthorityStoreWithAdapters({session,itemCatalog,rng,idFactory:kind=>`${kind}:${nonce}:${++id}`,
    qaFixture:{classification:'QA_CANONICAL_CHARACTER_FIXTURE'},sourceClock,groundTerrainResolver});
}

export function loadQaCanonicalFighter(store,{level=37,equipArmor=false}={}) {
  const fixture=level===80?FIGHTER_80:level===37?FIGHTER_37:null;
  if(!fixture)return {status:'UNSUPPORTED_QA_FIXTURE_LEVEL'};
  const loaded=store._qaApplyCharacterFixture(fixture);
  if(loaded.status!=='QA_CHARACTER_FIXTURE_LOADED')return loaded;
  const weapon=store.createItemInstance(exactDefinitionId('WA108'),{classification:fixture.classification});
  if(weapon.status!=='ITEM_INSTANCE_CREATED')return weapon;
  const equippedWeapon=store.equipItem(weapon.itemInstance.instanceId,'RHAND');
  if(equippedWeapon.status!=='EQUIPPED')return equippedWeapon;
  let armor=null;
  if(equipArmor){
    const armorItem=store.createItemInstance(exactDefinitionId('DA118'),{classification:fixture.classification});
    if(armorItem.status!=='ITEM_INSTANCE_CREATED')return armorItem;
    armor=store.equipItem(armorItem.itemInstance.instanceId,'ARMOR');
    if(armor.status!=='EQUIPPED')return armor;
  }
  return {status:'QA_CANONICAL_FIGHTER_READY',classification:fixture.classification,character:store.getSnapshot().character,
    weapon:equippedWeapon.itemInstance,armor:armor?.itemInstance??null,combatSnapshot:store.getPlayerCombatSnapshot()};
}

export function loadQaCanonicalMonsen(store,entities) {
  const registered=store.syncMapMonsterEntities(entities);
  const first=store.getMonsterForEntity(entities[0]?.id);
  return {status:first?'QA_CANONICAL_MONSEN_READY':'QA_CANONICAL_MONSEN_UNAVAILABLE',classification:'QA_CANONICAL_MONSTER_FIXTURE',
    registration:registered[0]??null,monsterInstance:first};
}
