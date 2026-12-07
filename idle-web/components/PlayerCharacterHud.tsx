'use client';

import {useCallback, useEffect, useState, useSyncExternalStore} from 'react';
import {SOURCE_EXP_LEVEL_THRESHOLDS} from '../lib/gameplay/experience-source.mjs';
import {getCharacterPortraitSnapshot} from './PlayerInventoryPanel';

function readCharacterHudSnapshot(authorityStore:any) {
  const snapshot = authorityStore?.getSnapshot?.();
  const character = snapshot?.character;
  if (!character) return JSON.stringify(null);
  const hp = Number.isFinite(character.currentHp) && Number.isFinite(character.maxHp)
    ? {current:Math.max(0,Math.trunc(character.currentHp)),maximum:Math.max(0,Math.trunc(character.maxHp))} : null;
  const mp = Number.isFinite(character.currentMp) && Number.isFinite(character.maxMp)
    ? {current:Math.max(0,Math.trunc(character.currentMp)),maximum:Math.max(0,Math.trunc(character.maxMp))} : null;
  return JSON.stringify({name:character.characterName??character.name??'Adventurer',className:character.className??character.classId??'Unknown',
    level:character.level,experience:character.experience??character.xp??null,nextLevelExperience:character.nextLevelExperience??null,
    inventoryCount:snapshot.inventory?.occupiedSlots??snapshot.inventory?.items?.length??0,hp,mp,gold:character.currency?.gold??0});
}

export default function PlayerCharacterHud({authorityStore, inventoryOpen, onToggleInventory, characterOpen, onToggleCharacter, playerMetadata}:{authorityStore:any;inventoryOpen:boolean;onToggleInventory:()=>void;characterOpen:boolean;onToggleCharacter:()=>void;playerMetadata:any}) {
  const subscribe = useCallback((listener:()=>void)=>authorityStore?.subscribe?.(listener)??(()=>{}),[authorityStore]);
  const getSnapshot = useCallback(()=>readCharacterHudSnapshot(authorityStore),[authorityStore]);
  const serialized = useSyncExternalStore(subscribe,getSnapshot,getSnapshot);
  const state = JSON.parse(serialized??'null');
  const [portrait,setPortrait]=useState<string|null>(null);
  const portraitAssetBase=playerMetadata?.assetBase;
  const portraitModel=playerMetadata?.head?.model;
  useEffect(()=>{
    let active=true;
    setPortrait(null);
    if(typeof portraitAssetBase==='string'&&typeof portraitModel==='string'){
      void getCharacterPortraitSnapshot(portraitAssetBase,portraitModel).then(value=>{if(active)setPortrait(value);});
    }
    return()=>{active=false;};
  },[portraitAssetBase,portraitModel]);
  if (!state) return null;

  const level = Number.isInteger(state.level) ? state.level : 1;
  const gold=Number.isSafeInteger(state.gold)&&state.gold>=0?state.gold:0;
  const formattedGold=new Intl.NumberFormat('pt-BR',{maximumFractionDigits:0}).format(gold);
  const experience = Number.isSafeInteger(state.experience) ? state.experience : null;
  const next = Number.isSafeInteger(state.nextLevelExperience) ? state.nextLevelExperience : null;
  const levelStart = SOURCE_EXP_LEVEL_THRESHOLDS[level-1];
  const xpPercent = experience!==null && next!==null && Number.isSafeInteger(levelStart) && next>levelStart
    ? Math.max(0,Math.min(100,(experience-levelStart)/(next-levelStart)*100)) : next===null ? 100 : 0;

  return <header className="player-game-hud" data-testid="player-hud">
    <div className="player-game-hud__crest" aria-hidden="true">{portrait?<img src={portrait} alt=""/>:String(state.name).slice(0,1).toUpperCase()}</div>
    <div className="player-game-hud__content">
      <div className="player-game-hud__identity">
        <strong>{state.name}</strong>
        <span>{state.className} · Level {level}</span>
        <span className="player-game-hud__wallet" data-testid="player-wallet" aria-label={`${formattedGold} Ouro`}><i aria-hidden="true">●</i> {formattedGold} Ouro</span>
      </div>
      <div className="player-game-hud__resources">
        <div className="player-game-hud__resource player-game-hud__resource--hp" aria-label={state.hp?`HP ${state.hp.current} of ${state.hp.maximum}`:'HP unavailable from source'}>
          <div className="player-game-hud__resource-label"><span>HP</span><span>{state.hp?`${state.hp.current} / ${state.hp.maximum}`:'— / —'}</span></div>
          <div className="player-game-hud__track" aria-disabled={!state.hp}><span style={{width:state.hp?`${state.hp.maximum?state.hp.current/state.hp.maximum*100:0}%`:'0%'}}/></div>
        </div>
        <div className="player-game-hud__resource player-game-hud__resource--mp" aria-label={state.mp?`MP ${state.mp.current} of ${state.mp.maximum}`:'MP unavailable from source'}>
          <div className="player-game-hud__resource-label"><span>MP</span><span>{state.mp?`${state.mp.current} / ${state.mp.maximum}`:'— / —'}</span></div>
          <div className="player-game-hud__track" aria-disabled={!state.mp}><span style={{width:state.mp?`${state.mp.maximum?state.mp.current/state.mp.maximum*100:0}%`:'0%'}}/></div>
        </div>
        <div className="player-game-hud__resource player-game-hud__resource--xp">
          <div className="player-game-hud__resource-label"><span>XP</span><span data-testid="player-xp">{experience===null?'—':experience} / {next===null?'MAX':next}</span></div>
          <div className="player-game-hud__track" aria-label={next===null?'Maximum level':`${xpPercent.toFixed(1)} percent to next level`}><span style={{width:`${xpPercent}%`}}/></div>
        </div>
      </div>
      {!state.hp&&!state.mp&&<small className="player-game-hud__unavailable">HP and MP are unavailable for this class in the local source table.</small>}
    </div>
    <div className="player-game-hud__actions">
      <button type="button" data-testid="inventory-toggle" aria-expanded={inventoryOpen} onClick={onToggleInventory}>Bag · {state.inventoryCount} <kbd>I</kbd></button>
      <button type="button" data-testid="character-toggle" aria-expanded={characterOpen} onClick={onToggleCharacter}>Character <kbd>C</kbd></button>
    </div>
  </header>;
}
