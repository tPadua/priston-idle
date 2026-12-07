'use client';

import StageViewer from './StageViewer';
import PlayerInventoryPanel from './PlayerInventoryPanel';
import PlayerCharacterHud from './PlayerCharacterHud';
import PlayerHotbar from './PlayerHotbar';
import PlayerCharacterPanel from './PlayerCharacterPanel';
import mapCatalog from '../game-data/maps.json';
import {useCallback,useEffect,useMemo,useRef,useState} from 'react';
import type {Input} from '../lib/fighter-movement';
import { MAP19_DEFAULT_PLAYER_ENTRY, MAP19_PLAYER_ENTRIES, toMap19PlayerSpawn } from '../lib/map19-player-entry.mjs';
import { resolveMap19MonsterEntities } from '../lib/gameplay/monster-spawn-runtime.mjs';
import { resolvePrisonIdleEncounterEntities } from '../lib/gameplay/prisonidle-encounters.mjs';
import { worldDistance } from '../lib/gameplay/monster-entity.mjs';
import { sourceFixedToWorld } from '../lib/world-coordinate-contract.mjs';
import { MAP19_DIRECTION_RUNTIME_QA, horizontalDirectionMeasurement } from '../lib/gameplay/player-direction-runtime-qa.mjs';
import masterCharacters from '../generated-assets/game/playable-character-master-catalog.json';
import recoveryCharacters from '../generated-assets/game/playable-character-recovery-catalog.json';
import {resolveCharacterRuntime} from '../lib/gameplay/character-runtime-resolver.mjs';
import itemCatalog from '../game-data/items.json';
import {MENU_GAME_BOOTSTRAP_KEY} from '../lib/menu/local-menu-session.mjs';
import {createHoverQaRuntimeAuthorityStore,createRuntimeAuthorityStore,SOURCE_CLASS_BASE_STATS} from '../lib/gameplay/runtime-authority.mjs';
import {createQaAuthorityStore,loadQaCanonicalFighter,loadQaCanonicalMonsen} from '../lib/gameplay/runtime-authority-qa.mjs';
import {GROUND_ITEM_QA_SENTINELS} from '../lib/item-world-runtime-qa.mjs';
import {visibleQaFixtures} from '../lib/gameplay/player-world-input.mjs';
import {createWorldSoakTelemetry, WORLD_SOAK_COUNTER_KEYS} from '../lib/gameplay/world-soak-telemetry.mjs';
import {LEVEL_UP_FEEDBACK_DURATION_MS,resolveCanonicalLevelUpFeedback} from '../lib/gameplay/level-up-feedback.mjs';
import {configureGameAudio,playGameAudio} from '../lib/gameplay/game-audio.mjs';
import {PRISONIDLE_AUTO_HUNT_HOME_RADIUS_V1,PRISONIDLE_AUTO_HUNT_RANGE_LEVELS_V1,PRISONIDLE_AUTO_HUNT_TARGET_RANGE_V1,PRISONIDLE_AUTO_HUNT_LOOT_RANGE_V1,prisonIdleAutoHuntManualOverrideReason} from '../lib/gameplay/auto-hunt-v1.mjs';
import stageMetadata from '../generated-assets/game/stages/19/metadata.json';
import secondStageMetadata from '../generated-assets/game/stages/2/metadata.json';
import slabOriginalMonsterRoster from '../game-data/slab-original-monster-roster.json';
import ancientwOriginalMonsterRoster from '../game-data/ancientw-original-monster-roster.json';
import ancientwPublicStage from '../public/data/pweb/stages/ancientw.json';
import {resolveSlabMonsterVisualFixture} from '../lib/gameplay/slab-monster-visual-fixture.mjs';
import {resolveAncientwMonsterVisualFixture} from '../lib/gameplay/ancientw-monster-visual-fixture.mjs';

const spawn = toMap19PlayerSpawn(MAP19_DEFAULT_PLAYER_ENTRY);
const facingSamples = [0, 1024, 2048, 3072];
const MAP2_ENTRY = {index: 0, sourceX: 1350, sourceZ: -13672, terrainHeightFixed: 62092, terrainValid: true};
const QA_A = {x: -395008, y: 211030, z: 13397248};
const QA_B = {x: -394000, y: 210983, z: 13398000};
const QA_C = {x: -393000, y: 210861, z: 13400000};
const INVALID_TERRAIN_ROUTE = {start: QA_A, destination: {x: -430848, y: -51200, z: 13397248, mode: 'WALK' as const}};
const CLASS_MOVEMENT_ROUTES = [
  ...['mechanician','archer','pikeman','atalanta','knight','magician','priestess','assassin','shaman'].flatMap(classId => [0,1,4].map(routeIndex => ({classId,routeIndex}))),
  ...['mechanician','archer','pikeman','atalanta','knight','magician','priestess'].map(classId => ({classId,routeIndex:8}))
];
const MAP19_SOURCE_MONSTERS = resolveMap19MonsterEntities();
const NO_MONSTERS: any[] = [];
const NO_QA_GROUND_ITEMS: readonly any[] = Object.freeze([]);
const MAP2_GROUND_ITEMS = Object.freeze([
  {code:'WA108',category:'WEAPON',sourceModel:'itWA108.smd',offsetCells:[-12,-12]},
  {code:'DS101',category:'SHIELD',sourceModel:'itds101.smd',offsetCells:[12,-12]},
  {code:'SP115',category:'MISC',sourceModel:'itsp115.ASE',offsetCells:[0,12]},
]);
const SOAK_REQUIRED_MS=60_000;
const HELD_INPUT_QA_PRESETS = [
  {label:'W',keys:['w'],durationMs:1_000}, {label:'A',keys:['a'],durationMs:1_000},
  {label:'S',keys:['s'],durationMs:1_000}, {label:'D',keys:['d'],durationMs:1_000},
  {label:'W+A',keys:['w','a'],durationMs:650}, {label:'W+D',keys:['w','d'],durationMs:650},
  {label:'S+A',keys:['s','a'],durationMs:650}, {label:'S+D',keys:['s','d'],durationMs:650},
  {label:'W+S',keys:['w','s'],durationMs:650}, {label:'A+D',keys:['a','d'],durationMs:650},
  {label:'Shift+W',keys:['shift','w'],durationMs:1_100},
  {label:'Shift+W+D',keys:['shift','w','d'],durationMs:1_100},
  {label:'W (authority window)',keys:['w'],durationMs:3_000},
  {label:'W+D (authority window)',keys:['w','d'],durationMs:3_000},
  {label:'Shift+W (authority window)',keys:['shift','w'],durationMs:3_000},
] as const;
const neutralHeldInput=()=>({w:false,s:false,a:false,d:false,shift:false});
const AUTO_HUNT_STATUS_LABELS:Record<string,string>={
  OFF:'OFF',ACQUIRE_TARGET:'BUSCANDO',APPROACH_TARGET:'APROXIMANDO',COMBAT:'COMBATE',
  LOOT_SEARCH:'LOOT',APPROACH_LOOT:'LOOT',RETURN_HOME:'RETORNANDO',WAITING:'AGUARDANDO',DEAD:'MORTO'
};
const autoHuntStatusLabel=(state:string)=>AUTO_HUNT_STATUS_LABELS[state]??'AGUARDANDO';

function directRuntimeSession(classId:string,mapId=19,mapSlug?:string) {
  return {contractVersion:1 as const,sessionType:'LOCAL_QA_SESSION' as const,adapter:'LOCAL_QA_SESSION' as const,
    characterId:`runtime-lab-${classId}`,characterName:`${classId[0].toUpperCase()}${classId.slice(1)}Lab`,classId,level:1,head:0,body:0,mapId,...(mapSlug?{mapSlug}:{})};
}
function validateMenuBootstrap(value:any) {
  return Boolean(value&&value.contractVersion===1&&value.sessionType==='LOCAL_QA_SESSION'&&value.adapter==='LOCAL_QA_SESSION'&&
    typeof value.characterId==='string'&&value.characterId&&typeof value.characterName==='string'&&value.characterName&&
    Object.hasOwn(SOURCE_CLASS_BASE_STATS,value.classId)&&Number.isInteger(value.level)&&value.level>=1&&
    Number.isInteger(value.head)&&value.head>=0&&Number.isInteger(value.body)&&value.body>=0&&[2,19].includes(value.mapId));
}

