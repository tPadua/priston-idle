'use client';

import * as THREE from 'three';
import {OrbitControls} from 'three/examples/jsm/controls/OrbitControls.js';
import {Component, useCallback, useEffect, useMemo, useRef, useState, type ErrorInfo, type ReactNode} from 'react';
import {beginPlayerDirectionalMovement, beginPlayerMovement, SOURCE_FIXED_ONE, SOURCE_TICK_RATE, sourceHeadingForVector, stopPlayerMovement, updatePlayerEntityDirectionalMovement, updatePlayerEntityMovement} from '../lib/gameplay/player-movement-core.mjs';
import {createPlayerEntity} from '../lib/gameplay/player-entity.mjs';
import {sourceHeadingToPlayableCharacterRenderYaw} from '../lib/gameplay/character-facing.mjs';
import {cameraRelativeInputDirection} from '../lib/gameplay/camera-relative-input.mjs';
import {skillMotionRequest} from '../lib/gameplay/skill-motion.mjs';
import {selectSkillTargets,skillTargetCondition} from '../lib/gameplay/skill-targets.mjs';
import {SkillCompanions} from '../lib/gameplay/skill-companions.mjs';
import {ClassSkillEffects} from '../lib/playable-v01/class-skill-effects';
import {PartyVisuals,type PartyMember} from '../lib/playable-v01/party-visuals';
import {CompanionVisuals} from '../lib/playable-v01/companion-visuals';
import {GroundChase} from '../lib/gameplay/ground-chase.mjs';
import {findNpcGroundRoute} from '../lib/gameplay/npc-ground-route.mjs';
import {sourceFixedToWorld, worldToSourceFixed} from '../lib/world-coordinate-contract.mjs';
import {sourceNormalMeleeRange} from '../lib/gameplay/combat-source.mjs';
import {createPrisonIdleAutoHuntController,dispatchPrisonIdleAutoHuntCommand,PRISONIDLE_AUTO_HUNT_HOME_RADIUS_V1,PRISONIDLE_AUTO_HUNT_RETURN_COMPLETE_V1,PRISONIDLE_AUTO_HUNT_SCHEDULER_HZ_V1} from '../lib/gameplay/auto-hunt-v1.mjs';
import {playableSessionAutoHuntMonster} from '../lib/gameplay/playable-session-auto-hunt.mjs';
import {pwebStageWindClock} from '../lib/pweb-stage/pweb-stage-loader';
import {advancePWebWorldMinute} from '../lib/gameplay/pweb-world-clock.mjs';
import {createPWebLiveStageEnvironment, PWEB_PLAYABLE_DAY_NIGHT_STAGE_IDS} from '../lib/pweb-stage/pweb-live-stage-environment';
import {PWEB_STAGE_RENDERER_CONTRACT} from '../lib/pweb-stage/pweb-stage-renderer-contract';
import {collectPWebStageGroundTextures, needsPWebStageEnhancedPass, PWebStageAnisotropyController, PWebStageEnhancedCompositor} from '../lib/pweb-stage/pweb-stage-enhanced-renderer';
import {PWEB_STAGE_ENHANCED_PRESETS, type PWebStageEnhancedPreset} from '../lib/pweb-stage/pweb-stage-visual-mode';
import {getPlayableCharacterPackages} from '../lib/playable-v01/character-catalog';
import {getPlayableMonsterPackages, type PlayableMonsterIdentity} from '../lib/playable-v01/monster-catalog';
import {parsePlayableSessionConfig, serializePlayableSessionConfig, V01_GOLDEN_SESSION_CONFIG} from '../lib/playable-v01/playable-session-config';
import {PlayableSession, type PlayableMonsterSlotSnapshot, type PlayableSessionAttackResult, type PlayableSessionSnapshot} from '../lib/playable-v01/playable-session';
import {NpcModelScene} from '../lib/playable-v01/npc-model-scene';
import {ActorNameplates,ActorPortraitRenderer,type ActorSelection,type ActorView} from '../lib/playable-v01/actor-presentation';
import {monsterNameFromPackage,monsterNameFromSpawn} from '../lib/ui/monster-name';
import {currentPwebTutorial,tutorialHuntTargets} from '../lib/gameplay/pweb-initial-tutorial.mjs';
import {tutorialObjectivePlan,tutorialNextConnection,tutorialHuntCandidates} from '../lib/gameplay/tutorial-navigation.mjs';
import {npcDisplayName} from '../lib/playable-v01/npc-display-names';
import {mapNamePtBr} from '../lib/ui/localization-pt-br';
import type {PlayablePlayer} from '../lib/playable-v01/player-adapter';
import {originalMovementMode} from '../lib/gameplay/original-camera-controller.mjs';
import {createPWebCameraState,cyclePWebCameraMode,pwebCameraPose,stepPWebCamera,wheelPWebCamera,dragPWebCamera,PWEB_CAMERA_MODES} from '../lib/gameplay/pweb-game-camera.mjs';
import {FIRST_MAP_ENTRIES, nearestFieldGate, firstMapCrossing} from '../lib/gameplay/first-map-connections.mjs';
import type {PlayableStageEntry} from '../lib/stage-session/playable-stage-manager';
import {applyPlayableV02VisualModeRenderer, getPlayableV02VisualModeFromSearch, loadPlayableV02VisualPreferences, savePlayableV02VisualPreferences, type PlayableV02EnhancedProfile, type PlayableV02VisualMode, PLAYABLE_V02_ENHANCED_PROFILE_NEUTRAL, PLAYABLE_V02_VISUAL_MODE_DEFAULT} from '../lib/playable-v01/playable-v02-visual-mode';
import {applyPlayableV02LocalDamage, createPlayableV02LocalPlayerVitals, respawnPlayableV02LocalPlayer, restorePlayableV02LocalResource, spendPlayableV02LocalMana, V02_LOCAL_MONSTER_RESPONSE_DAMAGE, type PlayableV02VitalMaxima} from '../lib/playable-v01/playable-v02-local-combat-replay';
import {computePlayerStats} from '../lib/gameplay/skilled-player-stats.mjs';
import {createRegenState, stepRegen} from '../lib/gameplay/regen-source.mjs';
import {PWEB_AUTO_HUNT_POTION_DEFAULTS,selectAutoLifePotion,shouldPauseTutorialAutoForPotionShortage,shouldUseAutoLifePotion} from '../lib/gameplay/potion-source.mjs';
import {tutorialRouteStallAction} from '../lib/gameplay/tutorial-route-stall.mjs';
import {sourceMonsterWalkUnitsPerSecond} from '../lib/gameplay/movement-speed-source.mjs';
import {buildClassSkillBar,findClassSkill,skillPlan,skillCastCheck,applySkillModifiers,aggregateSkillModifiers,skillValue,skillResourceChange,skillDamageAgainst,replaceSkillEffect} from '../lib/gameplay/class-skills.mjs';
import {getMonsterCombatTraits} from '../lib/gameplay/monster-combat-traits.mjs';
/** Entrada da barra de skills (lib/gameplay/skills-source.mjs). */
type SkillBarEntry = ReturnType<typeof buildClassSkillBar>[number];
const V02_AUTO_LIFE_POTION_CODES = Object.keys(V02_LOCAL_GAMEPLAY_CONFIG.potion.restore).filter(code => code.startsWith('PL'));
type ClassEffect = {plan:ReturnType<typeof skillPlan>;expiresAt:number;nextAt:number;startedAt?:number};
import publicSkills from '../public/data/pweb-skills-v1.json';
import {createMathRng, rollMonsterAttack, rollPlayerAttack} from '../lib/gameplay/combat-rolls-source.mjs';
import type {PlayableAttackTarget} from '../lib/playable-v01/playable-session';
import type {LocalAttributes, LocalClassId} from '../lib/local-character-rules';

/** Personagem da conta que entra no mundo; os status de combate são calculados a partir dele. */
export type PlayableCharacter = Readonly<{
  /** Id do personagem na conta: separa a barra de atalhos salva de cada um. */
  id?: string;
  name?:string;
  face?:number;
  tribe?: 'tempskron'|'morion';
  pwebTutorial?: {completed:readonly string[];progress:readonly number[];activeQuest?:string;byQuest?:Record<string,readonly number[]>};
  pwebWorldQuests?:Readonly<Record<string,{stage:'ACTIVE'|'READY'|'DONE';skillCode?:string;skillObjectiveType?:string}>>;
  classId: LocalClassId;
  level: number;
  dead?: boolean;
  attributes: LocalAttributes;
  equipment?: {weapon: {min: number; max: number} | null; armorDefence: number; attackRating?: number; critical?: number} | null;
  /** Nível aprendido de cada skill (código do source). */
  skillLevels?: Readonly<Record<string, number>> | null;
}>;

// RNG do combate do jogo local (rolagens de acerto, dano e crítico).
const COMBAT_RNG = createMathRng();
type PlayerCombatStats = ReturnType<typeof computePlayerStats>;

function maximaFromStats(stats: PlayerCombatStats | null): PlayableV02VitalMaxima | undefined {
  return stats ? {maxHp: stats.maxLife, maxMp: stats.maxMana, maxSp: stats.maxStamina} : undefined;
}
import {getV02LocalLootDrops, V02_LOCAL_GAMEPLAY_CONFIG, isV02InitialStageAllowed} from '../lib/playable-v01/playable-v02-local-gameplay';
import {getNpcTeleportDestination} from '../lib/playable-v01/npc-teleports';
import {getV02LocalMonsterAiState, type V02LocalMonsterAiState} from '../lib/playable-v01/playable-v02-local-monster-ai';
import {createV02GroundItemSceneObject, V02_GROUND_ITEM_VISUAL_CODES, type V02GroundItemSceneObject} from '../lib/playable-v01/playable-v02-ground-item-scene';
import type {PWebSkillPreviewContext} from '../lib/playable-v01/pweb-skill-action-preview';
import {loadWorldPopulation, type FieldSpawn} from '../lib/playable-v01/field-spawns';
import {PlayableMinimap} from './PlayableMinimap';
import {WorldMap} from './WorldMap';
import {captureFieldMap} from '../lib/ui/field-map';
import type {PWebCharacterMotionSelectors} from '../lib/playable-v01/pweb-character-animation-controller';
import type {V02FacadeGroundItem} from '../lib/playable-v01/playable-v02-facade-item-replay';
import type {V02PlayableLootEvent} from '../lib/playable-v01/playable-loot-event';
import {V01_SAFE_STAGE_SET} from '../lib/playable-v01/stage-catalog';
import PlayableV02Screen, {type HudEffect, type PlayableV02PerformanceSnapshot} from './PlayableV02Screen';
import type {BagAction, PlayerBag} from './GameInventory';
import styles from './PlayableV01.module.css';
import {getPWebClassProfile} from '../lib/playable-v01/pweb-class-profiles.mjs';
import inventoryTemplates from '../public/data/item-inventory-catalog.json';
import {classCombatProfile} from '../lib/gameplay/class-combat-profile.mjs';

const SOURCE_TICKS_PER_SECOND = SOURCE_TICK_RATE;
/** Proteção ao renascer: RestartPlayCount=700 ticks do source (10 s). */
const RESPAWN_GRACE_MS = 10_000;
/** Rebirth Scroll (sinBI1|sin04): com ele na bolsa, a próxima morte não tira EXP nem ouro (lib/local-accounts.ts). */
const REBIRTH_SCROLL_CODE = 'BI104';
/** Distância mínima entre monstros em perseguição (LOCAL_TUNING). */
const V02_MONSTER_SEPARATION = 48;
type PlayerEntity = ReturnType<typeof createPlayerEntity>;
type Keys = {w: boolean; a: boolean; s: boolean; d: boolean; shift: boolean; attack: boolean};

function sourceFixedPoint(world: {x: number; y: number; z: number}) {
  const fixed = worldToSourceFixed(world);
  return {x: Math.trunc(fixed.x), y: Math.trunc(fixed.y), z: Math.trunc(fixed.z)};
}

function displayStage(slug: string): string {
  const row = V01_SAFE_STAGE_SET.find(stage => stage.slug === slug);
  return row?.displayName ? `${row.displayName} · ${row.slug}` : slug;
}

function ErrorFallback({onReload}: {onReload: () => void}) {
  return <main className={styles.page}><section className={styles.fatalError} role="alert">
    <h1>O sandbox encontrou um erro de interface.</h1>
    <p>O erro foi contido pelo limite de interface. Recarregue a página para restaurar a sessão local.</p>
    <button className={styles.actionButton} onClick={onReload}>Recarregar sandbox</button>
  </section></main>;
}

class PlayableV01ErrorBoundary extends Component<{children: ReactNode}, {failed: boolean}> {
  state = {failed: false};
  static getDerivedStateFromError(): {failed: boolean} {return {failed: true};}
  componentDidCatch(_error: Error, _info: ErrorInfo): void {}
  render() {return this.state.failed ? <ErrorFallback onReload={() => window.location.reload()}/> : this.props.children;}
}

type PlayablePresentation = 'V01' | 'V02';

/** Recuperação vinda de fora do mundo (poção usada pelo inventário). `id` muda a cada uso. */
export type ResourceGrant = Readonly<{id: number; code: string; hp?: number; mp?: number; sp?: number}>;

type PlayerLifeHandlers = {onPlayerDeath?: () => void | boolean | Promise<void | boolean>; onPlayerRespawn?: () => void | boolean | Promise<void | boolean>};
// bolsa e equipamento do servidor (Gate): a tela mostra e age sobre o personagem real
type BagHandlers = {bag?: PlayerBag | null; onBagAction?: (action: BagAction, code: string,source?:'hotbar'|'quick'|'inventory',instanceId?:string) => void; onOpenMerchant?: () => void};

