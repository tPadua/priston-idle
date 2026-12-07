import { adjustMenuResource, recordMenuEvent } from './menu-telemetry.mjs';

export const MENU_SOUND_IDS=Object.freeze({
  3:{file:'wav/Button.wav',event:'button-confirm'},
  4:{file:'wav/New.wav',event:'new-character'},
  5:{file:'wav/CharacterDelete.WAV',event:'character-delete'},
  6:{file:'wav/ButtonBack.wav',event:'back-cancel'},
  7:{file:'wav/CharacterSelect.wav',event:'character-select'},
  8:{file:'wav/NewChar.wav',event:'creation-ambience'},
  9:{file:'wav/Fire.wav',event:'creation-fire'},
  10:{file:'wav/Thunder.wav',event:'creation-thunder'},
  11:{file:'wav/GameStart.wav',event:'game-start'},
  12:{file:'wav/Login.wav',event:'login'}
});

export function soundForId(id){return MENU_SOUND_IDS[id]??null;}
export function playMenuSound(id,volume=.55){
  const sound=soundForId(id);if(!sound||typeof Audio==='undefined')return false;
  const audio=new Audio(`/menu-assets/${sound.file}`);audio.volume=volume;
  let active=false,cleaned=false;
  const finish=()=>{
    if(cleaned)return;
    cleaned=true;
    if(active){active=false;adjustMenuResource('activeAudioNodes',-1);}
    audio.removeEventListener('playing',onPlaying);
    audio.removeEventListener('ended',finish);
    audio.removeEventListener('error',onError);
    adjustMenuResource('eventListeners',-3);
  };
  const onPlaying=()=>{if(active)return;active=true;adjustMenuResource('activeAudioNodes',1);};
  const onError=()=>{recordMenuEvent('consoleErrors');adjustMenuResource('runtimeAssetFailures',1);finish();};
  audio.addEventListener('playing',onPlaying);
  audio.addEventListener('ended',finish);
  audio.addEventListener('error',onError);
  adjustMenuResource('eventListeners',3);
  audio.play().catch(()=>finish());
  return true;
}