export default function PlayerRuntimeQa({initialCharacterId='fighter',combatQaRequested=false,hoverQaRequested=false,menuHandoffExpected=false,runtimeQaRequested=false,debugRuntimeRequested=false,originalStage}:{initialCharacterId?:string;combatQaRequested?:boolean;hoverQaRequested?:boolean;menuHandoffExpected?:boolean;runtimeQaRequested?:boolean;debugRuntimeRequested?:boolean;originalStage?:{slug:string;name:string;publicPwebId:number;metadata:any}}) {
  const runtimeQaEnabled=runtimeQaRequested&&process.env.NODE_ENV!=='production';
  const runtimeDebugEnabled=debugRuntimeRequested&&process.env.NODE_ENV==='development';
  const combatQaEnabled=combatQaRequested&&process.env.NODE_ENV!=='production';
  const hoverQaEnabled=hoverQaRequested&&process.env.NODE_ENV==='development';
  const showQaPanels=!menuHandoffExpected||runtimeQaEnabled||combatQaEnabled;
  const initialId=[...masterCharacters.entries,...recoveryCharacters.entries].some(entry=>entry.id===initialCharacterId)?initialCharacterId:'fighter';
  const [characterId,setCharacterId]=useState(initialId);
  const [authorityStore,setAuthorityStore]=useState<any>(null);
  const [authorityBoot,setAuthorityBoot]=useState<any>({status:'LOADING'});
  const [authorityRevision,setAuthorityRevision]=useState(0);
  const [runtimeDebugSnapshot,setRuntimeDebugSnapshot]=useState<any>(null);
  const [runtimeDiagnosticCopyStatus,setRuntimeDiagnosticCopyStatus]=useState('');
  const [inventoryOpen,setInventoryOpen]=useState(false);
  const [characterOpen,setCharacterOpen]=useState(false);
  const [controlsOpen,setControlsOpen]=useState(false);
  const [hudHidden,setHudHidden]=useState(false);
  const [minimapExpanded,setMinimapExpanded]=useState(false);
  const autoHuntControlRef=useRef<any>(null);
  const [autoHuntSnapshot,setAutoHuntSnapshot]=useState<any>({enabled:false,state:'OFF',available:false,homePosition:null,distanceFromHome:null,
    sessionId:0,currentTargetId:null,candidateCount:0,currentLootEntityId:null,lastTransition:null,lastTransitionAt:null,lastActionIntent:'NONE',rangeLevel:3,homeRadius:360,
    lastStopReason:null,skippedLootCount:0,currentHpRatio:null,currentMpRatio:null});
  const onAutoHuntSnapshot=useCallback((snapshot:any)=>setAutoHuntSnapshot({...snapshot,available:Boolean(snapshot?.available)}),[]);
  const toggleAutoHunt=useCallback(()=>{
    const control=autoHuntControlRef.current;
    if(!control)return {status:'AUTO_HUNT_RUNTIME_NOT_READY'};
    return control.getSnapshot?.().enabled?control.deactivate?.('USER_TOGGLE'):control.activate?.();
  },[]);
  const setAutoHuntRangeLevel=useCallback((level:number)=>autoHuntControlRef.current?.setRangeLevel?.(level),[]);
  const [audioVolume,setAudioVolume]=useState(0.45);
  const [audioMuted,setAudioMuted]=useState(false);
  const [hotbarSlots,setHotbarSlots]=useState<Array<string|null>>(Array(8).fill(null));
  const [hotbarFeedback,setHotbarFeedback]=useState('');
  const hotbarFeedbackTimer=useRef<number|null>(null);
  const showHotbarFeedback=useCallback((message:string)=>{
    setHotbarFeedback(message);
    if(hotbarFeedbackTimer.current!==null)window.clearTimeout(hotbarFeedbackTimer.current);
    hotbarFeedbackTimer.current=window.setTimeout(()=>{setHotbarFeedback('');hotbarFeedbackTimer.current=null;},1_800);
  },[]);
  const [combatActive,setCombatActive]=useState(false);
  const [playerHitFlash,setPlayerHitFlash]=useState(false);
  const playerHitFlashTimer=useRef<number|null>(null);
  const [xpFeedback,setXpFeedback]=useState('');
  const [pickupToasts,setPickupToasts]=useState<{id:number;code:string;name:string}[]>([]);
  const [moneyFeedback,setMoneyFeedback]=useState<number|null>(null);
  const moneyFeedbackTimer=useRef<number|null>(null);
  const pickupToastId=useRef(0);
  const pickupToastCooldowns=useRef(new Map<string,number>());
  const pickupToastTimers=useRef(new Map<number,number>());
  const xpFeedbackTimer=useRef<number|null>(null);
  const previousExperienceRef=useRef<{characterId:string;experience:number}|null>(null);
  const [levelUpFeedback,setLevelUpFeedback]=useState('');
  const previousCanonicalLevelRef=useRef<{characterId:string;level:number}|null>(null);
  const [authorityAction,setAuthorityAction]=useState<any>(null);
  useEffect(()=>{
    if(!runtimeDebugEnabled)return;
    const sample=()=>{
      try{const api=(window as any).__PRISONIDLE_PLAYTEST__;setRuntimeDebugSnapshot(api?.snapshot?.()??null);}
      catch(error){setRuntimeDebugSnapshot({status:'RUNTIME_TRACE_READ_FAILED',error:String(error)});}
    };
    const onKeyDown=(event:KeyboardEvent)=>{
      if(event.code!=='F9')return;
      event.preventDefault();
      try{const api=(window as any).__PRISONIDLE_PLAYTEST__;api?.manualSnapshot?.();}
      catch(error){setRuntimeDebugSnapshot({status:'MANUAL_SNAPSHOT_FAILED',error:String(error)});}
    };
    sample();const timer=window.setInterval(sample,250);window.addEventListener('keydown',onKeyDown);
    return()=>{window.clearInterval(timer);window.removeEventListener('keydown',onKeyDown);};
  },[runtimeDebugEnabled]);
  const copyRuntimeDiagnostic=async()=>{
    try{
      const result=await (window as any).__PRISONIDLE_PLAYTEST__?.copyDiagnostic?.();
      setRuntimeDiagnosticCopyStatus(result?.status==='COPIED'?'DIAGNÓSTICO COPIADO':result?.status??'API INDISPONÍVEL');
    }catch(error){setRuntimeDiagnosticCopyStatus(`CÓPIA FALHOU: ${String(error)}`);}
  };
  const playerMetadata=useMemo(()=>resolveCharacterRuntime(characterId,masterCharacters,recoveryCharacters),[characterId]);
  const [entryIndex, setEntryIndex] = useState(MAP19_DEFAULT_PLAYER_ENTRY.index);
  const [facing, setFacing] = useState(0);
  const [activeMap, setActiveMap] = useState(originalStage?99:19);
  const [originalTerrainData,setOriginalTerrainData]=useState<any>(null);
  const [originalTerrainError,setOriginalTerrainError]=useState('');
  const [groundItemQa, setGroundItemQa] = useState<any>(null);
  const [qaDestination, setQaDestination] = useState<{x:number;y:number;z:number;mode?:'WALK'|'RUN';qaRouteId?:string} | null>(null);
  const [qaStart, setQaStart] = useState<typeof QA_A | null>(null);
  const [sweep,setSweep]=useState<any>({active:false,index:0,phase:'STAND',results:[],stand:null});
  const sweepLock=useRef('');
  const [directionSweep,setDirectionSweep]=useState<any>({active:false,index:0,phase:'IDLE',results:[]});
  const directionSweepLock=useRef(-1);
  const [classMovementSweep,setClassMovementSweep]=useState<any>({active:false,index:0,phase:'IDLE',results:[]});
  const classMovementSweepLock=useRef(-1);
  const [invalidMovementQa,setInvalidMovementQa]=useState<any>({active:false,result:null});
  const [soak,setSoak]=useState<any>({active:false,status:'IDLE',elapsedMs:0,counters:createWorldSoakTelemetry(),startedAt:null});
  const soakActiveRef=useRef(false),soakStartedAtRef=useRef<number|null>(null),soakLastTotalsRef=useRef<any>(createWorldSoakTelemetry()),soakCountersRef=useRef<any>(createWorldSoakTelemetry()),latestQaTotalsRef=useRef<any>(createWorldSoakTelemetry());
  const qaHeldInputRef=useRef<Input>(neutralHeldInput());
  const qaHeldInputRunRef=useRef<any>(null);
  const qaHeldInputTimerRef=useRef<number|null>(null),qaHeldInputFinishTimerRef=useRef<number|null>(null);
  const latestRuntimeEvidenceRef=useRef<any>(null);
  const authoritySnapshot=authorityStore?.getSnapshot()??null;
  const map19RuntimeMonsters=useMemo(()=>{
    if(activeMap!==19)return NO_MONSTERS;
    const mapInstanceId=authoritySnapshot?.map?.mapInstanceId;
    if(!mapInstanceId)return MAP19_SOURCE_MONSTERS;
    return [...MAP19_SOURCE_MONSTERS,...resolvePrisonIdleEncounterEntities({mapId:19,mapInstanceId})];
  },[activeMap,authoritySnapshot?.map?.mapInstanceId]);
  const slabRuntimeMonsters=useMemo(()=>{
    if(originalStage?.slug!=='slab'||!originalTerrainData)return NO_MONSTERS;
    return resolveSlabMonsterVisualFixture({roster:slabOriginalMonsterRoster,terrainData:originalTerrainData,mapInstanceId:authoritySnapshot?.map?.mapInstanceId});
  },[originalStage?.slug,originalTerrainData,authoritySnapshot?.map?.mapInstanceId]);
  const ancientwRuntimeMonsters=useMemo(()=>{
    if(originalStage?.slug!=='ancientw'||!originalTerrainData)return NO_MONSTERS;
    return resolveAncientwMonsterVisualFixture({roster:ancientwOriginalMonsterRoster,stage:ancientwPublicStage,terrainData:originalTerrainData,mapInstanceId:authoritySnapshot?.map?.mapInstanceId});
  },[originalStage?.slug,originalTerrainData,authoritySnapshot?.map?.mapInstanceId]);
  const rhandCode=authoritySnapshot?.inventory?.equipped?.RHAND?.itemCode??'NONE';
  const lhandCode=authoritySnapshot?.inventory?.equipped?.LHAND?.itemCode??'NONE';
  const armorCode=authoritySnapshot?.inventory?.equipped?.ARMOR?.itemCode??'NONE';
  const authorityEquipment=useMemo(()=>authoritySnapshot?{RHAND:rhandCode,LHAND:lhandCode,ARMOR:armorCode}:null,[Boolean(authoritySnapshot),rhandCode,lhandCode,armorCode]);
  const startAuthorityStore=(session:any)=>{
    const store=runtimeQaEnabled||combatQaEnabled
      ?createQaAuthorityStore({session,itemCatalog:itemCatalog as any[],sourceClock:()=>globalThis.performance?.now?.()??Date.now()})
      :hoverQaEnabled?createHoverQaRuntimeAuthorityStore({session,itemCatalog:itemCatalog as any[]})
      :createRuntimeAuthorityStore({session,itemCatalog:itemCatalog as any[]});
    if(combatQaEnabled&&session.classId==='fighter')loadQaCanonicalFighter(store,{level:37});
    return store;
  };
  useEffect(()=>{
    const masterEntries=masterCharacters.entries??[];
    const recoveryEntries=recoveryCharacters.entries??[];
    const fighterEntry=[...masterEntries,...recoveryEntries].find(entry=>entry.id==='fighter');
    try{
      let session:any;
      if(menuHandoffExpected){
        const raw=window.sessionStorage.getItem(MENU_GAME_BOOTSTRAP_KEY);
        const value=raw?JSON.parse(raw):null;
        if(!validateMenuBootstrap(value))throw new Error(raw?'INVALID_MENU_GAME_SESSION':'MENU_GAME_SESSION_MISSING');
        session=value;
      }else session=directRuntimeSession(initialId,originalStage?99:19,originalStage?.slug);
      const store=startAuthorityStore(session);
      setCharacterId(session.classId);setActiveMap(session.mapId);setAuthorityStore(store);setAuthorityBoot({status:'READY',source:menuHandoffExpected?'MENU_GAME_SESSION':'DIRECT_QA_SESSION'});
    }catch(error){
      setAuthorityBoot({status:'ERROR',reason:String(error)});
    }
  },[initialId,menuHandoffExpected,runtimeQaEnabled,combatQaEnabled,hoverQaEnabled,originalStage?.slug]);
  useEffect(()=>{
    if(!originalStage){setOriginalTerrainData(null);setOriginalTerrainError('');return;}
    let active=true;
    setOriginalTerrainData(null);setOriginalTerrainError('');
    fetch(`/api/generated-original-map/${originalStage.slug}/terrain.json`,{cache:'force-cache'})
      .then(response=>{if(!response.ok)throw new Error(`HTTP ${response.status}`);return response.json();})
      .then(data=>{if(active&&data.slug===originalStage.slug)setOriginalTerrainData(data);else if(active)throw new Error('Slug de colisão divergente.');})
      .catch(error=>{if(active)setOriginalTerrainError(String(error));});
    return()=>{active=false;};
  },[originalStage?.slug]);
  useEffect(()=>{
    if(!authorityStore)return;
    let previous=characterUiSignature(authorityStore.getSnapshot());
    return authorityStore.subscribe(()=>{
      const next=characterUiSignature(authorityStore.getSnapshot());
      if(next===previous)return;
      previous=next;
      setAuthorityRevision((value:number)=>value+1);
    });
  },[authorityStore]);
  useEffect(()=>{
    const character=authoritySnapshot?.character;
    if(!character||!Number.isInteger(character.level)||typeof character.characterId!=='string')return;
    const previous=previousCanonicalLevelRef.current;
    previousCanonicalLevelRef.current={characterId:character.characterId,level:character.level};
    if(!previous||previous.characterId!==character.characterId)return;
    const feedback=resolveCanonicalLevelUpFeedback(previous.level,character.level);
    if(!feedback)return;
    if(!showQaPanels)playGameAudio('LEVEL_UP');
    setLevelUpFeedback(feedback.label);
    const timer=window.setTimeout(()=>setLevelUpFeedback(''),LEVEL_UP_FEEDBACK_DURATION_MS);
    return()=>window.clearTimeout(timer);
  },[showQaPanels,authoritySnapshot?.character?.characterId,authoritySnapshot?.character?.level]);
  useEffect(()=>{
    const character=authoritySnapshot?.character;
    if(showQaPanels||!character||!Number.isSafeInteger(character.experience)||typeof character.characterId!=='string')return;
    const previous=previousExperienceRef.current;
    previousExperienceRef.current={characterId:character.characterId,experience:character.experience};
    if(!previous||previous.characterId!==character.characterId||character.experience<=previous.experience)return;
    setXpFeedback(`+${character.experience-previous.experience} XP`);
    if(xpFeedbackTimer.current!==null)window.clearTimeout(xpFeedbackTimer.current);
    xpFeedbackTimer.current=window.setTimeout(()=>{setXpFeedback('');xpFeedbackTimer.current=null;},1_500);
  },[showQaPanels,authoritySnapshot?.character?.characterId,authoritySnapshot?.character?.experience]);
  useEffect(()=>{
    if(showQaPanels)return;
    const onKeyDown=(event:KeyboardEvent)=>{
      const target=event.target;
      if(target instanceof HTMLElement&&(target.matches('input,textarea,select,[contenteditable="true"],[role="textbox"]')||target.closest('[data-login-form]')))return;
      if(event.ctrlKey||event.metaKey||event.altKey)return;
      const key=event.key.toLowerCase();
      if(key==='h'){
        event.preventDefault();event.stopImmediatePropagation();
        if(!event.repeat)toggleAutoHunt();
      }else if(key==='escape'&&autoHuntControlRef.current?.getSnapshot?.().enabled){
        const override=prisonIdleAutoHuntManualOverrideReason('ESCAPE');if(override)autoHuntControlRef.current.deactivate?.(override);
      }
      if(key==='m'){
        event.preventDefault();event.stopImmediatePropagation();
        if(event.repeat||hudHidden)return;
        if(minimapExpanded)setMinimapExpanded(false);
        else{setInventoryOpen(false);setCharacterOpen(false);setControlsOpen(false);setMinimapExpanded(true);}
      }else if(key==='i'){
        event.preventDefault();event.stopImmediatePropagation();
        setInventoryOpen(!inventoryOpen);setCharacterOpen(false);setMinimapExpanded(false);
      }else if(key==='c'){
        event.preventDefault();event.stopImmediatePropagation();
        setCharacterOpen(!characterOpen);setInventoryOpen(false);setMinimapExpanded(false);
      }else if(key==='?'){
        event.preventDefault();event.stopImmediatePropagation();setControlsOpen(value=>!value);setMinimapExpanded(false);
      }else if(key==='escape'){
        if(minimapExpanded){event.preventDefault();event.stopImmediatePropagation();setMinimapExpanded(false);}
        else if(inventoryOpen||characterOpen||controlsOpen){event.preventDefault();event.stopImmediatePropagation();setInventoryOpen(false);setCharacterOpen(false);setControlsOpen(false);}
      }else if(key==='f10'){
        event.preventDefault();event.stopImmediatePropagation();setHudHidden(value=>!value);setMinimapExpanded(false);
      }
    };
    window.addEventListener('keydown',onKeyDown,true);
    return()=>window.removeEventListener('keydown',onKeyDown,true);
  },[showQaPanels,inventoryOpen,characterOpen,controlsOpen,minimapExpanded,hudHidden,toggleAutoHunt]);
  useEffect(()=>{
    if(showQaPanels)return;
    try{const saved=JSON.parse(window.localStorage.getItem('prisonidle.audio.preferences.v1')??'null');
      if(saved&&Number.isFinite(saved.volume))setAudioVolume(Math.max(0,Math.min(1,saved.volume)));
      if(typeof saved?.muted==='boolean')setAudioMuted(saved.muted);
    }catch{}
  },[showQaPanels]);
  useEffect(()=>{
    configureGameAudio({volume:audioVolume,muted:audioMuted});
    if(!showQaPanels){try{window.localStorage.setItem('prisonidle.audio.preferences.v1',JSON.stringify({volume:audioVolume,muted:audioMuted}));}catch{}}
  },[audioVolume,audioMuted,showQaPanels]);
  useEffect(()=>{
    if(showQaPanels)return;
    const onUiClick=(event:MouseEvent)=>{if((event.target as HTMLElement|null)?.closest('button,[role="button"]'))playGameAudio('UI_CLICK');};
    document.addEventListener('click',onUiClick);
    return()=>document.removeEventListener('click',onUiClick);
  },[showQaPanels]);
  useEffect(()=>()=>{
    if(xpFeedbackTimer.current!==null)window.clearTimeout(xpFeedbackTimer.current);
    if(playerHitFlashTimer.current!==null)window.clearTimeout(playerHitFlashTimer.current);
    if(hotbarFeedbackTimer.current!==null)window.clearTimeout(hotbarFeedbackTimer.current);
    if(moneyFeedbackTimer.current!==null)window.clearTimeout(moneyFeedbackTimer.current);
    for(const timer of pickupToastTimers.current.values())window.clearTimeout(timer);
    pickupToastTimers.current.clear();
  },[]);
  const showPickupToast=useCallback((code:string)=>{
    const normalized=code.toUpperCase();
    const now=performance.now(),previous=pickupToastCooldowns.current.get(normalized)??-Infinity;
    if(now-previous<900)return;
    pickupToastCooldowns.current.set(normalized,now);
    if(pickupToastCooldowns.current.size>32)pickupToastCooldowns.current.delete(pickupToastCooldowns.current.keys().next().value!);
    const definition=(itemCatalog as any[]).find(item=>item?.code===normalized);
    const id=++pickupToastId.current;
    const toast={id,code:normalized,name:definition?.displayName??definition?.name??normalized};
    setPickupToasts(current=>[...current,toast].slice(-3));
    const timer=window.setTimeout(()=>{
      setPickupToasts(current=>current.filter(item=>item.id!==id));
      pickupToastTimers.current.delete(id);
    },2_600);
    pickupToastTimers.current.set(id,timer);
  },[]);
  const showMoneyPickupFeedback=useCallback((amount:number)=>{
    if(!Number.isSafeInteger(amount)||amount<=0)return;
    setMoneyFeedback(current=>(current??0)+amount);
    if(moneyFeedbackTimer.current!==null)window.clearTimeout(moneyFeedbackTimer.current);
    moneyFeedbackTimer.current=window.setTimeout(()=>{setMoneyFeedback(null);moneyFeedbackTimer.current=null;},1_500);
  },[]);
  useEffect(()=>{
    if(!authorityStore||menuHandoffExpected||authorityStore.getSnapshot().character.classId===characterId)return;
    const store=startAuthorityStore(directRuntimeSession(characterId,activeMap));
    setAuthorityStore(store);setAuthorityAction({status:'DIRECT_QA_CHARACTER_REPLACED',classId:characterId});
  },[characterId,authorityStore,menuHandoffExpected,runtimeQaEnabled,combatQaEnabled,activeMap]);
  const changeMap=(nextMapId:number)=>{
    if(authorityStore){const result=authorityStore.transitionMap(nextMapId);if(result.status==='UNSUPPORTED_MAP'){setAuthorityAction(result);return;}setAuthorityRevision((value:number)=>value+1);}
    setActiveMap(nextMapId);
  };
  const equipRuntimeItem=useCallback((slot:'RHAND'|'LHAND'|'ARMOR',code:string)=>{
    if(!authorityStore||!runtimeQaEnabled){setAuthorityAction({status:'QA_BOUNDARY_UNAVAILABLE'});return;}
    let result:any;
    if(code==='NONE')result=authorityStore.unequip(slot);
    else{
      const inventory=authorityStore.getSnapshot().inventory.items;
      const existing=inventory.find((item:any)=>item.itemCode===code);
      const instance=existing??authorityStore.createItemInstanceForCode(code,slot,{classification:'LOCAL_PROTOTYPE_LOADOUT'}).itemInstance;
      result=instance?authorityStore.equipItem(instance.instanceId,slot):{status:'ITEM_NOT_AVAILABLE_FOR_SOURCE_SLOT'};
    }
    setAuthorityAction({operation:'EQUIP',slot,code,...result});
  },[authorityStore,runtimeQaEnabled]);
  const equipOwnedInventoryItem=useCallback((instanceId:string,slot:'RHAND'|'LHAND'|'ARMOR')=>{
    if(!authorityStore)return {status:'AUTHORITY_UNAVAILABLE'};
    const result=authorityStore.equipItem(instanceId,slot);
    setAuthorityAction({operation:'EQUIP_OWNED_ITEM',slot,instanceId,...result});
    return result;
  },[authorityStore]);
  const unequipOwnedSlot=useCallback((slot:'RHAND'|'LHAND'|'ARMOR')=>{
    if(!authorityStore)return {status:'AUTHORITY_UNAVAILABLE'};
    const result=authorityStore.unequip(slot);
    setAuthorityAction({operation:'UNEQUIP_OWNED_ITEM',slot,...result});
    return result;
  },[authorityStore]);
  const assignHotbarItem=useCallback((instanceId:string,requestedSlot:number|null)=>{
    const item=authorityStore?.getSnapshot?.().inventory?.items?.find((row:any)=>row.instanceId===instanceId);
    if(!item||item.location!=='INVENTORY'||!['PL101','PM101'].includes(item.itemCode)){showHotbarFeedback('Consumível indisponível para a hotbar.');return;}
    const ownedIds=new Set(authorityStore.getSnapshot().inventory.items.filter((row:any)=>row.location==='INVENTORY').map((row:any)=>row.instanceId));
    const next=hotbarSlots.map(value=>value&&ownedIds.has(value)?value:null);
    const free=next.findIndex(value=>!value);
    const slot=requestedSlot===null?free:requestedSlot-1;
    if(slot<0||slot>=8){showHotbarFeedback('Hotbar cheia. Escolha um slot.');return;}
    next[slot]=instanceId;setHotbarSlots(next);
    showHotbarFeedback(`Item atribuído ao slot ${slot+1}.`);
  },[authorityStore,hotbarSlots,showHotbarFeedback]);
  const useHotbarItem=useCallback((instanceId:string)=>{
    const result=authorityStore?.useConsumable?.(instanceId)??{status:'AUTHORITY_UNAVAILABLE'};
    if(result.status==='CONSUMABLE_USED'){
      playGameAudio('POTION_USE');
      showHotbarFeedback(`${result.resource==='currentHp'?'HP':'MP'} +${result.restored}`);
      if(result.quantityRemaining===0)setHotbarSlots(current=>current.map(value=>value===instanceId?null:value));
    }else if(result.status==='RESOURCE_ALREADY_FULL')showHotbarFeedback('Recurso já está completo.');
    else showHotbarFeedback(result.status==='PLAYER_NOT_ALIVE'?'Use consumíveis após renascer.':'Consumível indisponível.');
    return result;
  },[authorityStore,showHotbarFeedback]);
  const onPlayerCombatFeedback=useCallback((result:any)=>{
    if(!result?.hit||!Number.isInteger(result.damage)||result.damage<=0)return;
    playGameAudio('PLAYER_DAMAGED');
    setPlayerHitFlash(true);
    if(playerHitFlashTimer.current!==null)window.clearTimeout(playerHitFlashTimer.current);
    playerHitFlashTimer.current=window.setTimeout(()=>{setPlayerHitFlash(false);playerHitFlashTimer.current=null;},140);
  },[]);
  const loadCanonicalFighter=(level:37|80)=>{
    if(!authorityStore||!runtimeQaEnabled){setAuthorityAction({status:'QA_BOUNDARY_UNAVAILABLE'});return;}
    const result=loadQaCanonicalFighter(authorityStore,{level,equipArmor:level===80});setAuthorityAction(result);
    if(result.status==='QA_CANONICAL_FIGHTER_READY')setCharacterId('fighter');
  };
  const resetCanonicalMonsen=()=>{
    if(!authorityStore||!runtimeQaEnabled){setAuthorityAction({status:'QA_BOUNDARY_UNAVAILABLE'});return;}
    const result=loadQaCanonicalMonsen(authorityStore,activeMap===19?MAP19_SOURCE_MONSTERS:NO_MONSTERS);
    const monster=result.monsterInstance;
    setAuthorityAction(monster?authorityStore.resetMonster(monster.authorityInstanceId):result);
  };
  const [qaHeldInputResult,setQaHeldInputResult]=useState<any>({status:'IDLE',classification:'HELD_INPUT_QA_DRIVER'});
  const releaseQaHeldInput=()=>Object.assign(qaHeldInputRef.current,neutralHeldInput());
  const finishQaHeldInput=(run:any,status='COMPLETED')=>{
    if(qaHeldInputTimerRef.current!==null)window.clearTimeout(qaHeldInputTimerRef.current);
    if(qaHeldInputFinishTimerRef.current!==null)window.clearTimeout(qaHeldInputFinishTimerRef.current);
    releaseQaHeldInput();
    const releasedAt=performance.now();
    qaHeldInputTimerRef.current=null;
    qaHeldInputFinishTimerRef.current=window.setTimeout(()=>{
      const evidence=latestRuntimeEvidenceRef.current;
      const start=run.before?.sourceFixedPosition??null;
      const end=evidence?.sourceFixedPosition??run.lastSourceFixedPosition??start;
      const delta=start&&end?{x:end.x-start.x,y:end.y-start.y,z:end.z-start.z}:null;
      const distance=delta?Math.hypot(delta.x,delta.z):null;
      const angleSamples=run.samples.map((sample:any)=>sample.angularErrorDegrees).filter(Number.isFinite);
      const estimatedTicks=Math.max(1,Math.round((releasedAt-run.startedAt)*70/1000));
      const expectedSourceStep=run.keys.includes('shift')?449:175;
      const observedLogicalTicks=distance===null?null:Math.max(1,Math.round(distance/expectedSourceStep));
      const noMotionExpected=run.keys.includes('w')&&run.keys.includes('s')||run.keys.includes('a')&&run.keys.includes('d');
      const result={classification:'HELD_INPUT_QA_DRIVER',status,keys:run.keys.join('+'),mapId:run.before?.mapId??activeMap,className:run.before?.className??playerMetadata.className,durationMs:Math.round(releasedAt-run.startedAt),startSourceFixed:start,endSourceFixed:end,sourceDelta:delta,distanceSourceFixed:distance,expectedSourceStepPerTick:expectedSourceStep,observedLogicalTicks,sourceUnitsPerLogicalTick:distance===null||observedLogicalTicks===null?null:distance/observedLogicalTicks,estimatedSourceUnitsPerTickByDuration:distance===null?null:distance/estimatedTicks,heading:run.samples.at(-1)?.input?.heading??run.samples.at(-1)?.heading??evidence?.renderedDirection?.maximumErrorEvidence?.sourceHeading??null,inputStateSamples:run.samples.map((sample:any)=>sample.input).filter(Boolean).slice(0,8),movementStateSamples:[...new Set(run.samples.map((sample:any)=>sample.movementMotion).filter(Boolean))],animationSamples:[...new Set(run.samples.map((sample:any)=>sample.animation).filter(Boolean))],entityMovementStateSamples:[...new Set(run.samples.map((sample:any)=>sample.entityMovementState).filter(Boolean))],entityMovementModeSamples:[...new Set(run.samples.map((sample:any)=>sample.entityMovementMode).filter(Boolean))],entityAnimationStateSamples:[...new Set(run.samples.map((sample:any)=>sample.entityAnimationState).filter(Boolean))],animation:evidence?.animation??null,movementMotion:evidence?.movementMotion??null,entityAnimationState:evidence?.entityAnimationState??null,terrainValid:evidence?.terrainValid??null,visualForwardAxis:'LOCAL_NEGATIVE_Z transformed by actual character root matrix',visualAngularErrorSamples:angleSamples.length,visualAngularErrorMaxDegrees:angleSamples.length?Math.max(...angleSamples):null,visualForwardSamples:run.samples.map((sample:any)=>sample.visualForward).filter(Boolean).slice(0,8),expectedNoMovement:noMotionExpected,result:noMotionExpected?(distance!==null&&distance<=1?'PASS_NO_MOVEMENT':'FAIL_MOVED'):distance!==null&&distance>0?'PASS_MOVED':'NO_MOVEMENT',sampleCount:run.samples.length};
      qaHeldInputRunRef.current=null;
      setQaHeldInputResult(result);
      qaHeldInputFinishTimerRef.current=null;
    // Runtime evidence is emitted every 15 render frames; wait for a fresh
    // post-release sample even on slower machines before recording the endpoint.
    },1_200);
  };
  const startQaHeldInput=(preset:typeof HELD_INPUT_QA_PRESETS[number])=>{
    if(qaHeldInputTimerRef.current!==null)window.clearTimeout(qaHeldInputTimerRef.current);
    if(qaHeldInputFinishTimerRef.current!==null)window.clearTimeout(qaHeldInputFinishTimerRef.current);
    qaHeldInputTimerRef.current=null;qaHeldInputFinishTimerRef.current=null;qaHeldInputRunRef.current=null;
    releaseQaHeldInput();
    const before=latestRuntimeEvidenceRef.current;
    const run={keys:[...preset.keys],startedAt:performance.now(),before,samples:[],lastSourceFixedPosition:before?.sourceFixedPosition??null};
    for(const key of preset.keys)(qaHeldInputRef.current as any)[key]=true;
    qaHeldInputRunRef.current=run;
    setQaHeldInputResult({classification:'HELD_INPUT_QA_DRIVER',status:'RUNNING',keys:preset.label,durationMs:preset.durationMs,startSourceFixed:before?.sourceFixedPosition??null});
    qaHeldInputTimerRef.current=window.setTimeout(()=>finishQaHeldInput(run),preset.durationMs);
  };
  const stopQaHeldInput=()=>{const run=qaHeldInputRunRef.current;if(run)finishQaHeldInput(run,'RELEASED_MANUALLY');else releaseQaHeldInput();};
  useEffect(()=>()=>{if(qaHeldInputTimerRef.current!==null)window.clearTimeout(qaHeldInputTimerRef.current);if(qaHeldInputFinishTimerRef.current!==null)window.clearTimeout(qaHeldInputFinishTimerRef.current);releaseQaHeldInput();},[]);
  const classIds=masterCharacters.entries.map(entry=>entry.id);
  const onRuntimeEvidence=(evidence:any)=>{
    latestRuntimeEvidenceRef.current=evidence;
    const activeHeldRun=qaHeldInputRunRef.current;
    if(activeHeldRun){
      const position=evidence.sourceFixedPosition;
      const previous=activeHeldRun.lastSourceFixedPosition;
      if(position&&previous&&(position.x!==previous.x||position.z!==previous.z)){
        const facing=evidence.renderedDirection?.maximumErrorEvidence;
        activeHeldRun.samples.push({sourceDelta:{x:position.x-previous.x,z:position.z-previous.z},angularErrorDegrees:evidence.renderedDirection?.angularErrorDegrees??facing?.angularErrorDegrees??null,visualForward:facing?.renderedForward??null,heading:facing?.sourceHeading??null,input:evidence.input,animation:evidence.animation,movementMotion:evidence.movementMotion,entityMovementState:evidence.entityMovementState,entityMovementMode:evidence.entityMovementMode,entityAnimationState:evidence.entityAnimationState,terrainValid:evidence.terrainValid});
      }
      if(position)activeHeldRun.lastSourceFixedPosition={...position};
    }
    const totals=evidence.qaCounterTotals??{};
    if(soakActiveRef.current){
      const accumulated={...soakCountersRef.current};
      for(const key of WORLD_SOAK_COUNTER_KEYS){const delta=Math.max(0,(totals[key]??0)-(soakLastTotalsRef.current[key]??0));accumulated[key]+=delta;}
      soakCountersRef.current=accumulated;soakLastTotalsRef.current={...totals};
      const elapsedMs=soakStartedAtRef.current===null?0:performance.now()-soakStartedAtRef.current;
      setSoak((current:any)=>({...current,elapsedMs,counters:accumulated}));
      if(elapsedMs>=SOAK_REQUIRED_MS){soakActiveRef.current=false;setSoak((current:any)=>({...current,active:false,status:'COMPLETED',elapsedMs,counters:accumulated}));}
    }
    latestQaTotalsRef.current={...totals};
    if(evidence.className!==playerMetadata.className||evidence.parts!==2)return;
    if(invalidMovementQa.active&&evidence.movement?.arrivalAt&&evidence.lastMoveResult==='MOVE_REJECTED'){
      setInvalidMovementQa({active:false,result:{mapId:19,start:INVALID_TERRAIN_ROUTE.start,destination:INVALID_TERRAIN_ROUTE.destination,lastAccepted:evidence.sourceFixedPosition,terrainYAtLastAccepted:evidence.terrainY,currentPlayerTerrainValid:evidence.currentPlayerTerrainValid,lastAnyTerrainQueryValid:evidence.lastAnyTerrainQueryValid,lastMoveTerrainQueryValid:evidence.lastMoveTerrainQueryValid,lastMoveAttemptTerrainValid:evidence.lastMoveAttemptTerrainValid,lastMoveResult:evidence.lastMoveResult,stageLocal:evidence.stageLocal,worldPosition:evidence.worldPosition,motion:evidence.animation,ticks:evidence.movement.ticks,renderFrames:evidence.movement.renderFrames,terrainSamples:evidence.movement.terrainSamples,finalError:evidence.movement.finalError,result:'MOVE_REJECTED'}});
    }
    if(sweep.active){
      const signature=`${sweep.index}:${sweep.phase}:${evidence.frame}:${evidence.movement?.arrivalAt??0}`;
      if(sweepLock.current===signature)return;
      if(sweep.phase==='STAND'){
        sweepLock.current=signature; setSweep((value:any)=>({...value,phase:'WALK',stand:evidence})); setQaStart(QA_A);setQaDestination({...QA_B,mode:'WALK'});
      } else if(evidence.movement?.arrivalAt){
        sweepLock.current=signature; const result={id:classIds[sweep.index],className:evidence.className,standRootDelta:sweep.stand.worldPosition.y-sweep.stand.terrainY/256,standVisualMinDelta:sweep.stand.visualMinY-sweep.stand.terrainY/256,walkEnd:evidence.sourceFixedPosition,walkTerrainValid:evidence.terrainValid,walkTicks:evidence.movement.ticks,walkRenderedFrames:evidence.movement.renderFrames}; const results=[...sweep.results,result]; const next=sweep.index+1;
        if(next>=classIds.length){setSweep({active:false,index:next,phase:'DONE',results,stand:null});setQaStart(null);setQaDestination(null);}else{setSweep({active:true,index:next,phase:'STAND',results,stand:null});setCharacterId(classIds[next]);setQaStart(null);setQaDestination(null);}
      }
    }
    if(directionSweep.active){
      const route=MAP19_DIRECTION_RUNTIME_QA[directionSweep.index];
      if(!route||!evidence.movement?.arrivalAt||directionSweepLock.current===directionSweep.index)return;
      directionSweepLock.current=directionSweep.index;
      const movement=evidence.movement;
      const actualDirection=horizontalDirectionMeasurement(movement.start,evidence.sourceFixedPosition);
      const result={id:route.id,direction:route.direction,mode:route.mode,expectedStart:route.start,expectedDestination:route.destination,actualStart:movement.start,actualEnd:evidence.sourceFixedPosition,sourceDelta:actualDirection, ticks:movement.ticks,renderFrames:movement.renderFrames,terrainSamples:movement.terrainSamples,catchUpTicks:movement.catchUpTicks,droppedTicks:movement.droppedTicks,firstTickToArrivalMs:movement.arrivalAt-(movement.firstTickAt??movement.arrivalAt),minY:movement.minY,maxY:movement.maxY,renderedFacingErrorDegrees:movement.renderedFacingErrorDegrees,facingTelemetry:evidence.facingTelemetry,realFacingDesyncEvents:evidence.qaCounterTotals?.realFacingDesyncEvents??0,result:evidence.terrainValid&&evidence.sourceFixedPosition.x===route.destination.x&&evidence.sourceFixedPosition.z===route.destination.z?'ARRIVED':'BLOCKED'};
      const results=[...directionSweep.results,result],next=directionSweep.index+1;
      if(next>=MAP19_DIRECTION_RUNTIME_QA.length){setDirectionSweep({active:false,index:next,phase:'DONE',results});setQaStart(null);setQaDestination(null);}
      else{const nextRoute=MAP19_DIRECTION_RUNTIME_QA[next];setDirectionSweep({active:true,index:next,phase:'RUNNING',results});setQaStart(nextRoute.start);setQaDestination({...nextRoute.destination,mode:nextRoute.mode as 'WALK'|'RUN',qaRouteId:nextRoute.id});}
    }
    if(classMovementSweep.active){
      const test=CLASS_MOVEMENT_ROUTES[classMovementSweep.index];
      const route=MAP19_DIRECTION_RUNTIME_QA[test?.routeIndex];
      if(!test||!route||evidence.className.toLowerCase()!==test.classId||!evidence.movement?.arrivalAt||classMovementSweepLock.current===classMovementSweep.index)return;
      classMovementSweepLock.current=classMovementSweep.index;
      const movement=evidence.movement;
      const facing=movement.renderedFacingErrorDegrees?.positiveZ;
      const result={classId:test.classId,direction:route.direction,mode:route.mode,renderedFrames:movement.renderFrames,ticks:movement.ticks,terrainSamples:movement.terrainSamples,sourceStart:movement.start,sourceEnd:evidence.sourceFixedPosition,sourceYRange:[movement.minY,movement.maxY],terrainValid:evidence.terrainValid,terrainY:evidence.terrainY,rootYMinusTerrain:evidence.stageLocal[1]+evidence.stageCenter[1]-evidence.terrainY/256,renderedFacingErrorMaxDegrees:facing?.max??null,renderedFacingErrorMeanDegrees:facing?.mean??null,result:evidence.terrainValid&&movement.renderFrames>=20?'PASS':'FAIL'};
      const results=[...classMovementSweep.results,result],next=classMovementSweep.index+1;
      if(next>=CLASS_MOVEMENT_ROUTES.length){setClassMovementSweep({active:false,index:next,phase:'DONE',results});setQaStart(null);setQaDestination(null);}
      else{
        const nextTest=CLASS_MOVEMENT_ROUTES[next],nextRoute=MAP19_DIRECTION_RUNTIME_QA[nextTest.routeIndex];
        setClassMovementSweep({active:true,index:next,phase:'RUNNING',results});
        setCharacterId(nextTest.classId);setQaStart(nextRoute.start);setQaDestination({...nextRoute.destination,mode:nextRoute.mode as 'WALK'|'RUN',qaRouteId:`${nextTest.classId}:${nextRoute.id}`});
      }
    }
  };
  useEffect(()=>{
    if(!soak.active)return;
    const timer=window.setInterval(()=>{
      const started=soakStartedAtRef.current;if(started===null)return;
      const elapsedMs=performance.now()-started;
      if(elapsedMs>=SOAK_REQUIRED_MS){soakActiveRef.current=false;setSoak((current:any)=>({...current,active:false,status:'COMPLETED',elapsedMs,counters:soakCountersRef.current}));}
      else setSoak((current:any)=>({...current,elapsedMs,counters:soakCountersRef.current}));
    },250);
    return()=>window.clearInterval(timer);
  },[soak.active]);
  const startSoak=()=>{
    if(activeMap!==19||characterId!=='fighter'||soakActiveRef.current)return;
    const now=performance.now();soakActiveRef.current=true;soakStartedAtRef.current=now;soakLastTotalsRef.current={...latestQaTotalsRef.current};soakCountersRef.current=createWorldSoakTelemetry();
    setSoak({active:true,status:'RUNNING',elapsedMs:0,counters:createWorldSoakTelemetry(),startedAt:Date.now()});
  };
  const stopSoak=()=>{
    if(!soakActiveRef.current)return;
    const elapsedMs=soakStartedAtRef.current===null?soak.elapsedMs:performance.now()-soakStartedAtRef.current;
    soakActiveRef.current=false;setSoak((current:any)=>({...current,active:false,status:elapsedMs>=SOAK_REQUIRED_MS?'COMPLETED':'INCOMPLETE',elapsedMs,counters:soakCountersRef.current}));
  };
  const activeEntry = useMemo(() => originalStage&&originalTerrainData ? originalTerrainData.playerEntry : activeMap === 2 ? MAP2_ENTRY : (qaStart ? {index: 99, sourceX: qaStart.x / 256, sourceZ: qaStart.z / 256, terrainHeightFixed: qaStart.y, terrainValid: true} : (MAP19_PLAYER_ENTRIES.find(entry => entry.index === entryIndex) ?? MAP19_DEFAULT_PLAYER_ENTRY)), [originalStage?.slug, originalTerrainData, activeMap, qaStart?.x, qaStart?.y, qaStart?.z, entryIndex]);
  const activeSpawn = useMemo(() => toMap19PlayerSpawn(activeEntry), [activeEntry]);
  const activePoint = useMemo(() => [{index: activeSpawn.index, webX: activeSpawn.webX, webY: activeSpawn.webY, webZ: activeSpawn.webZ, engineX: activeSpawn.engineX, engineY: activeSpawn.engineY, engineZ: activeSpawn.engineZ, monsterName: 'PLAYER_ENTRY'}], [activeSpawn]);
  const stageQaGroundItems=useMemo(()=>visibleQaFixtures(showQaPanels,activeMap===19?GROUND_ITEM_QA_SENTINELS:activeMap===2?MAP2_GROUND_ITEMS:NO_QA_GROUND_ITEMS),[showQaPanels,activeMap]);
  if(originalTerrainError)return <section className="panel" role="alert" data-testid="original-terrain-load-error"><h1>Slab collision data unavailable</h1><p>{originalTerrainError}</p></section>;
  if(originalStage&&!originalTerrainData)return <section className="panel" data-testid="original-terrain-loading"><h1>Loading {originalStage.name}</h1><p>Carregando terreno e colisão source-backed para o slug {originalStage.slug}…</p></section>;
  if(authorityBoot.status==='ERROR')return <section className="panel" role="alert" data-testid="runtime-bootstrap-error"><h1>Runtime bootstrap rejected</h1><p>{authorityBoot.reason}</p><p>The selected character was not replaced with a default class.</p></section>;
  if(!authorityStore||!authoritySnapshot)return <section className="panel" data-testid="runtime-bootstrap-loading">Initializing canonical character state…</section>;
  const character=authoritySnapshot.character;
  const hpRatio=Number.isFinite(character.currentHp)&&Number.isFinite(character.maxHp)&&character.maxHp>0?character.currentHp/character.maxHp:1;
  const lowHp=!showQaPanels&&character.state==='ALIVE'&&hpRatio<=.25;
  return <div className={showQaPanels?'runtime-qa-page':'playable-loop-page'} {...(!showQaPanels?{'data-playable-loop-page':'true','data-hud-hidden':hudHidden?'true':'false'}:{})}>
    {runtimeDebugEnabled&&<aside className="player-runtime-debug-overlay" aria-label="PadaviumPT DEV playtest cockpit" data-testid="playtest-cockpit">
      <details open>
        <summary><span>DEV PLAYTEST · WORLD {runtimeDebugSnapshot?.world?.status??'LOADING'}</span><span>Map {runtimeDebugSnapshot?.mapId??'—'}</span></summary>
        <div className="player-runtime-debug-overlay__toolbar"><small>Atualização máxima: 4 Hz · F9 captura snapshot</small>
          <button type="button" onClick={copyRuntimeDiagnostic}>COPIAR DIAGNÓSTICO</button></div>
        {runtimeDiagnosticCopyStatus&&<small className="player-runtime-debug-overlay__copy-status" role="status">{runtimeDiagnosticCopyStatus}</small>}
        <section><h3>PLAYER</h3><dl>
          <div><dt>HP</dt><dd>{runtimeDebugSnapshot?.player?.hp??'—'} / {runtimeDebugSnapshot?.player?.maxHp??'—'}</dd></div>
          <div><dt>Owner / intent</dt><dd>{runtimeDebugSnapshot?.player?.movementOwner??'—'} / {runtimeDebugSnapshot?.player?.movementIntentGeneration??'—'}</dd></div>
          <div><dt>Keys</dt><dd>{runtimeDebugSnapshot?.player?.heldKeys?JSON.stringify(runtimeDebugSnapshot.player.heldKeys):'—'}</dd></div>
          <div><dt>Movement / motion</dt><dd>{runtimeDebugSnapshot?.player?.movementState??'—'} / {runtimeDebugSnapshot?.player?.visualMotion??'—'}</dd></div>
          <div><dt>RUN contract</dt><dd>{runtimeDebugSnapshot?.player?.visualMotion==='RUN'?'ACTIVE':'NOT ACTIVE'} · motion {runtimeDebugSnapshot?.player?.sourceMotionIndex??'—'} · frame {runtimeDebugSnapshot?.player?.sourceKeyFrame??'—'} · phase {runtimeDebugSnapshot?.player?.animationPhase??'—'} · pose changing {runtimeDebugSnapshot?.player?.poseChanging?'YES':'NO'} · bone v{runtimeDebugSnapshot?.player?.bonePoseVersion??'—'}</dd></div>
          <div><dt>Fixed / world / render XYZ</dt><dd>{JSON.stringify([runtimeDebugSnapshot?.player?.fixedXYZ??null,runtimeDebugSnapshot?.player?.worldXYZ??null,runtimeDebugSnapshot?.player?.renderXYZ??null])}</dd></div>
        </dl></section>
        <section data-testid="player-runtime-visual-diagnostic"><h3>PLAYER VISUAL DIAGNOSTIC · LIVE</h3><dl>
          <div><dt>Input / moving / mode / heading</dt><dd>{runtimeDebugSnapshot?.player?.inputType??'—'} / {String(runtimeDebugSnapshot?.player?.moving??false)} / {runtimeDebugSnapshot?.player?.movementMode??'—'} / {runtimeDebugSnapshot?.player?.heading??'—'}</dd></div>
          <div><dt>Last source tick</dt><dd>{JSON.stringify(runtimeDebugSnapshot?.player?.lastMovementTick??null)}</dd></div>
          <div><dt>Root visible · local → world</dt><dd>{String(runtimeDebugSnapshot?.model?.root?.visible??false)} · {JSON.stringify(runtimeDebugSnapshot?.model?.root?.position??null)} → {JSON.stringify(runtimeDebugSnapshot?.model?.root?.worldPosition??null)}</dd></div>
          <div><dt>Root bounds / player frustum</dt><dd>{JSON.stringify(runtimeDebugSnapshot?.model?.bounds??null)} / {String(runtimeDebugSnapshot?.world?.camera?.playerInFrustum??false)}</dd></div>
          <div><dt>Body/head visible · world center</dt><dd>{JSON.stringify((runtimeDebugSnapshot?.model?.parts??[]).map((part:any)=>({part:part.part,visible:part.visible,worldPosition:part.worldPosition})))}</dd></div>
          <div><dt>Body/head bounds</dt><dd>{JSON.stringify((runtimeDebugSnapshot?.model?.parts??[]).map((part:any)=>({part:part.part,bounds:part.bounds})))}</dd></div>
          <div><dt>Motion requested / effective / applied</dt><dd>{runtimeDebugSnapshot?.player?.requestedMotion??'—'} / {runtimeDebugSnapshot?.player?.effectiveMotion??'—'} / {runtimeDebugSnapshot?.player?.poseAppliedMotion??'—'} · preview {runtimeDebugSnapshot?.player?.previewMotion??'none'}</dd></div>
          <div><dt>Body/head motion · frame · timer</dt><dd>{runtimeDebugSnapshot?.player?.bodyMotion??'—'} / {runtimeDebugSnapshot?.player?.headMotion??'—'} · {runtimeDebugSnapshot?.player?.bodyFrame??'—'} / {runtimeDebugSnapshot?.player?.headFrame??'—'} · {runtimeDebugSnapshot?.player?.frameTimerMs??'—'} ms</dd></div>
          <div><dt>Camera mode / position → target</dt><dd>{runtimeDebugSnapshot?.world?.camera?.mode??'—'} · {JSON.stringify(runtimeDebugSnapshot?.world?.camera?.position??null)} → {JSON.stringify(runtimeDebugSnapshot?.world?.camera?.target??null)}</dd></div>
          <div><dt>Camera distance · pitch/yaw · near/far</dt><dd>{runtimeDebugSnapshot?.world?.camera?.distance??'—'} · {runtimeDebugSnapshot?.world?.camera?.pitch??'—'}/{runtimeDebugSnapshot?.world?.camera?.yaw??'—'} · {runtimeDebugSnapshot?.world?.camera?.near??'—'}/{runtimeDebugSnapshot?.world?.camera?.far??'—'}</dd></div>
          <div><dt>HP / alive / dead / attack / respawn</dt><dd>{runtimeDebugSnapshot?.lifecycle?.hp??'—'} / {String(runtimeDebugSnapshot?.lifecycle?.alive??false)} / {String(runtimeDebugSnapshot?.lifecycle?.dead??false)} / {String(runtimeDebugSnapshot?.lifecycle?.attacking??false)} / {String(runtimeDebugSnapshot?.lifecycle?.respawning??false)}</dd></div>
        </dl></section>
        <section><h3>MONSTER</h3><dl>
          <div><dt>Slot / authority</dt><dd>{runtimeDebugSnapshot?.monster?.slot??'—'} / {runtimeDebugSnapshot?.monster?.authorityId??'—'}</dd></div>
          <div><dt>Class / contract</dt><dd>{runtimeDebugSnapshot?.monster?.spawnClassification??'—'} / {runtimeDebugSnapshot?.monster?.combatContractReady?'READY':'VISUAL ONLY'}</dd></div>
          <div><dt>AI / distance / sight</dt><dd>{runtimeDebugSnapshot?.monster?.state??'—'} / {runtimeDebugSnapshot?.monster?.horizontalDistance??'—'} h · {runtimeDebugSnapshot?.monster?.verticalDistance??'—'} v / {runtimeDebugSnapshot?.monster?.sight??'—'}</dd></div>
          <div><dt>Aggro / attack / cycle</dt><dd>{String(runtimeDebugSnapshot?.monster?.aggroEligible??'—')} / {String(runtimeDebugSnapshot?.monster?.attackEligible??'—')} / {runtimeDebugSnapshot?.monster?.attackCycle??'—'}</dd></div>
          <div><dt>Impact / last hit</dt><dd>{String(runtimeDebugSnapshot?.monster?.impactPending??false)} / {JSON.stringify(runtimeDebugSnapshot?.monster?.lastHit??null)} · dmg {runtimeDebugSnapshot?.monster?.lastDamage??'—'} · HP {runtimeDebugSnapshot?.monster?.playerHpBefore??'—'} → {runtimeDebugSnapshot?.monster?.playerHpAfter??'—'}</dd></div>
        </dl></section>
        <section><h3>AUTO HUNT</h3><dl>
          <div><dt>On / state</dt><dd>{String(runtimeDebugSnapshot?.autoHunt?.enabled??false)} / {runtimeDebugSnapshot?.autoHunt?.state??'—'}</dd></div>
          <div><dt>Range / radius / HOME</dt><dd>{runtimeDebugSnapshot?.autoHunt?.rangeLevel??'—'} / {runtimeDebugSnapshot?.autoHunt?.radius??'—'} / {JSON.stringify(runtimeDebugSnapshot?.autoHunt?.homeFixed??null)}</dd></div>
          <div><dt>Distance / target / loot</dt><dd>{runtimeDebugSnapshot?.autoHunt?.distanceFromHome??'—'} / {runtimeDebugSnapshot?.autoHunt?.targetId??'—'} / {runtimeDebugSnapshot?.autoHunt?.lootKind??'—'} {runtimeDebugSnapshot?.autoHunt?.lootId??''}</dd></div>
          <div><dt>Last transition / stop</dt><dd>{JSON.stringify(runtimeDebugSnapshot?.autoHunt?.lastTransition??null)} / {runtimeDebugSnapshot?.autoHunt?.lastStopReason??'—'}</dd></div>
        </dl></section>
        <section><h3>WORLD</h3><dl>
          <div><dt>Map instance</dt><dd>{runtimeDebugSnapshot?.world?.mapInstanceId??'—'}</dd></div>
          <div><dt>Stage ready / attached / visible</dt><dd>{String(runtimeDebugSnapshot?.world?.stageReady??false)} / {String(runtimeDebugSnapshot?.world?.stageAttached??false)} / {String(runtimeDebugSnapshot?.world?.stageVisible??false)}</dd></div>
          <div><dt>Canvas</dt><dd>{String(runtimeDebugSnapshot?.world?.canvas?.connected??false)} · {String(runtimeDebugSnapshot?.world?.canvas?.visible??false)} · {runtimeDebugSnapshot?.world?.canvas?.width??0} × {runtimeDebugSnapshot?.world?.canvas?.height??0} · hidden {runtimeDebugSnapshot?.world?.canvas?.hiddenAncestor??'no'}</dd></div>
          <div><dt>Camera</dt><dd>finite {String(runtimeDebugSnapshot?.world?.camera?.valid??false)} · {JSON.stringify(runtimeDebugSnapshot?.world?.camera?.position??null)} → {JSON.stringify(runtimeDebugSnapshot?.world?.camera?.target??null)} · near/far {runtimeDebugSnapshot?.world?.camera?.near??'—'}/{runtimeDebugSnapshot?.world?.camera?.far??'—'} · FOV {runtimeDebugSnapshot?.world?.camera?.fov??'—'}</dd></div>
          <div><dt>Player finite</dt><dd>{String(runtimeDebugSnapshot?.world?.playerFinite??false)}</dd></div>
        </dl></section>
        <section><h3>SESSION COUNTERS</h3><pre>{JSON.stringify(runtimeDebugSnapshot?.counters??{},null,2)}</pre></section>
        <details className="player-runtime-debug-overlay__events"><summary>LAST EVENTS · {runtimeDebugSnapshot?.lastEvents?.length??0}</summary>
          <ol>{(runtimeDebugSnapshot?.lastEvents??[]).map((event:any)=><li key={event.sequence}>{event.type} · {JSON.stringify(event)}</li>)}</ol>
        </details>
        {runtimeDebugSnapshot?.lastAnomaly&&<details className="player-runtime-debug-overlay__events"><summary>LAST ANOMALY · {runtimeDebugSnapshot.lastAnomaly.type}</summary>
          <pre>{JSON.stringify(runtimeDebugSnapshot.lastAnomaly,null,2)}</pre></details>}
      </details>
    </aside>}
    {showQaPanels&&<><h1>World Runtime QA — {originalStage?`${originalStage.name} · slug ${originalStage.slug}`:`Map ${activeMap}`}</h1>{originalStage&&<p className="warning">Slug QA session: PWeb public ID {originalStage.publicPwebId} stays separate from local runtime QA map ID 99. Movement uses Original terrain collision.{originalStage.slug==='slab'?' Six Original model samples are displayed at six published zone centers; zone-to-species assignment and combat are not claimed.':originalStage.slug==='ancientw'?' Six Original animated mob models are grounded in the entry zone for visual inspection; PWeb does not publish species-to-zone assignment, and these samples cannot be attacked.':' Monsters/NPCs are not attached.'} Map transitions and NPCs are not attached.</p>}
    <section className="panel" data-testid="runtime-authority-state" data-authority-revision={authorityRevision}>
      <h2>Canonical runtime authority</h2>
      <pre>{JSON.stringify({bootstrap:authorityBoot,character:authoritySnapshot.character,inventory:authoritySnapshot.inventory,
        map:authoritySnapshot.map,monsters:authoritySnapshot.monsters.map((monster:any)=>({entityId:monster.entityId,authorityInstanceId:monster.authorityInstanceId,templateId:monster.templateId,currentHp:monster.currentHp,maxHp:monster.maxHp,defence:monster.defence,absorption:monster.absorption,mapInstanceId:monster.mapInstanceId})),
        targetAuthorityInstanceId:authoritySnapshot.targetAuthorityInstanceId,combat:authoritySnapshot.combat,playerCombatSnapshot:authorityStore.getPlayerCombatSnapshot(),lastAuthorityAction:authorityAction},null,2)}</pre>
    </section></>}
    {!showQaPanels&&<>
      <PlayerCharacterHud authorityStore={authorityStore} inventoryOpen={inventoryOpen} onToggleInventory={()=>{setCharacterOpen(false);setInventoryOpen(value=>!value);}}
        characterOpen={characterOpen} onToggleCharacter={()=>{setInventoryOpen(false);setCharacterOpen(value=>!value);}} playerMetadata={playerMetadata} />
      <div className={`player-auto-hunt${autoHuntSnapshot.enabled?' player-auto-hunt--on':''}`} data-testid="auto-hunt-hud" data-auto-hunt-state={autoHuntSnapshot.state}>
        <button type="button" data-testid="auto-hunt-toggle" aria-pressed={autoHuntSnapshot.enabled} disabled={!autoHuntSnapshot.available&& !autoHuntSnapshot.enabled}
          onClick={toggleAutoHunt}><span>AUTO HUNT</span><strong>{autoHuntSnapshot.enabled?autoHuntStatusLabel(autoHuntSnapshot.state):'OFF'}</strong></button>
        <div className="player-auto-hunt__range" role="group" aria-label="Distância do Auto Hunt">
          <span>DISTÂNCIA</span>{PRISONIDLE_AUTO_HUNT_RANGE_LEVELS_V1.map((radius:number,index:number)=>{const level=index+1;return <button key={level} type="button"
            aria-label={`Distância ${level}, ${radius} unidades`} aria-pressed={autoHuntSnapshot.rangeLevel===level} onClick={()=>setAutoHuntRangeLevel(level)}>{level}</button>;})}
        </div>
        {autoHuntSnapshot.enabled&&<span className="player-auto-hunt__status" role="status">HOME {autoHuntSnapshot.distanceFromHome==null?'—':`${Math.round(autoHuntSnapshot.distanceFromHome)}u`} · RAIO {autoHuntSnapshot.homeRadius} · {autoHuntStatusLabel(autoHuntSnapshot.state)}</span>}
      </div>
      {lowHp&&<div className="player-low-hp-vignette" aria-hidden="true"/>}
      {combatActive&&<div className="player-combat-indicator" role="status">COMBATE</div>}
      {playerHitFlash&&<div className="player-hit-vignette" aria-hidden="true"/>}
      {authoritySnapshot.character.state==='DEAD'&&<div className="player-death-overlay" role="dialog" aria-label="Personagem morto">
        <div><span>PADAVIUMPT</span><h2>VOCÊ MORREU</h2><p>Level {character.level} · XP {Number.isSafeInteger(character.experience)?character.experience:0}</p><button type="button" onClick={()=>authorityStore.beginPlayerRespawn()}>RENASCER</button></div>
      </div>}
      {controlsOpen&&<aside className="player-controls-panel" role="dialog" aria-label="Controles do jogo">
        <header><h2>Controles</h2><button type="button" aria-label="Fechar controles" onClick={()=>setControlsOpen(false)}>×</button></header>
        <ul><li><kbd>LMB</kbd> terreno → mover</li><li><kbd>LMB</kbd> monstro → selecionar/atacar · segurar ou <kbd>Shift+click</kbd> → repetir ataque</li><li><kbd>Tab</kbd> / <kbd>Shift+Tab</kbd> → trocar alvo próximo</li><li><kbd>LMB</kbd> item → pegar · <kbd>Alt</kbd> → nomes dos itens no chão</li><li>Monstros starter renascem após ~8s.</li><li><kbd>RMB</kbd> arrastar → câmera</li><li><kbd>Wheel</kbd> no mundo → zoom · no minimapa → alcance</li><li><kbd>M</kbd> → expandir/fechar mapa</li><li><kbd>H</kbd> → ligar/desligar Auto Hunt; <kbd>Esc</kbd> também interrompe</li><li><kbd>Shift</kbd> → correr</li><li><kbd>I</kbd> → inventário</li><li><kbd>C</kbd> → personagem</li><li><kbd>1–8</kbd> → hotbar</li><li><kbd>F10</kbd> → ocultar/mostrar HUD</li><li><kbd>Esc</kbd> → mapa, painel ou alvo (nesta ordem)</li></ul>
        <section className="player-controls-panel__auto-hunt" aria-label="Configuração Auto Hunt somente leitura">
          <strong>AUTO HUNT · V1</strong><span>Home radius: {PRISONIDLE_AUTO_HUNT_HOME_RADIUS_V1}</span>
          <span>Target range: {PRISONIDLE_AUTO_HUNT_TARGET_RANGE_V1}</span><span>Loot range: {PRISONIDLE_AUTO_HUNT_LOOT_RANGE_V1}</span>
          <small>Valores de design do PadaviumPT · somente leitura</small>
        </section>
        <label className="player-audio-setting"><span>SOM · {Math.round(audioVolume*100)}%</span><input aria-label="Volume do som" type="range" min="0" max="100" value={Math.round(audioVolume*100)} onChange={event=>setAudioVolume(Number(event.target.value)/100)}/></label>
        <button type="button" className="player-audio-mute" aria-pressed={audioMuted} onClick={()=>setAudioMuted(value=>!value)}>{audioMuted?'ATIVAR SOM':'MUTE'}</button>
      </aside>}
      {levelUpFeedback&&<div className="player-level-up-feedback" data-testid="level-up-feedback" role="status" aria-live="assertive">{levelUpFeedback}</div>}
      {xpFeedback&&<div className="player-xp-feedback" data-testid="player-xp-feedback" role="status" aria-live="polite">{xpFeedback}</div>}
      {moneyFeedback!==null&&<div className="player-money-feedback" data-testid="money-pickup-feedback" role="status" aria-live="polite">+{new Intl.NumberFormat('pt-BR',{maximumFractionDigits:0}).format(moneyFeedback)} Ouro</div>}
      <div className="player-pickup-toasts" aria-live="polite" aria-label="Items picked up">{pickupToasts.map(toast=><div className="player-pickup-toast" key={toast.id} role="status" data-item-code={toast.code}>
        <img src={`/api/item-icons/${encodeURIComponent(toast.code)}`} alt="" onError={event=>{event.currentTarget.style.display='none';}}/><span><strong>{toast.name}</strong><small>{toast.code} · added to inventory</small></span>
      </div>)}</div>
      {hotbarFeedback&&<div className="player-hotbar-feedback" role="status" aria-live="polite">{hotbarFeedback}</div>}
      <div className="player-control-hints" data-testid="player-control-hints"><kbd>WASD</kbd> / arrows move · <kbd>Shift</kbd> run · hold or <kbd>Shift+click</kbd> monster to repeat attack · <kbd>Tab</kbd> target · <kbd>Alt</kbd> loot names · <kbd>Space</kbd> manual attack · <kbd>Z</kbd> camera · <kbd>I</kbd> inventory · <kbd>C</kbd> character · <kbd>F10</kbd> HUD <button type="button" onClick={()=>setControlsOpen(value=>!value)} aria-expanded={controlsOpen}>CONTROLES <kbd>?</kbd></button></div>
    </>}
    {runtimeQaEnabled&&<section className="panel" data-testid="runtime-authority-qa-controls"><h2>Explicit runtime authority QA fixtures</h2>
      <button type="button" onClick={()=>loadCanonicalFighter(37)}>QA LOAD CANONICAL FIGHTER 37 + WA108</button>
      <button type="button" onClick={()=>loadCanonicalFighter(80)}>QA LOAD CANONICAL FIGHTER 80 + WA108 + DA118</button>
      <button type="button" onClick={resetCanonicalMonsen}>QA REGISTER / RESET CANONICAL MONSEN</button>
      <pre data-testid="runtime-authority-qa-action">{JSON.stringify(authorityAction)}</pre>
    </section>}
    {showQaPanels ? <div>
    <section className="panel" data-testid="held-input-qa-driver"><h2>HELD_INPUT_QA_DRIVER — shared real input state</h2><p>Native browser automation has no sustained keyDown/keyUp. These timed QA holds mutate the same StageViewer key object used by physical keyboard handlers; the existing frame loop, movement authority, terrain checks, and source-fixed position remain unchanged. This is QA-driver evidence, not physical-keyboard evidence.</p><div>{HELD_INPUT_QA_PRESETS.map(preset=><button key={preset.label} type="button" onClick={()=>startQaHeldInput(preset)}>{`QA HOLD ${preset.label} · ${(preset.durationMs/1000).toFixed(2)}s`}</button>)}<button type="button" onClick={stopQaHeldInput}>QA RELEASE ALL</button></div><pre data-testid="held-input-qa-results">{JSON.stringify(qaHeldInputResult)}</pre></section>
    <section className="panel" data-testid="world-combined-soak-controls"><h2>Instrumented Map 19 soak</h2><p>Real world frame samples; camera and composition toggles do not reset the player. Mix movement with the scene while this timer runs.</p><button type="button" onClick={startSoak} disabled={soak.active||activeMap!==19||characterId!=='fighter'}>START ≥60 SECOND MAP 19 SOAK</button><button type="button" onClick={stopSoak} disabled={!soak.active}>STOP SOAK</button><strong data-testid="world-soak-status">{soak.status} · {(soak.elapsedMs/1000).toFixed(1)}s / 60.0s</strong><pre data-testid="world-soak-counters">{JSON.stringify(soak.counters)}</pre><p>Required mix: WASD/Shift, click-to-move and re-click, short/long route, slope, blocked terrain, idle, camera mode change. Target/move one Monsen once; no attack.</p></section>
    <label>Character<select aria-label="World character" value={characterId} disabled={soak.active} onChange={e=>{setCharacterId(e.target.value);setQaStart(null);setQaDestination(null);}}>{masterCharacters.entries.map(entry=><option key={entry.id} value={entry.id}>{entry.displayName}</option>)}</select></label>
    <button type="button" onClick={()=>{sweepLock.current='';setCharacterId(classIds[0]);setQaStart(null);setQaDestination(null);setSweep({active:true,index:0,phase:'STAND',results:[],stand:null});}}>RUN 10 CLASS SWEEP</button><strong data-testid="class-sweep-status">{sweep.phase==='DONE'?`SWEEP PASS ${sweep.results.length}/10`:sweep.active?`SWEEP ${sweep.index+1}/10 ${sweep.phase}`:'SWEEP IDLE'}</strong>
    <button type="button" onClick={()=>{directionSweepLock.current=-1;changeMap(19);setCharacterId('fighter');setSweep({active:false,index:0,phase:'IDLE',results:[],stand:null});const first=MAP19_DIRECTION_RUNTIME_QA[0];setDirectionSweep({active:true,index:0,phase:'RUNNING',results:[]});setQaStart(first.start);setQaDestination({...first.destination,mode:first.mode as 'WALK'|'RUN',qaRouteId:first.id});}}>RUN LONG DIRECTION MATRIX</button><strong data-testid="direction-sweep-status">{directionSweep.phase==='DONE'?`DIRECTION QA ${directionSweep.results.length}/${MAP19_DIRECTION_RUNTIME_QA.length}`:directionSweep.active?`DIRECTION QA ${directionSweep.index+1}/${MAP19_DIRECTION_RUNTIME_QA.length} ${MAP19_DIRECTION_RUNTIME_QA[directionSweep.index]?.id??''}`:'DIRECTION QA IDLE'}</strong>
    <button type="button" onClick={()=>{classMovementSweepLock.current=-1;changeMap(19);setSweep({active:false,index:0,phase:'IDLE',results:[],stand:null});setDirectionSweep({active:false,index:0,phase:'IDLE',results:[]});const firstTest=CLASS_MOVEMENT_ROUTES[0],first=MAP19_DIRECTION_RUNTIME_QA[firstTest.routeIndex];setClassMovementSweep({active:true,index:0,phase:'RUNNING',results:[]});setCharacterId(firstTest.classId);setQaStart(first.start);setQaDestination({...first.destination,mode:first.mode as 'WALK'|'RUN',qaRouteId:`${firstTest.classId}:${first.id}`});}}>RUN 9 CLASS LONG MOVEMENT MATRIX</button><strong data-testid="class-movement-sweep-status">{classMovementSweep.phase==='DONE'?`CLASS MOVEMENT QA ${classMovementSweep.results.length}/${CLASS_MOVEMENT_ROUTES.length}`:classMovementSweep.active?`CLASS MOVEMENT QA ${classMovementSweep.index+1}/${CLASS_MOVEMENT_ROUTES.length} ${CLASS_MOVEMENT_ROUTES[classMovementSweep.index]?.classId??''}`:'CLASS MOVEMENT QA IDLE'}</strong>
    <p className="warning">PlayerEntity source-fixed movement; direct terrain-validated paths.</p>
    <section className="panel" data-testid="player-runtime-evidence">
      <h2>Static source/runtime evidence</h2>
      <table><tbody>
        <tr><th>mapId</th><td>19 / forever-fall-02</td></tr>
        <tr><th>entity</th><td>fighter-player / Fighter</td></tr>
        <tr><th>source fixed</th><td>{spawn.engineX}, {spawn.engineY}, {spawn.engineZ}</td></tr>
        <tr><th>runtime world</th><td>{spawn.sourceX}, {spawn.terrainHeightFixed / 256}, {spawn.sourceZ} (X/Y/Z)</td></tr>
        <tr><th>terrain</th><td>{spawn.terrainHeightFixed} fixed → {spawn.terrainHeightFixed / 256} world Y</td></tr>
        <tr><th>animation</th><td>STAND, loop, 15s soak target</td></tr>
        <tr><th>source heading samples</th><td>{facingSamples.join(' / ')}</td></tr>
        <tr><th>SPP</th><td>not used; player entry comes from src/field.cpp start points</td></tr>
      </tbody></table>
      {!originalStage&&<>
        <p><strong>QA movement commands:</strong>{' '}<button type="button" disabled={soak.active} onClick={() => {setActiveMap(19); setQaStart(QA_A); setQaDestination({...QA_B, mode: 'WALK'});}}>Move A→B WALK</button><button type="button" disabled={soak.active} onClick={() => {setActiveMap(19); setQaStart(QA_B); setQaDestination({...QA_C, mode: 'RUN'});}}>Move B→C RUN</button><button type="button" disabled={soak.active} onClick={() => {setActiveMap(19); setQaStart(QA_C); setQaDestination({...QA_A, mode: 'WALK'});}}>Move C→A WALK</button><button type="button" disabled={soak.active} onClick={() => {setActiveMap(19);setCharacterId('fighter');setInvalidMovementQa({active:true,result:null});setQaStart(INVALID_TERRAIN_ROUTE.start);setQaDestination(INVALID_TERRAIN_ROUTE.destination);}}>Move toward known invalid Map19 terrain</button><button type="button" disabled={soak.active} onClick={() => {setQaStart(null); setQaDestination(null);}}>Reset A</button></p>
        <p><strong>Static QA states:</strong>{' '}<button type="button" disabled={soak.active} onClick={() => {setActiveMap(19); setQaStart(null); setQaDestination(null);}}>Map 19</button><button type="button" disabled={soak.active} onClick={() => {setActiveMap(2); setQaStart(null); setQaDestination(null);}}>Map 2 (fore-1)</button>{' '}{MAP19_PLAYER_ENTRIES.filter(entry => entry.terrainValid).map(entry => <button key={entry.index} type="button" disabled={soak.active} onClick={() => {setActiveMap(19); setEntryIndex(entry.index); setQaStart(null); setQaDestination(null);}}>Map19 entry {entry.index}</button>)}{' '}{facingSamples.map(sample => <button key={sample} type="button" disabled={soak.active} onClick={() => setFacing(sample)}>facing {sample}</button>)}</p>
      </>}
    </section>
    </div> : null}
    <section className={showQaPanels?'panel':'player-world-shell'}>
      {showQaPanels&&<><h2>Real {playerMetadata.className} render</h2>
      <p>QA scenes show source-grounded item samples. Normal gameplay renders production drops only; click an in-range drop to acquire it and click terrain to move.</p></>}
      <StageViewer
        key={`${characterId}-${activeMap}-${originalStage?.slug??'catalog'}-${Boolean(originalTerrainData)}-${activeEntry.index}-${facing}-${qaDestination?.x ?? 'idle'}-${sweep.active}-${combatQaEnabled}-${hoverQaEnabled}`}
        points={activePoint}
        metadata={(originalStage?.metadata??(activeMap === 2 ? secondStageMetadata : stageMetadata)) as any}
        player={playerMetadata as any}
        playerEntry={activeEntry}
        initialFacing={facing}
        mapId={activeMap}
        stageAssetUrl={originalStage?`/api/generated-original-map/${originalStage.slug}/stage.glb`:activeMap === 2 ? '/api/generated-map/2/stage.glb' : '/api/generated-stage/stage.glb'}
        sourceTerrainData={originalTerrainData}
        qaDestination={qaDestination}
        monsters={originalStage?.slug==='ancientw'?ancientwRuntimeMonsters:originalStage?.slug==='slab'?slabRuntimeMonsters:activeMap === 19 ? map19RuntimeMonsters : NO_MONSTERS}
        qaGroundItems={stageQaGroundItems}
        targetingOnly={showQaPanels}
        targetCycleEnabled={!showQaPanels&&!inventoryOpen&&!characterOpen&&!controlsOpen}
        qaHeldInputRef={qaHeldInputRef}
        combatQaEnabled={combatQaEnabled && activeMap === 19 && playerMetadata.className === 'Fighter'}
        authorityStore={authorityStore}
        autoHuntControlRef={autoHuntControlRef}
        onAutoHuntSnapshot={onAutoHuntSnapshot}
        playtestDebugEnabled={runtimeDebugEnabled}
        hoverQaEnabled={hoverQaEnabled}
        authorityEquipment={authorityEquipment}
        authorityEquipmentQaEnabled={runtimeQaEnabled}
        onAuthorityEquip={equipRuntimeItem}
        minimapExpanded={minimapExpanded}
        minimapVisible={!hudHidden&&!originalStage}
        mapDisplayName={originalStage?.name??(mapCatalog as any[]).find(entry=>entry.id===activeMap)?.name??`Map ${activeMap}`}
        onToggleMinimapExpanded={()=>{if(minimapExpanded)setMinimapExpanded(false);else{setInventoryOpen(false);setCharacterOpen(false);setControlsOpen(false);setMinimapExpanded(true);}}}
        onPlayerCombatFeedback={onPlayerCombatFeedback}
        onCombatStateChange={setCombatActive}
        onRuntimeEvidence={showQaPanels?onRuntimeEvidence:undefined}
        onGroundItemEvidence={setGroundItemQa}
        onPickupSuccess={showPickupToast}
        onMoneyPickupSuccess={showMoneyPickupFeedback}
      />
      {!showQaPanels&&<PlayerHotbar slots={hotbarSlots} items={authoritySnapshot.inventory.items} itemCatalog={itemCatalog as any[]} onUse={useHotbarItem} />}
      {!showQaPanels&&inventoryOpen&&<PlayerInventoryPanel authorityStore={authorityStore} itemCatalog={itemCatalog as any[]} onClose={()=>setInventoryOpen(false)} onEquipItem={equipOwnedInventoryItem} onUnequipSlot={unequipOwnedSlot} onAssignHotbar={assignHotbarItem} />}
      {!showQaPanels&&characterOpen&&<PlayerCharacterPanel authorityStore={authorityStore} onClose={()=>setCharacterOpen(false)} />}
      {showQaPanels && activeMap === 19 && (
        <div>
          <p data-testid="ground-item-qa-summary">Ground items {groundItemQa?.loaded ?? 0}/{groundItemQa?.count ?? GROUND_ITEM_QA_SENTINELS.length} loaded; terrain/load failures {groundItemQa?.failed ?? '…'}.</p>
          <details open>
            <summary>Ground item world telemetry</summary>
            <pre data-testid="ground-item-world-qa" style={{whiteSpace:'pre-wrap',overflowWrap:'anywhere'}}>{JSON.stringify(groundItemQa)}</pre>
          </details>
        </div>
      )}
      {showQaPanels && sweep.results.length > 0 && <pre data-testid="class-sweep-results">{JSON.stringify(sweep.results)}</pre>}
      {showQaPanels && directionSweep.results.length > 0 && <pre data-testid="direction-sweep-results">{JSON.stringify(directionSweep.results)}</pre>}
      {showQaPanels && classMovementSweep.results.length > 0 && <pre data-testid="class-movement-sweep-results">{JSON.stringify(classMovementSweep.results)}</pre>}
      {showQaPanels && invalidMovementQa.result && <pre data-testid="invalid-movement-result">{JSON.stringify(invalidMovementQa.result)}</pre>}
      {showQaPanels && activeMap === 19 && (
        <section className="panel">
          <h2>Static MonsterEntity QA</h2>
          <p>Source spawn: `forever-fall-02.ASE.sPP` / canonical candidate `bin-client-char-monster-monsen-monsen` / Stand / RUNTIME_READY</p>
          <table>
            <thead><tr><th>entity</th><th>source spawn</th><th>source fixed XYZ</th><th>RuntimeWorld XYZ</th><th>distance to Fighter</th></tr></thead>
            <tbody>{MAP19_SOURCE_MONSTERS.map(monster => {
              const distance = worldDistance(sourceFixedToWorld({x: spawn.engineX, y: spawn.engineY, z: spawn.engineZ}), monster.worldPosition);
              return <tr key={monster.id}>
                <td>{monster.id}</td><td>{monster.sourceSpawnRef}</td>
                <td>{monster.sourceFixedPosition.x}, {monster.sourceFixedPosition.y}, {monster.sourceFixedPosition.z}</td>
                <td>{monster.worldPosition.x}, {monster.worldPosition.y}, {monster.worldPosition.z}</td>
                <td>{distance.horizontal.toFixed(3)} / Δ {distance.delta.x}, {distance.delta.y}, {distance.delta.z}</td>
              </tr>;
            })}</tbody>
          </table>
        </section>
      )}
    </section>
    {showQaPanels&&<><section className="panel">
      <h2>Registered Map 19 player entries</h2>
      <table><thead><tr><th>index</th><th>source X/Z</th><th>terrain fixed</th><th>valid</th></tr></thead>
        <tbody>{MAP19_PLAYER_ENTRIES.map(entry => <tr key={entry.index}>
          <td>{entry.index}</td><td>{entry.sourceX}, {entry.sourceZ}</td><td>{entry.terrainHeightFixed}</td><td>{entry.terrainValid ? 'yes' : 'no'}</td>
        </tr>)}</tbody>
      </table>
    </section>
    <section className="panel"><h2>Registered Map 19 player entries</h2><table><thead><tr><th>index</th><th>source X/Z</th><th>terrain fixed</th><th>valid</th></tr></thead><tbody>{MAP19_PLAYER_ENTRIES.map(entry => <tr key={entry.index}><td>{entry.index}</td><td>{entry.sourceX}, {entry.sourceZ}</td><td>{entry.terrainHeightFixed}</td><td>{entry.terrainValid ? 'yes' : 'no'}</td></tr>)}</tbody></table></section></>}
  </div>;
}

function characterUiSignature(snapshot:any) {
  const character=snapshot?.character??{};
  const inventory=snapshot?.inventory??{};
  const equipped=inventory.equipped??{};
  return JSON.stringify([character.characterId,character.name,character.className,character.level,character.experience,character.nextLevelExperience,
    character.currentHp,character.maxHp,character.currentMp,character.maxMp,character.state,
    inventory.occupiedSlots??inventory.items?.length??0,equipped.RHAND?.itemCode??null,equipped.LHAND?.itemCode??null,equipped.ARMOR?.itemCode??null,
    snapshot?.map?.mapId,snapshot?.map?.mapInstanceId]);
}