type SkillTargetEventKind='skill-hit'|'skill-affect'|'skill-convert'|'skill-summon-kill'|'skill-mark';
function PlayableV01Runtime({presentation, onMonsterKilled, onSkillTargetEvent, character, resourceGrant, onNpcClick, onWorldStageEntered, onTutorialEvent, onPlayerDeath, onPlayerRespawn, bag, onBagAction, onOpenMerchant,skillQA=false}: {skillQA?:boolean;presentation: PlayablePresentation; onMonsterKilled?: (spawn: FieldSpawn,stageSlug?:string,spawnInstanceId?:string) => void;onSkillTargetEvent?:(kind:SkillTargetEventKind,spawn:FieldSpawn,skillCode:string,stageSlug?:string,spawnInstanceId?:string)=>void; character?: PlayableCharacter | null; resourceGrant?: ResourceGrant | null; onNpcClick?: (npcId: string,stageSlug?:string) => void;onWorldStageEntered?:(stageSlug:string)=>void;onTutorialEvent?:(kind:string,value?:string,stageSlug?:string)=>void|Promise<boolean>} & PlayerLifeHandlers & BagHandlers) {
  const isV02 = presentation === 'V02';
  const characterRef=useRef(character);characterRef.current=character;
  const [selectedActor,setSelectedActor]=useState<ActorSelection|null>(null);
  const selectedActorRef=useRef<ActorSelection|null>(null);
  const portraitRef=useRef<HTMLDivElement|null>(null);
  const onNpcClickRef = useRef(onNpcClick);
  onNpcClickRef.current = onNpcClick;
  const onWorldStageEnteredRef=useRef(onWorldStageEntered);onWorldStageEnteredRef.current=onWorldStageEntered;
  const onTutorialEventRef=useRef(onTutorialEvent);onTutorialEventRef.current=onTutorialEvent;
  const bagRef = useRef(bag);bagRef.current = bag;
  const onBagActionRef=useRef(onBagAction);onBagActionRef.current=onBagAction;
  // morte e respawn do personagem: o servidor local aplica a penalidade (ver registerDeath / registerRespawn)
  const onPlayerDeathRef = useRef(onPlayerDeath);
  onPlayerDeathRef.current = onPlayerDeath;
  const onPlayerRespawnRef = useRef(onPlayerRespawn);
  onPlayerRespawnRef.current = onPlayerRespawn;
  // Status derivados dos atributos e dos valores de item disponíveis; rolls e bônus não modelados estão listados em UNMODELED_INPUTS.
  const basePlayerStats = useMemo(
    () => (character ? computePlayerStats({classId: character.classId, level: character.level, attributes: character.attributes, equipment: character.equipment ?? null,skillLevels:character.skillLevels??{}}) as PlayerCombatStats : null),
    [character?.classId, character?.level, character?.attributes, character?.equipment,character?.skillLevels],
  );
  const [skillEffects,setSkillEffects]=useState<ClassEffect[]>([]);
  const skillEffectsRef=useRef(skillEffects);skillEffectsRef.current=skillEffects;
  const skillDurationReportedRef=useRef(new Set<string>()),skillDurationPendingRef=useRef(new Set<string>()),skillDurationAttemptRef=useRef(new Map<string,number>());
  const playerStats=useMemo(()=>basePlayerStats?applySkillModifiers(basePlayerStats,aggregateSkillModifiers(skillEffects.map(e=>e.plan))):null,[basePlayerStats,skillEffects]);
  const playerStatsRef = useRef(playerStats);
  const classSkillTickRef=useRef<(now:number,dt:number)=>void>(()=>{});
  const classSkillCastRef=useRef<(skill:SkillBarEntry)=>void>(()=>{});
  const skillReadyAtRef=useRef(0);
  const skillStatusRef=useRef(new Map<string,{until:number;stunUntil:number;slow:number;reduction:number;converted?:boolean}>());

  // barra de skills do Fighter: só as aprendidas (nível do personagem e pontos gastos), dano pelo ataque médio do personagem
  const skillBar = useMemo(() => {
    if (!character || !playerStats) return [];
    const [min, max] = playerStats.damageRange;
    return buildClassSkillBar({classId:character.classId,skillLevels:character.skillLevels??{},averageAttack:Math.round((min+max)/2)});
  }, [character?.skillLevels, playerStats]);
  const skillBarRef = useRef(skillBar);
  skillBarRef.current = skillBar;
  playerStatsRef.current = playerStats;
  const onMonsterKilledRef = useRef(onMonsterKilled);
  onMonsterKilledRef.current = onMonsterKilled;
  const onSkillTargetEventRef=useRef(onSkillTargetEvent);onSkillTargetEventRef.current=onSkillTargetEvent;
  const spawnEpochsRef=useRef(new Map<string,number>());
  const instanceTagRef=useRef('');
  if(!instanceTagRef.current)instanceTagRef.current=`s${Date.now().toString(36)}${Math.random().toString(36).slice(2,8)}`;
  const runtimeMonsterInstanceId=(id:string)=>`${instanceTagRef.current}_${id.replace(/[^a-z0-9_-]/gi,'_')}_${spawnEpochsRef.current.get(id)??0}`;
  const notifySkillTarget=(kind:SkillTargetEventKind,spawn:FieldSpawn|null|undefined,skillCode:string,stageSlug:string|undefined,targetId:string)=>{
    if(spawn?.pwebMonsterId&&spawn.rewardAvailable!==false)onSkillTargetEventRef.current?.(kind,spawn,skillCode,stageSlug,runtimeMonsterInstanceId(targetId));
  };
  const notifyMonsterKilled=(spawn:FieldSpawn|null|undefined,stageSlug:string|undefined,targetId:string)=>{
    if(!spawn||spawn.rewardAvailable===false)return;
    const identity=runtimeMonsterInstanceId(targetId);
    onMonsterKilledRef.current?.(spawn,stageSlug,identity);
    spawnEpochsRef.current.set(targetId,(spawnEpochsRef.current.get(targetId)??0)+1);
  };
  const selectableStages = isV02
    ? V01_SAFE_STAGE_SET.filter(stage => isV02InitialStageAllowed(stage.slug, skillQA))
    : V01_SAFE_STAGE_SET;
  const viewportRef = useRef<HTMLDivElement>(null);
  const sessionRef = useRef<PlayableSession | null>(null);
  const attackRef = useRef<(skill?: SkillBarEntry) => PlayableSessionAttackResult | null>(() => null);
  const recenterRef = useRef<() => void>(() => {});
  const worldTravelRef = useRef<(stage: string, entry?: PlayableStageEntry) => Promise<boolean>>(async () => false);
  const respawningRef = useRef(false);
  const deathRegistrationRef = useRef<Promise<boolean>>(Promise.resolve(true));
  const [snapshot, setSnapshot] = useState<PlayableSessionSnapshot | null>(null);
  const [status, setStatus] = useState(isV02 ? 'Carregando Stage…' : 'Preparando sandbox V0.1…');
  const [error, setError] = useState<string | null>(null);
  const [urlWarnings, setUrlWarnings] = useState<string[]>([]);
  const [groundFallback, setGroundFallback] = useState(false);
  const [hoverTargetId, setHoverTargetId] = useState<string | null>(null);
  const [performanceSnapshot, setPerformanceSnapshot] = useState<PlayableV02PerformanceSnapshot | null>(null);
  const [visualMode, setVisualMode] = useState<PlayableV02VisualMode>(PLAYABLE_V02_VISUAL_MODE_DEFAULT);
  const [enhancedProfile, setEnhancedProfile] = useState<PlayableV02EnhancedProfile>(PLAYABLE_V02_ENHANCED_PROFILE_NEUTRAL);
  const [enhancedPreset, setEnhancedPreset] = useState<PWebStageEnhancedPreset>('NEUTRAL');
  const visualModeRef = useRef(visualMode);
  const enhancedProfileRef = useRef(enhancedProfile);
  visualModeRef.current = visualMode;
  enhancedProfileRef.current = enhancedProfile;
  const [visualPreferencesReady, setVisualPreferencesReady] = useState(false);
  const [playerVitals, setPlayerVitals] = useState(() => {
    const initial = createPlayableV02LocalPlayerVitals(maximaFromStats(playerStats));
    return character?.dead ? applyPlayableV02LocalDamage(initial, initial.maxHp) : initial;
  });
  const playerVitalsRef = useRef(playerVitals);
  // Poção usada pelo inventário: aplica a recuperação nos vitais da sessão (limitada aos máximos).
  const lastGrantIdRef = useRef<number | null>(null);
  useEffect(() => {
    if (!resourceGrant || resourceGrant.id === lastGrantIdRef.current) return;
    lastGrantIdRef.current = resourceGrant.id;
    const result = restorePlayableV02LocalResource(playerVitalsRef.current, {hp: resourceGrant.hp, mp: resourceGrant.mp, sp: resourceGrant.sp});
    playerVitalsRef.current = result.vitals;
    setPlayerVitals(result.vitals);
    if (result.accepted) setLastAction(`Poção ${resourceGrant.code} usada: +${result.restored.hp} HP, +${result.restored.mp} MP, +${result.restored.sp} SP.`);
  }, [resourceGrant]);
  // Máximos de HP/MP/SP acompanham o personagem. Subir de nível cura tudo (CheckLevel); outras mudanças só limitam o atual.
  const vitalsKey = playerStats ? `${playerStats.maxLife}/${playerStats.maxMana}/${playerStats.maxStamina}` : '';
  const levelKey = character?.level ?? 0;
  const lastLevelRef = useRef(levelKey);
  useEffect(() => {
    const maxima = maximaFromStats(playerStats);
    if (!maxima) return;
    const healed = levelKey !== lastLevelRef.current;
    lastLevelRef.current = levelKey;
    const current = playerVitalsRef.current;
    const next = healed ? createPlayableV02LocalPlayerVitals(maxima) : Object.freeze({
      ...current,
      maxHp: maxima.maxHp, maxMp: maxima.maxMp, maxSp: maxima.maxSp,
      hp: Math.min(current.hp, maxima.maxHp), mp: Math.min(current.mp, maxima.maxMp), sp: Math.min(current.sp, maxima.maxSp),
    });
    playerVitalsRef.current = next;
    setPlayerVitals(next);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- só reage a mudanças de máximos ou de nível
  }, [vitalsKey, levelKey]);
  const playerDeathAtRef = useRef<number | null>(character?.dead ? 0 : null);
  // regeneração fora de combate (regra local do mundo V0.2, não do source): começa 6 s após o último dano
  const lastHurtAtRef = useRef(0);
  const respawnGraceUntilRef = useRef(0);
  const [respawnGraceUntil, setRespawnGraceUntil] = useState(0); // mesmo valor, para o ícone de Proteção no HUD
  const monsterLootSequenceRef = useRef(0);
  const monsterAttackAtRef = useRef(new Map<string, number>());
  const monsterDamageUntilRef = useRef(new Map<string, number>());
  const monsterAiStateRef = useRef<Record<string, V02LocalMonsterAiState>>({});
  const [monsterAiStates, setMonsterAiStates] = useState<Record<string, V02LocalMonsterAiState>>({});
  const [lootEvents, setLootEvents] = useState<V02PlayableLootEvent[]>([]);
  const [gold, setGold] = useState<number>(V02_LOCAL_GAMEPLAY_CONFIG.economy.startingGold);
  const [testLocomotionState, setTestLocomotionState] = useState<'STAND' | 'WALK' | 'RUN' | null>(null);
  const testLocomotionStateRef = useRef<'STAND' | 'WALK' | 'RUN' | null>(null);
  const [lastAction, setLastAction] = useState('Clique em um Monster para selecionar.');
  const [skillActionStatus, setSkillActionStatus] = useState('');
  const [v02EquipmentCodes, setV02EquipmentCodes] = useState<{weaponCode: string | null; shieldCode: string | null; armorCode: string | null}>({weaponCode: null, shieldCode: null, armorCode: null});
  const [v02GroundItem, setV02GroundItem] = useState<V02FacadeGroundItem | null>(null);
  const [groundPickupRevision, setGroundPickupRevision] = useState(0);
  const groundItemRef = useRef(v02GroundItem);
  groundItemRef.current = v02GroundItem;
  const weaponVisualSyncRef = useRef<{player: PlayablePlayer | null; weaponCode: string | null; shieldCode: string | null; armorCode: string | null; revision: number}>({player: null, weaponCode: null, shieldCode: null, armorCode: null, revision: 0});
  const [urlRevision, setUrlRevision] = useState(0);
  const canvasMountRef = useRef<HTMLDivElement>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const setLocalMonsterAiState = (id: string, state: V02LocalMonsterAiState) => {
    if (monsterAiStateRef.current[id] === state) return;
    monsterAiStateRef.current = {...monsterAiStateRef.current, [id]: state};
    setMonsterAiStates(monsterAiStateRef.current);
  };

  useEffect(() => {
    if (!isV02) return;
    const preferences = loadPlayableV02VisualPreferences(window.localStorage, window.location.search);
    setVisualMode(preferences.mode);
    setEnhancedProfile(preferences.enhanced);
    setEnhancedPreset(preferences.enhancedPreset);
    setVisualPreferencesReady(true);
  }, [isV02]);

  useEffect(() => {
    if (!isV02 || !visualPreferencesReady) return;
    savePlayableV02VisualPreferences(window.localStorage, {mode: visualMode, enhanced: enhancedProfile, enhancedPreset});
    if (rendererRef.current) applyPlayableV02VisualModeRenderer(rendererRef.current, visualMode, enhancedProfile);
  }, [isV02, visualPreferencesReady, visualMode, enhancedProfile, enhancedPreset]);

  useEffect(() => {
    if (!isV02) return;
    const resetCamera = () => recenterRef.current();
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin || event.data?.type !== 'PRISONIDLE_ACCEPTANCE_CAMERA_RESET') return;
      resetCamera();
    };
    window.addEventListener('prisonidle:acceptance-camera-reset', resetCamera);
    window.addEventListener('message', onMessage);
    return () => {
      window.removeEventListener('prisonidle:acceptance-camera-reset', resetCamera);
      window.removeEventListener('message', onMessage);
    };
  }, [isV02]);

  const handleVisualModeChange = useCallback((nextMode: PlayableV02VisualMode) => {
    if (!isV02) return;
    const url = new URL(window.location.href);
    if (nextMode === 'pweb-strict') url.searchParams.delete('visualMode');
    else url.searchParams.set('visualMode', nextMode);
    window.history.replaceState(null, '', `${url.pathname}${url.search}${url.hash}`);
    setVisualMode(nextMode);
    const canvas = canvasMountRef.current?.querySelector('canvas');
    if (rendererRef.current) applyPlayableV02VisualModeRenderer(rendererRef.current, nextMode, enhancedProfile);
    else if (canvas) canvas.dataset.visualMode = nextMode;
  }, [isV02, enhancedProfile]);

  const handleEnhancedProfileChange = useCallback((nextProfile: PlayableV02EnhancedProfile) => {
    if (!isV02) return;
    setEnhancedProfile(nextProfile);
    setEnhancedPreset('CUSTOM');
  }, [isV02]);

  const handleEnhancedPresetChange = useCallback((preset: PWebStageEnhancedPreset) => {
    if (!isV02) return;
    setEnhancedPreset(preset);
    if (preset !== 'CUSTOM') setEnhancedProfile(PWEB_STAGE_ENHANCED_PRESETS[preset]);
  }, [isV02]);

  const characterPackages = getPlayableCharacterPackages({runtimeStatus: 'RUNTIME_PASS'}).concat(
    getPlayableCharacterPackages({runtimeStatus: 'STRUCTURAL_PASS_VISUAL_UNTESTED'}),
  );
  const monsterPackages = getPlayableMonsterPackages({}).filter(entry => entry.runtimeStatus === 'RUNTIME_PASS');
  const monstersByValue = new Map(monsterPackages.map(entry => [`${entry.slug}/${entry.package}`, {slug: entry.slug, package: entry.package} as PlayableMonsterIdentity]));
  const current = snapshot;
  const ready = current?.state === 'READY';
  const target = current?.selectedTarget ?? null;
  const currentPlayer = current?.player;

  const handleV02EquipmentChange = useCallback((equipment: {weaponCode: string | null; shieldCode: string | null; armorCode: string | null}) => {
    if (!isV02) return;
    setV02EquipmentCodes(current => current.weaponCode === equipment.weaponCode && current.shieldCode === equipment.shieldCode && current.armorCode === equipment.armorCode ? current : equipment);
  }, [isV02]);

  const handleV02GroundItemChange = useCallback((ground: V02FacadeGroundItem | null) => {
    if (!isV02) return;
    setV02GroundItem(current => current === ground ? current : ground);
  }, [isV02]);

  // bolsa do servidor: ouro e equipamento visível vêm do personagem, não de um estado local separado
  useEffect(() => {
    if (!isV02 || !bag) return;
    setGold(bag.gold);
    const equippedCode = (category: string) => bag.items.find(item => item.equipped && item.category === category)?.code ?? null;
    setV02EquipmentCodes({weaponCode: equippedCode('WEAPON'), shieldCode: equippedCode('SHIELD'), armorCode: equippedCode('ARMOR')});
  }, [isV02, bag]);

  const handleV02GoldChange = useCallback((nextGold: number) => {
    if (isV02 && Number.isSafeInteger(nextGold) && nextGold >= 0) setGold(nextGold);
  }, [isV02]);

  useEffect(() => {
    if (!isV02) return;
    const player = sessionRef.current?.currentPlayer ?? null;
    const isGoldenFighterPreview = !!player?.publicJobCode;
    const requestedWeapon = isGoldenFighterPreview && /^W[A-Z]\d{3}$/.test(v02EquipmentCodes.weaponCode ?? '') ? v02EquipmentCodes.weaponCode : null;
    const requestedShield = isGoldenFighterPreview && /^DS\d{3}$/.test(v02EquipmentCodes.shieldCode ?? '') ? v02EquipmentCodes.shieldCode : null;
    const requestedArmor = isGoldenFighterPreview && /^DA[12]\d\d$/.test(v02EquipmentCodes.armorCode ?? '') ? v02EquipmentCodes.armorCode : null;
    const previous = weaponVisualSyncRef.current;
    // Map loading keeps this same player alive; retain its mounted equipment.
    if(player&&previous.player===player&&!ready)return;
    if (previous.player === player && previous.weaponCode === requestedWeapon && previous.shieldCode === requestedShield && previous.armorCode === requestedArmor && ready) return;
    const revision = previous.revision + 1;
    const canApply = !!player && ready;
    weaponVisualSyncRef.current = {player, weaponCode: canApply ? requestedWeapon : null, shieldCode: canApply ? requestedShield : null, armorCode: canApply ? requestedArmor : null, revision};
    if (previous.player && (previous.player !== player || previous.weaponCode !== requestedWeapon || !canApply)) {
      try {previous.player.unequipPWebItemVisual?.('weapon');} catch {}
    }
    if (previous.player && (previous.player !== player || previous.armorCode !== requestedArmor || !canApply)) {
      try {previous.player.unequipPWebArmorVisual?.('armor');} catch {}
    }
    if (previous.player && (previous.player !== player || previous.shieldCode !== requestedShield || !canApply)) {
      try {previous.player.unequipPWebItemVisual?.('shield');} catch {}
    }
    if (!canApply || !player) {
      try {player?.unequipPWebItemVisual?.('weapon');} catch {}
      try {player?.unequipPWebItemVisual?.('shield');} catch {}
      try {player?.unequipPWebArmorVisual?.('armor');} catch {}
      return;
    }
    if (previous.player !== player || previous.weaponCode !== requestedWeapon) {
      if (requestedWeapon && player.equipPWebItemVisual) {
        void player.equipPWebItemVisual('weapon', requestedWeapon, 'field').then(result => {
          const active = weaponVisualSyncRef.current;
          if (!result || active.player !== player || active.weaponCode !== requestedWeapon) return;
          setLastAction(`V02 local visual · PWeb ${requestedWeapon} em ${result.mountName} / bone ${result.bone} · viewport PWEB_PARTIAL.`);
        }).catch(error => {
          const active = weaponVisualSyncRef.current;
          if (active.player !== player || active.weaponCode !== requestedWeapon) return;
          setLastAction(`V02 ${requestedWeapon} visual indisponível: ${error instanceof Error ? error.message : String(error)}.`);
        });
      } else if (requestedWeapon) {
        setLastAction('V02 PWeb visual do item de arma indisponível neste player.');
      }
    }
    if (previous.player !== player || previous.shieldCode !== requestedShield) {
      if (requestedShield && player.equipPWebItemVisual) {
        void player.equipPWebItemVisual('shield', requestedShield, 'field').then(result => {
          const active = weaponVisualSyncRef.current;
          if (!result || active.player !== player || active.shieldCode !== requestedShield) return;
          setLastAction(`V02 local visual · PWeb ${requestedShield} em ${result.mountName} / bone ${result.bone} · viewport PWEB_PARTIAL.`);
        }).catch(error => {
          const active = weaponVisualSyncRef.current;
          if (active.player !== player || active.shieldCode !== requestedShield) return;
          setLastAction(`V02 ${requestedShield} visual indisponível: ${error instanceof Error ? error.message : String(error)}.`);
        });
      } else if (requestedShield) {
        setLastAction('V02 PWeb visual de shield indisponível neste player.');
      }
    }
    if (previous.player !== player || previous.armorCode !== requestedArmor) {
      if (requestedArmor && player.equipPWebArmorVisual) {
        void player.equipPWebArmorVisual('armor', requestedArmor, 'field').then(modelCode => {
          const active = weaponVisualSyncRef.current;
          if (active.player !== player || active.armorCode !== requestedArmor) return;
          if (!modelCode) {setLastAction(`V02 ${requestedArmor}: sem troca de corpo no armor.json para este job; corpo base do personagem mantido.`);return;}
          setLastAction(`V02 local visual · ${requestedArmor} resolvido pelo armor.json para ${modelCode}; corpo e cabeça no palette M1 · viewport PWEB_PARTIAL.`);
        }).catch(error => {
          const active = weaponVisualSyncRef.current;
          if (active.player !== player || active.armorCode !== requestedArmor) return;
          setLastAction(`V02 ${requestedArmor} visual indisponível: ${error instanceof Error ? error.message : String(error)}.`);
        });
      } else if (requestedArmor) {
        setLastAction('V02 PWeb visual de armor indisponível neste player.');
      }
    }
  }, [isV02, ready, current?.config?.player, v02EquipmentCodes.weaponCode, v02EquipmentCodes.shieldCode, v02EquipmentCodes.armorCode]);

  const applyV02LocalDamage = (amount: number = V02_LOCAL_MONSTER_RESPONSE_DAMAGE) => {
    if (!isV02 || !playerVitalsRef.current.alive) return;
    // proteção curta ao renascer (regra local do mundo V0.2): evita morrer de novo no mesmo ponto antes de sair da briga
    if (performance.now() < respawnGraceUntilRef.current) return;
    const next = applyPlayableV02LocalDamage(playerVitalsRef.current, amount);
    lastHurtAtRef.current = performance.now();
    playerVitalsRef.current = next;
    setPlayerVitals(next);
    if (!next.alive) {
      skillEffectsRef.current=[];setSkillEffects([]);
      playerDeathAtRef.current = performance.now();
      deathRegistrationRef.current = Promise.resolve(onPlayerDeathRef.current?.()).then(result => result !== false).catch(() => false);
    }
    const action = next.alive ? 'DAMAGE' : 'DEAD';
    const clip = sessionRef.current?.currentPlayer?.playPWebPlayerAction?.(action) ?? null;
    setLastAction(`V02_LOCAL_COMBAT · ${amount} dano local${clip ? ` · visual ${clip}` : ' · PWEB_UNKNOWN damage motion'}${next.alive ? '' : ` · personagem derrotado; respawn local em ${V02_LOCAL_GAMEPLAY_CONFIG.respawn.playerDelayMs / 1000}s`}.`);
  };

  const handleV02VitalsChange = useCallback((next: typeof playerVitals) => {
    if (!isV02) return;
    if (next.hp < playerVitalsRef.current.hp) lastHurtAtRef.current = performance.now();
    playerVitalsRef.current = next;
    setPlayerVitals(next);
    if (!next.alive) playerDeathAtRef.current ??= performance.now();
  }, [isV02]);

  // Regeneração e gasto de stamina conforme o source (lib/gameplay/regen-source.mjs), aplicados no loop do jogo.
  const regenStateRef = useRef(createRegenState());
  const regenParamsRef = useRef<{level: number; str: number; spirit: number; health: number; weightMax: number} | null>(null);
  regenParamsRef.current = character && playerStats ? {level: character.level, str: character.attributes.str, spirit: character.attributes.spirit, health: character.attributes.health, weightMax: playerStats.maxWeight} : null;

  const requestV02Skill = (slot: number) => {
    if (!isV02 || !playerVitalsRef.current.alive) return;
    const skill = skillBarRef.current.find((entry: {slot: number}) => entry.slot === slot);
    if (!skill) {setLastAction('Nenhuma skill nesse slot. Aprenda skills no painel do personagem.');return;}
    classSkillCastRef.current(skill);
  };

  const respawnV02LocalPlayer = async () => {
    if (!isV02 || playerVitalsRef.current.alive || respawningRef.current) return;
    respawningRef.current = true;
    try {
      if (!await deathRegistrationRef.current) {
        const retry = await onPlayerDeathRef.current?.();
        if (retry === false) throw new Error('Não foi possível registrar a morte.');
        deathRegistrationRef.current = Promise.resolve(true);
      }
      const town=characterRef.current?.tribe==='morion'?'pilai':'ricarten';
      if (!await worldTravelRef.current(town, FIRST_MAP_ENTRIES[town])) throw new Error('Retorno à cidade indisponível.');
      if (await onPlayerRespawnRef.current?.() === false) throw new Error('Não foi possível registrar o retorno.');
      const next = respawnPlayableV02LocalPlayer(maximaFromStats(playerStatsRef.current));
      playerVitalsRef.current = next;setPlayerVitals(next);
      playerDeathAtRef.current = null;
      respawnGraceUntilRef.current = performance.now() + RESPAWN_GRACE_MS; // RestartPlayCount=700 source ticks.
      setRespawnGraceUntil(respawnGraceUntilRef.current);
      testLocomotionStateRef.current = null;setTestLocomotionState(null);
      sessionRef.current?.currentPlayer?.setLocomotionState('IDLE');
      await sessionRef.current?.requestPlayerTechnicalClip('m10');
      setLastAction(`Você retornou a ${town === 'pilai' ? 'Pillai' : 'Ricarten'}.`);
    } catch (cause) {
      playerDeathAtRef.current = performance.now();
      setLastAction(cause instanceof Error ? cause.message : String(cause));
    } finally {respawningRef.current = false;}
  };

  useEffect(() => {
    const host = canvasMountRef.current;
    if (!host) return;
    let disposed = false;
    let worldTravelInFlight = false;
    let neighbourRetryAt = 0;
    let raf = 0;
    let lastFrameAt = 0;
    let movementAccumulator = 0;
    let cameraAccumulator = 0;
    let originalCamera = createPWebCameraState();
    let running = true;
    const cameraKeys = {left: false, right: false, up: false, down: false, ctrl: false, pageUp: false, pageDown: false};
    let cameraDrag:{pointerId:number;x:number;y:number}|null=null;
    let pendingNpc: {id: string; stage: string; x: number; z: number; waypoints: {x:number;y:number;z:number}[]; waypoint: number; replans: number} | null = null;
    // Clique aproxima e dá um golpe; Shift mantém a sequência. Movimento ou Esc cancelam.
    let autoAttack = false;
    let pendingAttack = false;
    let groundRoute: {targetId?:string;target:{x:number;z:number};waypoints:{x:number;y:number;z:number}[];index:number}|null=null;
    let routeRetryAt=0;
    // sem progresso por 0,5 s enquanto MOVING (parede/obstáculo): para o personagem em vez de correr parado
    let stuckAnchor: {x: number; z: number} | null = null;
    let stuckMs = 0;
    let lastUiAt = 0;
    let performanceWindowStart = 0;
    let performanceWindowFrames = 0;
    let lastPerformanceUiAt = 0;
    let fallbackReported = false;
    let playerEntity: PlayerEntity | null = null;
    let followPosition: THREE.Vector3 | null = null;
    let targetRing: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial> | null = null;
    let moveMarker: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial> | null = null;
    let groundItemMarker: THREE.Mesh<THREE.CylinderGeometry, THREE.MeshBasicMaterial> | null = null;
    let groundWorldObject: V02GroundItemSceneObject | null = null;
    let groundVisualAbort: AbortController | null = null;
    let loadedGroundItemId: string | null | undefined = undefined;
    let moveMarkerStartedAt = 0;
    let controls: OrbitControls | null = null;
    let renderer: THREE.WebGLRenderer | null = null;
    let camera: THREE.PerspectiveCamera | null = null;
    let enhancedCompositor: PWebStageEnhancedCompositor | null = null;
    let anisotropyController: PWebStageAnisotropyController | null = null;
    let anisotropyStageObject: THREE.Object3D | null = null;
    let session: PlayableSession | null = null;
    let pwebWorldClock:{minuteOfDay:number;capturedAt:number}|null=null;
    let pwebCurrentMinuteOfDay=12*60;
    let pwebLiveStageEnvironment:ReturnType<typeof createPWebLiveStageEnvironment>|null=null;
    let pwebLiveStageObject:THREE.Object3D|null=null;
    let lastPwebWorldClockSyncAt=0;
    let lastPwebWorldMinutePushAt=0;
    // mapa de campo (minimapa e mapa-múndi): terreno renderizado de cima uma vez por Stage carregado
    let fieldMapStageObject: THREE.Object3D | null = null;
    let fieldMapPendingSince = 0;
    let unsubscribe = () => {};
    const keys: Keys = {w: false, a: false, s: false, d: false, shift: false, attack: false};
    const pointerDown = new Map<number, {x: number; y: number}>();
    /** Botão esquerdo segurado no chão (V0.2): o personagem segue o cursor; o destino é refeito a cada ~110 ms. */
    const holdMove = {active: false, pointerId: -1, clientX: 0, clientY: 0, lastAt: 0,latched:false,continueOnRelease:false,touch:false};
    let lastPointerGround=false;
    const HOLD_MOVE_INTERVAL_MS = 110;
    const abortController = new AbortController();
    const scene = new THREE.Scene();
    let partyMembers:PartyMember[]=[];let lastPartyPresence=0;let castInFlight=false;
    const partyVisuals=new PartyVisuals(scene);
    const partyCasts=new Map<string,{resolve:(result:{ok:boolean;error?:string;cast?:{revived?:boolean}})=>void;timer:ReturnType<typeof setTimeout>}>();
    const partyState=(event:Event)=>{const data=(event as CustomEvent).detail;partyMembers=data.members??[];
      for(const ticket of data.events??[]){
        if(ticket.kind==='revive'&&!playerVitalsRef.current.alive){
          const v=playerVitalsRef.current;handleV02VitalsChange({...v,alive:true,hp:Math.max(1,Math.round(v.maxHp*.5))});playerDeathAtRef.current=null;respawnGraceUntilRef.current=performance.now()+3000;setLastAction('Você foi ressuscitado pelo grupo.');
        }else if(ticket.kind==='heal'&&playerVitalsRef.current.alive){const v=playerVitalsRef.current;handleV02VitalsChange({...v,hp:Math.min(v.maxHp,v.hp+ticket.amount)});}
        else if(ticket.kind==='buff'){const definition=findClassSkill('priestess',ticket.plan?.code);if(definition){const plan=skillPlan(definition,ticket.plan.point),effects=replaceSkillEffect(skillEffectsRef.current,plan,performance.now());skillEffectsRef.current=effects;setSkillEffects(effects);}}
      }
    };
    const partySelect=(event:Event)=>{const member=partyMembers.find(m=>m.id===(event as CustomEvent).detail.id);if(member&&member.id!==characterRef.current?.id){session?.clearTarget();selectActor({id:member.id,name:member.name,kind:'player',level:member.level,hp:member.vitals.hp,maxHp:member.vitals.maxHp});}};
    const partyCastResult=(event:Event)=>{const result=(event as CustomEvent).detail,pending=partyCasts.get(result.token);if(pending){clearTimeout(pending.timer);partyCasts.delete(result.token);pending.resolve(result);}};
    window.addEventListener('prisonidle:party-state',partyState);window.addEventListener('prisonidle:party-select',partySelect);window.addEventListener('prisonidle:party-cast-result',partyCastResult);
    const skillVisuals=new ClassSkillEffects(scene);
    const convertedChases=new Map<string,GroundChase>();
    const companions=new SkillCompanions();
    const companionVisuals=new CompanionVisuals(scene);
    const npcModels = isV02 ? new NpcModelScene(scene) : null;
    const portraitRenderer=isV02?new ActorPortraitRenderer():null;
    const nameHost=document.createElement('div');nameHost.className=styles.actorLabelHost;
    const selectActor=(actor:ActorSelection|null)=>{selectedActorRef.current=actor;setSelectedActor(actor);};
    const nameplates=isV02?new ActorNameplates(nameHost,actor=>{
      endHoldMove();
      if(playerEntity){playerEntity=stopPlayerMovement(playerEntity);session?.setPlayerController(playerEntity!);}
      pendingNpc=null;pendingAttack=false;autoAttack=false;
      stopTutorialAuto('Alvo selecionado manualmente.');
      if(actor.kind==='npc'){const proxy=session?.getNpcObjects().find(p=>p.userData.npcId===actor.id);if(proxy)interactWithNpc(proxy);}
      else if(actor.kind==='monster'){session?.selectTarget(actor.id);}
      else{session?.clearTarget();selectActor(actor);}
      rendererCanvas.focus({preventScroll:true});
    }):null;
    scene.background = isV02 ? null : new THREE.Color('#111a20');
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();

    try {
      const fieldRenderer = PWEB_STAGE_RENDERER_CONTRACT.renderer;
      const fieldScene = PWEB_STAGE_RENDERER_CONTRACT.fieldScene;
      const visualPreferences = isV02
        ? loadPlayableV02VisualPreferences(window.localStorage, window.location.search)
        : null;
      const visualMode = visualPreferences?.mode ?? 'pweb-strict';
      camera = new THREE.PerspectiveCamera(isV02 ? 30 : 47, 1, isV02 ? 20 : 0.1, isV02 ? 4000 : 100000);
      // depuração local (teste de clique 3D): câmera acessível no console só fora de produção
      if (process.env.NODE_ENV !== 'production') (window as unknown as {__pristonCamera?: unknown}).__pristonCamera = camera;
      renderer = new THREE.WebGLRenderer({
        antialias: isV02 ? fieldRenderer.antialias : true,
        alpha: isV02 ? fieldRenderer.alpha : false,
        powerPreference: 'high-performance',
      });
      if (isV02) rendererRef.current = renderer;
      // V0.2 limita a resolução a 1.5x: em telas de alta densidade 2x o custo de pixel travava o jogo
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isV02 ? 1.5 : 2));
      if (isV02) {
        applyPlayableV02VisualModeRenderer(renderer, visualMode, visualPreferences?.enhanced);
      } else renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.domElement.tabIndex = 0;
      renderer.domElement.setAttribute('aria-label', `PadaviumPT ${isV02 ? 'V0.2' : 'V0.1'} playable viewport. ${isV02 ? 'Click or hold on the ground to move' : 'WASD move'}, click targets, Space attack.`);
      host.appendChild(renderer.domElement);
      if(isV02)host.appendChild(nameHost);
      scene.add(new THREE.HemisphereLight(0xd8ecff, 0x26313a, 1.45));
      const sun = new THREE.DirectionalLight(0xffffff, 1.4);
      sun.position.set(5000, 9000, 3500);
      scene.add(sun);
      controls = new OrbitControls(camera, renderer.domElement);
      controls.enableDamping = true;
      controls.dampingFactor = 0.08;
      controls.enablePan = false;
      controls.minDistance = 120;
      controls.maxDistance = 2400;
      controls.maxPolarAngle = Math.PI * 0.49;
      // Uma única câmera de jogo; OrbitControls pertence exclusivamente ao laboratório V01.
      controls.enabled = !isV02;
      if (!isV02) {
        targetRing = new THREE.Mesh(
          new THREE.RingGeometry(16, 20, 40),
          new THREE.MeshBasicMaterial({color: 0xffcc68, side: THREE.DoubleSide, depthWrite: false, transparent: true, opacity: 0.9}),
        );
        targetRing.name = 'V0.1 selected target indicator';
        targetRing.rotation.x = -Math.PI / 2;
        targetRing.renderOrder = 10;
        targetRing.visible = false;
        scene.add(targetRing);
      }
      if (isV02) {
        groundItemMarker = new THREE.Mesh(
          new THREE.CylinderGeometry(5, 5, 3, 24),
          new THREE.MeshBasicMaterial({color: 0xffd46e, transparent: true, opacity: 0.88, depthWrite: false}),
        );
        groundItemMarker.name = 'V02 local ground item click marker';
        groundItemMarker.visible = false;
        groundItemMarker.renderOrder = 11;
        scene.add(groundItemMarker);
        moveMarker = new THREE.Mesh(
          new THREE.RingGeometry(4, 7, 32),
          new THREE.MeshBasicMaterial({color: 0xe3c17c, side: THREE.DoubleSide, depthWrite: false, transparent: true, opacity: 0}),
        );
        moveMarker.name = 'V02 presentation click destination feedback';
        moveMarker.rotation.x = -Math.PI / 2;
        moveMarker.renderOrder = 9;
        moveMarker.visible = false;
        scene.add(moveMarker);
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause));
      setStatus('Renderer WebGL indisponível.');
      return () => {abortController.abort(); npcModels?.dispose(); renderer?.dispose(); host.replaceChildren();};
    }

    const rendererCanvas = renderer.domElement;
    const resize = () => {
      const width = Math.max(1, host.clientWidth), height = Math.max(1, host.clientHeight);
      camera!.aspect = width / height;
      camera!.updateProjectionMatrix();
      renderer!.setSize(width, height, false);
    };
    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(host);
    window.addEventListener('resize', resize);
    resize();

    session = new PlayableSession(scene, {
      playerPresentationProfile: isV02 ? 'V02' : 'V01',
      playerOptions:isV02?{classId:characterRef.current?.classId,face:characterRef.current?.face}:undefined,
      localGameplayRules: isV02 ? {
        monsterMaxHp: V02_LOCAL_GAMEPLAY_CONFIG.combat.monsterHp,
        playerAttackDamage: V02_LOCAL_GAMEPLAY_CONFIG.combat.playerAttackDamage,
        playerAttackRange: V02_LOCAL_GAMEPLAY_CONFIG.combat.playerAttackRange,
        playerAttackCooldownMs: V02_LOCAL_GAMEPLAY_CONFIG.combat.playerAttackCooldownMs,
        monsterRespawnMs: V02_LOCAL_GAMEPLAY_CONFIG.respawn.monsterDelayMs,
      } : undefined,
    });
    sessionRef.current = session;
    // depuração local: a sessão fica acessível no console só fora de produção
    if (process.env.NODE_ENV !== 'production') (window as unknown as {__pristonSession?: unknown}).__pristonSession = session;
    unsubscribe = session.subscribe(value => {
      if (disposed) return;
      npcModels?.setStage(session?.currentStage ?? null,session?.getNpcObjects() ?? []);
      rendererCanvas.dataset.worldState = value.state;
      if(rendererCanvas.dataset.worldStage&&rendererCanvas.dataset.worldStage!==(value.stage?.slug??''))selectActor(null);
      if(value.selectedTarget){const target=value.selectedTarget;selectActor({id:target.id,kind:'monster',name:monsterNameFromSpawn(target.fieldSpawn)??monsterNameFromPackage(target.relation.slug,target.relation.package),level:target.fieldSpawn?.level,hp:target.hp,maxHp:target.maxHp});}
      else if(selectedActorRef.current?.kind==='monster')selectActor(null);
      rendererCanvas.dataset.worldStage = value.stage?.slug ?? '';
      rendererCanvas.dataset.worldMonsters = String(value.monsters.filter(slot => slot.alive).length);
      rendererCanvas.dataset.playerPosition = value.player ? `${value.player.position.x},${value.player.position.y},${value.player.position.z}` : '';
      setSnapshot(value);
      setError(value.error ? `${value.error.scope}${value.error.slotId ? ` · ${value.error.slotId}` : ''}: ${value.error.message}` : null);
      if (value.state === 'READY') {
        const monstersReady = value.monsters.filter(slot => slot.alive).length;
        setStatus(`READY · ${value.stage?.slug ?? 'stage'} + ${value.player?.family}/${value.player?.package} + ${monstersReady}/${value.monsters.length} Monster packages.`);
      } else if (value.state !== 'DISPOSED') setStatus(`${value.state} · preparação da sessão V0.1`);
      if (targetRing) {
        const slot = value.selectedTarget;
        if (slot) {targetRing.position.set(slot.position.x, slot.position.y + 1.1, slot.position.z);targetRing.visible = true;}
        else targetRing.visible = false;
      }
    });

    const configureCameraAtPlayer = (snap: PlayableSessionSnapshot, reset = false) => {
      const point = snap.player?.position;
      if (!point) return;
      if (isV02) {
        if (reset) {
          let mode=originalCamera.mode;try{const saved=Number(localStorage.getItem('prisonidle.pweb-camera-mode.v1'));if([0,1,2].includes(saved))mode=saved;}catch{}
          originalCamera = createPWebCameraState({mode,heading:session?.playerEntity?.facing??0});
        }
        const pose = pwebCameraPose(point, originalCamera, camera!.aspect, session?.currentStage?.getGroundHeight);
        // Use the PWeb pose directly: it already includes its player-relative
        // terrain probe. Generic mesh clipping shortened the camera in Pillai
        // to 32 units and did not match the reference camera.
        camera!.position.set(pose.camera.x,pose.camera.y,pose.camera.z);
        camera!.lookAt(pose.target.x, pose.target.y, pose.target.z);
        camera!.fov = pose.fovDegrees;
        camera!.updateProjectionMatrix();
        rendererCanvas.dataset.cameraMode = PWEB_CAMERA_MODES[originalCamera.mode];
        rendererCanvas.dataset.cameraDistance = String(Math.round(Math.hypot(pose.camera.x-pose.target.x,pose.camera.y-pose.target.y,pose.camera.z-pose.target.z)));
        rendererCanvas.dataset.cameraYaw = String(originalCamera.yaw);
        rendererCanvas.dataset.cameraPitch=String(originalCamera.pitch);
        rendererCanvas.dataset.cameraFov=String(pose.fovDegrees);
        followPosition = new THREE.Vector3(point.x, point.y, point.z);
        return;
      }
      const newPoint = new THREE.Vector3(point.x, point.y, point.z);
      if (reset || !followPosition) {
        controls!.target.set(point.x, point.y + 36, point.z);
        camera!.position.set(point.x + 280, point.y + 850, point.z + 400);
      } else {
        const delta = newPoint.clone().sub(followPosition);
        controls!.target.add(delta);
        camera!.position.add(delta);
      }
      followPosition = newPoint;
      camera!.updateProjectionMatrix();
      controls!.update();
    };
    recenterRef.current = () => {
      playerEntity = session!.playerEntity;
      configureCameraAtPlayer(session!.snapshot, isV02);
    };
    worldTravelRef.current = async (slug, entry) => {
      if (disposed || worldTravelInFlight || !session) return false;
      endHoldMove();
      worldTravelInFlight = true;
      const previous = session.playerEntity;
      groundRoute=null;routeRetryAt=0;autoAttack = false;pendingAttack = false;pendingNpc = null;movementAccumulator = 0;
      if (previous) {playerEntity = stopPlayerMovement(previous);session.setPlayerController(playerEntity!);}
      window.dispatchEvent(new CustomEvent('prisonidle:world-action',{detail:{tutorialTravel:!!tutorialAuto}}));
      try {
        const populationMode=new URLSearchParams(window.location.search).get('population');
        const population = await loadWorldPopulation(slug,{originalRules:populationMode==='original',pwebZones:populationMode==='pweb'});
        if(population.unavailableActors.length)setUrlWarnings(current=>[...current,`Modelos indisponíveis em ${slug}: ${population.unavailableActors.map(actor=>`${actor.folder} (peso ${actor.weight})`).join(', ')}. Os pesos originais são preservados.`]);
        if (disposed) return false;
        const value = await session.changeStage(slug, {entry, population: {...population, player: session.snapshot.player?.package ?? 'b001'}});
        if (disposed || value.state !== 'READY' || value.stage?.slug !== slug || value.error?.scope === 'stage') return false;
        playerEntity = session.playerEntity;
        // Keep the click destination and gait when crossing terrain, not when returning after death.
        if (entry?.maxHeightDelta && previous?.destinationSourceFixed && playerEntity) {
          playerEntity = beginPlayerMovement(playerEntity, previous.destinationSourceFixed, previous.movementMode);
          session.setPlayerController(playerEntity!);
        }
        // Target ids are reused by each map. Damage over time must never attach to the next map's actor.
        const persistentEffects=skillEffectsRef.current.filter(effect=>!('dotTarget' in effect.plan));
        skillEffectsRef.current=persistentEffects;setSkillEffects(persistentEffects);
        convertedChases.clear();companions.clear();monsterGroundChases.clear();skillStatusRef.current.clear();monsterAttackAtRef.current.clear();monsterDamageUntilRef.current.clear();monsterAiStateRef.current = {};setMonsterAiStates({});
        updateConfigUrl(value.config!);
        configureCameraAtPlayer(value, !entry?.maxHeightDelta);
        setSnapshot(session.snapshot);
        onWorldStageEnteredRef.current?.(slug);
        return true;
      } catch (cause) {
        if (!disposed) setLastAction(`Passagem indisponível: ${cause instanceof Error ? cause.message : String(cause)}`);
        return false;
      } finally {worldTravelInFlight = false;}
    };

    const syncPWebWorldClock=async()=>{
      lastPwebWorldClockSyncAt=performance.now();
      const response=await fetch('/api/pweb-world-clock',{cache:'no-store',signal:abortController.signal});
      if(!response.ok)throw new Error(`Relógio de mundo indisponível (HTTP ${response.status})`);
      const value=await response.json() as {schema?:string;minuteOfDay?:number};
      if(value.schema!=='PRISTON_PWEB_WORLD_CLOCK_V1'||!Number.isInteger(value.minuteOfDay)||value.minuteOfDay! < 0||value.minuteOfDay! >= 1440)throw new Error('Resposta do relógio de mundo inválida.');
      const capturedAt=performance.now();
      pwebWorldClock={minuteOfDay:value.minuteOfDay!,capturedAt};
      pwebCurrentMinuteOfDay=value.minuteOfDay!;
      await session?.setPWebWorldMinuteOfDay(value.minuteOfDay!);
    };

    const params = new URLSearchParams(window.location.search);
    const parsed = parsePlayableSessionConfig(window.location.search);
    const invalidV02Stage = isV02 && !isV02InitialStageAllowed(parsed.config.stage, skillQA);
    const tribeStart=characterRef.current?.tribe==='morion'?'pilai':'ricarten';
    const initialStageConfig = invalidV02Stage ? {...parsed.config, stage: V01_GOLDEN_SESSION_CONFIG.stage} : isV02&&!params.has('stage')?{...parsed.config,stage:tribeStart}:parsed.config;
    setUrlWarnings([...parsed.warnings, ...(invalidV02Stage ? ['Stage fora dos portais V02_LOCAL; Ricarten restaurado.'] : [])]);
    const useDefaultV02Population = isV02 && params.get('fixtures') !== '1';
    void (async () => {
      let initialConfig = initialStageConfig;
      if(isV02){
        try{await syncPWebWorldClock();}
        catch(cause){
          pwebCurrentMinuteOfDay=12*60;
          await session!.setPWebWorldMinuteOfDay(12*60);
          setUrlWarnings(current=>[...current,`Relógio PWeb indisponível; população noturna ficará recolhida até sincronizar: ${cause instanceof Error?cause.message:String(cause)}`]);
        }
      }
      if (useDefaultV02Population) {
        const populationMode=params.get('population');
        const population = await loadWorldPopulation(initialStageConfig.stage,{originalRules:populationMode==='original',pwebZones:populationMode==='pweb'});
        if(population.unavailableActors.length)setUrlWarnings(current=>[...current,`Modelos indisponíveis em ${population.stage}: ${population.unavailableActors.map(actor=>`${actor.folder} (peso ${actor.weight})`).join(', ')}. Os pesos originais são preservados.`]);
        initialConfig = {...initialStageConfig, ...population};
        const left = population.excluded.reduce((sum, item) => sum + item.count, 0);
        if (!disposed && left) setUrlWarnings(current => [...current, `${left} pontos sem modelo em ${population.stage}: ${population.excluded.map(item => `${item.folder} ×${item.count}`).join(', ')}`]);
      }
      if (disposed) return;
      const profile=isV02&&characterRef.current?getPWebClassProfile(characterRef.current.classId,characterRef.current.face):null;
      if(profile)initialConfig={...initialConfig,player:profile.bodyPackage};
      const value = await session.load(initialConfig);
      if (disposed) return;
      if(isV02&&value.stage?.slug)onWorldStageEnteredRef.current?.(value.stage.slug);
      playerEntity = session!.playerEntity;
      configureCameraAtPlayer(value, true);
    })().catch(cause => {
      if (!disposed) {setError(cause instanceof Error ? cause.message : String(cause));setStatus('Falha ao iniciar a sessão.');}
    });

    const setDestination = (worldX: number, worldZ: number) => {
      if (isV02 && !playerVitalsRef.current.alive) return;
      const stage = session?.currentStage;
      if (!playerEntity || !stage) return;
      const height = stage.getGroundHeight(worldX, worldZ) ?? session?.adjacentStage?.getGroundHeight(worldX, worldZ) ?? null;
      if (height === null || !Number.isFinite(height)) {
        setLastAction('Destino sem chão caminhável.');
        return;
      }
      const destinationY = height ?? playerEntity.sourceFixedPosition.y / SOURCE_FIXED_ONE;
      const destination = sourceFixedPoint({x: worldX, y: destinationY, z: worldZ});
      playerEntity = beginPlayerMovement(playerEntity, destination, isV02 ? originalMovementMode(running, playerVitalsRef.current.sp) : keys.shift ? 'WALK' : 'RUN');
      originalCamera.automatic = true;
      if (isV02) {testLocomotionStateRef.current = null;setTestLocomotionState(null);}
      if (playerEntity) session?.setPlayerController(playerEntity);
      if (isV02 && moveMarker) {
        moveMarker.position.set(worldX, destinationY, worldZ);
        moveMarker.scale.setScalar(0.75);
        moveMarker.material.opacity = 0.88;
        moveMarker.visible = true;
        moveMarkerStartedAt = performance.now();
      }
      movementAccumulator = 0;
      setLastAction('Movendo pelo controller source-fixed existente.');
    };
    // Botão segurado: só troca o ponto de destino do movimento em andamento (sem zerar o acumulador de ticks,
    // que perderia velocidade); parado, começa um movimento novo.
    const groundHeight=(x:number,z:number,maximumHeight=Infinity)=>session?.currentStage?.getGroundHeight(x,z,maximumHeight)??session?.adjacentStage?.getGroundHeight(x,z,maximumHeight)??null;
    const routeTo=(target:{x:number;z:number},arrivalRadius=1,targetId?:string)=>{
      const controller=session?.playerEntity;if(!controller)return false;
      const start=sourceFixedToWorld(controller.sourceFixedPosition);
      const route=findNpcGroundRoute({start,target,getGroundHeight:groundHeight,mode:originalMovementMode(running,playerVitalsRef.current.sp),arrivalRadius,cellSize:64,margin:5000,maxExpanded:12000,maxGroundQueries:900000});
      rendererCanvas.dataset.groundRoute=JSON.stringify({status:route.status,waypoints:route.waypoints.length,targetId,expanded:route.expanded});
      if(route.status!=='FOUND'||!route.waypoints.length){groundRoute=null;return false;}
      groundRoute={targetId,target:{...target},waypoints:route.waypoints,index:0};
      setDestination(route.waypoints[0].x,route.waypoints[0].z);return true;
    };
    const retargetDestination = (worldX: number, worldZ: number) => {
      if(groundRoute){if(Math.hypot(groundRoute.target.x-worldX,groundRoute.target.z-worldZ)<24)return;groundRoute=null;}

      const stage = session?.currentStage;
      const controller = session?.playerEntity ?? playerEntity;
      if (!controller || !stage) return;
      if (controller.movementState !== 'MOVING' || !controller.destinationSourceFixed) {setDestination(worldX, worldZ);return;}
      const height = stage.getGroundHeight(worldX, worldZ) ?? session?.adjacentStage?.getGroundHeight(worldX, worldZ) ?? null;
      if (height === null || !Number.isFinite(height)) return;
      const destination = sourceFixedPoint({x: worldX, y: height, z: worldZ});
      const current = controller.destinationSourceFixed as {x: number; z: number};
      if (Math.hypot(destination.x - current.x, destination.z - current.z) < 6 * SOURCE_FIXED_ONE) return;
      playerEntity = beginPlayerMovement(controller, destination, controller.movementMode);
      session!.setPlayerController(playerEntity!);
      if (moveMarker) moveMarker.position.set(worldX, height, worldZ);
    };

    const tryAttack = (now: number, skill?: SkillBarEntry): PlayableSessionAttackResult | null => {
      if (!session || !playerEntity || castInFlight || (isV02 && !playerVitalsRef.current.alive)) return null;
      const targetBefore = session.snapshot.selectedTarget;
      // Com status do personagem e spawn real, acerto/dano/crítico vêm das regras do source; sem isso, valor local fixo.
      const stats = playerStatsRef.current;
      const resolve = stats ? (target: PlayableAttackTarget) => {
        if (!target.fieldSpawn) return null;
        return rollPlayerAttack({
          attacker: {level: stats.level, attackRating: stats.attackRating, damageRange: stats.damageRange, skillPercent: (skill?.skillPercent ?? 0)+(affinity(target.fieldSpawn.monsterId)==='undead'?(stats.skillModifiers?.undeadDamagePercent??0):0),critical:(stats.critical??0)+(stats.skillModifiers?.critical??0)},
          target: {level: target.fieldSpawn.level, maxHp: target.maxHp, defence: target.fieldSpawn.combat.defence, absorption: target.fieldSpawn.combat.absorption},
          rng: COMBAT_RNG,
        });
      } : undefined;
      // Golpe básico: o intervalo é a duração do clip de ataque dividida pelo fator de velocidade do source
      // (arma e duas mãos); sem clip ou sem stats vale o intervalo local.
      const cycleSeconds = session.currentPlayer?.attackCycleSeconds?.() ?? null;
      const speedScale = playerStatsRef.current?.attackSpeedScale ?? 1;
      session.currentPlayer?.setAttackSpeedScale?.(speedScale);
      const basicCooldownMs = isV02 && cycleSeconds ? Math.max(1, Math.ceil((cycleSeconds / speedScale) * 1000)) : undefined;
      const equipped=weaponVisualSyncRef.current.weaponCode;
      const profile=classCombatProfile(characterRef.current?.classId,(inventoryTemplates as {code:string;range?:number}[]).find(item=>item.code===equipped),{meleeRange:V02_LOCAL_GAMEPLAY_CONFIG.combat.playerAttackRange});
      rendererCanvas.dataset.playerAttackRange=String(profile.range);
      const attack = session.attemptAttack(now, {range:profile.range,...(skill ? {damage: skill.damage, cooldownMs: skill.cooldownMs} : basicCooldownMs ? {cooldownMs: basicCooldownMs} : {}), resolve});
      const targetName=targetBefore?(monsterNameFromSpawn(targetBefore.fieldSpawn)??monsterNameFromPackage(targetBefore.relation.slug,targetBefore.relation.package)):attack.targetSlug;
      if (attack.status === 'NO_TARGET') {setLastAction('Selecione um Monster vivo antes de atacar.');return attack;}
      if (attack.status === 'COOLDOWN') return attack;
      if (attack.status === 'OUT_OF_RANGE' && attack.approach) {
        const currentController = session.playerEntity;
        if (!currentController) return attack;
        playerEntity = currentController;
        endHoldMove();
        const target=targetBefore?.position;
        if(!target)return attack;
        if(groundRoute?.targetId===targetBefore.id&&Math.hypot(groundRoute.target.x-target.x,groundRoute.target.z-target.z)<32)return attack;
        if(now<routeRetryAt)return attack;
        routeRetryAt=now+500;
        if(!routeTo(target,Math.max(8,profile.range*.6),targetBefore.id)){
          pendingAttack=false;autoAttack=false;
          if(tutorialAuto){tutorialAuto.blockedTargetIds.add(targetBefore.id);session.clearTarget();setLastAction('Alvo sem rota caminhável; procurando outro da missão…');}
          else setLastAction('Caminho até o monstro bloqueado. Escolha outra posição.');
        }else setLastAction(`Aproximando de ${targetName} pelo terreno caminhável.`);
        return attack;
      }
      const currentController = session.playerEntity;
      if (currentController) playerEntity = currentController;
      if (isV02 && attack.status === 'ATTACK_STARTED') {
        groundRoute=null;endHoldMove();
        const remaining=skillEffectsRef.current.filter(effect=>!effect.plan.breakOnAttack);
        if(remaining.length!==skillEffectsRef.current.length){skillEffectsRef.current=remaining;setSkillEffects(remaining);}
        const frost=skillEffectsRef.current.find(effect=>effect.plan.code==='SKILL_FROST_JAVELIN');
        if(frost&&targetBefore&&attack.hit!==false&&attack.hp!==0)skillStatusRef.current.set(targetBefore.id,{until:now+5000,stunUntil:0,slow:frost.plan.slow,reduction:0});
        testLocomotionStateRef.current = null;
        setTestLocomotionState(null);
        const attackClip = session.currentPlayer?.playPWebPlayerAction?.('ATTACK') ?? null;
        if (targetBefore) {
          const monsterState: V02LocalMonsterAiState = attack.hp === 0 ? 'DEAD' : 'DAMAGE';
          monsterDamageUntilRef.current.set(targetBefore.id, now + 220);
          setLocalMonsterAiState(targetBefore.id, monsterState);
        }
        if (attack.hp === 0 && targetBefore) {
          const fieldSpawn = session.fieldSpawnFor(targetBefore.id);
          if (fieldSpawn&&fieldSpawn.rewardAvailable!==false) notifyMonsterKilled(fieldSpawn,session?.snapshot.stage?.slug,targetBefore.id);
          // o drop é sorteado no servidor (pesos do source) junto com a EXP; o resultado chega pelo onMonsterKilled
          setLastAction(fieldSpawn?.rewardAvailable===false
            ?`${targetName} derrotado · mapa de teste PWeb: EXP/drop desativados até validar ficha do servidor.`
            :`${targetName} derrotado · drop e EXP creditados pelo servidor local.`);
        } else {
          const dealt = attack.damage ?? skill?.damage ?? V02_LOCAL_GAMEPLAY_CONFIG.combat.playerAttackDamage;
          const outcome = attack.hit === false ? 'errou' : `${dealt} dano${attack.critical ? ' (crítico)' : ''}`;
          setLastAction(`${skill ? `V02_LOCAL_SKILL_ACTION · ${skill.label}` : 'V02_LOCAL_COMBAT'} · ${outcome} em ${targetName}${attackClip ? ` · PWeb visual ${attackClip}` : ' · visual PWEB_UNKNOWN'} · HP ${attack.hp}/${attack.maxHp}.`);
        }
      } else {
        setLastAction(`V01_GAMEPLAY_INFRA: 25 de dano de teste em ${targetName}.`);
      }
      return attack;
    };
    attackRef.current = skill => {
      const result = tryAttack(performance.now(), skill);
      if (!skill && result?.status === 'OUT_OF_RANGE') pendingAttack = true;
      return result;
    };

    const skillBursts:{mesh:THREE.Mesh;born:number;radius:number}[]=[];
    const skillColor={fighter:0xe0a05c,mechanician:0x74c9e0,archer:0x9bd679,pikeman:0xa4beea,knight:0xf0d885,atalanta:0xeead77,priestess:0xbbadff,magician:0x77b5ff};
    const spellFx=(position:{x:number;y:number;z:number},radius=40)=>{
      const mesh=new THREE.Mesh(new THREE.RingGeometry(.7,1,48),new THREE.MeshBasicMaterial({color:skillColor[characterRef.current?.classId??'fighter'],transparent:true,opacity:.8,side:THREE.DoubleSide,depthWrite:false,blending:THREE.AdditiveBlending}));
      mesh.rotation.x=-Math.PI/2;mesh.position.set(position.x,position.y+2,position.z);scene.add(mesh);skillBursts.push({mesh,born:performance.now(),radius});
    };
    const affinity=(monsterId:string|undefined,pwebMonsterId?:string)=>(monsterId?getMonsterCombatTraits(monsterId,pwebMonsterId).kind:undefined);
    const applySpellHit=(id:string,damage:number,now:number,skillCode?:string,summonSkillCode?:string)=>{
      const result=session?.applySkillDamage(id,damage,now);
      if(result?.damage&&skillCode)notifySkillTarget('skill-hit',result.fieldSpawn,skillCode,session?.snapshot.stage?.slug,id);
      if(result?.killed&&summonSkillCode)notifySkillTarget('skill-summon-kill',result.fieldSpawn,summonSkillCode,session?.snapshot.stage?.slug,id);
      if(result?.killed)notifyMonsterKilled(result.fieldSpawn,session?.snapshot.stage?.slug,id);
      return result;
    };
    classSkillCastRef.current=async(entry)=>{
      if(castInFlight)return;
      if(!session||!session.currentPlayer||worldTravelInFlight||session.snapshot.state!=='READY')return;
      const now=performance.now(),c=characterRef.current,stats=playerStatsRef.current;if(!c||!stats)return;
      const ally=selectedActorRef.current?.kind==='player'?partyMembers.find(m=>m.id===selectedActorRef.current?.id&&m.id!==c.id):undefined;
      const target=session.snapshot.selectedTarget,weapon=weaponVisualSyncRef.current.weaponCode;
      const shield=weaponVisualSyncRef.current.shieldCode;
      const check=skillCastCheck({skill:entry.definition,classId:c.classId,point:c.skillLevels?.[entry.code]??0,level:c.level,weaponCode:weapon,shieldCode:shield,vitals:playerVitalsRef.current,now,readyAt:Math.max(skillReadyAtRef.current,session.attackRecovery.readyAt),hasTarget:!!target,hasDeadAlly:!!ally&&!ally.vitals.alive&&ally.stage===session.snapshot.stage?.slug&&Math.hypot(ally.position.x-session.currentPlayer.object.position.x,ally.position.z-session.currentPlayer.object.position.z)<=240,isTown:['ricarten','pilai','pillai'].includes(session.snapshot.stage?.slug??'')});
      if(!check.ok){setLastAction(check.reason??'Habilidade indisponível.');rendererCanvas.dataset.lastSkillReason=check.reason??'';rendererCanvas.dataset.lastSkillResult='REJECTED';return;}
      let plan=skillPlan(entry.definition,entry.point,(stats.damageRange[0]+stats.damageRange[1])/2);
      const needsTarget=!plan.selfArea&&['attack','drain','extinction','convert','debuff'].includes(plan.kind);
      const playerPos=session.currentPlayer.object.position;
      const range=Math.max(34,plan.range||180);
      if(needsTarget&&target&&Math.hypot(target.position.x-playerPos.x,target.position.z-playerPos.z)>range){setLastAction(`${plan.label}: aproxime-se do alvo (alcance ${Math.round(range)}).`);rendererCanvas.dataset.lastSkillResult='OUT_OF_RANGE';return;}
      if(['convert','extinction','debuff'].includes(plan.kind)&&!plan.selfArea&&target&&['SKILL_HOLY_INCANTATION','SKILL_EXTINCTION','SKILL_HOLY_MIND'].includes(plan.code)&&affinity(target.fieldSpawn?.monsterId)!=='undead'){setLastAction(`${plan.label}: selecione um monstro morto-vivo.`);rendererCanvas.dataset.lastSkillResult='INVALID_TARGET';return;}
      const partySkill=!!ally&&(['heal','resurrection'].includes(plan.kind)||['SKILL_VIRTUAL_LIFE','SKILL_REGENERATION_FIELD'].includes(plan.code));
      let partyRevived:boolean|undefined;
      if(partySkill){
        castInFlight=true;
        const token=crypto.randomUUID();
        const result=await new Promise<{ok:boolean;error?:string;cast?:{revived?:boolean}}>(resolve=>{const timer=setTimeout(()=>{partyCasts.delete(token);resolve({ok:false,error:'Grupo: tempo de resposta esgotado.'});},10000);partyCasts.set(token,{resolve,timer});window.dispatchEvent(new CustomEvent('prisonidle:party-cast',{detail:{token,target:ally!.id,code:plan.code}}));});
        castInFlight=false;if(disposed)return;
        if(!result.ok){setLastAction(result.error??'Habilidade de grupo recusada.');rendererCanvas.dataset.lastSkillResult='REJECTED';return;}partyRevived=result.cast?.revived;
      }
      if(plan.code==='SKILL_CHARGING_STRIKE'){
        const origin=playerPos.clone();castInFlight=true;setLastAction('Carregando Golpe Carregado...');
        const visual=skillMotionRequest(plan.code);if(visual.label)void session.currentPlayer.requestPWebSkillAction?.(visual.label,{});
        await new Promise(resolve=>setTimeout(resolve,1000));castInFlight=false;
        if(disposed||!playerVitalsRef.current.alive||origin.distanceTo(session.currentPlayer.object.position)>4){rendererCanvas.dataset.lastSkillResult='INTERRUPTED';setLastAction('Carga interrompida.');return;}
        const percent=Number(skillValue('Charging_Strike_CharingDamagePercent',plan.point));plan={...plan,damage:Math.round((stats.damageRange[0]+stats.damageRange[1])/2*(1+percent/100)),skillPercent:percent};
      }
      const aim=partySkill?ally?.position:target?.position;if(aim){const facing=sourceHeadingForVector((aim.x-playerPos.x)*SOURCE_FIXED_ONE,(aim.z-playerPos.z)*SOURCE_FIXED_ONE);session.setPlayerController({...session.playerEntity!,facing});session.currentPlayer.setRotationY(sourceHeadingToPlayableCharacterRenderYaw(facing,session.currentPlayer.packageCode));}
      const current=playerVitalsRef.current;
      if(plan.kind==='agony'&&current.hp<=Math.ceil(current.maxHp*plan.baseValue/100)){setLastAction('Vida insuficiente para Agonia.');return;}
      if(!session.reserveSkillRecovery(now,plan.cooldownMs))return;
      skillReadyAtRef.current=now+plan.cooldownMs;
      const next=partySkill?{...current,mp:Math.max(0,current.mp-plan.manaCost),sp:Math.max(0,current.sp-plan.staminaCost)}:skillResourceChange(current,plan);
      const centre=plan.selfArea||['heal','buff','agony'].includes(plan.kind)?playerPos:target?.position??playerPos;
      const eligible=session.snapshot.monsters.filter(m=>m.alive&&!m.loading&&!m.friendly);
      const targets=selectSkillTargets(plan,eligible,playerPos,target).filter((victim:PlayableMonsterSlotSnapshot)=>skillTargetCondition(plan,victim,affinity(victim.fieldSpawn?.monsterId,victim.fieldSpawn?.pwebMonsterId)));
      let dealt=0;
      if(plan.kind==='buff'&&!partySkill){
        if(plan.companion){const x=playerPos.x+48,z=playerPos.z+32,y=session.currentStage!.getGroundHeight(x,z);const spawn=y!==null&&Math.abs(y-playerPos.y)<10?{x,y,z}:playerPos;companions.summon(plan,spawn,now);}
        const previous=skillEffectsRef.current.find(effect=>effect.plan.code===plan.code&&now<effect.expiresAt),effects=replaceSkillEffect(skillEffectsRef.current,plan,now).map(effect=>effect.plan.code===plan.code?{...effect,startedAt:previous?.startedAt??now}:effect);skillEffectsRef.current=effects;setSkillEffects(effects);
      } else if(['attack','drain','extinction','convert','debuff'].includes(plan.kind)) for(const victim of targets){
        const debuff={until:now+Math.max(plan.durationMs,plan.stunMs),stunUntil:now+plan.stunMs,slow:plan.slow,reduction:plan.reduction};
        if(plan.kind==='convert'){
          if(COMBAT_RNG.nextIntInclusive('conversion',0,99)<plan.success){session.setMonsterFriendly(victim.id,true);skillStatusRef.current.set(victim.id,{...debuff,converted:true});notifySkillTarget('skill-convert',victim.fieldSpawn,plan.code,session.currentStage?.slug,victim.id);}
          continue;
        }
        if(plan.kind==='debuff'){skillStatusRef.current.set(victim.id,debuff);notifySkillTarget('skill-affect',victim.fieldSpawn,plan.code,session.currentStage?.slug,victim.id);continue;}
        let damage=0;
        if(plan.kind==='drain')damage=Math.round(victim.maxHp*plan.baseValue/100);
        else if(plan.kind==='extinction'){if(COMBAT_RNG.nextIntInclusive('extinction',0,99)<plan.success)damage=Math.round(victim.hp*plan.baseValue/100);}
        else {
          const spawn=victim.fieldSpawn;
          damage=spawn?skillDamageAgainst(plan,stats,spawn,victim.maxHp,COMBAT_RNG,affinity(spawn.monsterId,spawn.pwebMonsterId),getMonsterCombatTraits(spawn.monsterId,spawn.pwebMonsterId).resistances):plan.damage;
        }
        const result=applySpellHit(victim.id,damage,now,plan.code);dealt+=result?.damage??0;if(plan.kind==='drain'&&result?.damage)next.hp=Math.min(next.maxHp,next.hp+result.damage);
        if(plan.stunMs||plan.slow||plan.reduction){skillStatusRef.current.set(victim.id,debuff);notifySkillTarget('skill-affect',victim.fieldSpawn,plan.code,session.currentStage?.slug,victim.id);}
        if(plan.push){const delta=new THREE.Vector3().subVectors(victim.position,playerPos).normalize().multiplyScalar(40);session.moveMonsterLocal(victim.id,victim.position.x+delta.x,victim.position.z+delta.z);}
        if(plan.dot&&result&&!result.killed){const dotPlan={...plan,kind:'buff',mods:{},petDamage:Math.max(1,plan.damage/5),intervalMs:1000,area:0,code:plan.code+':'+victim.id,sourceSkillCode:plan.code};const effects=[...skillEffectsRef.current.filter(e=>e.plan.code!==dotPlan.code),{plan:{...dotPlan,dotTarget:victim.id},expiresAt:now+Number(skillValue(String(plan.dot),plan.point))*1000,nextAt:now+1000}];skillEffectsRef.current=effects;setSkillEffects(effects);}
      }
      handleV02VitalsChange(Object.freeze(next));
      skillVisuals.cast(plan,playerPos,centre);
      const visual=skillMotionRequest(plan.code);
      rendererCanvas.dataset.lastSkill=JSON.stringify({code:plan.code,kind:plan.kind,targets:targets.length,damage:dealt,partyTarget:partySkill?ally?.id:undefined,revived:partyRevived,manaCost:plan.manaCost,staminaCost:plan.staminaCost});rendererCanvas.dataset.lastSkillResult='CAST';
      onTutorialEventRef.current?.('skill-use',plan.code,session.currentStage?.slug);
      rendererCanvas.dataset.lastSkillMotion='pending';
      if(visual.type==='attack')rendererCanvas.dataset.lastSkillMotion=session.currentPlayer.playPWebPlayerAction?.('ATTACK')??'unavailable';
      else if(visual.label)void session.currentPlayer.requestPWebSkillAction?.(visual.label,{}).then(result=>{if(!disposed){const fallback=result?.clip?null:session?.currentPlayer?.playPWebPlayerAction?.('ATTACK');rendererCanvas.dataset.lastSkillMotion=result?.clip??fallback??'unavailable';rendererCanvas.dataset.lastSkillMotionEvidence=result?.clip?'PWEB_DECLARED_SKILL':fallback?'LOCAL_ATTACK_FALLBACK':'UNAVAILABLE';rendererCanvas.dataset.lastSkillMotionReason=result?.reason??'';}}).catch(()=>{if(!disposed)rendererCanvas.dataset.lastSkillMotion='unavailable';});
      setLastAction(`${plan.label}${partySkill?partyRevived===false?' · tentativa sem sucesso':` · ${ally?.name}`:''}${dealt?` · ${dealt} de dano`:plan.kind==='heal'?` · +${Math.round(plan.baseValue)} HP`:plan.kind==='buff'?' ativada':''} · ${plan.manaCost} MP · ${plan.staminaCost} SP.`);
      if(plan.kind==='attack'){const effects=skillEffectsRef.current.filter(e=>!e.plan.breakOnAttack);if(effects.length!==skillEffectsRef.current.length){skillEffectsRef.current=effects;setSkillEffects(effects);}}
    };
    classSkillTickRef.current=(now,dt)=>{
      skillVisuals.update(dt);
      for(let i=skillBursts.length-1;i>=0;i--){const fx=skillBursts[i],t=(now-fx.born)/650;fx.mesh.scale.setScalar(5+fx.radius*t);(fx.mesh.material as THREE.MeshBasicMaterial).opacity=Math.max(0,.7*(1-t));if(t>=1){scene.remove(fx.mesh);fx.mesh.geometry.dispose();(fx.mesh.material as THREE.Material).dispose();skillBursts.splice(i,1);}}
      if(!session)return;
      for(const [id,status]of skillStatusRef.current)if(now>=status.until){if(status.converted)session.setMonsterFriendly(id,false);skillStatusRef.current.delete(id);}
      const active=skillEffectsRef.current.filter(e=>now<e.expiresAt&&(!('dotTarget' in e.plan)||session!.snapshot.monsters.some(m=>m.id===(e.plan as typeof e.plan&{dotTarget:string}).dotTarget&&m.alive)));
      if(active.length!==skillEffectsRef.current.length){skillEffectsRef.current=active;setSkillEffects(active);}
      if(!playerVitalsRef.current.alive){companions.clear();companionVisuals.update([],dt,now,session.currentPlayer?.object.position??{x:0,y:0,z:0});return;}
      const owner=session.currentPlayer?.object.position;
      if(owner){companions.tick({owner,alive:playerVitalsRef.current.alive,level:characterRef.current?.level??1,monsters:session.snapshot.monsters,selectedId:session.snapshot.selectedTarget?.id,now,dt,getGroundHeight:session.currentStage!.getGroundHeight,rng:COMBAT_RNG,hit:applySpellHit});companionVisuals.update(companions.actors.values(),dt,now,owner);}
      rendererCanvas.dataset.companions=JSON.stringify([...companions.actors.values()].map(a=>({id:a.id,kind:a.kind,hp:a.hp,maxHp:a.maxHp,state:a.state,target:a.targetId,position:a.position})));
      rendererCanvas.dataset.companionErrors=JSON.stringify([...companionVisuals.errors.values()]);
      for(const effect of active){
        if(effect.startedAt!==undefined&&now-effect.startedAt>=60000){
          const quests=Object.entries(characterRef.current?.pwebWorldQuests??{}).filter(([,quest])=>quest.stage==='ACTIVE'&&quest.skillCode===effect.plan.code&&quest.skillObjectiveType==='duration');
          for(const [questId]of quests){const key=`${characterRef.current?.id??''}:${questId}`;if(skillDurationReportedRef.current.has(key)||skillDurationPendingRef.current.has(key)||now-(skillDurationAttemptRef.current.get(key)??-Infinity)<3000)continue;skillDurationPendingRef.current.add(key);skillDurationAttemptRef.current.set(key,now);Promise.resolve(onTutorialEventRef.current?.('skill-duration',effect.plan.code,session.snapshot.stage?.slug)).then(ok=>{if(ok)skillDurationReportedRef.current.add(key);}).finally(()=>skillDurationPendingRef.current.delete(key));}
        }
        if(effect.plan.companion||!effect.plan.petDamage||now<effect.nextAt)continue;effect.nextAt=now+effect.plan.intervalMs;
        const dotTarget=(effect.plan as typeof effect.plan&{dotTarget?:string}).dotTarget;
        const player=session.currentPlayer?.object.position;if(!player)continue;
        const victim=dotTarget?session.snapshot.monsters.find(m=>m.id===dotTarget&&m.alive):session.snapshot.monsters.filter(m=>m.alive&&!m.friendly&&Math.hypot(m.position.x-player.x,m.position.z-player.z)<400).sort((a,b)=>Math.hypot(a.position.x-player.x,a.position.z-player.z)-Math.hypot(b.position.x-player.x,b.position.z-player.z))[0];
        if(victim){const sourceSkillCode=(effect.plan as typeof effect.plan&{sourceSkillCode?:string}).sourceSkillCode;applySpellHit(victim.id,effect.plan.petDamage,now,sourceSkillCode);spellFx(victim.position,15);}
      }
      for(const [id,status]of skillStatusRef.current){
        if(!status.converted)continue;const ally=session.snapshot.monsters.find(m=>m.id===id),owner=session.currentPlayer?.object.position;
        if(!ally?.alive||!owner)continue;
        const victim=session.snapshot.selectedTarget,goal=victim?.position??owner,range=victim?80:60,distance=Math.hypot(ally.position.x-goal.x,ally.position.z-goal.z);
        if(distance>range){let chase=convertedChases.get(id);if(!chase){chase=new GroundChase();convertedChases.set(id,chase);}const next=chase.next(ally.position,goal,Math.min(80*dt,distance-range*.7),now,session.currentStage!.getGroundHeight);if(next)session.moveMonsterLocal(id,next.x,next.z);}
        if(victim&&distance<=150&&now>=(monsterAttackAtRef.current.get(id)??0)){monsterAttackAtRef.current.set(id,now+(session.monsterAttackCycleMs(id)??1500));applySpellHit(victim.id,ally.fieldSpawn?.combat.damage[0]??5,now);session.getTargetSlot(victim.id)?.handle?.playVisualState?.('damage');}
      }
    };

    const castFromSheet=(event:Event)=>{const code=(event as CustomEvent<{code?:string}>).detail?.code;const entry=skillBarRef.current.find(s=>s.code===code);if(entry)classSkillCastRef.current(entry);};
    window.addEventListener('prisonidle:cast-skill',castFromSheet);
    const summonCrystal=(event:Event)=>{
      const profile=(event as CustomEvent<{itemCode:string;kind:string;name:string;petLevel:number;damage:number[];attackRating:number;defence:number;maxHp:number;absorption:number;attackRange:number;durationMs:number}>).detail;
      if(!isV02||!session||!profile||!['hopy','hobgoblin'].includes(profile.kind)||!session.currentPlayer)return;
      const owner=session.currentPlayer.object.position,x=owner.x+48,z=owner.z+32,ground=session.currentStage?.getGroundHeight(x,z);
      const position=ground!==null&&ground!==undefined&&Math.abs(ground-owner.y)<10?{x,y:ground,z}:{x:owner.x,y:owner.y,z:owner.z};
      const [minDamage,maxDamage]=profile.damage;
      companions.summon({companion:profile.kind,code:profile.itemCode,petLevel:profile.petLevel,petDamage:(minDamage+maxDamage)/2,petHit:profile.attackRating,petDefence:profile.defence,petAbsorption:profile.absorption,petLife:profile.maxHp,petAttackRange:profile.attackRange,durationMs:profile.durationMs,intervalMs:1200},position,performance.now());
      onTutorialEventRef.current?.('summon',profile.itemCode,session.currentStage?.slug);
    };
    window.addEventListener('prisonidle:summon-crystal',summonCrystal);
    // Explicit lab fixture, enabled only by the server-gated class skill QA page.
    const prepareSkillQA=(event:Event)=>{
      if(!skillQA||!session?.currentPlayer||session.snapshot.state!=='READY')return;
      const code=(event as CustomEvent).detail.code,definition=findClassSkill(characterRef.current?.classId,code);
      if(!definition)return;
      const undead=['SKILL_HOLY_INCANTATION','SKILL_EXTINCTION','SKILL_HOLY_MIND'].includes(code);
      companions.clear();for(const [id,status]of skillStatusRef.current)if(status.converted)session.setMonsterFriendly(id,false);skillStatusRef.current.clear();skillEffectsRef.current=[];setSkillEffects([]);
      const target=session.snapshot.monsters.find(m=>m.alive&&!m.friendly&&(!undead||affinity(m.fieldSpawn?.monsterId)==='undead'));
      if(target){const p=target.position,stage=session.currentStage!,x=p.x+20,z=p.z,y=stage.getGroundHeight(x,z);if(y!==null){playerEntity=stopPlayerMovement({...session.playerEntity!,sourceFixedPosition:sourceFixedPoint({x,y,z}),worldPosition:{x,y,z}});session.setPlayerController(playerEntity!);session.currentPlayer.setPosition(x,y,z);}session.selectTarget(target.id);}
      endHoldMove();groundRoute=null;pendingAttack=false;autoAttack=false;keys.attack=false;
      const v=playerVitalsRef.current;handleV02VitalsChange({...v,alive:true,hp:Math.max(1,Math.round(v.maxHp*.5)),mp:v.maxMp,sp:v.maxSp});
      rendererCanvas.dataset.lastSkill='';rendererCanvas.dataset.lastSkillReason='';rendererCanvas.dataset.lastSkillMotion='';rendererCanvas.dataset.lastSkillMotionReason='';rendererCanvas.dataset.lastSkillResult='QA_PREPARED';
    };
    const defeatSkillQA=()=>{if(skillQA)applyV02LocalDamage(playerVitalsRef.current.maxHp*2);};
    window.addEventListener('prisonidle:skill-qa-defeat',defeatSkillQA);window.addEventListener('prisonidle:skill-qa-prepare',prepareSkillQA);

    const chaseSpeedFor = (monsterId: string) => {
      const spawn = session?.fieldSpawnFor(monsterId);
      return sourceMonsterWalkUnitsPerSecond(spawn?.combat.movePower ?? NaN) ?? V02_LOCAL_GAMEPLAY_CONFIG.combat.monsterChaseSpeed;
    };
    const monsterGroundChases=new Map<string,GroundChase>();
    let nextLocalMonsterAiAt = 0;
    let lastLocalMonsterAiAt = 0;
    const advanceV02LocalMonsterAi = (now: number) => {
      if (!isV02 || !session || now < nextLocalMonsterAiAt || session.snapshot.state !== 'READY') return;
      nextLocalMonsterAiAt = now + 50;
      const aiDeltaSeconds=lastLocalMonsterAiAt?Math.min(0.15,Math.max(0,(now-lastLocalMonsterAiAt)/1000)):0.05;
      lastLocalMonsterAiAt=now;
      const player = session.currentPlayer;
      if (!player) return;
      const playerPosition = player.object.position;
      const candidates = session.snapshot.monsters.map(monster => {
        const nearbyPets=[...companions.actors.values()].filter(a=>a.grounded&&a.hp).sort((a,b)=>Math.hypot(a.position.x-monster.position.x,a.position.z-monster.position.z)-Math.hypot(b.position.x-monster.position.x,b.position.z-monster.position.z));
        const pet=nearbyPets[0],petDistance=pet?Math.hypot(pet.position.x-monster.position.x,pet.position.z-monster.position.z):Infinity;
        const playerDistance=Math.hypot(monster.position.x-playerPosition.x,monster.position.z-playerPosition.z);
        const aiTarget=pet&&petDistance<playerDistance?pet.position:playerPosition;
        const distance = Math.hypot(monster.position.x - aiTarget.x, monster.position.z - aiTarget.z);
        // Visão e alcance de ataque vêm do .inf do monstro (sight, attackRange); sem spawn real valem os valores locais.
        // Depois de perseguir, o monstro só desiste além de 1,5x a visão (histerese), em vez de oscilar na borda.
        const monsterSpawn = session.fieldSpawnFor(monster.id);
        const sight = monsterSpawn?.combat.sight ?? V02_LOCAL_GAMEPLAY_CONFIG.spawn.aggroRadius;
        const wasHunting = ['AGGRO', 'CHASE', 'ATTACK', 'DAMAGE'].includes(monsterAiStateRef.current[monster.id] ?? '');
        const aggroRadius = wasHunting ? sight * 1.5 : sight;
        const attackRange = monsterSpawn ? monsterSpawn.combat.attackRange : V02_LOCAL_GAMEPLAY_CONFIG.combat.monsterAttackRange;
        const aiState = getV02LocalMonsterAiState({
          alive: monster.alive,
          loading: monster.loading,
          respawning: monster.respawning,
          deathPresentationRetained: monster.deathPresentationRetained,
          distance,
          aggroRadius,
          attackRange,
          nowMs: now,
          previousState: monsterAiStateRef.current[monster.id],
          damageUntilMs: monsterDamageUntilRef.current.get(monster.id),
        });
        setLocalMonsterAiState(monster.id, aiState);
        return {monster, distance, aiState, attackRange,aiTarget};
      })
        .filter(entry => entry.monster.alive && !entry.monster.friendly && !entry.monster.loading && (skillStatusRef.current.get(entry.monster.id)?.stunUntil??0)<=now && ['AGGRO', 'CHASE', 'ATTACK'].includes(entry.aiState))
        .sort((left, right) => left.distance - right.distance);
      if (!playerVitalsRef.current.alive) return;
      for (const {monster, distance, aiState, attackRange,aiTarget} of candidates) {
        if (distance > attackRange) {
          // velocidade de perseguição pelo Move_Speed do .inf (character.cpp, andar no campo); sem spawn real vale a constante local
          const chaseSpeed = chaseSpeedFor(monster.id)*(1-(skillStatusRef.current.get(monster.id)?.slow??0)/100);
          const approach = Math.min(chaseSpeed * aiDeltaSeconds, distance - attackRange);
          if (approach <= 0) continue;
          let x = monster.position.x + (aiTarget.x - monster.position.x) / distance * approach;
          let z = monster.position.z + (aiTarget.z - monster.position.z) / distance * approach;
          // separação local: monstros não se empilham no mesmo ponto ao cercar o jogador (V02_LOCAL)
          for (const other of session.snapshot.monsters) {
            if (other.id === monster.id || !other.alive || other.loading) continue;
            const dx = x - other.position.x, dz = z - other.position.z;
            const gap = Math.hypot(dx, dz);
            if (gap >= V02_MONSTER_SEPARATION) continue;
            const push = (V02_MONSTER_SEPARATION - gap) * 0.6;
            if (gap < 0.001) {x += push;} else {x += dx / gap * push;z += dz / gap * push;}
          }
          let chase=monsterGroundChases.get(monster.id);if(!chase){chase=new GroundChase();monsterGroundChases.set(monster.id,chase);}
          const next=chase.next(monster.position,{x,z},approach,now,session.currentStage!.getGroundHeight);
          if(next)session.moveMonsterLocal(monster.id,next.x,next.z);
          if (aiState !== 'DAMAGE') setLocalMonsterAiState(monster.id, 'CHASE');
          continue;
        }
        if (aiState !== 'ATTACK') setLocalMonsterAiState(monster.id, 'ATTACK');
        if (now < (monsterAttackAtRef.current.get(monster.id) ?? 0)) continue;
        session.faceMonsterLocal(monster.id,aiTarget.x,aiTarget.z);
        monsterAttackAtRef.current.set(monster.id, now + (session.monsterAttackCycleMs(monster.id)??V02_LOCAL_GAMEPLAY_CONFIG.combat.monsterAttackCooldownMs));
        const pet=[...companions.actors.values()].filter(a=>a.grounded&&a.hp&&Math.hypot(a.position.x-monster.position.x,a.position.z-monster.position.z)<=attackRange).sort((a,b)=>Math.hypot(a.position.x-monster.position.x,a.position.z-monster.position.z)-Math.hypot(b.position.x-monster.position.x,b.position.z-monster.position.z))[0];
        if(pet){const spawn=session.fieldSpawnFor(monster.id);if(spawn)companions.damage(pet.id,{level:spawn.level,attackRating:spawn.combat.attackRating,damage:spawn.combat.damage},COMBAT_RNG);session.requestMonsterAction(monster.id,'attack');continue;}
        const action = session.requestMonsterAction(monster.id, 'attack');
        // Com spawn real e status do personagem: acerto e dano pelas regras do source; sem isso, dano local fixo.
        const stats = playerStatsRef.current;
        const spawn = session.fieldSpawnFor(monster.id);
        const roll = stats && spawn ? rollMonsterAttack({
          monster: {level: spawn.level, attackRating: spawn.combat.attackRating, damage: spawn.combat.damage},
          player: {level: stats.level, defence: stats.defence, absorption: stats.absorption},
          rng: COMBAT_RNG,
        }) : null;
        if (roll?.hit === false) setLastAction(`V02_LOCAL_COMBAT · ${monster.relation.slug} atacou e errou (chance ${roll.chance}%).`);
        else {
          const mods=stats?.skillModifiers??{},status=skillStatusRef.current.get(monster.id);
          let damage=(roll?roll.damage:V02_LOCAL_GAMEPLAY_CONFIG.combat.monsterAttackDamage)*(1-(status?.reduction??0)/100);
          const block=Math.min(95,(mods.block??0)+(mods.evasion??0));
          if(block&&COMBAT_RNG.nextIntInclusive('skill-block',0,99)<block){if(mods.blockHeal)handleV02VitalsChange({...playerVitalsRef.current,hp:Math.min(playerVitalsRef.current.maxHp,playerVitalsRef.current.hp+damage*mods.blockHeal/100)});damage=0;if(mods.reflectFlat)applySpellHit(monster.id,mods.reflectFlat,now);}
          if(affinity(spawn?.monsterId)==='undead')damage*=1-(mods.undeadAbsorb??0)/100;
          damage*=1-Math.min(90,mods.reduction??0)/100;
          if(mods.energyShield){const mana=Math.min(playerVitalsRef.current.mp,Math.ceil(damage*mods.energyShield/100));handleV02VitalsChange({...playerVitalsRef.current,mp:playerVitalsRef.current.mp-mana});damage-=mana;}
          if(mods.reflectPercent&&damage>0&&affinity(spawn?.monsterId)==='undead')applySpellHit(monster.id,Math.round(damage*mods.reflectPercent/100),now);
          if(damage>0)applyV02LocalDamage(Math.max(1,Math.round(damage)));
        }
        const dealtText = roll ? `dano ${roll.damage} (acerto ${roll.chance}%)` : 'dano local aplicado';
        if (playerVitalsRef.current.alive && roll?.hit !== false) setLastAction(action?.transitionApplied && action.clip
          ? `V02_LOCAL_COMBAT · ${monster.relation.slug} atacou · animação ${action.clip} validada por STRICT_PWEB · ${dealtText}.`
          : `V02_LOCAL_COMBAT · ${monster.relation.slug} atacou · PWEB_UNKNOWN para animação; fallback local documentado · ${dealtText}.`);
      }
    };

    const clearKeys = () => {
      if(cameraDrag&&rendererCanvas.hasPointerCapture(cameraDrag.pointerId))rendererCanvas.releasePointerCapture(cameraDrag.pointerId);
      cameraDrag=null;
      keys.w = keys.a = keys.s = keys.d = keys.shift = keys.attack = false;
      for (const key of Object.keys(cameraKeys) as (keyof typeof cameraKeys)[]) cameraKeys[key] = false;
      if(holdMove.active&&playerEntity){playerEntity=stopPlayerMovement(playerEntity);session?.setPlayerController(playerEntity!);}
      if(holdMove.pointerId>=0&&rendererCanvas.hasPointerCapture(holdMove.pointerId))rendererCanvas.releasePointerCapture(holdMove.pointerId);
      autoAttack = false;pendingAttack = false;pendingNpc = null;pointerDown.clear();holdMove.active = false;holdMove.latched=false;holdMove.pointerId=-1;
    };
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if(isV02&&event.code==='KeyP'&&!target?.closest('input,textarea,select,[contenteditable="true"]')){event.preventDefault();if(!event.repeat)window.dispatchEvent(new Event('prisonidle:auto-hunt-toggle'));return;}
      if (target?.closest('button,input,textarea,select,[contenteditable="true"]')) return;
      if (!session || session.snapshot.inputBlocked || worldTravelInFlight) return;
      if (isV02 && event.code === 'KeyR') {
        event.preventDefault();if (event.repeat) return;
        running = !running;
        const controller = session.playerEntity;
        if (controller?.movementState === 'MOVING') {
          playerEntity = {...controller, movementMode: originalMovementMode(running, playerVitalsRef.current.sp), animationState: originalMovementMode(running, playerVitalsRef.current.sp)};
          session.setPlayerController(playerEntity);
        }
        setLastAction(running ? 'Correr ativado (R).' : 'Andar ativado (R).');return;
      }
      if (isV02 && event.code === 'KeyZ') {
        event.preventDefault();if (!event.repeat) {originalCamera = cyclePWebCameraMode(originalCamera);try{localStorage.setItem('prisonidle.pweb-camera-mode.v1',String(originalCamera.mode));}catch{}setLastAction(`Câmera ${PWEB_CAMERA_MODES[originalCamera.mode]} (Z).`);}return;
      }
      const cameraKey = ({ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', PageUp: 'pageUp', PageDown: 'pageDown', ControlLeft: 'ctrl', ControlRight: 'ctrl'} as const)[event.code as 'ArrowLeft'];
      if (isV02 && cameraKey) {event.preventDefault();cameraKeys[cameraKey] = true;return;}
      // V0.2: o personagem anda só pelo mouse (clicar ou segurar no chão), como no cliente original; WASD não move
      if (isV02 && ['KeyW', 'KeyA', 'KeyS', 'KeyD'].includes(event.code)) return;
      if (isV02 && !playerVitalsRef.current.alive && ['ShiftLeft', 'ShiftRight', 'Space'].includes(event.code)) {event.preventDefault();return;}
      if (event.code === 'Escape') {event.preventDefault();groundRoute=null;endHoldMove();autoAttack = false;pendingAttack = false;pendingNpc = null;if (playerEntity) {playerEntity = stopPlayerMovement(playerEntity);session.setPlayerController(playerEntity!);}session.clearTarget();selectActor(null);setLastAction('Ação cancelada.');return;}
      if (event.code === 'Tab') {event.preventDefault();if (!event.repeat){window.dispatchEvent(new Event('prisonidle:world-action'));session.cycleTarget(event.shiftKey);}return;}
      if (isV02 && ['KeyW', 'KeyA', 'KeyS', 'KeyD'].includes(event.code) && testLocomotionStateRef.current) {
        testLocomotionStateRef.current = null;
        setTestLocomotionState(null);
      }
      if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space'].includes(event.code)) {autoAttack = false;pendingAttack = false;pendingNpc = null;window.dispatchEvent(new Event('prisonidle:world-action'));}
      if (event.code === 'KeyW') keys.w = true;
      else if (event.code === 'KeyA') keys.a = true;
      else if (event.code === 'KeyS') keys.s = true;
      else if (event.code === 'KeyD') keys.d = true;
      else if (event.code === 'ShiftLeft' || event.code === 'ShiftRight') keys.shift = true;
      else if (event.code === 'Space') {event.preventDefault();keys.attack = true;const result = tryAttack(performance.now());pendingAttack = result?.status === 'OUT_OF_RANGE';}
      else return;
      if (event.code.startsWith('Key')) event.preventDefault();
    };
    const onKeyUp = (event: KeyboardEvent) => {
      const cameraKey = ({ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', PageUp: 'pageUp', PageDown: 'pageDown', ControlLeft: 'ctrl', ControlRight: 'ctrl'} as const)[event.code as 'ArrowLeft'];
      if (cameraKey) cameraKeys[cameraKey] = false;
      if (event.code === 'KeyW') keys.w = false;
      else if (event.code === 'KeyA') keys.a = false;
      else if (event.code === 'KeyS') keys.s = false;
      else if (event.code === 'KeyD') keys.d = false;
      else if (event.code === 'ShiftLeft' || event.code === 'ShiftRight') keys.shift = false;
      else if (event.code === 'Space') keys.attack = false;
    };
    /**
     * Ponto do chão caminhável sob o cursor (Stage atual ou vizinho), ou null. Ignora o que não é chão (copa de
     * árvore, telhado, folhas na frente da câmera): primeiro procura entre os acertos da malha um que esteja na
     * altura do terreno; se nenhum estiver, anda pelo raio até ele cruzar o terreno.
     */
    const groundPointAt = (clientX: number, clientY: number): THREE.Vector3 | null => {
      const stage = session?.currentStage;
      if (!stage || !camera) return null;
      const rect = rendererCanvas.getBoundingClientRect();
      pointer.set(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
      raycaster.setFromCamera(pointer, camera);
      const groundAt = (x: number, z: number) => {
        const height = stage.getGroundHeight(x, z) ?? session?.adjacentStage?.getGroundHeight(x, z) ?? null;
        return height !== null && Number.isFinite(height) ? height : null;
      };
      const hits = raycaster.intersectObjects([stage.object, ...(session?.adjacentStage ? [session.adjacentStage.object] : [])], true);
      for (const hit of hits.slice(0, 16)) {
        const height = groundAt(hit.point.x, hit.point.z);
        if (height !== null && Math.abs(height - hit.point.y) < 24) return hit.point;
      }
      const {origin, direction} = raycaster.ray;
      const at = (t: number) => new THREE.Vector3(origin.x + direction.x * t, origin.y + direction.y * t, origin.z + direction.z * t);
      let previous = 0;
      for (let t = 8; t < 9000; t += 24) {
        const probe = at(t);
        const height = groundAt(probe.x, probe.z);
        if (height === null || probe.y > height) {previous = t;continue;}
        // cruzou o terreno entre `previous` e `t`: refina por bisseção
        let low = previous, high = t;
        for (let step = 0; step < 8; step++) {
          const middle = (low + high) / 2, point = at(middle), h = groundAt(point.x, point.z);
          if (h !== null && point.y <= h) high = middle; else low = middle;
        }
        const point = at(high);
        const height2 = groundAt(point.x, point.z);
        return height2 === null ? null : new THREE.Vector3(point.x, height2, point.z);
      }
      return null;
    };
    const endHoldMove = () => {
      if (holdMove.active && holdMove.pointerId>=0&&rendererCanvas.hasPointerCapture?.(holdMove.pointerId)) rendererCanvas.releasePointerCapture(holdMove.pointerId);
      holdMove.active = false;
      holdMove.latched=false;
      holdMove.pointerId = -1;
    };
    const onPointerDown = (event: PointerEvent) => {
      if(isV02&&event.button===1){event.preventDefault();cameraDrag={pointerId:event.pointerId,x:event.clientX,y:event.clientY};rendererCanvas.setPointerCapture(event.pointerId);return;}
      if(isV02&&event.button===2){
        event.preventDefault();if(!session||session.snapshot.state!=='READY'||!playerVitalsRef.current.alive||worldTravelInFlight)return;
        const activeMarkQuest=Object.values(characterRef.current?.pwebWorldQuests??{}).find(quest=>quest.stage==='ACTIVE'&&quest.skillObjectiveType==='mark-kill'&&quest.skillCode&&(characterRef.current?.skillLevels?.[quest.skillCode]??0)>0);
        if(!activeMarkQuest?.skillCode)return;
        const rect=rendererCanvas.getBoundingClientRect();pointer.set(((event.clientX-rect.left)/rect.width)*2-1,-((event.clientY-rect.top)/rect.height)*2+1);raycaster.setFromCamera(pointer,camera!);
        const object=raycaster.intersectObjects(session.getTargetableObjects(),true)[0]?.object,slotId=object?.userData.playableMonsterSlotId??object?.parent?.userData.playableMonsterSlotId??object?.userData.playableMonsterId??object?.parent?.userData.playableMonsterId;
        if(typeof slotId!=='string'||!session.getTargetSlot(slotId))return;
        session.selectTarget(slotId);const spawn=session.fieldSpawnFor(slotId);if(spawn){notifySkillTarget('skill-mark',spawn,activeMarkQuest.skillCode,session.currentStage?.slug,slotId);setLastAction('Monstro marcado; derrote-o antes do fim da marca.');}return;
      }
      if (event.button !== 0) return;
      stopTutorialAuto('Controle manual.');
      lastPointerGround=false;
      pointerDown.set(event.pointerId, {x: event.clientX, y: event.clientY});
      // V0.2, como no original: apertar no chão já sai andando; segurando, o personagem segue o cursor.
      // Monstro, NPC e item no chão continuam no clique (pointerup).
      if (!isV02 || !session || session.snapshot.state !== 'READY' || !playerVitalsRef.current.alive || worldTravelInFlight) return;
      if(holdMove.active){endHoldMove();if(playerEntity){playerEntity=stopPlayerMovement(playerEntity);session.setPlayerController(playerEntity!);}}
      const rect = rendererCanvas.getBoundingClientRect();
      pointer.set(((event.clientX - rect.left) / rect.width) * 2 - 1, -((event.clientY - rect.top) / rect.height) * 2 + 1);
      raycaster.setFromCamera(pointer, camera!);
      if (raycaster.intersectObjects(session.getNpcObjects(), false).length) return;
      if(isV02&&session.currentPlayer){const p=session.currentPlayer.object.position;if(raycaster.ray.intersectsSphere(new THREE.Sphere(new THREE.Vector3(p.x,p.y+27,p.z),18)))return;}
      const hitObject = raycaster.intersectObjects(session.getTargetableObjects(), true)[0]?.object;
      if (hitObject?.userData.playableMonsterSlotId ?? hitObject?.parent?.userData.playableMonsterSlotId ?? hitObject?.userData.playableMonsterId ?? hitObject?.parent?.userData.playableMonsterId) return;
      if (groundItemRef.current && ((groundItemMarker?.visible && raycaster.intersectObject(groundItemMarker, false).length) || (groundWorldObject && raycaster.intersectObject(groundWorldObject.object, true).length))) return;
      const point = groundPointAt(event.clientX, event.clientY);
      if (!point) return;
      lastPointerGround=true;
      holdMove.active = true;
      holdMove.latched=false;holdMove.touch=event.pointerType==='touch';holdMove.continueOnRelease=event.detail>=2;
      holdMove.pointerId = event.pointerId;
      holdMove.clientX = event.clientX;
      holdMove.clientY = event.clientY;
      holdMove.lastAt = performance.now();
      try { rendererCanvas.setPointerCapture(event.pointerId); } catch { /* sem captura: segue só enquanto o cursor estiver no canvas */ }
      groundRoute=null;pendingNpc = null;autoAttack = false;pendingAttack = false;
      window.dispatchEvent(new Event('prisonidle:world-action'));
      routeTo(point);
    };
    const onHoldPointerMove = (event: PointerEvent) => {
      if (!holdMove.active || !holdMove.latched&&event.pointerId !== holdMove.pointerId) return;
      holdMove.clientX = event.clientX;
      holdMove.clientY = event.clientY;
    };
    const onPointerCancel = (event: PointerEvent) => {
      if(cameraDrag?.pointerId===event.pointerId)cameraDrag=null;
      pointerDown.delete(event.pointerId);
      if (event.pointerId === holdMove.pointerId){endHoldMove();if(playerEntity){playerEntity=stopPlayerMovement(playerEntity);session?.setPlayerController(playerEntity!);}}
    };
    const onContextMenu=(event:MouseEvent)=>{if(isV02)event.preventDefault();};
    const onWheel = (event: WheelEvent) => {if (isV02) {event.preventDefault();originalCamera = wheelPWebCamera(originalCamera,{deltaY:event.deltaY,deltaX:event.deltaX,deltaMode:event.deltaMode,ctrlKey:event.ctrlKey});}};
    const onDoubleClick=(event:MouseEvent)=>{
      if(!isV02||!lastPointerGround||holdMove.touch||!session||session.snapshot.state!=='READY'||session.snapshot.inputBlocked||!playerVitalsRef.current.alive||worldTravelInFlight)return;
      const point=groundPointAt(event.clientX,event.clientY);if(!point)return;
      holdMove.active=true;holdMove.latched=true;holdMove.pointerId=-1;holdMove.clientX=event.clientX;holdMove.clientY=event.clientY;holdMove.lastAt=performance.now();
      routeTo(point);event.preventDefault();
    };
    const interactWithNpc = (npcHit: THREE.Object3D) => {
      const stage = session?.currentStage;
      if (!stage || !session || !playerVitalsRef.current.alive || typeof npcHit.userData.npcId !== 'string') return;
      window.dispatchEvent(new CustomEvent('prisonidle:world-action',{detail:{tutorialTravel:!!tutorialAuto}}));
      endHoldMove();pendingNpc = null;
      autoAttack = false;pendingAttack = false;session.clearTarget();
      selectActor({id:npcHit.userData.npcId,kind:'npc',name:npcDisplayName(String(npcHit.userData.npcId),String(npcHit.userData.npcName??npcHit.userData.npcId))});
      const p = session.currentPlayer?.object.position;
      const distance = p ? Math.hypot(p.x - npcHit.position.x, p.z - npcHit.position.z) : Infinity;
      if (distance < 50) {
        if (playerEntity) {playerEntity = stopPlayerMovement(playerEntity);session.setPlayerController(playerEntity!);}
        if(p)npcModels?.talkTo(npcHit.userData.npcId,p);
        onNpcClickRef.current?.(npcHit.userData.npcId,stage.slug);
      } else if (p) {
        const route=findNpcGroundRoute({start:p,target:npcHit.position,getGroundHeight:stage.getGroundHeight,mode:originalMovementMode(running,playerVitalsRef.current.sp)});
        rendererCanvas.dataset.npcRoute=JSON.stringify({status:route.status,expanded:route.expanded,groundQueries:route.groundQueries,waypoints:route.waypoints.length});
        if(route.status!=='FOUND'||!route.waypoints.length){setLastAction('Não foi encontrado um caminho caminhável até o NPC.');return;}
        pendingNpc = {id: npcHit.userData.npcId, stage: stage.slug, x: npcHit.position.x, z: npcHit.position.z,waypoints:route.waypoints,waypoint:0,replans:0};
        setDestination(route.waypoints[0].x,route.waypoints[0].z);
        setLastAction('Aproximando do NPC.');
      }
    };
    const onNpcRequest = (event: Event) => {
      stopTutorialAuto('NPC selecionado manualmente.');
      const id = (event as CustomEvent<{npcId: string}>).detail?.npcId;
      const npc = session?.getNpcObjects().find(object => object.userData.npcId === id);
      pendingNpc = null;
      if (npc) interactWithNpc(npc);
      else setLastAction('Esse NPC não está neste mapa.');
    };
    const onNpcTeleportRequest = (event:Event) => {
      const npcId=(event as CustomEvent<{npcId?:string}>).detail?.npcId;
      const destination=typeof npcId==='string'?getNpcTeleportDestination(npcId):null;
      if(!isV02||!destination||session?.currentStage?.slug!==destination.sourceStage||!session?.getNpcObjects().some(object=>object.userData.npcId===npcId)){
        setLastAction('Esse teleporte não está disponível neste mapa.');return;
      }
      stopTutorialAuto('Teleporte de NPC iniciado.');
      void worldTravelRef.current(destination.destinationStage,destination.entry).then(ok=>{
        if(ok)setLastAction(`Chegada: ${destination.label}.`);
        else setLastAction(`Não foi possível carregar ${destination.label}.`);
      });
    };
    const onPointerMove = (event: PointerEvent) => {
      if(cameraDrag&&cameraDrag.pointerId===event.pointerId){originalCamera=dragPWebCamera(originalCamera,event.clientX-cameraDrag.x,event.clientY-cameraDrag.y);cameraDrag.x=event.clientX;cameraDrag.y=event.clientY;return;}
      if (!isV02 || event.buttons !== 0 || !session || session.snapshot.state !== 'READY') return;
      const rect = rendererCanvas.getBoundingClientRect();
      pointer.set(((event.clientX - rect.left) / rect.width) * 2 - 1, -((event.clientY - rect.top) / rect.height) * 2 + 1);
      raycaster.setFromCamera(pointer, camera!);
      const hitObject = raycaster.intersectObjects(session.getTargetableObjects(), true)[0]?.object;
      const slotId = hitObject?.userData.playableMonsterSlotId
        ?? hitObject?.parent?.userData.playableMonsterSlotId
        ?? hitObject?.userData.playableMonsterId
        ?? hitObject?.parent?.userData.playableMonsterId;
      const hovered = typeof slotId === 'string' && session.getTargetSlot(slotId)?.alive ? slotId : null;
      const groundHovered = !!(isV02 && groundItemRef.current && (
        (groundItemMarker?.visible && raycaster.intersectObject(groundItemMarker, false).length)
        || (groundWorldObject && raycaster.intersectObject(groundWorldObject.object, true).length)
      ));
      rendererCanvas.style.cursor = hovered || groundHovered ? 'pointer' : 'default';
      setHoverTargetId(value => value === hovered ? value : hovered);
    };
    const onPointerUp = (event: PointerEvent) => {
      if(cameraDrag?.pointerId===event.pointerId){cameraDrag=null;if(rendererCanvas.hasPointerCapture(event.pointerId))rendererCanvas.releasePointerCapture(event.pointerId);return;}
      const down = pointerDown.get(event.pointerId);
      pointerDown.delete(event.pointerId);
      // Desktop PWeb: soltar para; duplo clique mantém marcha guiada pelo cursor.
      // Toque conserva o destino, como o fluxo tapMove da referência.
      if (holdMove.active && event.pointerId === holdMove.pointerId) {
        if(holdMove.continueOnRelease&&!holdMove.touch){
          if(rendererCanvas.hasPointerCapture(event.pointerId))rendererCanvas.releasePointerCapture(event.pointerId);
          holdMove.latched=true;holdMove.pointerId=-1;
        }else{const touch=holdMove.touch;endHoldMove();if(!touch&&playerEntity){playerEntity=stopPlayerMovement(playerEntity);session.setPlayerController(playerEntity!);}}
        rendererCanvas.focus({preventScroll:true});return;
      }
      const stage = session?.currentStage;
      if (event.button !== 0 || !down || Math.hypot(event.clientX - down.x, event.clientY - down.y) > 5 || !stage || !session || session.snapshot.state !== 'READY') return;
      pendingNpc = null;
      rendererCanvas.focus({preventScroll: true});
      const rect = rendererCanvas.getBoundingClientRect();
      pointer.set(((event.clientX - rect.left) / rect.width) * 2 - 1, -((event.clientY - rect.top) / rect.height) * 2 + 1);
      raycaster.setFromCamera(pointer, camera!);
      const self=session.currentPlayer;
      if(self){const p=self.object.position;const hitSelf=raycaster.ray.intersectsSphere(new THREE.Sphere(new THREE.Vector3(p.x,p.y+27,p.z),18));if(hitSelf&&!raycaster.intersectObjects(session.getNpcObjects(),false).length){session.clearTarget();selectActor({id:'self-player',kind:'player',name:characterRef.current?.name??'Você',level:characterRef.current?.level,hp:playerVitalsRef.current.hp,maxHp:playerVitalsRef.current.maxHp});return;}}
      // NPCs têm prioridade sobre o chão: clicar num NPC abre o NPC, não anda até ele.
      const npcHit = raycaster.intersectObjects(session.getNpcObjects(), false)[0]?.object;
      if (typeof npcHit?.userData.npcId === 'string') {
        interactWithNpc(npcHit);
        return;
      }
      const hits = raycaster.intersectObjects(session.getTargetableObjects(), true);
      const hitObject = hits[0]?.object;
      const slotId = hitObject?.userData.playableMonsterSlotId
        ?? hitObject?.parent?.userData.playableMonsterSlotId
        ?? hitObject?.userData.playableMonsterId
        ?? hitObject?.parent?.userData.playableMonsterId;
        if (typeof slotId === 'string' && session.getTargetSlot(slotId)) {
          window.dispatchEvent(new Event('prisonidle:world-action'));
          session.selectTarget(slotId);
          const result = tryAttack(performance.now());
          pendingAttack = result?.status === 'OUT_OF_RANGE';
          autoAttack = isV02 && keys.shift && playerVitalsRef.current.alive;
          return;
        }
      const groundVisualHit = !!(isV02 && groundItemRef.current && (
        (groundItemMarker?.visible && raycaster.intersectObject(groundItemMarker, false).length)
        || (groundWorldObject && raycaster.intersectObject(groundWorldObject.object, true).length)
      ));
      if (groundVisualHit && groundItemRef.current) {
        window.dispatchEvent(new Event('prisonidle:world-action'));
        const itemPosition = groundItemRef.current.position;
        const playerPosition = session.currentPlayer?.object.position;
        const distance = playerPosition ? Math.hypot(playerPosition.x - itemPosition.x, playerPosition.z - itemPosition.z) : Infinity;
        if (distance < 40) {
          setGroundPickupRevision(revision => revision + 1);
          setLastAction(`V02_LOCAL_PICKUP · ${groundItemRef.current.item.definitionCode} clicado a ${distance.toFixed(1)} unidades; pickup solicitado localmente.`);
        } else {
          setLastAction(`V02_LOCAL_PICKUP · item fora do alcance (${distance.toFixed(1)} / < 40 unidades).`);
        }
        return;
      }
      const groundPoint = groundPointAt(event.clientX, event.clientY);
      if (groundPoint && (!isV02 || playerVitalsRef.current.alive)) {autoAttack = false;pendingAttack = false;window.dispatchEvent(new Event('prisonidle:world-action'));routeTo(groundPoint);}
    };
    // clique no mapa-múndi: anda até o ponto (mesmo controller do clique no chão)
    const onMapWalk = (event: Event) => {
      stopTutorialAuto('Destino manual no mapa.');
      const detail = (event as CustomEvent<{x: number; z: number}>).detail;
      if (!detail || !Number.isFinite(detail.x) || !Number.isFinite(detail.z) || session?.snapshot.state !== 'READY') return;
      groundRoute=null;pendingNpc = null;autoAttack = false;pendingAttack = false;
      routeTo(detail);
    };
    let tutorialAuto:{characterId?:string;questId:string;nextAt:number;waitingSince:number;lastX:number;lastZ:number;lastMoveAt:number;lastHp:number;lastTarget:string;lastCombatAt:number;nextPotionAt:number;blockedTargetIds:Set<string>}|null=null;
    let tutorialTravelling=false,tutorialPending=0,tutorialPendingSince=0;
    const autoStatus=(active:boolean,message:string)=>{
      rendererCanvas.dataset.tutorialAuto=active?'running':'stopped';
      window.dispatchEvent(new CustomEvent('prisonidle:tutorial-auto-status',{detail:{active,message}}));
    };
    let autoHuntMapSlug:string|null=null,autoHuntMapGeneration=0,autoHuntLastUiAt=0,autoHuntLastTickAt=0,autoHuntTargetId:string|null=null;
    const autoHuntMapInstanceId=()=>{
      const slug=session?.currentStage?.slug??'';
      if(slug!==autoHuntMapSlug){autoHuntMapSlug=slug;autoHuntMapGeneration++;}
      return `${slug}:${autoHuntMapGeneration}`;
    };
    const autoHuntContext=(nowMs=performance.now())=>{
      const stage=session?.snapshot.stage,player=session?.currentPlayer,controller=session?.playerEntity;
      if(!isV02||!stage||!player||!controller)return null;
      const mapInstanceId=autoHuntMapInstanceId(),playerPosition=controller.sourceFixedPosition;
      const monsters=session!.snapshot.monsters.map(monster=>playableSessionAutoHuntMonster(monster,{mapId:stage.id,mapInstanceId,
        sourceFixedPosition:worldToSourceFixed(monster.position),accessible:Boolean(session!.getTargetSlot(monster.id)?.handle)})).filter(Boolean);
      const target=monsters.find((monster:any)=>monster.entityId===autoHuntController.getSnapshot().currentTargetId);
      const targetPosition=target?.sourceFixedPosition;
      const weaponCode=weaponVisualSyncRef.current.weaponCode;
      const profile=classCombatProfile(characterRef.current?.classId,(inventoryTemplates as {code:string;range?:number}[]).find(item=>item.code===weaponCode),{meleeRange:V02_LOCAL_GAMEPLAY_CONFIG.combat.playerAttackRange});
      const targetInMeleeRange=Boolean(targetPosition&&sourceNormalMeleeRange(playerPosition,targetPosition,{rangeFixed:profile.range*SOURCE_FIXED_ONE}).inRange);
      return {nowMs,mapId:stage.id,mapInstanceId,characterState:playerVitalsRef.current.alive?'ALIVE':'DEAD',playerPosition,
        currentHp:playerVitalsRef.current.hp,maxHp:playerVitalsRef.current.maxHp,currentMp:playerVitalsRef.current.mp,maxMp:playerVitalsRef.current.maxMp,
        monsters,loot:[],targetInMeleeRange,activeEnemyApproachTargetId:groundRoute?.targetId??null,
        playerMovingToTarget:Boolean(groundRoute?.targetId&&groundRoute.targetId===autoHuntTargetId&&controller.movementState==='MOVING'),
        repeatAttackTargetId:autoAttack?autoHuntTargetId:null,attackBusy:nowMs<session!.attackRecovery.readyAt,
        activeLootApproachKey:null,playerMovingToLoot:false,lootInPickupRange:false,
        playerMovingToHome:Boolean(groundRoute?.targetId==='AUTO_HUNT_HOME'&&controller.movementState==='MOVING'),
        homeRadius:PRISONIDLE_AUTO_HUNT_HOME_RADIUS_V1,inventoryFull:false};
    };
    const autoHuntStatusMessage=(snapshot:any)=>{const labels:Record<string,string>={ACQUIRE_TARGET:'Buscando monstros próximos…',APPROACH_TARGET:'Indo até o alvo…',COMBAT:'Combatendo…',WAITING:'Aguardando monstros…',LOOT_SEARCH:'Atualizando a área…',APPROACH_LOOT:'Recolhendo item…',RETURN_HOME:'Retornando ao ponto inicial…',DEAD:'Personagem derrotado.'};return labels[String(snapshot.state)]??'Auto Hunt ativo.';};
    const publishAutoHuntStatus=(force=true,now=performance.now())=>{
      if(!force&&now-autoHuntLastUiAt<250)return;
      autoHuntLastUiAt=now;
      const snapshot=autoHuntController.getSnapshot(),context=autoHuntContext(now);
      const available=Boolean(context?.monsters.some((monster:any)=>monster.state==='ALIVE'&&monster.accessible&&monster.combatContractReady));
      rendererCanvas.dataset.autoHunt=snapshot.enabled?snapshot.state:'OFF';
      window.dispatchEvent(new CustomEvent('prisonidle:auto-hunt-status',{detail:{...snapshot,available,message:autoHuntStatusMessage(snapshot)}}));
    };
    const autoHuntController=createPrisonIdleAutoHuntController({onSnapshot:()=>publishAutoHuntStatus()});
    function cancelAutoHuntActions(){
      autoAttack=false;pendingAttack=false;autoHuntTargetId=null;
      if(groundRoute?.targetId==='AUTO_HUNT_HOME')groundRoute=null;
      const current=session?.playerEntity;
      if(current?.movementState==='MOVING'){playerEntity=stopPlayerMovement(current,'AUTO_HUNT_CANCEL');session?.setPlayerController(playerEntity!);}
      session?.clearTarget();return {status:'AUTO_ACTIONS_CANCELLED'};
    }
    function stopWorldAutoHunt(reason='USER_TOGGLE',message='Auto Hunt pausado.'){
      if(!autoHuntController.getSnapshot().enabled)return;
      autoHuntController.deactivate(reason);cancelAutoHuntActions();publishAutoHuntStatus(true);
      if(message)setLastAction(message);
    }
    const autoHuntPorts={
      cancelActions:()=>cancelAutoHuntActions(),
      cancelTargetAction:(intent:any)=>{if(autoHuntTargetId===intent.targetId){autoHuntTargetId=null;autoAttack=false;pendingAttack=false;groundRoute=null;if(session?.snapshot.selectedTargetId===intent.targetId)session.clearTarget();}return {status:'TARGET_ACTION_CANCELLED'};},
      cancelLootAction:()=>({status:'NO_LOCAL_GROUND_LOOT'}),
      approachTarget:(intent:any)=>{
        if(!autoHuntController.getSnapshot().enabled||!session?.getTargetSlot(intent.targetId))return {status:'TARGET_NOT_ACCESSIBLE'};
        if(!session.selectTarget(intent.targetId))return {status:'TARGET_SELECTION_REJECTED'};
        autoHuntTargetId=intent.targetId;pendingNpc=null;autoAttack=true;
        const result=tryAttack(performance.now());
        if(result?.status==='OUT_OF_RANGE')return groundRoute?.targetId===intent.targetId?{status:'APPROACH_READY'}:{status:'TARGET_PATH_UNAVAILABLE'};
        return result?.status==='NO_TARGET'?{status:'TARGET_NOT_ACCESSIBLE'}:{status:'IN_RANGE'};
      },
      engageTarget:(intent:any)=>{
        if(!autoHuntController.getSnapshot().enabled||!session?.getTargetSlot(intent.targetId))return {status:'TARGET_NOT_ACCESSIBLE'};
        if(!session.selectTarget(intent.targetId))return {status:'TARGET_SELECTION_REJECTED'};
        autoHuntTargetId=intent.targetId;autoAttack=true;pendingAttack=false;
        const result=tryAttack(performance.now());
        return {status:result?.status??'ATTACK_BUSY'};
      },
      approachLoot:()=>({status:'LOCAL_REWARD_DELIVERED'}),
      pickupLoot:()=>({status:'PICKUP_SUCCESS'}),
      returnHome:(intent:any)=>{
        cancelAutoHuntActions();const home=sourceFixedToWorld(intent.homePosition);
        const moved=routeTo({x:home.x,z:home.z},PRISONIDLE_AUTO_HUNT_RETURN_COMPLETE_V1,'AUTO_HUNT_HOME');
        return {status:moved?'RETURN_HOME_STARTED':'RETURN_HOME_MOVE_REJECTED'};
      },
      returnComplete:()=>{if(groundRoute?.targetId==='AUTO_HUNT_HOME'){groundRoute=null;const current=session?.playerEntity;if(current){playerEntity=stopPlayerMovement(current,'AUTO_HUNT_RETURN_COMPLETE');session?.setPlayerController(playerEntity!);}}return {status:'RETURN_HOME_COMPLETE'};},
    };
    const tickWorldAutoHunt=(now:number)=>{
      publishAutoHuntStatus(false,now);
      const state=autoHuntController.getSnapshot();if(!state.enabled||now-autoHuntLastTickAt<1000/PRISONIDLE_AUTO_HUNT_SCHEDULER_HZ_V1)return;
      autoHuntLastTickAt=now;
      if(state.state==='WAITING'&&now<state.nextTargetSearchAt)return;
      const context=autoHuntContext(now);if(!context)return;
      const intent=autoHuntController.tick(context);if(!intent)return;
      const result=dispatchPrisonIdleAutoHuntCommand(intent,autoHuntPorts);
      if(['APPROACH_TARGET','ENGAGE_TARGET','APPROACH_LOOT','PICKUP_LOOT'].includes(intent.type))autoHuntController.reportActionResult(intent.type,intent,result);
    };
    const onWorldAutoHuntToggle=async()=>{
      if(!isV02)return;
      if(autoHuntController.getSnapshot().enabled){stopWorldAutoHunt('USER_TOGGLE','Auto Hunt desativado.');return;}
      if(!session||session.snapshot.state!=='READY'||!playerVitalsRef.current.alive){setLastAction('Auto Hunt indisponível enquanto o mundo carrega ou o personagem está derrotado.');return;}
      const context=autoHuntContext(performance.now());
      if(!context||!context.monsters.some((monster:any)=>monster.state==='ALIVE'&&monster.accessible&&monster.combatContractReady)){setLastAction('Auto Hunt só inicia em campo com monstros de combate carregados.');publishAutoHuntStatus(true);return;}
      const confirmed=await onTutorialEventRef.current?.('auto-hunt','start',session.currentStage?.slug);
      if(confirmed===false){setLastAction('Auto Hunt não iniciou porque o servidor não confirmou a ativação.');return;}
      stopTutorialAuto('Auto Hunt assumiu o controle.');
      endHoldMove();groundRoute=null;pendingNpc=null;autoAttack=false;pendingAttack=false;session.clearTarget();
      const started=autoHuntController.activate(context);
      if(started.status!=='AUTO_HUNT_ON'){setLastAction('Não foi possível iniciar o Auto Hunt neste estado do mundo.');return;}
      autoHuntTargetId=null;autoHuntLastTickAt=0;setLastAction('Auto Hunt ativo · caça dentro da área inicial · Esc, P ou ação manual para parar.');publishAutoHuntStatus(true);
    };
    function stopTutorialAuto(message='Automático pausado.'){
      if(!tutorialAuto)return;
      tutorialAuto=null;groundRoute=null;pendingNpc=null;autoAttack=false;pendingAttack=false;endHoldMove();
      if(session?.playerEntity){playerEntity=stopPlayerMovement(session.playerEntity);session.setPlayerController(playerEntity!);}
      autoStatus(false,message);
    }
    const onAutoStart=()=>{
      const c=characterRef.current,q=c&&currentPwebTutorial(c.pwebTutorial,c.level);
      if(!c||!q||q.ready||!playerVitalsRef.current.alive)return;
      if(!tutorialObjectivePlan(c.pwebTutorial,c.tribe,c.level,c)){autoStatus(false,'Esta etapa exige uma ação sua. Siga a orientação do guia.');return;}
      endHoldMove();groundRoute=null;pendingNpc=null;autoAttack=false;pendingAttack=false;session?.clearTarget();
      const p=session?.currentPlayer?.object.position;
      tutorialAuto={characterId:c.id,questId:q.id,nextAt:0,waitingSince:0,lastX:p?.x??0,lastZ:p?.z??0,lastMoveAt:performance.now(),lastHp:-1,lastTarget:'',lastCombatAt:performance.now(),nextPotionAt:0,blockedTargetIds:new Set()};
      autoStatus(true,'Automático ativo · Esc ou clique no chão para parar.');
    };
    const onAutoStop=()=>stopTutorialAuto();
    const onAutoManual=(event:Event)=>{if(!tutorialTravelling&&!(event as CustomEvent).detail?.tutorialTravel){stopTutorialAuto('Controle manual.');stopWorldAutoHunt('MANUAL_OVERRIDE','Auto Hunt pausado · controle manual.');}};
    const onAutoEscape=(event:KeyboardEvent)=>{if(event.code==='Escape'){stopTutorialAuto('Automático cancelado.');stopWorldAutoHunt('ESCAPE','Auto Hunt cancelado.');}};
    const onAutoAward=(event:Event)=>{
      const detail=(event as CustomEvent<{pending:boolean;error?:string}>).detail;
      if(detail?.pending){tutorialPending++;tutorialPendingSince=performance.now();}
      else tutorialPending=Math.max(0,tutorialPending-1);
      if(detail?.error)stopTutorialAuto(detail.error);
    };
    const tickTutorialAuto=(now:number)=>{
      const a=tutorialAuto;if(!a||now<a.nextAt)return;a.nextAt=now+500;
      const c=characterRef.current,q=c&&currentPwebTutorial(c.pwebTutorial,c.level);
      if(!c||a.characterId!==c.id||!q||q.ready||q.id!==a.questId){stopTutorialAuto(q?.ready?'Objetivos concluídos. Receba a recompensa no guia.':'Etapa encerrada.');return;}
      if(!playerVitalsRef.current.alive){stopTutorialAuto('Personagem derrotado.');return;}
      // A caça guiada é uma ação explícita do jogador; consome a poção disponível no inventário
      // quando a vida cai, sem alterar atributos/dano dos monstros nem o Auto Hunt geral.
      const vitals=playerVitalsRef.current;
      const lifePotionCode=selectAutoLifePotion(bagRef.current?.items??[],V02_AUTO_LIFE_POTION_CODES);
      if(lifePotionCode&&shouldUseAutoLifePotion({hp:vitals.hp,maxHp:vitals.maxHp,now,nextPotionAt:a.nextPotionAt,hasPotion:true})){
        a.nextPotionAt=now+PWEB_AUTO_HUNT_POTION_DEFAULTS.potionGapMs;
        onBagActionRef.current?.('usePotion',lifePotionCode,'hotbar');
      }
      if(tutorialPending){if(now-tutorialPendingSince>15000)stopTutorialAuto('O servidor não confirmou a ação. Tente novamente.');return;}
      if(!session||session.snapshot.state!=='READY'||worldTravelInFlight)return;
      const plan=tutorialObjectivePlan(c.pwebTutorial,c.tribe,c.level,c),p=session.currentPlayer?.object.position;
      if(!plan||!p){stopTutorialAuto('Faça a próxima ação indicada no guia.');return;}
      if(shouldPauseTutorialAutoForPotionShortage({hasLifePotion:Boolean(lifePotionCode),objectiveKind:plan.kind})){
        session.clearTarget();
        const isInTown=['pilai','ricarten'].includes(session.currentStage?.slug??'');
        stopTutorialAuto(isInTown
          ?'Sem poções de vida. Compre poções nesta cidade antes de retomar a caça.'
          :'Sem poções de vida. Volte à cidade para comprar poções e retome a caça.');
        return;
      }
      if(session.currentStage?.slug!==plan.stage&&(autoAttack||pendingAttack||session.snapshot.selectedTarget||groundRoute?.targetId)){
        // A mudança de treino para viagem pode deixar o último alvo repetindo. Cada golpe aceito cancela groundRoute.
        autoAttack=false;pendingAttack=false;session.clearTarget();
        if(groundRoute?.targetId)groundRoute=null;
      }
      if(Math.hypot(p.x-a.lastX,p.z-a.lastZ)>8){a.lastX=p.x;a.lastZ=p.z;a.lastMoveAt=now;}
      const routeStall=tutorialRouteStallAction({hasGroundRoute:Boolean(groundRoute),hasPendingNpc:Boolean(pendingNpc),objectiveKind:plan?.kind,
        groundRouteTargetId:groundRoute?.targetId??null,nowMs:now,lastMoveAtMs:a.lastMoveAt});
      if(routeStall==='RESELECT_HUNT_TARGET'){
        if(groundRoute?.targetId)a.blockedTargetIds.add(groundRoute.targetId);
        groundRoute=null;routeRetryAt=0;pendingAttack=false;autoAttack=false;session.clearTarget();
        a.lastMoveAt=now;a.lastTarget='';a.lastHp=-1;a.lastCombatAt=now;
        autoStatus(true,'Caminho até o alvo bloqueado; buscando outro ponto da missão…');return;
      }
      if(routeStall==='STOP'){stopTutorialAuto('Caminho bloqueado. Escolha outro ponto e retome o automático.');return;}
      if(session.currentStage?.slug!==plan.stage){
        const leg=tutorialNextConnection(session.currentStage?.slug,plan.stage);
        if(!leg){stopTutorialAuto('Não há uma passagem inicial conhecida para este destino.');return;}
        if(Math.hypot(p.x-leg.approach.x,p.z-leg.approach.z)<4){
          tutorialTravelling=true;a.lastMoveAt=now;
          void worldTravelRef.current(leg.stage,{...leg.entry,...(leg.kind==='seam'?{y:p.y,maxHeightDelta:10}:{})}).then(ok=>{if(!ok)stopTutorialAuto('Falha ao atravessar a passagem.');}).finally(()=>{tutorialTravelling=false;});
        }else if(!groundRoute&&!pendingNpc){
          if(!routeTo(leg.approach,1))stopTutorialAuto('Não foi encontrado um caminho até a passagem.');
          else autoStatus(true,`Indo para ${mapNamePtBr(plan.stage)}…`);
        }
        return;
      }
      if(plan.kind==='reach'){
        onWorldStageEnteredRef.current?.(plan.stage);
        if(plan.manual)stopTutorialAuto(plan.manual);
        return;
      }
      if(plan.kind==='npc'){
        if(pendingNpc)return;
        const npc=session.getNpcObjects().find(n=>n.userData.npcId===plan.npcId);
        if(!npc){stopTutorialAuto('NPC da missão indisponível neste mapa.');return;}
        interactWithNpc(npc);
        if(!pendingNpc)stopTutorialAuto('Converse com o NPC e siga a próxima orientação do guia.');
        return;
      }
      if(plan.kind==='hunt'){
        const selected=session.snapshot.selectedTarget;
        if(selected&&selected.id===a.lastTarget&&selected.hp===a.lastHp){if(now-Math.max(a.lastCombatAt,a.lastMoveAt)>45000){stopTutorialAuto('Não foi possível atingir o alvo. Reposicione o personagem e tente novamente.');return;}}else{a.lastCombatAt=now;a.lastTarget=selected?.id??'';a.lastHp=selected?.hp??-1;}
        if(selected?.alive&&(!plan.targets?.length||plan.targets.some((t:string)=>selected.fieldSpawn?.monsterId.toLowerCase().endsWith(t)))){autoAttack=true;return;}
        const huntOptions={targetLevelCeiling:plan.targetLevelCeiling??null};
        const eligible=tutorialHuntCandidates(session.snapshot.monsters,p,c.level,plan.targets??[],huntOptions);
        const candidates=a.blockedTargetIds.size?tutorialHuntCandidates(session.snapshot.monsters,p,c.level,plan.targets??[],{...huntOptions,excludeIds:a.blockedTargetIds}):eligible;
        const target=candidates[0];
        if(!target){
          if(eligible.length){stopTutorialAuto('Nenhum alvo da missão tem rota caminhável daqui. Reposicione e tente novamente.');return;}
          if(!a.waitingSince)a.waitingSince=now;if(now-a.waitingSince>30000)stopTutorialAuto('Nenhum alvo disponível. Aguarde o renascimento e tente novamente.');else autoStatus(true,'Aguardando um alvo da missão…');return;
        }
        a.waitingSince=0;groundRoute=null;pendingNpc=null;session.selectTarget(target.id);autoAttack=true;pendingAttack=true;
        autoStatus(true,plan.training?`Treinando até o nível ${plan.goalLevel??q.minLevel}…`:'Caçada automática · acompanhando os objetivos.');
      }
    };
    window.addEventListener('prisonidle:tutorial-auto-start',onAutoStart);
    window.addEventListener('prisonidle:tutorial-auto-stop',onAutoStop);
    window.addEventListener('prisonidle:auto-hunt-toggle',onWorldAutoHuntToggle);
    window.addEventListener('prisonidle:tutorial-award',onAutoAward);
    window.addEventListener('prisonidle:world-action',onAutoManual);
    window.addEventListener('keydown',onAutoEscape,true);
    const onTutorialHunt = (event:Event) => {
      const detail=(event as CustomEvent<{stage:string;targets:string[]}>).detail;
      if(!detail||!session||!playerEntity||!playerVitalsRef.current.alive)return;
      if(session.currentStage?.slug!==detail.stage){setLastAction('Vá ao campo indicado antes de iniciar a caça automática.');return;}
      const origin=session.currentPlayer?.object.position;if(!origin)return;
      const target=session.snapshot.monsters.filter(m=>m.alive&&!m.loading&&!m.friendly&&m.fieldSpawn&&detail.targets.some(t=>m.fieldSpawn!.monsterId.toLowerCase().endsWith(t)))
        .sort((a,b)=>Math.hypot(a.position.x-origin.x,a.position.z-origin.z)-Math.hypot(b.position.x-origin.x,b.position.z-origin.z))[0];
      if(!target){setLastAction('Nenhum alvo da missão está disponível por perto.');return;}
      endHoldMove();pendingNpc=null;groundRoute=null;session.selectTarget(target.id);autoAttack=true;pendingAttack=true;
      setLastAction('Indo até o alvo da missão. Pressione Esc para cancelar.');
    };
    const onBlur = () => clearKeys();
    const onVisibilityChange = () => {if (document.hidden) clearKeys();};
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('prisonidle:npc-interact', onNpcRequest);
    window.addEventListener('prisonidle:npc-teleport',onNpcTeleportRequest);
    window.addEventListener('padavium:map-walk', onMapWalk);
    window.addEventListener('prisonidle:tutorial-hunt',onTutorialHunt);
    window.addEventListener('blur', onBlur);
    document.addEventListener('visibilitychange', onVisibilityChange);
    rendererCanvas.addEventListener('pointerdown', onPointerDown);
    rendererCanvas.addEventListener('contextmenu',onContextMenu);
    rendererCanvas.addEventListener('dblclick',onDoubleClick);
    rendererCanvas.addEventListener('pointermove', onPointerMove);
    rendererCanvas.addEventListener('pointerup', onPointerUp);
    rendererCanvas.addEventListener('pointermove', onHoldPointerMove);
    rendererCanvas.addEventListener('pointercancel', onPointerCancel);
    rendererCanvas.addEventListener('wheel', onWheel, {passive: false});

    const syncGroundItemVisual = () => {
      const ground = groundItemRef.current;
      const nextId = isV02 ? ground?.item.instanceId ?? null : null;
      if (nextId === loadedGroundItemId) return;
      loadedGroundItemId = nextId;
      groundVisualAbort?.abort();groundVisualAbort = null;
      groundWorldObject?.dispose();groundWorldObject = null;
      if (groundItemMarker) groundItemMarker.visible = false;
      if (!ground) return;
      const hasExactWorldVisual = V02_GROUND_ITEM_VISUAL_CODES.includes(ground.item.definitionCode as (typeof V02_GROUND_ITEM_VISUAL_CODES)[number]);
      if (!hasExactWorldVisual) {
        if (groundItemMarker) groundItemMarker.visible = true;
        setLastAction(`PWEB_UNKNOWN · ground visual indisponível para ${ground.item.definitionCode}; item local permanece interativo.`);
        return;
      }
      const controller = new AbortController();groundVisualAbort = controller;
      void createV02GroundItemSceneObject({instanceId: ground.item.instanceId, definitionCode: ground.item.definitionCode, position: ground.position}, controller.signal).then(visual => {
        if (!visual) return;
        if (disposed || controller.signal.aborted || loadedGroundItemId !== nextId) {visual.dispose();return;}
        groundWorldObject = visual;
        scene.add(visual.object);
      }).catch(cause => {
        if (disposed || controller.signal.aborted || loadedGroundItemId !== nextId) return;
        if (groundItemMarker) {groundItemMarker.position.set(ground.position.x, ground.position.y + 1.5, ground.position.z);groundItemMarker.visible = true;}
        setLastAction(`PWEB_PARTIAL · visual ground asset ${ground.item.definitionCode} indisponível; item permanece interativo: ${cause instanceof Error ? cause.message : String(cause)}.`);
      });
    };

    const draw = (timestamp: number) => {
      if (disposed) return;
      raf = requestAnimationFrame(draw);
      const dt = lastFrameAt === 0 ? 0 : Math.min(0.1, Math.max(0, (timestamp - lastFrameAt) / 1000));
      lastFrameAt = timestamp;
      const now = performance.now();
      if(isV02){
        if(pwebWorldClock){
          const minuteOfDay=advancePWebWorldMinute(pwebWorldClock.minuteOfDay,Math.max(0,now-pwebWorldClock.capturedAt));
          pwebCurrentMinuteOfDay=minuteOfDay;
          rendererCanvas.dataset.worldMinuteOfDay=String(minuteOfDay);
          if(now-lastPwebWorldMinutePushAt>=1000){lastPwebWorldMinutePushAt=now;void session?.setPWebWorldMinuteOfDay(minuteOfDay).catch(()=>{});}
        }
        if(now-lastPwebWorldClockSyncAt>=60_000){void syncPWebWorldClock().catch(cause=>{if(!disposed)setLastAction(`PWEB_PARTIAL · sincronização do relógio falhou: ${cause instanceof Error?cause.message:String(cause)}`);});}
      }
      groundWorldObject?.update?.(timestamp);
      session?.currentPlayer?.setMotionContext?.({map:session.currentStage&&['ricarten','pilai'].includes(session.currentStage.slug)?1:2,itemCode:weaponVisualSyncRef.current.weaponCode??'none'});
      const stage = session?.currentStage;
      const player = session?.currentPlayer;
      if (session && session.snapshot.state === 'READY' && stage && player && playerEntity && !worldTravelInFlight) {
        // segurando o botão no chão: o destino acompanha o cursor (a câmera anda junto, então o ponto sob ele muda)
        if (isV02 && holdMove.active && playerVitalsRef.current.alive && now - holdMove.lastAt >= HOLD_MOVE_INTERVAL_MS) {
          holdMove.lastAt = now;
          const point = groundPointAt(holdMove.clientX, holdMove.clientY);
          if (point) retargetDestination(point.x, point.z);
        }
        let activePlayerEntity: PlayerEntity = playerEntity;
        const sessionController = session.playerEntity;
        if (sessionController && sessionController !== activePlayerEntity) {
          activePlayerEntity = sessionController;
          movementAccumulator = 0;
        }
        const playerDead = isV02 && !playerVitalsRef.current.alive;
        if (playerDead) {
          groundRoute=null;clearKeys();
          if (activePlayerEntity.movementState === 'MOVING') {
            activePlayerEntity = stopPlayerMovement(activePlayerEntity, 'INPUT_RELEASED') ?? activePlayerEntity;
            playerEntity = activePlayerEntity;
            session.setPlayerController(activePlayerEntity);
          }
        }
        const input = cameraRelativeInputDirection(playerDead ? {w: false, a: false, s: false, d: false, shift: false, attack: false} : keys, camera!.getWorldDirection(new THREE.Vector3()), new THREE.Vector3(1, 0, 0).applyQuaternion(camera!.quaternion));
        const heading = input.heading;
        // sem stamina não corre (character.cpp:4142: Stamina[0]==0 força andar)
        const noStamina = isV02 && playerVitalsRef.current.sp <= 0;
        const moveMode = isV02 ? originalMovementMode(running, playerVitalsRef.current.sp) : keys.shift ? 'WALK' : 'RUN';
        if (noStamina && activePlayerEntity.movementState === 'MOVING' && activePlayerEntity.movementMode === 'RUN') {
          activePlayerEntity = {...activePlayerEntity, movementMode: 'WALK', animationState: 'WALK'};
        }
        const directional = !playerDead && Boolean(keys.w || keys.a || keys.s || keys.d) && heading !== null;
        if (directional) {
          if (activePlayerEntity.destinationSourceFixed || activePlayerEntity.movementState !== 'MOVING' || activePlayerEntity.facing !== heading || activePlayerEntity.movementMode !== moveMode) {
            activePlayerEntity = beginPlayerDirectionalMovement(activePlayerEntity, heading, moveMode) ?? activePlayerEntity;
            movementAccumulator = 0;
          }
        } else if (!playerDead && !activePlayerEntity.destinationSourceFixed && activePlayerEntity.movementState === 'MOVING') {
          activePlayerEntity = stopPlayerMovement(activePlayerEntity, 'INPUT_RELEASED') ?? activePlayerEntity;
          movementAccumulator = 0;
        }
        if (activePlayerEntity.movementState === 'MOVING') {
          movementAccumulator += dt * SOURCE_TICKS_PER_SECOND;
          const ticks = Math.trunc(movementAccumulator);
          movementAccumulator -= ticks;
          if (ticks > 0) {
            const getGroundFixed = (x: number, z: number, currentPoint: {x: number; y: number; z: number}) => {
              const height = groundHeight(x / SOURCE_FIXED_ONE, z / SOURCE_FIXED_ONE,currentPoint.y/SOURCE_FIXED_ONE+9.999);
              // CheckNextMove do source aceita subida estritamente menor que 10 unidades.
              if (height !== null && Number.isFinite(height) && height * SOURCE_FIXED_ONE - currentPoint.y < 10 * SOURCE_FIXED_ONE) return Math.trunc(height * SOURCE_FIXED_ONE);
              if (!fallbackReported) {fallbackReported = true;setGroundFallback(true);}
              // Ausência de chão bloqueia o passo; nunca inventa uma ponte no último Y.
              return NaN;
            };
            if (directional && heading !== null) activePlayerEntity = updatePlayerEntityDirectionalMovement(activePlayerEntity, heading, ticks, getGroundFixed);
            else activePlayerEntity = updatePlayerEntityMovement(activePlayerEntity, ticks, getGroundFixed);
          }
        }
        if (activePlayerEntity.movementState === 'MOVING') {
          const here = activePlayerEntity.sourceFixedPosition;
          if (stuckAnchor && Math.hypot(here.x - stuckAnchor.x, here.z - stuckAnchor.z) < 8 * SOURCE_FIXED_ONE) stuckMs += dt * 1000;
          else {stuckAnchor = {x: here.x, z: here.z};stuckMs = 0;}
          if (stuckMs > 500) {
            activePlayerEntity = stopPlayerMovement(activePlayerEntity, 'BLOCKED') ?? activePlayerEntity;
            stuckAnchor = null;stuckMs = 0;
          }
        } else {stuckAnchor = null;stuckMs = 0;}
        playerEntity = activePlayerEntity;
        rendererCanvas.dataset.movementMode = activePlayerEntity.movementMode;
        rendererCanvas.dataset.movementState = activePlayerEntity.movementState;
        session.setPlayerController(activePlayerEntity);
        if (isV02) {
          const regenParams = regenParamsRef.current;
          if (regenParams) {
            const motion = playerDead ? 'DEAD' : activePlayerEntity.movementState === 'MOVING' ? (activePlayerEntity.movementMode === 'RUN' ? 'RUN' : 'WALK') : 'STAND';
            const step = stepRegen(regenStateRef.current, {...regenParams,motion,lifeRegenItems:playerStatsRef.current?.skillModifiers?.hpRegen??0,manaRegenItems:playerStatsRef.current?.skillModifiers?.mpRegen??0}, dt);
            regenStateRef.current = step.state;
            const vitals = playerVitalsRef.current;
            if (vitals.alive && (step.gains.hp || step.gains.mp || step.gains.sp)) {
              const clamp = (value: number, max: number) => Math.max(0, Math.min(max, value));
              const nextVitals = {...vitals, hp: clamp(vitals.hp + step.gains.hp, vitals.maxHp), mp: clamp(vitals.mp + step.gains.mp, vitals.maxMp), sp: clamp(vitals.sp + step.gains.sp, vitals.maxSp)};
              if (nextVitals.hp !== vitals.hp || nextVitals.mp !== vitals.mp || nextVitals.sp !== vitals.sp) handleV02VitalsChange(Object.freeze(nextVitals));
            }
          }
        }
        if (isV02 && !playerDead) {
          const locomotion = activePlayerEntity.movementState === 'MOVING'
            ? activePlayerEntity.movementMode === 'RUN' ? 'RUN' : 'WALK'
            : 'IDLE';
          const forcedState = testLocomotionStateRef.current;
          player.setLocomotionState(forcedState === 'STAND' ? 'IDLE' : forcedState ?? locomotion);
        } else if (!isV02) player.setLocomotionState(activePlayerEntity.movementState === 'MOVING' ? 'WALK' : 'IDLE');
        classSkillTickRef.current(now,dt);
        const world = sourceFixedToWorld(activePlayerEntity.sourceFixedPosition);
        rendererCanvas.dataset.playerPosition = `${world.x},${world.y},${world.z}`;
        player.setPosition(world.x, world.y, world.z);
        if (isV02 && !playerDead) {
          const gate=nearestFieldGate(stage.slug,world);
          const gateDistance = gate?Math.hypot(world.x-gate.x,world.z-gate.z):Infinity;
          if (gateDistance < 1600 && now >= neighbourRetryAt && session.adjacentStage?.slug!==gate?.next) {
            void session.prepareNeighbour(world).catch(() => {neighbourRetryAt = performance.now() + 3000;});
          }
          const crossing = firstMapCrossing(stage.slug, world, activePlayerEntity.facing, activePlayerEntity.movementState === 'MOVING', session.adjacentStage?.slug===gate?.next?session.adjacentStage?.getGroundHeight(world.x,world.z):null);
          if (crossing) void worldTravelRef.current(crossing.stage, crossing.entry);
        }
        player.setRotationY(sourceHeadingToPlayableCharacterRenderYaw(activePlayerEntity.facing, player.packageCode));
        if (isV02) {
          cameraAccumulator += dt * SOURCE_TICKS_PER_SECOND;
          const cameraTicks = Math.trunc(cameraAccumulator);
          cameraAccumulator -= cameraTicks;
          originalCamera = stepPWebCamera(originalCamera, cameraKeys, cameraTicks, {moving: activePlayerEntity.movementState === 'MOVING', heading: activePlayerEntity.facing});
          configureCameraAtPlayer(session.snapshot);
        } else if (followPosition) {
          const delta = new THREE.Vector3(world.x - followPosition.x, world.y - followPosition.y, world.z - followPosition.z);
          if (delta.lengthSq() > 0) {controls!.target.add(delta);camera!.position.add(delta);followPosition.set(world.x, world.y, world.z);}
        }
        tickTutorialAuto(now);tickWorldAutoHunt(now);
        if (autoAttack && (playerDead || !session.snapshot.selectedTarget)) autoAttack = false;
        if (pendingAttack && (playerDead || !session.snapshot.selectedTarget)) pendingAttack = false;
        if (pendingNpc) {
          if (playerDead || stage.slug !== pendingNpc.stage) pendingNpc = null;
          else if (Math.hypot(world.x - pendingNpc.x, world.z - pendingNpc.z) < 50) {
            const npcId = pendingNpc.id;pendingNpc = null;
            playerEntity = stopPlayerMovement(activePlayerEntity);session.setPlayerController(playerEntity!);
            npcModels?.talkTo(npcId,world);
            onNpcClickRef.current?.(npcId,stage.slug);
            const c=characterRef.current,q=c&&currentPwebTutorial(c.pwebTutorial,c.level),plan=q&&tutorialObjectivePlan(c.pwebTutorial,c.tribe,c.level,c);
            if(tutorialAuto&&plan?.kind==='npc'&&plan.npcId===npcId)stopTutorialAuto('NPC alcançado. Siga a orientação no guia.');
          } else if (activePlayerEntity.movementState !== 'MOVING') {
            if(activePlayerEntity.lastMoveResult==='ARRIVED'&&pendingNpc.waypoint+1<pendingNpc.waypoints.length){
              const next=pendingNpc.waypoints[++pendingNpc.waypoint];setDestination(next.x,next.z);
            }else if(pendingNpc.replans<1){
              const route=findNpcGroundRoute({start:world,target:pendingNpc,getGroundHeight:stage.getGroundHeight,mode:moveMode});
              pendingNpc.replans++;
              if(route.status==='FOUND'&&route.waypoints.length){pendingNpc.waypoints=route.waypoints;pendingNpc.waypoint=0;setDestination(route.waypoints[0].x,route.waypoints[0].z);}
              else{pendingNpc=null;setLastAction('Caminho até o NPC bloqueado.');}
            }else{pendingNpc=null;setLastAction('Caminho até o NPC bloqueado.');}
          }
        }
        if(groundRoute&&activePlayerEntity.movementState!=='MOVING'){
          if(activePlayerEntity.lastMoveResult==='ARRIVED'&&groundRoute.index+1<groundRoute.waypoints.length){
            const next=groundRoute.waypoints[++groundRoute.index];setDestination(next.x,next.z);
          }else{groundRoute=null;}
        }
        if (keys.attack || autoAttack || pendingAttack) {
          const result = tryAttack(now);
          if (result?.status === 'ATTACK_STARTED') pendingAttack = false;
        }
        session.update(dt, now);
        rendererCanvas.dataset.playerAnimationState=player.animationState??'';
        rendererCanvas.dataset.playerPackage=player.packageCode;
        rendererCanvas.dataset.playerSkeleton=player.skeleton;
        rendererCanvas.dataset.playerJob=String(player.publicJobCode??'');
        rendererCanvas.dataset.playerHead=player.visualHeadPackage??'';
        rendererCanvas.dataset.equipmentVisuals=player.object.children.map(child=>child.name).filter(name=>name.startsWith('pweb-equipped-')||name.startsWith('pweb-armored-body-')).join(',');
        rendererCanvas.dataset.playerAnimationClip=player.activeClipId;
        advanceV02LocalMonsterAi(now);
        if (isV02 && partyMembers.length<2 && !playerVitalsRef.current.alive && playerDeathAtRef.current !== null
          && now - playerDeathAtRef.current >= V02_LOCAL_GAMEPLAY_CONFIG.respawn.playerDelayMs) respawnV02LocalPlayer();
        if (now - lastUiAt > 120) {lastUiAt = now;setSnapshot(session.snapshot);}
      }

      if (moveMarker?.visible) {
        const progress = (now - moveMarkerStartedAt) / 950;
        if (progress >= 1) moveMarker.visible = false;
        else {
          moveMarker.material.opacity = 0.88 * (1 - progress);
          moveMarker.scale.setScalar(0.75 + progress * 0.55);
        }
      }

      if (groundItemMarker) {
        const ground = groundItemRef.current;
        syncGroundItemVisual();
        if (ground && groundItemMarker.visible) groundItemMarker.position.set(ground.position.x, ground.position.y + 1.5, ground.position.z);
      }

      npcModels?.update(dt);
      rendererCanvas.dataset.fieldPopulation=JSON.stringify(session?.fieldPopulationSnapshot??null);
      if (npcModels) {
        const npcState=npcModels.snapshot;
        rendererCanvas.dataset.npcModelsLoaded=String(npcState.loaded);
        rendererCanvas.dataset.npcModelsPending=String(npcState.pending);
        rendererCanvas.dataset.npcModelErrors=JSON.stringify(npcState.errors);
      }
      if (!isV02) controls!.update();
      const seconds = timestamp / 1000;
      const wind = pwebStageWindClock(seconds);
      for (const child of stage?.object.children ?? []) if (child instanceof THREE.Mesh) {
        const materials = Array.isArray(child.material) ? child.material : [child.material];
        for (const material of materials) if (material instanceof THREE.ShaderMaterial && material.uniforms.stageTime) {
          material.uniforms.stageTime.value = seconds;
          if (material.uniforms.windCos) material.uniforms.windCos.value = wind.windCos;
          if (material.uniforms.waterCycle) material.uniforms.waterCycle.value = wind.waterCycle;
        }
      }
      const environmentStage=isV02&&stage&&PWEB_PLAYABLE_DAY_NIGHT_STAGE_IDS.includes(stage.id as (typeof PWEB_PLAYABLE_DAY_NIGHT_STAGE_IDS)[number])?stage:null;
      if((environmentStage?.object??null)!==pwebLiveStageObject){
        pwebLiveStageEnvironment?.dispose();pwebLiveStageEnvironment=null;pwebLiveStageObject=environmentStage?.object??null;
        if(environmentStage){
          try{pwebLiveStageEnvironment=createPWebLiveStageEnvironment(environmentStage.object,environmentStage.id);}
          catch(cause){rendererCanvas.dataset.worldEnvironment='unavailable';setLastAction(`PWEB_PARTIAL · ambiente dia/noite indisponível: ${cause instanceof Error?cause.message:String(cause)}`);}
        }
      }
      let liveEnvironmentReady=false;
      if(pwebLiveStageEnvironment&&player&&camera){
        try{
          const result=pwebLiveStageEnvironment.update({camera,minuteOfDay:pwebCurrentMinuteOfDay,elapsedSeconds:seconds,localPlayer:{feetPosition:[player.object.position.x,player.object.position.y,player.object.position.z]}});
          rendererCanvas.dataset.worldEnvironment='pweb-field-clock';rendererCanvas.dataset.worldEnvironmentDarkLevel=String(result.environment.darkLevel);rendererCanvas.dataset.worldEnvironmentLampIntensity=String(result.environment.lampIntensity);rendererCanvas.dataset.worldEnvironmentNightGroups=String(result.nightFrame?.activeGroups??0);
          liveEnvironmentReady=true;
        }catch(cause){rendererCanvas.dataset.worldEnvironment='update-error';if(!fallbackReported){fallbackReported=true;setLastAction(`PWEB_PARTIAL · atualização do ambiente falhou: ${cause instanceof Error?cause.message:String(cause)}`);}}
      }
      let liveEnvironmentComposited=false;
      let liveEnvironmentRenderFailed=false;
      const renderLiveEnvironment=()=>{
        if(!liveEnvironmentReady||!pwebLiveStageEnvironment||liveEnvironmentRenderFailed)return false;
        try{pwebLiveStageEnvironment.render(renderer!,camera!,scene.fog);return true;}
        catch(cause){liveEnvironmentRenderFailed=true;rendererCanvas.dataset.worldEnvironment='render-error';if(!fallbackReported){fallbackReported=true;setLastAction(`PWEB_PARTIAL · render de iluminação falhou: ${cause instanceof Error?cause.message:String(cause)}`);}return false;}
      };
      if (isV02) {
        const currentStageObject = session?.currentStage?.object ?? null;
        if (currentStageObject !== anisotropyStageObject) {
          anisotropyController?.restore();
          anisotropyController = currentStageObject
            ? new PWebStageAnisotropyController(renderer!, collectPWebStageGroundTextures(currentStageObject))
            : null;
          anisotropyStageObject = currentStageObject;
        }
        if (visualModeRef.current === 'enhanced') {
          const profile = enhancedProfileRef.current;
          anisotropyController?.apply(profile.anisotropy);
          if (needsPWebStageEnhancedPass(profile)) {
            enhancedCompositor ??= new PWebStageEnhancedCompositor();
            const previousAutoReset = renderer!.info.autoReset;
            renderer!.info.autoReset = false;
            renderer!.info.reset();
            try {
              enhancedCompositor.render(renderer!, scene, camera!, liveEnvironmentReady?()=>{liveEnvironmentComposited=renderLiveEnvironment();}:undefined, profile);
            } catch (cause) {
              enhancedCompositor.dispose();
              enhancedCompositor = null;
              renderer!.setRenderTarget(null);
              renderer!.domElement.dataset.visualModeEvidence = 'V02_LOCAL_ENHANCED_FALLBACK_TO_PWEB_RENDER';
              if (!fallbackReported) {
                fallbackReported = true;
                setLastAction(`Enhanced compositor indisponível; render PWeb direto mantido: ${cause instanceof Error ? cause.message : String(cause)}`);
              }
              renderer!.render(scene, camera!);
            } finally {
              renderer!.info.autoReset = previousAutoReset;
            }
          } else {
            enhancedCompositor?.dispose();
            enhancedCompositor = null;
            renderer!.render(scene, camera!);
          }
        } else {
          anisotropyController?.apply('OFF');
          enhancedCompositor?.dispose();
          enhancedCompositor = null;
          renderer!.render(scene, camera!);
        }
      } else renderer!.render(scene, camera!);
      if(liveEnvironmentReady&&!liveEnvironmentComposited)renderLiveEnvironment();
      if(isV02&&session?.snapshot.state==='READY'){
        const snap=session.snapshot,views:ActorView[]=partyVisuals.update(partyMembers,snap.stage?.slug??'',characterRef.current?.id??'',dt);
        if(now-lastPartyPresence>500&&session.currentPlayer){lastPartyPresence=now;window.dispatchEvent(new CustomEvent('prisonidle:party-presence',{detail:{stage:snap.stage?.slug,position:{x:session.currentPlayer.object.position.x,y:session.currentPlayer.object.position.y,z:session.currentPlayer.object.position.z},vitals:playerVitalsRef.current}}));}
        for(const proxy of session.getNpcObjects()){
          const object=npcModels?.getObject(String(proxy.userData.npcId));if(!object)continue;
          const npcId=String(proxy.userData.npcId),c=characterRef.current;
          const plan=c?tutorialObjectivePlan(c.pwebTutorial,c.tribe,c.level,c):null;
          views.push({id:npcId,name:npcDisplayName(npcId,String(proxy.userData.npcName)),questMarker:plan?.kind==='npc'&&plan.npcId===npcId?'?':undefined,kind:'npc',object,position:object.position,height:44});
        }
        for(const monster of snap.monsters){
          if(!monster.alive)continue;const object=session.getTargetSlot(monster.id)?.handle?.object;if(!object)continue;
          const character=characterRef.current,hunt=character?tutorialHuntTargets(character.pwebTutorial,character.tribe,character.level):null;
          const marker=hunt&&session?.currentStage?.slug===hunt.stage&&monster.fieldSpawn&&hunt.targets.some((target:string)=>monster.fieldSpawn!.monsterId.toLowerCase().endsWith(target))?true:false;
          views.push({id:monster.id,kind:'monster',questMarker:marker?'target':undefined,name:(monsterNameFromSpawn(monster.fieldSpawn)??monsterNameFromPackage(monster.relation.slug,monster.relation.package)),level:monster.fieldSpawn?.level,hp:monster.hp,maxHp:monster.maxHp,object,position:object.position,height:Number(object.userData.actorHeight??44)});
        }
        views.push(...companionVisuals.views(companions.actors.values()));
        const self=session.currentPlayer;
        if(self)views.push({id:'self-player',kind:'player',name:characterRef.current?.name??'Você',level:characterRef.current?.level,hp:playerVitalsRef.current.hp,maxHp:playerVitalsRef.current.maxHp,object:self.object,position:self.object.position,height:44});
        const selection=selectedActorRef.current,view=selection&&views.find(view=>view.id===selection.id&&view.kind===selection.kind);
        camera!.updateMatrixWorld();
        const portraitBounds=portraitRef.current?.parentElement?.getBoundingClientRect(),canvasBounds=rendererCanvas.getBoundingClientRect();
        if(self)nameplates?.update(views,camera!,rendererCanvas.clientWidth,rendererCanvas.clientHeight,self.object.position,selection?.id,portraitBounds?{left:portraitBounds.left-canvasBounds.left,right:portraitBounds.right-canvasBounds.left,top:portraitBounds.top-canvasBounds.top,bottom:portraitBounds.bottom-canvasBounds.top}:undefined);
        if(view&&portraitRef.current){portraitRenderer?.render(renderer!,view,portraitRef.current);rendererCanvas.dataset.portraitActor=view.id;rendererCanvas.dataset.portraitKind=view.kind;
          if(view.hp!==selection?.hp||view.maxHp!==selection?.maxHp||view.level!==selection?.level)selectActor({id:view.id,kind:view.kind,name:view.name,level:view.level,hp:view.hp,maxHp:view.maxHp});
        }else{rendererCanvas.dataset.portraitActor='';rendererCanvas.dataset.portraitKind='';}
      }
      if (isV02) {
        const fieldStage = session?.currentStage ?? null;
        if (fieldStage && fieldStage.object !== fieldMapStageObject && rendererCanvas.dataset.worldState === 'READY') {
          // espera as texturas subirem para a GPU antes da foto de cima
          if (!fieldMapPendingSince) fieldMapPendingSince = timestamp;
          else if (timestamp - fieldMapPendingSince > 900) {
            fieldMapStageObject = fieldStage.object;
            fieldMapPendingSince = 0;
            try {captureFieldMap(renderer!, scene, fieldStage);} catch {/* sem mapa: o minimapa mostra só os pontos */}
          }
        }
        if (performanceWindowStart === 0) performanceWindowStart = timestamp;
        performanceWindowFrames++;
        if (timestamp - lastPerformanceUiAt >= 500) {
          const elapsed = Math.max(1, timestamp - performanceWindowStart);
          setPerformanceSnapshot({
            fps: Math.round(performanceWindowFrames * 1000 / elapsed),
            frameMs: Math.round(elapsed / performanceWindowFrames * 10) / 10,
            drawCalls: renderer!.info.render.calls,
            triangles: renderer!.info.render.triangles,
            geometries: renderer!.info.memory.geometries,
            textures: renderer!.info.memory.textures,
          });
          performanceWindowStart = timestamp;
          performanceWindowFrames = 0;
          lastPerformanceUiAt = timestamp;
        }
      }
    };
    raf = requestAnimationFrame(draw);

    return () => {
      disposed = true;
      abortController.abort();
      cancelAnimationFrame(raf);
      resizeObserver.disconnect();
      window.removeEventListener('resize', resize);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('prisonidle:npc-interact', onNpcRequest);
      window.removeEventListener('prisonidle:npc-teleport',onNpcTeleportRequest);
      stopTutorialAuto('Sessão encerrada.');
      window.removeEventListener('prisonidle:tutorial-auto-start',onAutoStart);
      window.removeEventListener('prisonidle:tutorial-auto-stop',onAutoStop);
      window.removeEventListener('prisonidle:auto-hunt-toggle',onWorldAutoHuntToggle);autoHuntController.deactivate('SESSION_CLOSED');
      window.removeEventListener('prisonidle:tutorial-award',onAutoAward);
      window.removeEventListener('prisonidle:world-action',onAutoManual);
      window.removeEventListener('keydown',onAutoEscape,true);
      window.removeEventListener('prisonidle:tutorial-hunt',onTutorialHunt);
      window.removeEventListener('padavium:map-walk', onMapWalk);
      window.removeEventListener('blur', onBlur);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      rendererCanvas.removeEventListener('pointerdown', onPointerDown);
      rendererCanvas.removeEventListener('contextmenu',onContextMenu);
      rendererCanvas.removeEventListener('dblclick',onDoubleClick);
      rendererCanvas.removeEventListener('pointermove', onPointerMove);
      rendererCanvas.removeEventListener('pointerup', onPointerUp);
      rendererCanvas.removeEventListener('pointermove', onHoldPointerMove);
      rendererCanvas.removeEventListener('pointercancel', onPointerCancel);
      rendererCanvas.removeEventListener('wheel', onWheel);
      unsubscribe();
      pwebLiveStageEnvironment?.dispose();pwebLiveStageEnvironment=null;pwebLiveStageObject=null;
      npcModels?.dispose();
      nameplates?.dispose();nameHost.remove();
      anisotropyController?.restore();
      enhancedCompositor?.dispose();
      session?.dispose();
      monsterAttackAtRef.current.clear();
      monsterDamageUntilRef.current.clear();
      monsterAiStateRef.current = {};
      sessionRef.current = null;
      attackRef.current = () => null;
      recenterRef.current = () => {};
      window.removeEventListener('prisonidle:skill-qa-defeat',defeatSkillQA);window.removeEventListener('prisonidle:skill-qa-prepare',prepareSkillQA);skillVisuals.dispose();partyVisuals.dispose();window.removeEventListener('prisonidle:party-state',partyState);window.removeEventListener('prisonidle:party-select',partySelect);window.removeEventListener('prisonidle:party-cast-result',partyCastResult);for(const cast of partyCasts.values()){clearTimeout(cast.timer);cast.resolve({ok:false,error:'Sessão encerrada.'});}partyCasts.clear();companions.clear();companionVisuals.dispose();window.removeEventListener('prisonidle:cast-skill',castFromSheet);window.removeEventListener('prisonidle:summon-crystal',summonCrystal);classSkillCastRef.current=()=>{};classSkillTickRef.current=()=>{};for(const fx of skillBursts){fx.mesh.removeFromParent();fx.mesh.geometry.dispose();(fx.mesh.material as THREE.Material).dispose();}skillBursts.length=0;
      worldTravelRef.current = async () => false;
      controls?.dispose();
      if (targetRing) {scene.remove(targetRing);targetRing.geometry.dispose();targetRing.material.dispose();}
      if (groundItemMarker) {scene.remove(groundItemMarker);groundItemMarker.geometry.dispose();groundItemMarker.material.dispose();}
      groundVisualAbort?.abort();groundVisualAbort = null;groundWorldObject?.dispose();groundWorldObject = null;
      if (moveMarker) {scene.remove(moveMarker);moveMarker.geometry.dispose();moveMarker.material.dispose();}
      renderer?.dispose();
      rendererRef.current = null;
      host.replaceChildren();
    };
  }, [isV02]);

  const updateConfigUrl = (next: NonNullable<PlayableSessionSnapshot['config']>) => {
    const params = new URLSearchParams(window.location.search);
    if (isV02 && (next.fieldSpawns !== undefined || next.pwebPopulation !== undefined)) {
      for (const key of [...params.keys()]) if (/^monster\d+$/.test(key) || key === 'count' || key === 'fixtures') params.delete(key);
      params.set('stage', next.stage);params.set('player', next.player);
      if(next.pwebPopulation)params.set('population','pweb');
    }
    const query = isV02 && (next.fieldSpawns !== undefined || next.pwebPopulation !== undefined) ? params.toString() : serializePlayableSessionConfig(next);
    window.history.replaceState(null, '', `${window.location.pathname}?${query}`);
    setUrlRevision(value => value + 1);
  };
  const runSelection = async (action: () => Promise<PlayableSessionSnapshot>) => {
    try {
      const next = await action();
      if (next.config) updateConfigUrl(next.config);
      const session = sessionRef.current;
      if (session) {
        setSnapshot(session.snapshot);
        recenterRef.current();
        viewportRef.current?.querySelector('canvas')?.focus({preventScroll: true});
      }
    } catch (cause) {setError(cause instanceof Error ? cause.message : String(cause));}
  };
  const onStageChange = (slug: string) => {
    if (isV02 && !isV02InitialStageAllowed(slug, skillQA)) {
      setLastAction(`V02_LOCAL_PORTAL_BLOCKED · ${slug} não está na lista local de portais seguros.`);
      return;
    }
    window.dispatchEvent(new Event('prisonidle:world-action'));
    monsterAttackAtRef.current.clear();
    monsterDamageUntilRef.current.clear();
    monsterAiStateRef.current = {};
    setMonsterAiStates({});
    void runSelection(async () => {
      if (isV02) {
        const populationMode=new URLSearchParams(window.location.search).get('population');
        const population = await loadWorldPopulation(slug,{originalRules:populationMode==='original',pwebZones:populationMode==='pweb'});
        const next=await sessionRef.current!.load({...population, player: sessionRef.current!.snapshot.player?.package ?? V01_GOLDEN_SESSION_CONFIG.player});
        if(next.stage?.slug)onWorldStageEnteredRef.current?.(next.stage.slug);
        return next;
      }
      return sessionRef.current!.changeStage(slug);
    });
  };
  const onPlayerChange = (packageCode: string) => void runSelection(() => sessionRef.current!.changePlayer(packageCode));
  const onMonsterChange = (slotId: string, value: string) => {
    const relation = monstersByValue.get(value);
    if (relation) void runSelection(() => sessionRef.current!.changeMonster(slotId, relation));
  };
  const onMonsterCountChange = (count: number) => void runSelection(() => sessionRef.current!.setMonsterCount(count));
  const resetGolden = () => void runSelection(async () => {
    const session = sessionRef.current!;
    const result = await session.load(V01_GOLDEN_SESSION_CONFIG);
    setLastAction('Golden Path V0.1 restaurado: Ricarten · b001 · 3 relações Monster congeladas.');
    return result;
  });
  const selectFromHud = (id: string) => {sessionRef.current?.selectTarget(id);setSnapshot(sessionRef.current?.snapshot ?? null);};
  const requestAttack = () => attackRef.current();
  const requestTestLocomotion = (state: 'STAND' | 'WALK' | 'RUN') => {
    if (!isV02 || !playerVitalsRef.current.alive) return;
    testLocomotionStateRef.current = state;
    setTestLocomotionState(state);
  };
  const requestMonsterResponse = () => {
    if (!isV02 || !playerVitalsRef.current.alive) return;
    const response = sessionRef.current?.requestSelectedMonsterAction('attack');
    if (response?.transitionApplied && response.clip) {
      applyV02LocalDamage();
      setLastAction(`V02_GAMEPLAY_INFRA · Monster action ${response.clip} aceito por STRICT_PWEB · dano local aplicado separadamente, sem frame de impacto alegado.`);
    } else {
      setLastAction(`PWEB_UNKNOWN · ação attack do Monster não aplicada${response?.reason ? ` · ${response.reason}` : ''}. Nenhum dano local recebido.`);
    }
  };
  const requestTechnicalClip = (clipId: string) => {
    const session = sessionRef.current;
    if (!isV02 || !session) return;
    void session.requestPlayerTechnicalClip(clipId).then(resolution => {
      if (resolution) setLastAction(`${resolution.evidence} · ${resolution.clip ?? clipId} · ${resolution.reason}`);
      else setLastAction('Technical clip indisponível neste perfil de runtime.');
      setSnapshot(session.snapshot);
    }).catch(error => setLastAction(`Falha ao carregar technical clip ${clipId}: ${error instanceof Error ? error.message : String(error)}`));
  };

  const requestSkillPreview = (skillCode: string, rawSkill: string, selectors: PWebCharacterMotionSelectors, expectedClip: string) => {
    const session = sessionRef.current;
    const player = session?.currentPlayer;
    if (!isV02 || !session || !player || !session.snapshot?.selectedTarget) {
      setSkillActionStatus('PWEB_PARTIAL · preview bloqueado: V02, player e target fixture são necessários.');
      return;
    }
    if (!player.requestPWebSkillAction) {
      setSkillActionStatus('PWEB_UNKNOWN · este Character runtime não expõe o preview de skill local.');
      return;
    }
    setSkillActionStatus(`Loading public clip ${expectedClip} · local visual only…`);
    void player.requestPWebSkillAction(rawSkill, selectors).then(resolution => {
      if (resolution?.evidence === 'PWEB_DIRECT' && resolution.clip === expectedClip) {
        const result = `PWEB_DIRECT · ${skillCode} / ${rawSkill} → ${expectedClip} · local visual clip only; no cast/effect/damage/cooldown.`;
        setSkillActionStatus(result);
        setLastAction(`V02_LOCAL_SKILL_VISUAL · target fixture selected · ${result}`);
      } else {
        const result = `${resolution?.evidence ?? 'PWEB_UNKNOWN'} · ${skillCode}: ${resolution?.reason ?? 'Character skill clip request unavailable.'}`;
        setSkillActionStatus(result);
        setLastAction(result);
      }
      setSnapshot(session.snapshot);
    }).catch(error => {
      const result = `PWEB_PARTIAL · ${skillCode} clip preview failed: ${error instanceof Error ? error.message : String(error)}`;
      setSkillActionStatus(result);
      setLastAction(result);
    });
  };

  const errorText = error ?? (current?.error ? `${current.error.scope}: ${current.error.message}` : null);
  const selectableCharacters = characterPackages;
  const selectableMonsters = monsterPackages;
  const displayedCount = current?.monsters.length ?? V01_GOLDEN_SESSION_CONFIG.monsters.length;
  const skillPreviewContext: PWebSkillPreviewContext = {
    packageCode: current?.player?.package ?? '',
    family: current?.player?.family ?? '',
    skeleton: current?.player?.skeleton.split('/').at(-1) ?? '',
    bones: current?.player?.bones ?? 0,
    mapId: current?.stage?.id ?? null,
    jobCode: sessionRef.current?.currentPlayer?.publicJobCode ?? null,
    weaponCode: v02EquipmentCodes.weaponCode,
    targetSelected: !!target,
  };
  const sidebarContent = <aside className={styles.sidebar}>
    <section className={styles.section}>
      <h2>World configuration</h2>
      <label className={styles.controlLabel} htmlFor="v01-stage">Stage · {selectableStages.length} selectable</label>
      <select id="v01-stage" className={styles.select} value={current?.config?.stage ?? V01_GOLDEN_SESSION_CONFIG.stage} onChange={event => onStageChange(event.target.value)} disabled={!ready}>
        {selectableStages.map(stage => <option key={stage.slug} value={stage.slug}>{mapNamePtBr(stage.slug,stage.displayName)} · ID {stage.id} · {stage.slug} · {stage.visualStatus}</option>)}
      </select>
      <label className={styles.controlLabel} htmlFor="v01-player">DEV model package fixture · {selectableCharacters.length} packages</label>
      <select id="v01-player" className={styles.select} value={current?.config?.player ?? 'b001'} onChange={event => onPlayerChange(event.target.value)} disabled={!ready}>
        {selectableCharacters.map(entry => <option key={entry.id} value={entry.id}>{entry.package} · {entry.family} · {entry.bones} bones · {entry.visualStatus === 'VISUAL_PASS' ? 'visual pass' : 'visual untested'}</option>)}
      </select>
      <label className={styles.controlLabel} htmlFor="v01-monster-count">Monster slots</label>
      <select id="v01-monster-count" className={styles.select} value={displayedCount} onChange={event => onMonsterCountChange(Number(event.target.value))} disabled={!ready}>
        {[1, 3, 5, 10].map(count => <option key={count} value={count}>{count} Monsters</option>)}
      </select>
      <button className={styles.secondaryButton} type="button" onClick={resetGolden} disabled={!ready}>Reset Golden Path</button>
      {current?.state === 'ERROR' && <div className={styles.recovery}>
        <span>Session needs recovery.</span>
        {current.error?.scope === 'stage' && <button className={styles.secondaryButton} type="button" onClick={() => void runSelection(() => sessionRef.current!.recoverStage())}>Recover stage</button>}
        {current.error?.scope === 'player' && <button className={styles.secondaryButton} type="button" onClick={() => void runSelection(() => sessionRef.current!.recoverPlayer())}>Recover player</button>}
      </div>}
      {urlWarnings.map(warning => <p className={styles.warning} key={warning}>{warning}</p>)}
    </section>

    <section className={styles.section}>
      <h2>Target</h2>
      {target ? <div className={styles.targetCard}>
        <p className={styles.targetName}>{target.relation.slug}</p>
        <code className={styles.targetId}>{target.id} · {target.relation.slug}/{target.relation.package}</code>
        {target.visualEvidence && <p className={styles.muted} data-testid="monster-visual-evidence">PWeb visual evidence · {Object.entries(target.visualEvidence).map(([state, evidence]) => `${state}:${evidence.replace('PWEB_', '')}`).join(' · ')}</p>}
        <div className={styles.hpTrack}><div className={styles.hpFill} style={{width: `${Math.max(0, Math.min(100, target.hp / target.maxHp * 100))}%`}}/></div>
        <div className={styles.hpText}><span>HP · V01 test data</span><strong>{target.hp} / {target.maxHp}</strong></div>
      </div> : <p className={styles.muted}>Nenhum Monster selecionado. Clique no modelo ou use Tab.</p>}
      <div className={styles.actions} style={{marginTop: 9}}>
        <button className={styles.actionButton} type="button" onClick={requestAttack} disabled={!target || !ready}>Atacar · Espaço</button>
        <button className={styles.actionButton} type="button" onClick={() => {sessionRef.current?.clearTarget();setSnapshot(sessionRef.current?.snapshot ?? null);setLastAction('Target limpo.');}}>Limpar target · Esc</button>
      </div>
      <p className={styles.muted} aria-live="polite">{lastAction}</p>
    </section>

    <section className={styles.section}>
      <h2>V01_TEST_SPAWN · {current?.monsters.length ?? 3} Monster packages</h2>
      <div className={styles.mobList}>
        {current?.monsters.map((monster, index) => {
          const selected = current.selectedTargetId === monster.id;
          const value = `${monster.relation.slug}/${monster.relation.package}`;
          return <div className={`${styles.mobRow} ${selected ? styles.mobRowSelected : ''}`} key={monster.id}>
            <button type="button" className={`${styles.mobButton} ${selected ? styles.mobButtonSelected : ''} ${!monster.alive ? styles.mobButtonDead : ''}`} onClick={() => monster.alive && selectFromHud(monster.id)} disabled={!monster.alive || !ready} aria-pressed={selected}>
              <span className={styles.mobName}>Slot {index + 1} · {monster.relation.slug}</span>
              <span className={styles.mobMeta}>{monster.alive ? `${monster.hp}/${monster.maxHp} HP · ${monster.relation.slug}/${monster.relation.package}` : monster.respawning ? 'respawning…' : monster.loading ? 'loading…' : monster.error ?? 'V01_TEST_RESPAWN queued'}</span>
            </button>
            <label className={styles.srOnly} htmlFor={`monster-${monster.id}`}>Monster package for slot {index + 1}</label>
            <select id={`monster-${monster.id}`} className={styles.slotSelect} value={value} onChange={event => onMonsterChange(monster.id, event.target.value)} disabled={!ready}>
              {selectableMonsters.map(entry => <option key={`${entry.slug}/${entry.package}`} value={`${entry.slug}/${entry.package}`}>{entry.slug}/{entry.package}</option>)}
            </select>
          </div>;
        })}
      </div>
    </section>

    <section className={styles.section}>
      <h2>Runtime status</h2>
      <div className={styles.flagList}>
        <div className={styles.flag}><span>Scene</span><strong>{ready ? '1 renderer / 1 camera' : current?.state ?? 'loading'}</strong></div>
        <div className={styles.flag}><span>Stage / start</span><strong>{current?.stage ? `${current.stage.slug} · queried` : '—'}</strong></div>
        <div className={styles.flag}><span>Player</span><strong>{currentPlayer ? `${currentPlayer.family}/${currentPlayer.package} · ${currentPlayer.bones} bones` : '—'}</strong></div>
        <div className={styles.flag}><span>Movement / ground</span><strong>{groundFallback ? <span className={styles.fallback}>V01_TEST_FALLBACK used</span> : 'source-fixed 70 Hz / queried'}</strong></div>
        <div className={styles.flag}><span>Target</span><strong>{target?.id ?? 'none'}</strong></div>
        <div className={styles.flag}><span>Monster relations</span><strong>{selectableMonsters.length} runtime-pass</strong></div>
        <div className={styles.flag}><span>Attack visual</span><strong>{isV02 ? 'STRICT_PWEB' : 'PWEB_UNKNOWN / DEFERRED_V01'}</strong></div>
      </div>
    </section>
    <p className={styles.notice}>HP, dano, cooldown e respawn são parâmetros locais de teste. Model packages não equivalem a personagens. Os assets visuais não foram convertidos em classes, stats ou semântica de gameplay PWeb.</p>
  </aside>;

  const retryCurrentError = () => {
    if (current?.error?.scope === 'stage') void runSelection(() => sessionRef.current!.recoverStage());
    else if (current?.error?.scope === 'player') void runSelection(() => sessionRef.current!.recoverPlayer());
    else void resetGolden();
  };

  // efeitos ativos no personagem para a barra de buffs: só o que o jogo aplica de verdade hoje
  const hudEffects: HudEffect[] = [];
  if (isV02) {
    if (respawnGraceUntil > 0 && playerVitals.alive) hudEffects.push({id: 'grace', label: 'Proteção', detail: 'Imune a dano logo depois de renascer.', tone: 'buff', icon: 'shield', endsAt: respawnGraceUntil, totalMs: RESPAWN_GRACE_MS});
    // "sem estamina" não entra: o SP volta a regenerar no quadro seguinte, então o estado dura só um instante
    if (bag?.items.some(item => item.code === REBIRTH_SCROLL_CODE && !item.equipped && item.qty > 0)) hudEffects.push({id: 'rebirth', label: 'Pergaminho de Renascimento', detail: 'Na próxima morte não perde EXP nem ouro; o pergaminho é gasto.', tone: 'buff', icon: 'quest'});
  }

  if (isV02) return <><PlayableV02Screen
    selectedActor={selectedActor}
    portraitRef={portraitRef}
    effects={hudEffects}
    readAttackRecovery={() => sessionRef.current?.attackRecovery ?? null}
    hotbarKey={character?.id ?? 'local'}
    viewportRef={viewportRef}
    canvasMountRef={canvasMountRef}
    snapshot={current}
    stageTitle={current?.stage ? displayStage(current.stage.slug) : current?.config?.stage ?? 'Carregando Stage…'}
    errorText={errorText}
    lastAction={lastAction}
    hoverTargetId={hoverTargetId}
    currentAnimationClip={sessionRef.current?.currentPlayer?.activeClipId ?? null}
    visualMode={visualMode}
    onVisualModeChange={handleVisualModeChange}
    enhancedProfile={enhancedProfile}
    onEnhancedProfileChange={handleEnhancedProfileChange}
    enhancedPreset={enhancedPreset}
    onEnhancedPresetChange={handleEnhancedPresetChange}
    performanceSnapshot={performanceSnapshot}
    playerVitals={playerVitals}
    gold={gold}
    testLocomotionState={testLocomotionState}
    groundFallback={groundFallback}
    devPanel={sidebarContent}
    onAttack={requestAttack}
    onSkillAction={requestV02Skill}
    skillBar={skillBar}
    onStageChange={onStageChange}
    onTutorialEvent={(kind,value,stageSlug)=>onTutorialEventRef.current?.(kind,value,stageSlug)}
    onClearTarget={() => {selectedActorRef.current=null;setSelectedActor(null);sessionRef.current?.clearTarget();setSnapshot(sessionRef.current?.snapshot ?? null);setLastAction('Alvo desmarcado.');}}
    onRecenter={() => recenterRef.current()}
    onRetry={retryCurrentError}
    onTestDamage={applyV02LocalDamage}
    onRespawn={respawnV02LocalPlayer}
    onTestLocomotion={requestTestLocomotion}
    onMonsterResponse={requestMonsterResponse}
    onRequestTechnicalClip={requestTechnicalClip}
    onEquipmentChange={handleV02EquipmentChange}
    onPlayerVitalsChange={handleV02VitalsChange}
    onGoldChange={handleV02GoldChange}
    skillPreviewContext={skillPreviewContext}
    skillActionStatus={skillActionStatus}
    onSkillPreview={requestSkillPreview}
    groundPickupRevision={groundPickupRevision}
    lootEvents={lootEvents}
    onGroundItemChange={handleV02GroundItemChange}
    groundItemCount={v02GroundItem ? 1 : 0}
    monsterAiStates={monsterAiStates}
    bag={bag ?? null}
    onBagAction={onBagAction ?? (() => undefined)}
    onOpenMerchant={onOpenMerchant ?? (() => undefined)}
  /><PlayableMinimap sessionRef={sessionRef} onTravel={onStageChange} /><WorldMap sessionRef={sessionRef} onTravel={onStageChange} onOpen={()=>onTutorialEventRef.current?.('ui','map',sessionRef.current?.currentStage?.slug??undefined)} /></>;

  return <main className={styles.page} data-url-revision={urlRevision}>
    <header className={styles.header}>
      <div className={styles.brand}>
        <p className={styles.eyebrow}>PADAVIUMPT · PLAYABLE V0.1 SANDBOX</p>
        <h1 className={styles.title}>{current?.stage ? displayStage(current.stage.slug) : 'World test sandbox'}</h1>
        <p className={styles.subtitle}>Catálogos confirmados · runtime V0.1 · IDs técnicos preservados</p>
      </div>
      <div className={`${styles.status} ${errorText ? styles.statusError : ''}`} role="status">{errorText ?? status}</div>
    </header>
    <div className={styles.layout}>
      <section className={styles.viewport} ref={viewportRef} aria-label="Playable V0.1 game viewport">
        <div className={styles.canvasHost} ref={canvasMountRef} />
        <div className={styles.help}>
          <strong>WASD</strong> move · <strong>Shift</strong> andar devagar (corre por padrão) · <strong>mouse drag</strong> orbit · <strong>wheel</strong> zoom · <strong>click</strong> Monster to select · <strong>Tab / Shift+Tab</strong> cycle · <strong>Esc</strong> clear · <strong>Space</strong> attack
          <br/><span className={styles.testBadge}>V01_TEST_STAGE_START · V01_TEST_SPAWN · V01_GAMEPLAY_INFRA · ATTACK_VISUAL = PWEB_UNKNOWN / DEFERRED_V01</span>
        </div>
      </section>
      <aside className={styles.sidebar}>
        <section className={styles.section}>
          <h2>World configuration</h2>
          <label className={styles.controlLabel} htmlFor="v01-stage">Stage · {selectableStages.length} selectable</label>
          <select id="v01-stage" className={styles.select} value={current?.config?.stage ?? V01_GOLDEN_SESSION_CONFIG.stage} onChange={event => onStageChange(event.target.value)} disabled={!ready}>
            {selectableStages.map(stage => <option key={stage.slug} value={stage.slug}>{mapNamePtBr(stage.slug,stage.displayName)} · ID {stage.id} · {stage.slug} · {stage.visualStatus}</option>)}
          </select>
          <label className={styles.controlLabel} htmlFor="v01-player">Character model package · {selectableCharacters.length}</label>
          <select id="v01-player" className={styles.select} value={current?.config?.player ?? 'b001'} onChange={event => onPlayerChange(event.target.value)} disabled={!ready}>
            {selectableCharacters.map(entry => <option key={entry.id} value={entry.id}>{entry.package} · {entry.family} · {entry.bones} bones · {entry.visualStatus === 'VISUAL_PASS' ? 'visual pass' : 'visual untested'}</option>)}
          </select>
          <label className={styles.controlLabel} htmlFor="v01-monster-count">Monster slots</label>
          <select id="v01-monster-count" className={styles.select} value={displayedCount} onChange={event => onMonsterCountChange(Number(event.target.value))} disabled={!ready}>
            {[1, 3, 5, 10].map(count => <option key={count} value={count}>{count} Monsters</option>)}
          </select>
          <button className={styles.secondaryButton} type="button" onClick={resetGolden} disabled={!ready}>Reset Golden Path</button>
          {current?.state === 'ERROR' && <div className={styles.recovery}>
            <span>Session needs recovery.</span>
            {current.error?.scope === 'stage' && <button className={styles.secondaryButton} type="button" onClick={() => void runSelection(() => sessionRef.current!.recoverStage())}>Recover stage</button>}
            {current.error?.scope === 'player' && <button className={styles.secondaryButton} type="button" onClick={() => void runSelection(() => sessionRef.current!.recoverPlayer())}>Recover player</button>}
          </div>}
          {urlWarnings.map(warning => <p className={styles.warning} key={warning}>{warning}</p>)}
        </section>

        <section className={styles.section}>
          <h2>Target</h2>
          {target ? <div className={styles.targetCard}>
            <p className={styles.targetName}>{target.relation.slug}</p>
            <code className={styles.targetId}>{target.id} · {target.relation.slug}/{target.relation.package}</code>
            {target.visualEvidence && <p className={styles.muted} data-testid="monster-visual-evidence">PWeb visual evidence · {Object.entries(target.visualEvidence).map(([state, evidence]) => `${state}:${evidence.replace('PWEB_', '')}`).join(' · ')}</p>}
            <div className={styles.hpTrack}><div className={styles.hpFill} style={{width: `${Math.max(0, Math.min(100, target.hp / target.maxHp * 100))}%`}}/></div>
            <div className={styles.hpText}><span>HP · V01 test data</span><strong>{target.hp} / {target.maxHp}</strong></div>
          </div> : <p className={styles.muted}>Nenhum Monster selecionado. Clique no modelo ou use Tab.</p>}
          <div className={styles.actions} style={{marginTop: 9}}>
            <button className={styles.actionButton} type="button" onClick={requestAttack} disabled={!target || !ready}>Atacar · Espaço</button>
            <button className={styles.actionButton} type="button" onClick={() => {sessionRef.current?.clearTarget();setSnapshot(sessionRef.current?.snapshot ?? null);setLastAction('Target limpo.');}}>Limpar target · Esc</button>
          </div>
          <p className={styles.muted} aria-live="polite">{lastAction}</p>
        </section>

        <section className={styles.section}>
          <h2>V01_TEST_SPAWN · {current?.monsters.length ?? 3} Monster packages</h2>
          <div className={styles.mobList}>
            {current?.monsters.map((monster, index) => {
              const selected = current.selectedTargetId === monster.id;
              const value = `${monster.relation.slug}/${monster.relation.package}`;
              return <div className={`${styles.mobRow} ${selected ? styles.mobRowSelected : ''}`} key={monster.id}>
                <button type="button" className={`${styles.mobButton} ${selected ? styles.mobButtonSelected : ''} ${!monster.alive ? styles.mobButtonDead : ''}`} onClick={() => monster.alive && selectFromHud(monster.id)} disabled={!monster.alive || !ready} aria-pressed={selected}>
                  <span className={styles.mobName}>Slot {index + 1} · {monster.relation.slug}</span>
                  <span className={styles.mobMeta}>{monster.alive ? `${monster.hp}/${monster.maxHp} HP · ${monster.relation.slug}/${monster.relation.package}` : monster.respawning ? 'respawning…' : monster.loading ? 'loading…' : monster.error ?? 'V01_TEST_RESPAWN queued'}</span>
                </button>
                <label className={styles.srOnly} htmlFor={`monster-${monster.id}`}>Monster package for slot {index + 1}</label>
                <select id={`monster-${monster.id}`} className={styles.slotSelect} value={value} onChange={event => onMonsterChange(monster.id, event.target.value)} disabled={!ready}>
                  {selectableMonsters.map(entry => <option key={`${entry.slug}/${entry.package}`} value={`${entry.slug}/${entry.package}`}>{entry.slug}/{entry.package}</option>)}
                </select>
              </div>;
            })}
          </div>
        </section>

        <section className={styles.section}>
          <h2>Runtime status</h2>
          <div className={styles.flagList}>
            <div className={styles.flag}><span>Scene</span><strong>{ready ? '1 renderer / 1 camera' : current?.state ?? 'loading'}</strong></div>
            <div className={styles.flag}><span>Stage / start</span><strong>{current?.stage ? `${current.stage.slug} · queried` : '—'}</strong></div>
            <div className={styles.flag}><span>Player</span><strong>{currentPlayer ? `${currentPlayer.family}/${currentPlayer.package} · ${currentPlayer.bones} bones` : '—'}</strong></div>
            <div className={styles.flag}><span>Movement / ground</span><strong>{groundFallback ? <span className={styles.fallback}>V01_TEST_FALLBACK used</span> : 'source-fixed 70 Hz / queried'}</strong></div>
            <div className={styles.flag}><span>Target</span><strong>{target?.id ?? 'none'}</strong></div>
            <div className={styles.flag}><span>Monster relations</span><strong>{selectableMonsters.length} runtime-pass</strong></div>
            <div className={styles.flag}><span>Attack visual</span><strong>PWEB_UNKNOWN / DEFERRED_V01</strong></div>
          </div>
        </section>
        <p className={styles.notice}>HP, dano, cooldown e respawn são parâmetros locais de teste. Model packages não equivalem a personagens. Os assets visuais não foram convertidos em classes, stats ou semântica de gameplay PWeb.</p>
      </aside>
    </div>
  </main>;
}

export default function PlayableV01({presentation = 'V01', onMonsterKilled, onSkillTargetEvent, character, resourceGrant, onNpcClick,onWorldStageEntered,onTutorialEvent, onPlayerDeath, onPlayerRespawn, bag, onBagAction, onOpenMerchant,skillQA=false}: {skillQA?:boolean;presentation?: PlayablePresentation; onMonsterKilled?: (spawn: FieldSpawn,stageSlug?:string,spawnInstanceId?:string) => void;onSkillTargetEvent?:(kind:SkillTargetEventKind,spawn:FieldSpawn,skillCode:string,stageSlug?:string,spawnInstanceId?:string)=>void; character?: PlayableCharacter | null; resourceGrant?: ResourceGrant | null; onNpcClick?: (npcId: string,stageSlug?:string) => void;onWorldStageEntered?:(stageSlug:string)=>void;onTutorialEvent?:(kind:string,value?:string,stageSlug?:string)=>void|Promise<boolean>} & PlayerLifeHandlers & BagHandlers = {}) {
  return <PlayableV01ErrorBoundary><PlayableV01Runtime presentation={presentation} onMonsterKilled={onMonsterKilled} onSkillTargetEvent={onSkillTargetEvent} character={character} resourceGrant={resourceGrant} onNpcClick={onNpcClick} onWorldStageEntered={onWorldStageEntered} onTutorialEvent={onTutorialEvent} onPlayerDeath={onPlayerDeath} onPlayerRespawn={onPlayerRespawn} bag={bag} onBagAction={onBagAction} onOpenMerchant={onOpenMerchant} skillQA={skillQA}/></PlayableV01ErrorBoundary>;
}

