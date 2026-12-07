'use client';

import {useCallback,useSyncExternalStore} from 'react';

function readCharacterPanelSnapshot(authorityStore:any) {
  const snapshot=authorityStore?.getSnapshot?.();
  const character=snapshot?.character;
  if(!character)return JSON.stringify(null);
  return JSON.stringify({character:{...character,stats:character.stats??{}},combat:authorityStore?.getPlayerCombatSnapshot?.()??null});
}

function present(value:any) {
  if(value===null||value===undefined)return null;
  if(Array.isArray(value))return value.join(' – ');
  if(typeof value==='object')return JSON.stringify(value);
  return String(value);
}

export default function PlayerCharacterPanel({authorityStore,onClose}:{authorityStore:any;onClose:()=>void}) {
  const subscribe=useCallback((listener:()=>void)=>authorityStore?.subscribe?.(listener)??(()=>{}),[authorityStore]);
  const getSnapshot=useCallback(()=>readCharacterPanelSnapshot(authorityStore),[authorityStore]);
  const state=JSON.parse(useSyncExternalStore(subscribe,getSnapshot,getSnapshot)??'null');
  if(!state)return null;
  const character=state.character;
  const stats=character.stats??{};
  const statRows=[['Strength',stats.strength],['Spirit',stats.spirit],['Talent',stats.talent],['Agility',stats.dexterity],['Health',stats.health]] as const;
  const combat=state.combat??{};
  const optionalCombat=[['Attack Rating',combat.attackRating],['Damage Range',combat.damageRange],['Defense',combat.defence],['Absorption',combat.absorption],['Critical',combat.critical],['Attack Speed',combat.attackSpeed]]
    .filter(([,value])=>value!==null&&value!==undefined);
  return <aside className="player-character-panel" role="dialog" aria-label="Character" data-testid="player-character-panel">
    <header className="player-character-panel__header">
      <div><span className="player-character-panel__eyebrow">CHARACTER</span><h2>{character.name}</h2><p>{character.className} · Level {character.level}</p></div>
      <button type="button" data-testid="character-close" aria-label="Close character panel" onClick={onClose}>×</button>
    </header>
    <div className="player-character-panel__resources">
      <div><span>XP</span><strong>{present(character.experience)??'—'} / {present(character.nextLevelExperience)??'MAX'}</strong></div>
      <div><span>HP</span><strong>{Number.isFinite(character.currentHp)&&Number.isFinite(character.maxHp)?`${character.currentHp} / ${character.maxHp}`:'—'}</strong></div>
      <div><span>MP</span><strong>{Number.isFinite(character.currentMp)&&Number.isFinite(character.maxMp)?`${character.currentMp} / ${character.maxMp}`:'—'}</strong></div>
    </div>
    <section className="player-character-panel__stats" aria-label="Character attributes">
      <h3>Attributes</h3>
      {statRows.map(([label,value])=><div key={label}><span>{label}</span><strong>{present(value)??'—'}</strong></div>)}
    </section>
    {optionalCombat.length>0&&<section className="player-character-panel__stats" aria-label="Canonical combat stats">
      <h3>Combat</h3>
      {optionalCombat.map(([label,value])=><div key={label}><span>{label}</span><strong>{present(value)}</strong></div>)}
    </section>}
    <small>Read only · attributes come from the current runtime character.</small>
  </aside>;
}
