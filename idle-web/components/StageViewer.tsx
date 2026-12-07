'use client';

import {memo, useCallback, useEffect, useRef, useState} from 'react';
import * as THREE from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {OrbitControls} from 'three/examples/jsm/controls/OrbitControls.js';
import {CHARACTER_FIXED_TO_WORLD, evaluateSmbAtFrame, worldFormPhysique, worldFormPhysiqueNormal, worldFormPhysiqueWeb} from '../lib/runtime-physique';
import {applyStageCullState} from '../lib/stage-culling';
import {applyStageAlphaBlendState} from '../lib/stage-alpha-blend';
import {applyStageTextureSamplerState} from '../lib/stage-texture-sampler';
import {applyStageMaterialColorState, applyStageNormalMaterialState, applyStageSelfIllumState} from '../lib/stage-material-color';
import {buildSourceStageMaterial, updateSourceStageMaterialTime} from '../lib/source-stage-material.mjs';
import {applyOriginalGroundMaterialState} from '../lib/pweb-items/original-ground-material';
import {Input,targetDistance,isSelectedTargetValid,isTargetInBaseMeleeRange,sourceHeadingForVector,sourceHeadingForActionKeys,sourceHeadingForMouse} from '../lib/fighter-movement';
import {fitStageCamera, offsetStageCameraFit} from '../lib/stage-camera.mjs';
import {SOURCE_CAMERA_DEFAULTS,SOURCE_CAMERA_PITCH,applySourceCameraDrag,sourceCameraModeName,sourceCameraPose,sourceProjectionFovDegrees,sourceZoomStep,sourcePitchStep} from '../lib/source-camera.mjs';
import {toMap19PlayerSpawn} from '../lib/map19-player-entry.mjs';
import {SOURCE_FIXED_ONE,sourceFixedToWorld,sourcePositionToStageLocal,stageLocalToSourcePosition,stageLocalToWorld,worldToSourceFixed} from '../lib/stage-position.mjs';
import {createStageTerrainBinding} from '../lib/gameplay/stage-terrain-binding.mjs';
import {sourceGroundItemPose, sourceGroundItemStageLocal, WORLD_QA_DEFAULT_HAND_SELECTIONS, worldQaAttachmentSourceObject, worldQaCanEquipTogether, worldQaItemsForClass} from '../lib/item-world-runtime-qa.mjs';
import canonicalItemCatalog from '../game-data/items.json';
import {playerEntityFromSourceFixed} from '../lib/gameplay/player-entity.mjs';
import {CHARACTER_MODEL_VISUAL_FORWARD_AXIS,characterVisualForwardFromRenderYaw,sourceHeadingToCharacterRenderYaw} from '../lib/gameplay/character-facing.mjs';
import {cameraRelativeInputDirection} from '../lib/gameplay/camera-relative-input.mjs';
import {evaluatePlayerRenderBinding} from '../lib/gameplay/player-render-binding.mjs';
import {updatePlayerMoveTelemetry} from '../lib/gameplay/player-move-telemetry.mjs';
import {followCameraPose} from '../lib/gameplay/follow-camera.mjs';
import {applyPlayerRenderPosition} from '../lib/gameplay/player-render-adapter.mjs';
import {SOURCE_TICK_RATE,beginPlayerDirectionalMovement,beginPlayerMovement,stopPlayerMovement,updatePlayerEntityDirectionalMovement,updatePlayerEntityMovement} from '../lib/gameplay/player-movement-core.mjs';
import {sourceCharacterAnimationFrame,sourceCharacterAnimationFrameRate,sourceCharacterAnimationMoveSpeed,sourceCharacterAnimationTransitionStartedAt} from '../lib/gameplay/source-locomotion-animation.mjs';
import {issueMoveCommand} from '../lib/gameplay/player-move-command.mjs';
import {raycastStageTerrain} from '../lib/render/stage-click-raycast.mjs';
import {createGroundMoneyHitTarget} from '../lib/render/ground-money-hit-target.mjs';
import {deriveMonsterRenderPosition} from '../lib/gameplay/monster-entity.mjs';
import {adaptCharacterRuntime} from '../lib/gameplay/character-runtime-resolver.mjs';
import {addWorldSoakEvents, classifyRenderedFacingSample, createWorldSoakTelemetry, measureHorizontalFacingError, recordWorldSoakSample} from '../lib/gameplay/world-soak-telemetry.mjs';
import {measureRelativeAttachmentDrift} from '../lib/gameplay/attachment-drift.mjs';
import {sourceHandMatrixToWebElements} from '../lib/gameplay/world-attachment-transform.mjs';
import {buildArmorRuntimePrimitiveBindings} from '../lib/armor-runtime-primitives.mjs';
import {createTargetState,selectTarget,clearTarget,targetTelemetry} from '../lib/gameplay/target-state.mjs';
import {pointerToNdc} from '../lib/render/stage-click-raycast.mjs';
import {HOVER_QA_DISTANCE_PRESETS,HOVER_QA_CHECKLIST,isSourceOutlinePassObject,monsterEntityIdFromRaycastObject,resolveHoverEntityFromRaycastHits,resolveSingleHoverEntityId,sourceHoverOutlineIntensity} from '../lib/render/hover-qa.mjs';
import {resolveTerrainClickSurface} from '../lib/render/terrain-click-resolver.mjs';
import {isSourceBasicAttackKey, resolveNormalWorldPointerAction} from '../lib/gameplay/player-world-input.mjs';
import {interactionCancelsGroundItemApproach, planGroundItemApproach, resolveGroundItemApproachProgress} from '../lib/gameplay/ground-item-interaction.mjs';
import {advanceMonsterMotionFrame,beginMonsterMovement,deriveMonsterPatternSize,findMonsterMotion,MONSTER_SOURCE_MAIN,sourceMonsterMotionDurationMs,updateMonsterMovement} from '../lib/gameplay/monster-movement-core.mjs';
import {createMonsterEntity} from '../lib/gameplay/monster-entity.mjs';
import {advanceMonsterDeathFrame,findMonsterDeathMotion,MONSTER_DEATH_SOURCE,monsterCorpseDarkeningOffset} from '../lib/gameplay/monster-death-lifecycle.mjs';
import {attackTarget,createMonsterCombatState,sourceAttackFrameRate,sourceNormalMeleeRange,sourceGroundItemPickupRange} from '../lib/gameplay/combat-source.mjs';
import {interactionCancelsPlayerTargetApproach,planPlayerTargetApproach,resolvePlayerEnemyApproachProgress,resolvePlayerEnemyClick} from '../lib/gameplay/player-target-approach.mjs';
import {MAP19_MONSEN_COMBAT_SOURCE,MAP19_MONSEN_PATTERN_SIZE,MAP19_MONSTER_QA_WAYPOINTS,MAP19_MONSTER_SPAWN_SOURCE} from '../lib/gameplay/monster-spawn-runtime.mjs';
import {projectLootTelemetry} from '../lib/gameplay/loot-telemetry.mjs';
import {playGameAudio} from '../lib/gameplay/game-audio.mjs';
import {SOURCE_GOLD_CURRENCY_NAME} from '../lib/gameplay/currency-source.mjs';
import {PRISONIDLE_MINIMAP_UPDATE_HZ} from '../lib/gameplay/minimap-projection.mjs';
import {createPlayerGameplayCommandAdapter,dispatchPlayerGameplayCommand} from '../lib/gameplay/player-gameplay-command-adapter.mjs';
import {createPrisonIdleAutoHuntController,dispatchPrisonIdleAutoHuntCommand,prisonIdleAutoHuntManualOverrideReason,PRISONIDLE_AUTO_HUNT_RANGE_LEVELS_V1,PRISONIDLE_AUTO_HUNT_TARGET_RANGE_V1,PRISONIDLE_AUTO_HUNT_LOOT_RANGE_V1,PRISONIDLE_AUTO_HUNT_SCHEDULER_HZ_V1} from '../lib/gameplay/auto-hunt-v1.mjs';
import {tickPrisonIdleStarterMonsterAiV1} from '../lib/gameplay/prisonidle-monster-ai-v1.mjs';
import {AnimationPlayerV2} from '../lib/runtime-v2/animation-player';
import {BonePool} from '../lib/runtime-v2/bone-pool';
import {FighterAttachmentsV2} from '../lib/runtime-v2/fighter-attachments';
import {disposeModelV2, loadModelV2, type LoadedV2Model} from '../lib/runtime-v2/model-loader';
import {loadSkeletonV2, loadSkeletonV2Segment} from '../lib/runtime-v2/skeleton-loader';
import {resolvePlayerRuntimeV2Clip, resolvePlayerRuntimeV2Equipment, runtimeV2PlayerFlag} from '../lib/runtime-v2/player-runtime-policy.mjs';
import {V1PlayerVisualRuntime, V2PlayerVisualRuntime} from '../lib/runtime-v2/player-visual-runtime';
import {createPrisonIdleRuntimeEventTrace} from '../lib/gameplay/runtime-event-trace.mjs';
import {createPrisonIdleMovementIntentOwner} from '../lib/gameplay/movement-intent-owner.mjs';
import map19TerrainData from '../game-data/map19-terrain.json';
import map2TerrainData from '../game-data/map2-terrain.json';
import MonsterTargetHud from './MonsterTargetHud';
import PlayerMinimap from './PlayerMinimap';

type SpawnPoint = {index: number; webX: number; webY: number; webZ: number; engineX?: number; engineY?: number; engineZ?: number; monsterName?: string};
type StageMetadata = {bounds: {min: number[]; max: number[]; size: number[]}; glb: {sha256: string; size: number}; triangleCount: number; vertexCount: number; materialCount: number; textureCount: number; missingTextures: unknown[]; exportDurationMs: number};
type PlayerMetadata = {assetBase?: string; className: string; stand: {startFrame: number; endFrame: number; frameUnit: number; motion: string}; motions: Record<string,{startFrame:number;endFrame:number;frameUnit:number;loop:boolean}>; grounding?: {rootGroundOffsetWorld: number; standMeshMinYWorld: number; modelGroundLiftWorld: number}; body: {model: string; runtime: string; motionsRuntime: string}; head: {model: string; runtime: string; motionsRuntime: string}};
type PlayerEntry = {index: number; sourceX: number; sourceZ: number; terrainHeightFixed: number; terrainValid: boolean};

const sourceHandMatrixToWeb = (source:number[]) => {
  return new THREE.Matrix4().fromArray(sourceHandMatrixToWebElements(source));
};

function cloneMonsterPresentationMaterial(source:THREE.Material,uniforms:{value:number},selectionBrightness:{value:number}|null) {
  const material=source.clone() as THREE.Material&{onBeforeCompile:(shader:any,renderer:any)=>void;customProgramCacheKey:()=>string};
  const previousCompile=material.onBeforeCompile;
  const previousCacheKey=material.customProgramCacheKey?.bind(material);
  (material as any).userData={...(material.userData??{}),monsterCorpseDarkeningUniform:uniforms,...(selectionBrightness?{monsterSelectionBrightnessUniform:selectionBrightness}:{}),monsterCorpseDarkeningShader:'PENDING'};
  material.onBeforeCompile=(shader:any,renderer:any)=>{
    previousCompile.call(material,shader,renderer);
    const marker='#include <color_fragment>',commonMarker='#include <common>';
    if(shader.fragmentShader.includes(marker)&&shader.fragmentShader.includes(commonMarker)){
      shader.uniforms.monsterCorpseDarkening=uniforms;
      const selectionUniform=selectionBrightness?'\nuniform float monsterSelectionBrightness;':'';
      const selectionTint=selectionBrightness?'\n diffuseColor.rgb = min( diffuseColor.rgb + monsterSelectionBrightness * vec3( 40.0, 60.0, 60.0 ) / 255.0, vec3( 1.0 ) );':'';
      if(selectionBrightness)shader.uniforms.monsterSelectionBrightness=selectionBrightness;
      shader.fragmentShader=shader.fragmentShader.replace(commonMarker,`${commonMarker}\nuniform float monsterCorpseDarkening;${selectionUniform}`);
      shader.fragmentShader=shader.fragmentShader.replace(marker,`${marker}\n diffuseColor.rgb = max( diffuseColor.rgb - vec3( monsterCorpseDarkening ), vec3( 0.0 ) );${selectionTint}`);
      (material as any).userData.monsterCorpseDarkeningShader='APPLIED';
    }else (material as any).userData.monsterCorpseDarkeningShader='INJECTION_POINT_UNAVAILABLE';
  };
  material.customProgramCacheKey=()=>`${previousCacheKey?.()??''}|monster-corpse-darkening-v1${selectionBrightness?'|monster-selection-brightness-v1':''}`;
  material.needsUpdate=true;
  return material;
}

function cloneMonsterSelectionOutlineMaterial(source:THREE.Material,color:number,offsetPx:THREE.Vector2,viewportPx:THREE.Vector2) {
  const material=source.clone() as THREE.Material&{onBeforeCompile:(shader:any,renderer:any)=>void;customProgramCacheKey:()=>string};
  const previousCompile=(source as any).onBeforeCompile?.bind(source)??material.onBeforeCompile.bind(material);
  const previousCacheKey=(source as any).customProgramCacheKey?.bind(source);
  const tint=new THREE.Color(color);
  if((material as any).color?.isColor)(material as any).color.multiply(tint);
  material.depthTest=source.depthTest;material.depthWrite=source.depthWrite;
  (material as any).userData={...(material.userData??{}),monsterSelectionOutline:true,monsterSelectionOutlineOffset:offsetPx,monsterSelectionOutlineViewport:viewportPx,monsterSelectionOutlineShader:'PENDING'};
  material.onBeforeCompile=(shader:any,renderer:any)=>{
    previousCompile.call(source,shader,renderer);
    const mapMarker='#include <map_fragment>';
    if(shader.fragmentShader.includes(mapMarker)){
      // D3D's outline pass uses the source texture for alpha, but replaces its
      // RGB with the outline factor. Keep the model's vertex/material color.
      shader.fragmentShader=shader.fragmentShader.replace(mapMarker,`#ifdef USE_MAP\n diffuseColor.a *= texture2D( map, vMapUv ).a;\n#endif`);
    }
    if(shader.uniforms.monsterSelectionBrightness)shader.uniforms.monsterSelectionBrightness={value:0};
    const commonMarker='#include <common>',projectMarker='#include <project_vertex>';
    if(shader.vertexShader.includes(commonMarker)&&shader.vertexShader.includes(projectMarker)){
      shader.uniforms.monsterSelectionOutlineOffset=offsetPx;
      shader.uniforms.monsterSelectionOutlineViewport=viewportPx;
      shader.vertexShader=shader.vertexShader.replace(commonMarker,`${commonMarker}\nuniform vec2 monsterSelectionOutlineOffset;\nuniform vec2 monsterSelectionOutlineViewport;`);
      shader.vertexShader=shader.vertexShader.replace(projectMarker,`${projectMarker}\n gl_Position.xy += ( 2.0 * monsterSelectionOutlineOffset / monsterSelectionOutlineViewport ) * gl_Position.w;\n gl_Position.z += 1.0;`);
      (material as any).userData.monsterSelectionOutlineShader='APPLIED';
    }else (material as any).userData.monsterSelectionOutlineShader='INJECTION_POINT_UNAVAILABLE';
  };
  material.customProgramCacheKey=()=>`${previousCacheKey?.()??''}|monster-screen-outline-v1`;
  material.needsUpdate=true;
  return material;
}

function cloneMonsterPresentationScene(template:THREE.Object3D,record:any) {
  const instance=template.clone(true);
  record.meshes.clear();record.corpseDarkeningUniforms=[];record.corpseDarkeningMaterials=[];
  record.selectionBrightnessUniforms=[];record.selectionOutlineMeshes=[];record.selectionOutlineMaterials=[];
  record.selectionOutlineOffsetUniforms=[];record.selectionOutlineViewportUniforms=[];record.selectionFeedbackActive=false;
  const sourceMeshes:THREE.Mesh[]=[];
  instance.traverse(node=>{
    if(!(node instanceof THREE.Mesh))return;
    node.geometry=node.geometry.clone();
    sourceMeshes.push(node);
    const cloneMaterial=(source:THREE.Material)=>{
      const corpseUniform={value:0},selectionUniform={value:0};record.corpseDarkeningUniforms.push(corpseUniform);
      record.selectionBrightnessUniforms.push(selectionUniform);
      const material=cloneMonsterPresentationMaterial(source,corpseUniform,selectionUniform);record.corpseDarkeningMaterials.push(material);return material;
    };
    node.material=Array.isArray(node.material)?node.material.map(cloneMaterial):cloneMaterial(node.material);
    record.meshes.set(Number(node.userData.sourceObjectIndex),node);
  });
  for(const sourceMesh of sourceMeshes){
    const sources=Array.isArray(sourceMesh.material)?sourceMesh.material:[sourceMesh.material];
    const outlineMaterials=sources.map((source:THREE.Material)=>{
      const offset=new THREE.Vector2(),viewport=new THREE.Vector2(1,1);
      record.selectionOutlineOffsetUniforms.push(offset);record.selectionOutlineViewportUniforms.push(viewport);
      const material=cloneMonsterSelectionOutlineMaterial(source,0xff1e00,offset,viewport);
      record.selectionOutlineMaterials.push(material);return material;
    });
    const outlineMesh=sourceMesh.clone(false) as THREE.Mesh;
    outlineMesh.material=Array.isArray(sourceMesh.material)?outlineMaterials:outlineMaterials[0];
    outlineMesh.name=`${sourceMesh.name||'monster-mesh'}-source-selection-outline`;
    outlineMesh.userData={sourceSelectionOutline:true,isSourceOutlinePass:true,monsterVisualOnly:true};outlineMesh.visible=false;
    outlineMesh.renderOrder=sourceMesh.renderOrder-1;outlineMesh.castShadow=false;outlineMesh.receiveShadow=false;
    outlineMesh.raycast=()=>{};
    outlineMesh.position.set(0,0,0);outlineMesh.quaternion.identity();outlineMesh.scale.set(1,1,1);
    sourceMesh.add(outlineMesh);record.selectionOutlineMeshes.push(outlineMesh);
  }
  return instance;
}

function updateMonsterCorpseDarkening(record:any,sourceFrameCounter:number,telemetry:any) {
  const offset=monsterCorpseDarkeningOffset(sourceFrameCounter);
  record.corpseDarkeningFrameCounter=sourceFrameCounter;
  if(offset!==record.corpseDarkeningOffset){
    record.corpseDarkeningOffset=offset;
    if(offset>0){
      record.corpseDarkeningEvents+=1;
      telemetry.corpseDarkeningEvents+=1;
      telemetry.lastDarkeningUpdate={sourceFrameCounter,offsetPerRgbChannel:offset,at:performance.now()};
    }
  }
  for(const uniform of record.corpseDarkeningUniforms??[])uniform.value=offset/255;
}

function sourceMonsterOutlineOffsetRatio(distance:number) {
  return sourceHoverOutlineIntensity(distance);
}

function updateMonsterSelectionFeedback(record:any,active:boolean,distance:number,viewportWidth:number,viewportHeight:number) {
  const selected=active===true&&record.root?.visible===true&&!record.deathVisualRemoved;
  const ratio=selected?sourceMonsterOutlineOffsetRatio(distance):0;
  const brightness=selected?1:0;
  for(const uniform of record.selectionBrightnessUniforms??[])uniform.value=brightness;
  for(const uniform of record.selectionOutlineOffsetUniforms??[])uniform.set(1.4*ratio,0);
  for(const uniform of record.selectionOutlineViewportUniforms??[])uniform.set(Math.max(1,viewportWidth),Math.max(1,viewportHeight));
  for(const mesh of record.selectionOutlineMeshes??[])mesh.visible=selected;
  record.selectionFeedbackActive=selected;record.selectionOutlineOffsetRatio=ratio;
}

const QA_ARMOR_RUNTIME_CODES = Object.freeze({Fighter:['DA118'],Mechanician:['DA123'],Archer:['DA123'],Atalanta:['DA118'],Magician:['DA248']});
// The Monsen source gives Sight=270. The 540-unit leash is a local starter-area rule.
const PRISONIDLE_STARTER_LEASH_WORLD=540;
// PRISONIDLE_STARTER_ATTACK_INTERVAL_V1: 7_Sen.inf exposes AttackSpeed=8,
// but the source motion data does not establish a safe wall-clock conversion.
// Keep authority timing independent of the optional visual ATTACK clip.
const PRISONIDLE_STARTER_ATTACK_INTERVAL_V1=1000;
const PRISONIDLE_STARTER_ATTACK_HIT_DELAY_V1=350;
const PRISONIDLE_STARTER_RESPAWN_MS=8000;
// Original source has no keyboard target-cycle contract; 450 world units keeps
// TAB selection inside the existing visible-nameplate neighborhood.
const PRISONIDLE_TARGET_CYCLE_RANGE_V1=450;
const qaAssetUrl = (generatedPath:string) => `/api/${generatedPath.replace(/^idle-web\//,'').replace(/^generated-assets\/items\//,'generated-items/')}`;

type FloatingCombatText={id:string;entityId:string;text:string;kind:'DAMAGE'|'MISS'|'PLAYER_DAMAGE';startedAt:number;durationMs:number};

function StageViewer({points, metadata, player, playerEntry, initialFacing = 0, mapId = 19, stageAssetUrl = '/api/generated-stage/stage.glb', sourceTerrainData, qaDestination, monsters = [], qaGroundItems = [], onRuntimeEvidence, onGroundItemEvidence, onPickupSuccess, onMoneyPickupSuccess, onPlayerCombatFeedback, onCombatStateChange, targetingOnly = false, targetCycleEnabled=true, qaHeldInputRef, combatQaEnabled = false, authorityStore, authorityEquipment, authorityEquipmentQaEnabled = false, onAuthorityEquip, minimapExpanded=false, minimapVisible=true, mapDisplayName=`Map ${mapId}`, onToggleMinimapExpanded=()=>{}, autoHuntControlRef, onAutoHuntSnapshot, playtestDebugEnabled=false,hoverQaEnabled=false}: {points: SpawnPoint[]; metadata: StageMetadata; player: PlayerMetadata; playerEntry: PlayerEntry; initialFacing?: number; mapId?: number; stageAssetUrl?: string; sourceTerrainData?: any; qaDestination?: {x:number;y:number;z:number;mode?:'WALK'|'RUN'} | null; monsters?: any[]; qaGroundItems?: readonly {code:string;category:string;sourceModel:string;offsetCells:number[]}[]; onRuntimeEvidence?:(value:any)=>void; onGroundItemEvidence?:(value:any)=>void; onPickupSuccess?:(itemCode:string)=>void; onMoneyPickupSuccess?:(amount:number)=>void; onPlayerCombatFeedback?:(value:any)=>void; onCombatStateChange?:(active:boolean)=>void; targetingOnly?:boolean; targetCycleEnabled?:boolean; qaHeldInputRef?:{current:Input}; combatQaEnabled?:boolean; authorityStore?:any; authorityEquipment?:{RHAND:string;LHAND:string;ARMOR:string}|null; authorityEquipmentQaEnabled?:boolean; onAuthorityEquip?:(slot:'RHAND'|'LHAND'|'ARMOR',code:string)=>void; minimapExpanded?:boolean; minimapVisible?:boolean; mapDisplayName?:string; onToggleMinimapExpanded?:()=>void; autoHuntControlRef?:{current:any}; onAutoHuntSnapshot?:(value:any)=>void;playtestDebugEnabled?:boolean;hoverQaEnabled?:boolean}) {
  const hoverQaActive=hoverQaEnabled&&process.env.NODE_ENV==='development'&&mapId===19&&player.className==='Fighter';
  const targetCycleEnabledRef=useRef(targetCycleEnabled);
  targetCycleEnabledRef.current=targetCycleEnabled;
  const autoHuntSnapshotCallbackRef=useRef(onAutoHuntSnapshot);
  autoHuntSnapshotCallbackRef.current=onAutoHuntSnapshot;
  const initialPlayerSpawn = toMap19PlayerSpawn(playerEntry);
  const defaultHands=WORLD_QA_DEFAULT_HAND_SELECTIONS[player.className as keyof typeof WORLD_QA_DEFAULT_HAND_SELECTIONS]??{RHAND:'NONE',LHAND:'NONE'};
  const initialHands=authorityEquipment?{RHAND:authorityEquipment.RHAND,LHAND:authorityEquipment.LHAND}:defaultHands;
  const initialArmor=authorityEquipment?.ARMOR??QA_ARMOR_RUNTIME_CODES[player.className as keyof typeof QA_ARMOR_RUNTIME_CODES]?.[0]??'NONE';
  const host = useRef<HTMLDivElement>(null);
  const minimapSnapshotRef=useRef<any>({mapId,mapInstanceId:'',playerPosition:{x:0,z:0},heading:initialFacing,facingDirection:{x:0,z:1},cameraDirection:{x:0,z:1},monsters:[],groundItems:[],targetAuthorityInstanceId:null});
  const [status, setStatus] = useState(`Loading real Map ${mapId} stage…`);
  const [metrics, setMetrics] = useState({loadMs: 0, firstRenderMs: 0, triangles: 0});
  const [motion, setMotion] = useState('STAND');
  const [playerRuntimeMode, setPlayerRuntimeMode] = useState<'V1'|'V2'>('V1');
  const playerRuntimeModeRef = useRef<'V1'|'V2'>('V1');
  const publishPlayerRuntimeMode = (value:'V1'|'V2') => {if(playerRuntimeModeRef.current!==value){playerRuntimeModeRef.current=value;setPlayerRuntimeMode(value);}};
  const qaInspectionMotionRef=useRef<string|null>(null);
  const [debug, setDebug] = useState({x:initialPlayerSpawn.engineX,y:initialPlayerSpawn.engineY,z:initialPlayerSpawn.engineZ,heading:initialFacing,terrainValid:playerEntry.terrainValid,initialized:false});
  const [qaPointerMoveMode,setQaPointerMoveMode]=useState<'WALK'|'RUN'>('WALK');
  const qaPointerMoveModeRef=useRef<'WALK'|'RUN'>('WALK');
  useEffect(()=>{qaPointerMoveModeRef.current=qaPointerMoveMode;},[qaPointerMoveMode]);
  const [followCamera, setFollowCamera] = useState(true);
  const [cameraMode, setCameraMode] = useState<'ORIGINAL'|'DEBUG'>('ORIGINAL');
  const [actorFitStatus,setActorFitStatus]=useState('');
  const [cameraSourceMode, setCameraSourceMode] = useState(2);
  const [playerActionFeedback,updatePlayerActionFeedback]=useState('');
  const playerActionFeedbackTimer=useRef<number|null>(null);
  const previousActionFeedbackRef=useRef<{message:string;at:number}>({message:'',at:0});
  const setPlayerActionFeedback=useCallback((rawMessage:string)=>{
    const message=rawMessage==='Out of range. Move closer to attack.'?'Fora de alcance.':rawMessage==='Inventory is full.'?'Inventário cheio.':rawMessage;
    const now=performance.now();
    if(previousActionFeedbackRef.current.message===message&&now-previousActionFeedbackRef.current.at<850)return;
    previousActionFeedbackRef.current={message,at:now};
    updatePlayerActionFeedback(message);
    if(playerActionFeedbackTimer.current!==null)window.clearTimeout(playerActionFeedbackTimer.current);
    playerActionFeedbackTimer.current=window.setTimeout(()=>{updatePlayerActionFeedback('');playerActionFeedbackTimer.current=null;},1_800);
  },[]);
  useEffect(()=>()=>{if(playerActionFeedbackTimer.current!==null)window.clearTimeout(playerActionFeedbackTimer.current);},[]);
  const [floatingCombatTexts,setFloatingCombatTexts]=useState<FloatingCombatText[]>([]);
  const [respawnedMonsters,setRespawnedMonsters]=useState<any[]>([]);
  const floatingCombatTextsRef=useRef<FloatingCombatText[]>([]);
  const floatingCombatTextNodes=useRef(new Map<string,HTMLSpanElement>());
  const floatingCombatTextTimers=useRef(new Map<string,number>());
  const monsterNameplateNodes=useRef(new Map<string,HTMLDivElement>());
  const showFloatingCombatText=useCallback((event:FloatingCombatText)=>{
    const next=[...floatingCombatTextsRef.current,event].slice(-3);
    for(const old of floatingCombatTextsRef.current)if(!next.some(value=>value.id===old.id)){
      const timer=floatingCombatTextTimers.current.get(old.id);if(timer!==undefined)window.clearTimeout(timer);floatingCombatTextTimers.current.delete(old.id);
    }
    floatingCombatTextsRef.current=next;setFloatingCombatTexts(next);
    const timer=window.setTimeout(()=>{
      const remaining=floatingCombatTextsRef.current.filter(value=>value.id!==event.id);
      floatingCombatTextsRef.current=remaining;setFloatingCombatTexts(remaining);floatingCombatTextTimers.current.delete(event.id);
    },event.durationMs);
    floatingCombatTextTimers.current.set(event.id,timer);
  },[]);
  useEffect(()=>()=>{for(const timer of floatingCombatTextTimers.current.values())window.clearTimeout(timer);floatingCombatTextTimers.current.clear();},[]);
  const [selectedTarget, setSelectedTarget] = useState<any>(null);
  const [targetState,setTargetState]=useState(createTargetState());
  const [renderMode, setRenderMode] = useState('TEXTURED'); const renderModeRef = useRef('TEXTURED'); useEffect(()=>{renderModeRef.current=renderMode;},[renderMode]);
  const [lightingMode, setLightingMode] = useState('BASE'); const lightingModeRef = useRef('BASE'); useEffect(()=>{lightingModeRef.current=lightingMode;},[lightingMode]); const fitRef=useRef<()=>void>(()=>{}); const fitActorsRef=useRef<()=>void>(()=>{}); const fitTargetRef=useRef<()=>void>(()=>{});
  const [targetDistanceDebug, setTargetDistanceDebug] = useState<number|null>(null);
  const [spatialDiagnostics, setSpatialDiagnostics] = useState<any>(null);
  const [cameraDiagnostics, setCameraDiagnostics] = useState<any>(null);
  const [hoverQaSnapshot,setHoverQaSnapshot]=useState<any>({status:'WAITING_FOR_RUNTIME',pointer:null,raycast:null,hover:null,attack:null,outline:null,player:null,camera:null,mobs:{A:null,B:null},alphaCase:'AUDITING'});
  const [hoverQaChecklist,setHoverQaChecklist]=useState<Record<string,boolean>>({});
  const [hoverQaStatus,setHoverQaStatus]=useState('AGUARDANDO PREPARAÇÃO');
  const [hoverQaPanelExpanded,setHoverQaPanelExpanded]=useState(true);
  const [pitchOcclusionEvidence, setPitchOcclusionEvidence] = useState<any>(null);
  const runtimeQaActionsRef = useRef<any>(null);
  const [runtimeEvidence,setRuntimeEvidence]=useState<any>(null);
  const [qaItemManifest,setQaItemManifest]=useState<any[]>([]);
  const qaItemManifestRef=useRef<any[]>([]);
  const [rhandCode,setRhandCode]=useState<string>(initialHands.RHAND);
  const [lhandCode,setLhandCode]=useState<string>(initialHands.LHAND);
  const [armorCode,setArmorCode]=useState(initialArmor);
  const [compositionEvidence,setCompositionEvidence]=useState<any>({status:'WAITING_FOR_WORLD'});
  const compositionEvidenceRef=useRef(compositionEvidence);
  compositionEvidenceRef.current=compositionEvidence;
  const [groundItemSet,setGroundItemSet]=useState<'CORE_12'|'FULL_20'>('FULL_20');
  const groundItemSetRef=useRef<'CORE_12'|'FULL_20'>('FULL_20');
  groundItemSetRef.current=groundItemSet;
  const qaGroundItemRootsRef=useRef<THREE.Group[]>([]);
  const compositionSelectionRef=useRef<{rhandCode:string;lhandCode:string;armorCode:string}>({rhandCode:initialHands.RHAND,lhandCode:initialHands.LHAND,armorCode:initialArmor});
  compositionSelectionRef.current={rhandCode,lhandCode,armorCode};
  const applyWorldQaCompositionRef=useRef<()=>void>(()=>{});
  const onRuntimeEvidenceRef=useRef(onRuntimeEvidence);
  useEffect(()=>{onRuntimeEvidenceRef.current=onRuntimeEvidence;},[onRuntimeEvidence]);
  useEffect(()=>{
    if(!authorityEquipment)return;
    setRhandCode(authorityEquipment.RHAND);setLhandCode(authorityEquipment.LHAND);setArmorCode(authorityEquipment.ARMOR);
  },[authorityEquipment?.RHAND,authorityEquipment?.LHAND,authorityEquipment?.ARMOR]);
  useEffect(()=>{
    let active=true;
    fetch('/api/item-production').then(response=>{if(!response.ok)throw Error(`item manifest HTTP ${response.status}`);return response.json();}).then(value=>{
      if(!active)return;
      const items=value.items??[]; qaItemManifestRef.current=items; setQaItemManifest(items);
    }).catch(error=>{if(active)setCompositionEvidence({status:'ITEM_MANIFEST_UNAVAILABLE',error:String(error)});});
    return()=>{active=false;};
  },[]);
  useEffect(()=>{applyWorldQaCompositionRef.current();},[rhandCode,lhandCode,armorCode,qaItemManifest,player.className]);
  useEffect(()=>{qaGroundItemRootsRef.current.forEach((root,index)=>{root.visible=groundItemSet==='FULL_20'||index<12;});},[groundItemSet]);
  const [monsterMovementQa,setMonsterMovementQa]=useState<any>({status:'IDLE',entityId:null});
  const [combatQa,setCombatQa]=useState<any>({status:'IDLE',classification:'QA_ROUTE_ONLY'});
  const combatQaTelemetryRef=useRef<any>({attackRequests:0,attackAccepted:0,attackRejectedOutOfRange:0,attackRejectedVertical:0,attackStarted:0,hitFrames:0,accuracyRolls:0,hits:0,misses:0,damageEvents:0,criticalEvents:0,hpDepletedEvents:0,duplicateHitEvents:0,duplicateDamageEvents:0,staleTargetEvents:0,invalidTargetEvents:0,invalidHpEvents:0,unexpectedNegativeHpEvents:0,animationStackEvents:0,stuckAttackEvents:0,nonFiniteEvents:0,playerRootDriftEvents:0,monsterRootDriftEvents:0,equipmentDriftEvents:0});
  const deathQaTelemetryRef=useRef<any>({deathTransitions:0,deathAnimationStarts:0,deathAnimationCompletes:0,duplicateDeathTransitions:0,duplicateDeathAnimations:0,attacksRejectedDying:0,attacksRejectedDead:0,corpseRemovals:0,corpseDarkeningEvents:0,corpseRoots:0,authorityLeaks:0,visualRootLeaks:0,animationLeaks:0,lateCallbackEvents:0,invalidLifecycleEvents:0,nonFiniteEvents:0,playerRootDrift:0,monsterRootDrift:0,playerRotationDrift:0,monsterRotationDrift:0,monsterScaleDrift:0,lastTransition:null,lastAnimationStart:null,lastAnimationComplete:null,lastDarkeningUpdate:null,lastRemoval:null});
  const selectedTargetRef = useRef<any>(null);
  const hoveredMonsterEntityIdRef=useRef<string|null>(null);
  const selectMonsterRef=useRef<(entity:any)=>void>(()=>{});
  const clearMonsterRef=useRef<()=>void>(()=>{});
  const attackTargetRef=useRef<()=>any>(()=>null);
  const hoverQaApiRef=useRef<any>(null);
  const cameraCycleRef=useRef<()=>void>(()=>{});
  const moveMonsterRef=useRef<(waypoint:'A'|'B'|'C')=>void>(()=>{});
  const resetMonsterRef=useRef<()=>void>(()=>{});
  useEffect(() => { selectedTargetRef.current = selectedTarget; }, [selectedTarget]);
  const followRef = useRef(true);
  const cameraModeRef = useRef<'ORIGINAL'|'DEBUG'>('ORIGINAL');
  const enterOriginalCameraRef = useRef<()=>void>(()=>{});
  const enterDebugCameraRef = useRef<()=>void>(()=>{});
  useEffect(() => { cameraModeRef.current = cameraMode; }, [cameraMode]);
  useEffect(() => { followRef.current = followCamera; }, [followCamera]);
  const motionRef = useRef('STAND');
  const playerMotionRuntimes = useRef<any>({});
  useEffect(() => { motionRef.current = motion; }, [motion]);

  useEffect(() => {
    const element = host.current;
    if (!element) return;
    hoverQaApiRef.current=null;
    // Selection and action feedback stay on the mesh; all ground rings stay off.
    const debugVisualIndicators=false;
    const canonicalItemRows:any[]=Array.isArray(canonicalItemCatalog)?canonicalItemCatalog:(canonicalItemCatalog as any).items??[];
    const canonicalGroundItemByCode=new Map(canonicalItemRows.filter(item=>typeof item?.code==='string').map(item=>[item.code.toUpperCase(),item]));
    if(authorityStore){
      const authorityMap=authorityStore.getSnapshot().map;
      if(authorityMap.mapId!==mapId)authorityStore.transitionMap(mapId);
      authorityStore.syncMapMonsterEntities(monsters);
    }
    const started = performance.now();
    const bindTraceId = `map-${mapId}-${started.toFixed(3)}`;
    let bindTraceSequence = 0;
    let bindTraceEntityId: string | null = null;
    const traceBinding = (event: string, status: string, details: Record<string, unknown> = {}) => {
      console.info('[player-bind]', JSON.stringify({timestamp: new Date().toISOString(), monotonicMs: performance.now(), traceId: bindTraceId, order: ++bindTraceSequence, mapId, entityId: bindTraceEntityId, event, status, ...details}));
    };
    traceBinding('route-map-selected', 'PASS', {route: '/lab/player-runtime', requestedMapId: mapId, stageAssetUrl});
    traceBinding('stage-manifest-provided', 'PASS', {source: 'static import passed as metadata prop', sha256: metadata.glb.sha256});
    traceBinding('stage-manifest-request', 'SKIPPED', {reason: 'manifest metadata is statically imported; no per-map browser request exists'});
    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#101820');
    const groundMoneyCoinTexture = new THREE.TextureLoader().load('/assets/ground-money/DRcoin.png');
    groundMoneyCoinTexture.colorSpace = THREE.SRGBColorSpace;
    const camera = new THREE.PerspectiveCamera(sourceProjectionFovDegrees(1), 1, 20, 4000);
    const renderer = new THREE.WebGLRenderer({antialias: true, powerPreference: 'high-performance'});
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    element.appendChild(renderer.domElement);
    const groundLootHoverLabel=document.createElement('div');
    groundLootHoverLabel.className='ground-loot-hover-label';
    groundLootHoverLabel.setAttribute('role','tooltip');
    element.appendChild(groundLootHoverLabel);
    const groundHoverRaycaster=new THREE.Raycaster();
    const groundHoverNdc=new THREE.Vector2();
    let hoveredGroundItemAuthorityId='';
    const altLootLabelLayer=document.createElement('div');
    altLootLabelLayer.className='ground-loot-alt-labels';
    altLootLabelLayer.setAttribute('aria-hidden','true');
    altLootLabelLayer.style.display='none';
    element.appendChild(altLootLabelLayer);
    const altLootLabelNodes=new Map<string,HTMLSpanElement>();
    const altLootLabelWorld=new THREE.Vector3();
    let altLootLabelsHeld=false;
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.enabled = false; // DEBUG CAMERA only; ORIGINAL uses source PlayD3D pose.
    scene.add(new THREE.HemisphereLight(0xd8ecff, 0x26313a, 1.35));
    const sun = new THREE.DirectionalLight(0xffffff, 1.5);
    sun.position.set(5000, 9000, 3500);
    scene.add(sun);
    let animation = 0;
    let buildHoverQaSnapshot:()=>any=()=>null;
    let minimapLastPublishedAt=-Infinity;
    let disposed = false;
    let firstRenderRecorded = false;
    let stageRoot: THREE.Object3D | undefined;
    const sourceStageMaterialCache = new Map<string, THREE.Material>();
    const sourceStageTextureVariants = new Set<THREE.Texture>();
    let sceneAxes: THREE.AxesHelper | null = null;
    let sourceTerrain: ReturnType<typeof createStageTerrainBinding>['terrain'];
    let terrainReferenceY = 0;
    const stageCenter = new THREE.Vector3();
    const sourceCameraTarget = new THREE.Vector3();
    const minimapCameraDirectionScratch = new THREE.Vector3();
    const cameraForwardScratch = new THREE.Vector3();
    const cameraRightScratch = new THREE.Vector3(1,0,0);
    const facingForwardScratch = new THREE.Vector3(0,0,-1);
    const playerWorldQuaternionScratch = new THREE.Quaternion();
    const pointerRaycaster = new THREE.Raycaster();
    const pointerNdcScratch = new THREE.Vector2();
    const playerWorldsScratch = new Map<string,Map<string,any>>();
    const sourceCameraPoseState: any = {...SOURCE_CAMERA_DEFAULTS};
    let lastProjectionKey = '';
    let cameraTickAccumulator = 0;
    let sourceCameraWheelPitchTarget: number|null = null;
    const cameraObstructionRaycaster = new THREE.Raycaster();
    const cameraKeys = {up:false,down:false,left:false,right:false,pageUp:false,pageDown:false};
    let rightDragPointer: {id:number;x:number;y:number}|null = null;
    let appliedRenderMode = 'TEXTURED';
    let appliedLightingMode = 'BASE';
    let markerRoot: THREE.Object3D | undefined;
    let playerRoot: THREE.Group | undefined;
    let v1VisualRoot: THREE.Group | undefined;
    let v1VisualRuntime: V1PlayerVisualRuntime | null = null;
    let v2VisualRoot: THREE.Group | undefined;
    let v2VisualRuntime: V2PlayerVisualRuntime | null = null;
    let v2Skeleton: Awaited<ReturnType<typeof loadSkeletonV2>> | null = null;
    let v2Pool: BonePool | null = null;
    let v2Allocation: ReturnType<BonePool['allocate']> | null = null;
    let v2Player: AnimationPlayerV2 | null = null;
    let v2Attachments: FighterAttachmentsV2 | null = null;
    let v2Models: LoadedV2Model[] = [];
    let v2Armor: LoadedV2Model | null = null;
    let v2Weapon: THREE.Object3D | null = null;
    let v2WeaponMount: THREE.Group | null = null;
    let v2Ready = false;
    let v2Enabled = runtimeV2PlayerFlag(process.env.PRISTON_RUNTIME_V2_PLAYER);
    let v2Requested = v2Enabled;
    let v2LastFallback = '';
    let v2FailureReason: string | null = null;
    let v2LastDebugAt = 0;
    let playerRuntimeDevControl: any = null;
    const v2Controller = new AbortController();
    const v2Flag = runtimeV2PlayerFlag(process.env.PRISTON_RUNTIME_V2_PLAYER);
    const playerRuntimes: {bones: any[]; objects: any[]; meshes: Map<number, any>; part: 'body'|'head'}[] = [];
    let baseBodyRecord: {scene:THREE.Object3D; runtimeRecord:any; objects:any[]; meshes:Map<number, any>} | null = null;
    let activeArmorScene: THREE.Object3D | null = null;
    let activeArmorCode = 'NONE';
    let compositionRevision = 0;
    const qaAttachmentRoots = new Map<string,{code:string;sourceObject:string;root:THREE.Group}>();
    let qaCounters = createWorldSoakTelemetry();
    let previousQaSample: any = null;
    let animationMismatchFrames = 0;
    let lastAcceptedTerrainY: number | null = null;
    let lastEquipmentDrift = {translation:0,rotationDegrees:0,scale:0,matrixResidual:0,attachments:0};
    const maxEquipmentDrift = {translation:0,rotationDegrees:0,scale:0,matrixResidual:0};
    let maxFacingErrorSinceSample=0,movedSinceSample=false;
    let maxFacingErrorEvidence:any=null;
    let facingLogicalTick=0;
    const facingTelemetry={meaningfulFacingSamples:0,arrivalQuantizationSamples:0,rejectedTransitionSamples:0,legacyWarningsReclassified:0,maxMeaningfulAngularError:0};
    let lastAnyTerrainQueryValid:boolean|null=null;
    let lastMoveTerrainQueryValid:boolean|null=null;
    let lastMoveAttemptTerrainValid:boolean|null=null;
    let lastMoveResult='IDLE';
    let latestMovementTickDiagnostic:any=null;
    const recordMovementTickDiagnostic=(tick:any,input:'WASD'|'MOUSE'|'NONE')=>{
      const delta=tick.actualSourceDelta??{x:0,z:0};
      latestMovementTickDiagnostic={input,heading:tick.sourceHeading,previousSourceFixed:tick.previousSourceFixed??null,
        sourceFixedPosition:tick.sourceFixedPosition??null,distanceFixed:Math.hypot(delta.x??0,delta.z??0),
        distanceWorld:Math.hypot(delta.x??0,delta.z??0)/SOURCE_FIXED_ONE,moveResult:tick.moveResult??null,atMs:performance.now()};
    };
    const recordQaEvents = (events:Record<string,number>) => { qaCounters = addWorldSoakEvents(qaCounters, events); };
    const monsterRoots: THREE.Group[] = [];
    const qaGroundItemRoots: THREE.Group[] = [];
    const groundDropVisuals = new Map<string,{root:THREE.Group;record:any;active:boolean}>();
    const groundMoneyVisuals = new Map<string,{root:THREE.Group;record:any;active:boolean}>();
    const updateAltLootLabels=(width:number,height:number)=>{
      if(!altLootLabelsHeld){altLootLabelLayer.style.display='none';return;}
      altLootLabelLayer.style.display='block';
      const currentMapInstanceId=authorityStore?.getSnapshot?.().map?.mapInstanceId;
      const visibleIds=new Set<string>();
      for(const [identity,visual] of groundDropVisuals){
        const item=visual.root.userData?.groundLootInstance;
        if(!visual.active||visual.root.parent!==scene||!item||item.mapInstanceId!==currentMapInstanceId)continue;
        const distance=Math.hypot(visual.record.sourceFixedPosition?.x-movement.x,visual.record.sourceFixedPosition?.z-movement.z)/SOURCE_FIXED_ONE;
        if(!Number.isFinite(distance)||distance>450)continue;
        const world=visual.root.getWorldPosition(altLootLabelWorld);
        world.y+=.35;
        const projected=world.project(camera);
        if(projected.z < -1||projected.z>1||Math.abs(projected.x)>1.08||Math.abs(projected.y)>1.08)continue;
        let node=altLootLabelNodes.get(identity);
        if(!node){node=document.createElement('span');node.className='ground-loot-alt-label';altLootLabelLayer.appendChild(node);altLootLabelNodes.set(identity,node);}
        const code=String(item.itemCode??visual.record.itemCode??'');
        const definition=canonicalGroundItemByCode.get(code.toUpperCase());
        node.textContent=`${definition?.displayName??definition?.name??code} · ${code}`;
        node.style.left=`${(projected.x*.5+.5)*width}px`;
        node.style.top=`${(.5-projected.y*.5)*height}px`;
        node.style.display='block';
        visibleIds.add(identity);
      }
      for(const [id,visual] of groundMoneyVisuals){
        const money=visual.root.userData?.groundMoneyInstance;
        if(!visual.active||visual.root.parent!==scene||!money||money.mapInstanceId!==currentMapInstanceId)continue;
        const distance=Math.hypot(visual.record.sourceFixedPosition?.x-movement.x,visual.record.sourceFixedPosition?.z-movement.z)/SOURCE_FIXED_ONE;
        if(!Number.isFinite(distance)||distance>450)continue;
        const world=visual.root.getWorldPosition(altLootLabelWorld);world.y+=.45;
        const projected=world.project(camera);
        if(projected.z < -1||projected.z>1||Math.abs(projected.x)>1.08||Math.abs(projected.y)>1.08)continue;
        const identity=`MONEY:${id}`;
        let node=altLootLabelNodes.get(identity);
        if(!node){node=document.createElement('span');node.className='ground-loot-alt-label ground-loot-alt-label--money';altLootLabelLayer.appendChild(node);altLootLabelNodes.set(identity,node);}
        node.textContent=`${money.amount} ${SOURCE_GOLD_CURRENCY_NAME}`;
        node.style.left=`${(projected.x*.5+.5)*width}px`;node.style.top=`${(.5-projected.y*.5)*height}px`;node.style.display='block';visibleIds.add(identity);
      }
      for(const [identity,node] of altLootLabelNodes)if(!visibleIds.has(identity))node.style.display='none';
    };
    const lootVisualAuthorityIdsCreated=new Set<string>();
    const moneyVisualAuthorityIdsCreated=new Set<string>();
    let publishGroundLootVisualEvidence:()=>any=()=>null;
    let lootTelemetryPublishFailureReported=false;
    const publishGroundLootVisualEvidenceSafely=()=>{
      try{return publishGroundLootVisualEvidence();}
      catch(error){
        if(!lootTelemetryPublishFailureReported){lootTelemetryPublishFailureReported=true;console.warn('[loot-telemetry] visual evidence publish failed',error);}
        return null;
      }
    };
    let lastPickupTelemetry:any=null;
    let lastPointerInteraction:any=null;
    let unsubscribeGroundLoot:(()=>void)|null=null;
    const lootVisualDiagnostics={rootsCreated:0,rootsRemoved:0,assetFailures:0,terrainFailures:0,duplicateVisualRejects:0,driftEvents:0,
      maxPositionDrift:0,maxRotationDrift:0,maxScaleDrift:0};
    qaGroundItemRootsRef.current=[];
    let runtimeTraceApi:any=null;
    let traceRuntimeEvent:(type:string,details?:any)=>void=()=>{};
    const qaSceneIsolationVisibility = new Map<THREE.Object3D, boolean>();
    const restoreQaSceneIsolation = () => {
      const restoredCount=qaSceneIsolationVisibility.size;
      for (const [object, visible] of qaSceneIsolationVisibility) object.visible = visible;
      qaSceneIsolationVisibility.clear();
      if(restoredCount)traceRuntimeEvent('QA_SCENE_ISOLATION_RESTORED',{restoredObjectCount:restoredCount,
        stageRootAttached:Boolean(stageRoot?.parent===scene),stageRootVisible:stageRoot?.visible??false});
    };
    const isolateQaSceneObject = (target: THREE.Object3D | null) => {
      restoreQaSceneIsolation();
      if (!target) return;
      const keep = new Set<THREE.Object3D>();
      for (let object: THREE.Object3D | null = target; object; object = object.parent) keep.add(object);
      target.traverse(object => keep.add(object));
      scene.traverse(object => {
        qaSceneIsolationVisibility.set(object, object.visible);
        if (object !== scene && !(object instanceof THREE.Light) && !keep.has(object)) object.visible = false;
      });
      traceRuntimeEvent('QA_SCENE_ISOLATION_CHANGED',{targetType:target.type,stageRootAttached:Boolean(stageRoot?.parent===scene),
        stageRootVisible:stageRoot?.visible??false});
    };
    const qaCameraApi = targetingOnly && mapId === 19 ? {
      version: 1,
      inspectGroundItems: (view: string | null = null) => {
        camera.updateMatrixWorld(true);
        const frustum = new THREE.Frustum().setFromProjectionMatrix(
          new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
        );
        const items = qaGroundItemRoots.map(root => {
          root.updateWorldMatrix(true, true);
          const rootBounds = new THREE.Box3().setFromObject(root);
          const meshes: any[] = [];
          root.traverse(node => {
            if (!(node instanceof THREE.Mesh)) return;
            node.updateWorldMatrix(true, false);
            const bounds = new THREE.Box3().setFromObject(node);
            const materials = (Array.isArray(node.material) ? node.material : [node.material]).map((material: any) => ({
              name: material.name || null,
              side: material.side,
              transparent: material.transparent,
              alphaTest: material.alphaTest,
              texture: material.map ? {
                name: material.map.name || null,
                url: material.map.image?.currentSrc || material.map.image?.src || null,
              } : null,
            }));
            const position = node.geometry.getAttribute('position');
            meshes.push({
              name: node.name || null,
              visible: node.visible,
              frustumCulled: node.frustumCulled,
              intersectsFrustum: frustum.intersectsBox(bounds),
              triangles: node.geometry.index ? node.geometry.index.count / 3 : (position?.count ?? 0) / 3,
              bounds: {min: bounds.min.toArray(), max: bounds.max.toArray(), size: bounds.getSize(new THREE.Vector3()).toArray()},
              materials,
            });
          });
          return {
            code: root.userData.qaGroundItem?.code ?? root.name,
            sourceModel: root.userData.qaGroundItem?.sourceModel ?? null,
            status: meshes.length ? 'LOADED' : 'LOADING',
            visible: root.visible,
            root: {position: root.position.toArray(), rotation: root.rotation.toArray(), scale: root.scale.toArray()},
            bounds: {min: rootBounds.min.toArray(), max: rootBounds.max.toArray(), size: rootBounds.getSize(new THREE.Vector3()).toArray()},
            intersectsFrustum: frustum.intersectsBox(rootBounds),
            meshCount: meshes.length,
            triangleCount: meshes.reduce((sum, mesh) => sum + mesh.triangles, 0),
            meshes,
          };
        });
        return {
          mapId,
          view,
          camera: {position: camera.position.toArray(), target: controls.target.toArray(), up: camera.up.toArray(), fov: camera.fov, aspect: camera.aspect, near: camera.near, far: camera.far},
          items,
          renderer: {...renderer.info.render, glError: renderer.getContext().getError()},
        };
      },
      inspectWorldComposition: () => {
        playerRoot?.updateWorldMatrix(true, true);
        const describeObject = (root: THREE.Object3D) => {
          root.updateWorldMatrix(true, true);
          const bounds = new THREE.Box3().setFromObject(root);
          let triangleCount = 0;
          let meshCount = 0;
          const meshes: any[] = [];
          root.traverse(node => {
            if (!(node instanceof THREE.Mesh)) return;
            meshCount += 1;
            node.updateWorldMatrix(true, false);
            const box = new THREE.Box3().setFromObject(node);
            const position = node.geometry.getAttribute('position');
            const materials = (Array.isArray(node.material) ? node.material : [node.material]).map((material: any) => ({
              name: material.name || null,
              side: material.side,
              transparent: material.transparent,
              texture: material.map ? {name: material.map.name || null, imageWidth: material.map.image?.width ?? null, imageHeight: material.map.image?.height ?? null} : null,
            }));
            const triangles = node.geometry.index ? node.geometry.index.count / 3 : (position?.count ?? 0) / 3;
            triangleCount += triangles;
            meshes.push({name: node.name || null, visible: node.visible, frustumCulled: node.frustumCulled, triangles, bounds: {min: box.min.toArray(), max: box.max.toArray(), size: box.getSize(new THREE.Vector3()).toArray()}, materials});
          });
          return {visible: root.visible, parent: root.parent?.name || root.parent?.type || null, localPosition: root.position.toArray(), localRotation: [root.rotation.x, root.rotation.y, root.rotation.z], localScale: root.scale.toArray(), matrix: root.matrix.toArray(), matrixWorld: root.matrixWorld.toArray(), bounds: {min: bounds.min.toArray(), max: bounds.max.toArray(), size: bounds.getSize(new THREE.Vector3()).toArray()}, meshCount, triangleCount, meshes};
        };
        const playerObject = playerRoot ? describeObject(playerRoot) : null;
        const armor = activeArmorScene ? {code: activeArmorCode, ...describeObject(activeArmorScene)} : {code: activeArmorCode, loaded: false};
        const attachments = Object.fromEntries([...qaAttachmentRoots].map(([hand, value]) => [hand, {code: value.code, hand, sourceObject: value.sourceObject, ...describeObject(value.root)}]));
        const parts = playerRuntimes.map(runtime => ({part: runtime.part, objectCount: runtime.objects.length, boneCount: runtime.bones.length, sourceBones: runtime.bones.map((bone: any) => bone.name).filter(Boolean), meshCount: runtime.meshes.size}));
        return {evidenceClass: 'QA_ONLY', className: player.className, mapId, bound: playerBindingBound, compositionEvidence: compositionEvidenceRef.current, player: playerObject, parts, armor, attachments, animation: motionRef.current, equipmentDrift: lastEquipmentDrift, equipmentDriftMaximum: {...maxEquipmentDrift}};
      },
      setPlayerInspectionView: (view: string) => {
        if (cameraModeRef.current !== 'DEBUG' || followRef.current) throw new Error('Player inspection camera requires DEBUG mode with Follow Camera OFF');
        if (!playerRoot) throw new Error('Player render root is not loaded');
        const directions: Record<string, number[]> = {front: [0, 0.35, 1], back: [0, 0.35, -1], left: [-1, 0.35, 0], right: [1, 0.35, 0], high: [0, 1, 0.05]};
        const vector = directions[view];
        if (!vector) throw new Error(`Unsupported player inspection view: ${view}`);
        playerRoot.updateWorldMatrix(true, true);
        const bounds = new THREE.Box3().setFromObject(playerRoot);
        const target = bounds.getCenter(new THREE.Vector3());
        const size = bounds.getSize(new THREE.Vector3());
        const direction = new THREE.Vector3(vector[0], vector[1], vector[2]).normalize();
        const distance = Math.max(24, size.length() * 2.6);
        const enableDamping = controls.enableDamping;
        controls.enableDamping = false;
        camera.up.set(0, 1, 0);
        if (view === 'high') camera.up.set(0, 0, -1);
        camera.position.copy(target).addScaledVector(direction, distance);
        controls.target.copy(target);
        camera.near = Math.max(0.05, distance / 1000);
        camera.far = Math.max(4000, distance * 4);
        camera.lookAt(target);
        camera.updateProjectionMatrix();
        controls.update();
        camera.position.copy(target).addScaledVector(direction, distance);
        camera.lookAt(target);
        camera.updateMatrixWorld(true);
        controls.enableDamping = enableDamping;
        renderer.render(scene, camera);
        return (window as any).__WORLD_ACCEPTANCE_QA__.inspectWorldComposition();
      },
      setPlayerInspectionMotion: (requestedMotion: string | null) => {
        if (!targetingOnly) throw new Error('Inspection motion is QA-only');
        const selected = requestedMotion?.toUpperCase() ?? 'STAND';
        if (!['STAND', 'WALK', 'RUN'].includes(selected)) throw new Error(`Unsupported player inspection motion: ${requestedMotion}`);
        qaInspectionMotionRef.current = selected === 'STAND' ? null : selected;
        motionRef.current = selected;
        setMotion(selected);
        return (window as any).__WORLD_ACCEPTANCE_QA__.inspectWorldComposition();
      },
      setPlayerInspectionIsolation: (enabled: boolean) => {
        if (enabled && !playerRoot) throw new Error('Player render root is not loaded');
        isolateQaSceneObject(enabled ? (playerRoot ?? null) : null);
        renderer.render(scene, camera);
        return (window as any).__WORLD_ACCEPTANCE_QA__.inspectWorldComposition();
      },
      setEquipmentInspectionIsolation: (hand: string | null) => {
        restoreQaSceneIsolation();
        if (hand !== null) {
          const attachment = qaAttachmentRoots.get(hand);
          if (!attachment) throw new Error(`Equipment attachment ${hand} is not loaded`);
          isolateQaSceneObject(attachment.root);
        }
        renderer.render(scene, camera);
        return (window as any).__WORLD_ACCEPTANCE_QA__.inspectWorldComposition();
      },
      setGroundItemIsolation: (code: string | null) => {
        restoreQaSceneIsolation();
        if (code !== null) {
          const root = qaGroundItemRoots.find(candidate => candidate.userData.qaGroundItem?.code === code);
          if (!root) throw new Error(`Ground item ${code} is not loaded in the Map 19 QA scene`);
          isolateQaSceneObject(root);
        }
        renderer.render(scene, camera);
        return (window as any).__WORLD_ACCEPTANCE_QA__.inspectGroundItems();
      },
      setGroundItemView: (code: string, view: string) => {
        if (cameraModeRef.current !== 'DEBUG' || followRef.current) throw new Error('Ground-item camera probe requires DEBUG mode with Follow Camera OFF');
        const root = qaGroundItemRoots.find(candidate => candidate.userData.qaGroundItem?.code === code);
        if (!root) throw new Error(`Ground item ${code} is not loaded in the Map 19 QA scene`);
        const directions: Record<string, number[]> = {
          front: [0, 0.6, 1], back: [0, 0.6, -1], left: [-1, 0.6, 0], right: [1, 0.6, 0],
          high: [0, 1, 0.05], low: [0.2, 0.12, -1],
        };
        const vector = directions[view];
        if (!vector) throw new Error(`Unsupported ground-item view: ${view}`);
        root.updateWorldMatrix(true, true);
        const bounds = new THREE.Box3().setFromObject(root);
        const target = bounds.getCenter(new THREE.Vector3());
        const size = bounds.getSize(new THREE.Vector3());
        const distance = Math.max(size.length() < 1 ? 4 : 25, size.length() * 3);
        const direction = new THREE.Vector3(vector[0], vector[1], vector[2]).normalize();
        const enableDamping = controls.enableDamping;
        controls.enableDamping = false;
        camera.up.set(0, 1, 0);
        if (view === 'high') camera.up.set(0, 0, -1);
        camera.position.copy(target).addScaledVector(direction, distance);
        controls.target.copy(target);
        camera.near = Math.max(0.05, distance / 1000);
        camera.far = Math.max(4000, distance * 4);
        camera.lookAt(target);
        camera.updateProjectionMatrix();
        controls.update();
        camera.position.copy(target).addScaledVector(direction, distance);
        camera.lookAt(target);
        camera.updateMatrixWorld(true);
        controls.enableDamping = enableDamping;
        renderer.render(scene, camera);
        return (window as any).__WORLD_ACCEPTANCE_QA__.inspectGroundItems(view);
      },
    } : null;
    if (qaCameraApi) (window as any).__WORLD_ACCEPTANCE_QA__ = qaCameraApi;
    const monsterSelectionRing=new THREE.Mesh(new THREE.RingGeometry(.82,1.04,32),new THREE.MeshBasicMaterial({color:0xe0c16e,side:THREE.DoubleSide,depthWrite:false,transparent:true,opacity:.82}));
    monsterSelectionRing.rotation.x=-Math.PI/2;monsterSelectionRing.visible=false;monsterSelectionRing.userData.qaTargetHighlight=true;monsterSelectionRing.userData.classification='WEB_INVENTED_DEBUG_ONLY';scene.add(monsterSelectionRing);
    const monsterSelectionRingWorld=new THREE.Vector3();
    const floatingCombatWorld=new THREE.Vector3();
    const createMonsterRecord=(entity:any)=>({entity:{...entity,sourceFixedPosition:{...entity.sourceFixedPosition},worldPosition:{...entity.worldPosition},movementState:'IDLE',destinationSourceFixed:null,movementMode:null,animationState:'STAND',lifecycleState:'ALIVE'},spawnSourceFixed:{...entity.sourceFixedPosition},authorityInstanceId:authorityStore?.getMonsterForEntity(entity.id)?.authorityInstanceId??null,root:null as THREE.Group|null,visualTemplate:null as THREE.Object3D|null,runtime:null as any,visualReady:false,meshes:new Map<number,THREE.Mesh>(),worldsScratch:new Map<string,any>(),corpseDarkeningUniforms:[] as {value:number}[],corpseDarkeningMaterials:[] as THREE.Material[],patternSize:entity.mapId===19&&entity.monsterCode===MAP19_MONSTER_SPAWN_SOURCE.monsterCode?MAP19_MONSEN_PATTERN_SIZE:null as any,motionCatalog:[] as any[],animationFrame:8000,currentAnimation:'STAND',poseDirty:true,telemetry:null as any,aggroState:'IDLE',returningToSpawn:false,chaseDestination:null as any,attackResolved:false,attackCycleId:null as string|null,attackCycleStartedAt:0,monsterAttackSerial:0,aiDiagnostics:{monsterAiRegistered:false,monsterAiTickCount:0,monsterState:'IDLE',distanceToPlayer:null,aggroEligible:false,attackEligible:false,lastAiTickAt:null,lastAttackCycleAt:null,lastAttackResolution:null,lastAttackCancellationReason:null},deathAnimationEventId:null as string|null,deathAnimationStartedEventId:null as string|null,deathAnimationCompleteEventId:null as string|null,deathVisualRemoved:false,deathRootStart:null as any,deathCaptureFrameTarget:null as number|null,deathCapturePaused:false,corpseDarkeningFrameCounter:null as number|null,corpseDarkeningOffset:0,corpseDarkeningEvents:0,selectionFeedbackActive:false,selectionOutlineOffsetRatio:0});
    const monsterRuntimeRecords = monsters.map(createMonsterRecord);
    let hoverQaAssignments:{A:string|null;B:string|null}={A:null,B:null};
    let hoverQaFixtureStatus='AGUARDANDO PREPARAÇÃO';
    let hoverQaDistancePreset:number|null=null;
    let hoverQaPointerState:any={clientX:null,clientY:null,ndcX:null,ndcY:null,raycast:null};
    const starterRespawnTimers=new Map<string,number>();
    const starterRespawnGenerations=new Map<string,number>();
    const starterSpawnBySlot=new Map(monsters.filter((entity:any)=>entity.spawnClassification==='PRISONIDLE_GAMEPLAY_ENCOUNTERS').map((entity:any)=>[entity.gameplayEncounterRef,entity]));
    let starterEncounterReadabilityLogged=false;
    const monsterById = new Map(monsterRuntimeRecords.map((record:any)=>[record.entity.id,record]));
    const cancelMonsterAttackCycle=(record:any,authority:any=authorityStore?.getMonsterForEntity(record.entity.id),reason='CANCELLED_BY_RUNTIME')=>{
      const attackEventId=record.attackCycleId;
      if(attackEventId)authorityStore?.cancelMonsterAttackCycle?.(authority?.authorityInstanceId??record.authorityInstanceId,{
        attackEventId,expectedMapInstanceId:authority?.mapInstanceId??authorityStore?.getSnapshot?.().map?.mapInstanceId});
      if(attackEventId&&record.aiDiagnostics){record.aiDiagnostics.attackCancelReason=reason;record.aiDiagnostics.lastAttackCancellationReason=reason;}
      record.attackCycleId=null;record.attackCycleStartedAt=0;record.attackResolved=false;
    };
    const disposeMonsterVisual=(record:any)=>{
      if(record.deathVisualRemoved)return false;
      const root=record.root as THREE.Group|null;
      if(root){
        root.removeFromParent();
        markerGeometryDispose(root);
        root.clear();
        const index=monsterRoots.indexOf(root);
        if(index>=0)monsterRoots.splice(index,1);
      }
      if(selectedTargetRef.current?.id===record.entity.id)monsterSelectionRing.visible=false;
      record.root=null;record.meshes.clear();record.poseDirty=false;record.telemetry=null;record.deathVisualRemoved=true;
      return true;
    };
    const combatStateForEntity=(entityId:string)=>{
      const authority=authorityStore?.getMonsterForEntity(entityId);
      if(!authority)return null;
      return {...createMonsterCombatState({sourceStats:MAP19_MONSEN_COMBAT_SOURCE,mapId:authority.mapId}),currentHp:authority.currentHp,maxHp:authority.maxHp,state:authority.state,
        defence:authority.defence,absorption:authority.absorption,level:authority.level,authorityInstanceId:authority.authorityInstanceId,mapInstanceId:authority.mapInstanceId};
    };
    const monsterMainAccumulator = {value:0};
    const runtimePoseDiagnostics:any={sampledMotion:null,sampledSourceTime:null,poseAppliedMotion:null,bonePoseVersion:0,runtimeBoneCount:0,applicationCount:0,lastAppliedAt:null,
      lastRunPoseSampleAt:null,runBoneMatrixSamples:[],runBoneMatrixDelta:null,runVertexSamples:[],runVertexDelta:null,positionAttributeUpdates:0};
    let playerStarted = 0;
    let playerMotionStartedAt = 0;
    let lastQaDebugUpdateAt=0;
    let hoverQaSnapshotPublishedAt=0;
    let lastQaTargetDistanceUpdateAt=0;
    let playerBindingBound = false;
    let firstPlayerRenderRecorded = false;
    let lastBindingMissingSignature = '';
    const playerSpawn = {...toMap19PlayerSpawn(playerEntry), mapId};
    const beginPlayerMotion=(nextMotion:string,now:number)=>{
      const previousMotion=motionRef.current;
      if(previousMotion===nextMotion)return;
      motionRef.current=nextMotion;
      // ChangeMotion resets the source animation to StartFrame on each real
      // motion transition. Phase continuity is only valid while the state stays
      // unchanged (handled by the early return above).
      playerMotionStartedAt=sourceCharacterAnimationTransitionStartedAt({currentMotion:previousMotion,nextMotion,currentStartedAtMs:playerMotionStartedAt,nowMs:now});
      traceRuntimeEvent('MOTION_STATE_CHANGED',{from:previousMotion,to:nextMotion,startedAtMs:playerMotionStartedAt});
      if(nextMotion==='RUN')traceRuntimeEvent('RUN_MOTION_STARTED',{from:previousMotion,to:nextMotion,clockReset:true});
      if(previousMotion==='RUN'&&nextMotion!=='RUN')traceRuntimeEvent('RUN_MOTION_STOPPED',{from:previousMotion,to:nextMotion});
      if(['WALK','RUN'].includes(previousMotion)&&['WALK','RUN'].includes(nextMotion))traceRuntimeEvent('RUN_MOTION_CLOCK_RESET',{from:previousMotion,to:nextMotion,startedAtMs:playerMotionStartedAt});
      setMotion(nextMotion);
    };
    // Gameplay owns the canonical world position; the Three root is only a
    // derived render boundary. Existing movement state remains source-fixed.
    let playerEntity: any = playerEntityFromSourceFixed({id: 'fighter-player', characterClass: player.className, mapId, sourcePosition: {x: playerSpawn.engineX, y: playerSpawn.engineY, z: playerSpawn.engineZ}, facing: initialFacing, animationState: 'STAND'});
    const runtimeQaApi=process.env.NODE_ENV==='development'?{version:1,snapshot:()=>{
      const snapshot=authorityStore?.getSnapshot?.();
      const playerFixed={x:Math.trunc(movement.x),y:Math.trunc(movement.y),z:Math.trunc(movement.z)};
      const playerWorld=sourceFixedToWorld(playerFixed);
      const controller=autoHuntController?.getSnapshot?.()??null;
      const nearestStarter=monsterRuntimeRecords.filter((record:any)=>record.entity.spawnClassification==='PRISONIDLE_GAMEPLAY_ENCOUNTERS')
        .map((record:any)=>({record,distance:record.aiDiagnostics?.horizontalDistanceWorld??Infinity})).sort((a:any,b:any)=>a.distance-b.distance)[0]?.record??null;
      const nearestDiag=nearestStarter?.aiDiagnostics??{};
      const runClip:any=player.motions.RUN,visualClip:any=player.motions[motionRef.current]??player.stand;
      const sampledFrame=runtimePoseDiagnostics.sampledSourceTime;
      const animationPhase=Number.isFinite(sampledFrame)&&visualClip.endFrame>visualClip.startFrame
        ?(((sampledFrame/visualClip.frameUnit-visualClip.startFrame)/(visualClip.endFrame-visualClip.startFrame))%1+1)%1:null;
      const sourceKeyFrame=Number.isFinite(sampledFrame)&&Number.isFinite(visualClip.frameUnit)&&visualClip.frameUnit>0
        ?sampledFrame/visualClip.frameUnit:null;
      const currentAuthority=nearestStarter?authorityStore?.getMonsterForEntity?.(nearestStarter.entity.id)??null:null;
      const playerRender=playerRenderSnapshot();
      const inputType=keys.w||keys.a||keys.s||keys.d||actionKeys.up||actionKeys.left||actionKeys.down||actionKeys.right?'WASD':
        movementTarget||activeClick||movementIntent?.getSnapshot?.().owner==='CLICK_MOVE'?'MOUSE':'NONE';
      const qaPreviewMotion=targetingOnly&&snapshot?.character?.state==='ALIVE'&&qaInspectionMotionRef.current&&inputType==='NONE'&&
        !movementTarget&&playerEntity.movementState!=='MOVING'?qaInspectionMotionRef.current:null;
      const requestedMotion=snapshot?.character?.state==='DEAD'?(player.motions.DEAD?'DEAD':'STAND'):
        snapshot?.character?.state==='RESPAWNING'?'STAND':attackUntil>performance.now()?'ATTACK':qaPreviewMotion??movement.motion;
      const partMotion=(part:'body'|'head')=>{
        const dynamic=playerMotionRuntimes.current[part];
        return dynamic?.runtime?.motions?.[motionRef.current]?.bones?.length?motionRef.current:'STAND';
      };
      const partFrame=(part:'body'|'head')=>{
        if(!playerRender?.parts?.some((runtime:any)=>runtime.part===part))return null;
        // Body and head are sampled from this same clock/frame in the render loop.
        return sourceKeyFrame;
      };
      const cameraTarget=cameraModeRef.current==='DEBUG'?controls.target:sourceCameraTarget;
      const cameraForward=camera.getWorldDirection(new THREE.Vector3());
      return {mapId,mapInstanceId:snapshot?.map?.mapInstanceId??null,playerAuthority:{state:snapshot?.character?.state??null,currentHp:snapshot?.character?.currentHp??null,maxHp:snapshot?.character?.maxHp??null,experience:snapshot?.character?.experience??null},
        player:{canonicalFixed:playerFixed,world:playerWorld,render:playerRoot?.position.toArray()??null,motion:motionRef.current,
          sourceMotionIndex:visualClip.index??null,sourceKeyFrame,animationPhase,
          bonePoseVersion:runtimePoseDiagnostics.bonePoseVersion,poseChanging:motionRef.current==='RUN'&&Number.isFinite(runtimePoseDiagnostics.runBoneMatrixDelta)&&runtimePoseDiagnostics.runBoneMatrixDelta>1e-6,
          hp:snapshot?.character?.currentHp??null,maxHp:snapshot?.character?.maxHp??null,
          movementState:playerEntity.movementState,destinationFixed:playerEntity.destinationSourceFixed?{...playerEntity.destinationSourceFixed}:null,
          requestedMotion,effectiveMotion:motionRef.current,previewMotion:qaInspectionMotionRef.current,frameTimerMs:Math.max(0,performance.now()-playerMotionStartedAt),
          bodyMotion:partMotion('body'),headMotion:partMotion('head'),poseAppliedMotion:runtimePoseDiagnostics.poseAppliedMotion,
          bodyFrame:partFrame('body'),headFrame:partFrame('head'),
          inputType,moving:playerEntity.movementState==='MOVING',movementMode:playerEntity.movementMode??'WALK',heading:playerEntity.facing,
          lastMovementTick:latestMovementTickDiagnostic,
          intentOwner:movementIntent?.getSnapshot?.()??{owner:'NONE',revision:0},heldKeys:{w:keys.w,a:keys.a,s:keys.s,d:keys.d,shift:keys.shift,arrows:{up:actionKeys.up,left:actionKeys.left,down:actionKeys.down,right:actionKeys.right}}},
        model:playerRender,
        autoHunt:controller?{enabled:controller.enabled,state:controller.state,homeFixed:controller.homePosition,
          homeWorld:controller.homePosition?sourceFixedToWorld(controller.homePosition):null,homeMovementDestination:activeAutoHuntReturn&&playerEntity.destinationSourceFixed?{...playerEntity.destinationSourceFixed}:null,
          rangeLevel:controller.rangeLevel,selectedRadius:controller.homeRadius,distanceFromHome:controller.distanceFromHome,
          targetId:controller.currentTargetId,targetAuthorityId:controller.currentTargetAuthorityId,lootId:controller.currentLootEntityId,lootKind:controller.currentLootKind,
          lastTransition:controller.lastTransition,lastStopReason:controller.lastStopReason}:null,
        nearestMonster:nearestStarter?{slotId:nearestStarter.entity.gameplayEncounterRef,entityId:nearestStarter.entity.id,
          authorityId:currentAuthority?.authorityInstanceId??null,spawnClassification:currentAuthority?.spawnClassification??nearestStarter.entity.spawnClassification??null,
          combatContractReady:currentAuthority?.combatContractReady===true,aiContractStatus:currentAuthority?.aiContractStatus??null,sight:currentAuthority?.sight??null,
          hp:currentAuthority?.currentHp??null,maxHp:currentAuthority?.maxHp??null,
          state:nearestStarter.aggroState,distanceWorld:nearestDiag.horizontalDistanceWorld,verticalDistanceWorld:nearestDiag.verticalDistanceWorld,
          aggroEligible:nearestDiag.aggroEligible,attackEligible:nearestDiag.attackEligible,
          attackCycleId:nearestDiag.attackCycleId,impactDueAt:nearestDiag.impactDueAt,impactResolvedAt:nearestDiag.impactResolvedAt,
          lastHit:nearestDiag.lastAttackResolution,damage:nearestDiag.finalDamage,hpBefore:nearestDiag.playerHpBefore,hpAfter:nearestDiag.playerHpAfter}:null,
        camera:{position:camera.position.toArray(),target:cameraTarget.toArray(),mode:cameraModeRef.current,
          distance:camera.position.distanceTo(cameraTarget),pitch:sourceCameraPoseState.pitch,yaw:sourceCameraPoseState.yaw,
          sourceMode:sourceCameraPoseState.mode,sourceDistance:sourceCameraPoseState.distance,worldPitchDegrees:Math.asin(Math.max(-1,Math.min(1,-cameraForward.y)))*180/Math.PI,
          worldYawDegrees:Math.atan2(cameraForward.x,cameraForward.z)*180/Math.PI,near:camera.near,far:camera.far,fov:camera.fov,zoom:camera.zoom,
          playerInFrustum:playerRender?.culling?.frustumIntersectsBox??false},
        lifecycle:{state:snapshot?.character?.state??null,hp:snapshot?.character?.currentHp??null,maxHp:snapshot?.character?.maxHp??null,
          alive:snapshot?.character?.state==='ALIVE',dead:snapshot?.character?.state==='DEAD',attacking:attackUntil>performance.now(),respawning:snapshot?.character?.state==='RESPAWNING'},
        world:{stageReady:Boolean(stageRoot&&sourceTerrain),stageRootVisible:stageRoot?.visible??false,stageRootAttached:Boolean(stageRoot?.parent===scene),mapInstanceId:snapshot?.map?.mapInstanceId??null,
          autoHuntRangeRingVisible:autoHuntRangeRing?.visible??false,autoHuntRangeRingRadius:autoHuntVisualRadius},
        starterMonsens:monsterRuntimeRecords.filter((record:any)=>record.entity.spawnClassification==='PRISONIDLE_GAMEPLAY_ENCOUNTERS').map((record:any)=>{
          const authority=authorityStore?.getMonsterForEntity?.(record.entity.id)??null,diag=record.aiDiagnostics??{};
          return {slotId:record.entity.gameplayEncounterRef??null,entityId:record.entity.id,authorityId:authority?.authorityInstanceId??record.authorityInstanceId??null,
            renderEntityId:record.entity.id,authorityInstanceId:authority?.authorityInstanceId??record.authorityInstanceId??null,
            encounterSlotId:record.entity.gameplayEncounterRef??null,mapInstanceId:authority?.mapInstanceId??record.entity.mapInstanceId??null,
            aiRegistered:Boolean(diag.monsterAiRegistered&&authority?.entityId===record.entity.id),monsterAiRegistered:Boolean(diag.monsterAiRegistered&&authority?.entityId===record.entity.id),
            aiTickCount:diag.monsterAiTickCount??0,monsterAiTickCount:diag.monsterAiTickCount??0,monsterState:record.aggroState,
            monsterFixedX:diag.monsterFixedX,monsterFixedY:diag.monsterFixedY,monsterFixedZ:diag.monsterFixedZ,
            playerFixedX:diag.playerFixedX,playerFixedY:diag.playerFixedY,playerFixedZ:diag.playerFixedZ,
            horizontalDistanceWorld:diag.horizontalDistanceWorld,verticalDistanceWorld:diag.verticalDistanceWorld,distanceToPlayer:diag.distanceToPlayer,
            aggroEligible:Boolean(diag.aggroEligible),attackEligible:Boolean(diag.attackEligible),attackCycleId:diag.attackCycleId,
            attackStartedAt:diag.attackStartedAt,impactDueAt:diag.impactDueAt,impactResolvedAt:diag.impactResolvedAt,
            accuracyRoll:diag.accuracyRoll,hitResult:diag.hitResult,rawDamage:diag.rawDamage,finalDamage:diag.finalDamage,
            playerHpBefore:diag.playerHpBefore,playerHpAfter:diag.playerHpAfter,attackCancelReason:diag.attackCancelReason,
            lastAiTickAt:diag.lastAiTickAt,lastAttackCycleAt:diag.lastAttackCycleAt,lastAttackResolution:diag.lastAttackResolution,
            lastAttackCancellationReason:diag.lastAttackCancellationReason,playerReferencePresent:Boolean(diag.playerReferencePresent),
            renderRootReady:Boolean(record.root?.parent===scene),motionRigReady:Boolean(record.runtime)};
        }),runtimeTrace:runtimeTraceApi?.summary?.()??null,
        runPose:{movementState:playerEntity.animationState,visualMotion:motionRef.current,sampledSourceTime:runtimePoseDiagnostics.sampledSourceTime,
          sampledMotion:runtimePoseDiagnostics.sampledMotion,poseAppliedMotion:runtimePoseDiagnostics.poseAppliedMotion,
          bonePoseVersion:runtimePoseDiagnostics.bonePoseVersion,runtimeBoneCount:runtimePoseDiagnostics.runtimeBoneCount,
          applicationCount:runtimePoseDiagnostics.applicationCount,lastAppliedAt:runtimePoseDiagnostics.lastAppliedAt,
          clip:{motionIndex:runClip.index??null,startFrame:runClip.startFrame,endFrame:runClip.endFrame,frameUnit:runClip.frameUnit,
            keyStart:runClip.startFrame*runClip.frameUnit,keyEnd:runClip.endFrame*runClip.frameUnit,
            durationMs:(runClip.endFrame-runClip.startFrame)/sourceCharacterAnimationFrameRate({motion:'RUN',frameUnit:runClip.frameUnit,moveSpeed:sourceCharacterAnimationMoveSpeed('RUN')})*1000},
          boneMatrixSamples:runtimePoseDiagnostics.runBoneMatrixSamples,boneMatrixDelta:runtimePoseDiagnostics.runBoneMatrixDelta,
          vertexSamples:runtimePoseDiagnostics.runVertexSamples,vertexDelta:runtimePoseDiagnostics.runVertexDelta,
          positionAttributeUpdates:runtimePoseDiagnostics.positionAttributeUpdates,lastSampleAt:runtimePoseDiagnostics.lastRunPoseSampleAt}};
      },
      stepSourceCameraZoom:(direction:-1|1)=>{
        if(cameraModeRef.current!=='ORIGINAL')return {status:'CAMERA_NOT_ORIGINAL',distance:sourceCameraPoseState.distance};
        sourceCameraPoseState.mode=0;
          const before=sourceCameraPoseState.distance;
          Object.assign(sourceCameraPoseState,sourceZoomStep(sourceCameraPoseState,direction));
          sourceCameraWheelPitchTarget=null;
        updateOriginalCameraFromSourceState();
        return {status:'CAMERA_ZOOM_STEPPED',before,distance:sourceCameraPoseState.distance,playerFixed:{x:movement.x,y:movement.y,z:movement.z},playerRoot:playerRoot?.position.toArray()??null};
      },
      teleportToMap19AcceptanceFixture:()=>{
        if(process.env.NODE_ENV!=='development'||mapId!==19)return {status:'DEV_MAP19_ONLY'};
        if(!sourceTerrain||!playerRoot)return {status:'SOURCE_RUNTIME_NOT_READY'};
        const x=-203564,z=14005017;
        const currentY=playerEntity.sourceFixedPosition.y;
        if(typeof currentY!=='number'||!Number.isFinite(currentY))return {status:'FIXTURE_PLAYER_TERRAIN_Y_INVALID',currentY};
        const y=sourceTerrain.getFloorHeight(x,currentY,z,2169);
        if(typeof y!=='number'||!Number.isFinite(y))return {status:'FIXTURE_TERRAIN_INVALID',x,y,z};
        const sourceFixedPosition={x,y:Math.trunc(y),z};
        clearInputState();
        movementIntent.reset();
        movementTarget=null;
        activeClick=null;
        playerEntity={...playerEntity,sourceFixedPosition:{...sourceFixedPosition},worldPosition:sourceFixedToWorld(sourceFixedPosition),facing:512,
          movementState:'IDLE',destinationSourceFixed:null,movementMode:'WALK',animationState:'STAND',terrainValid:true,
          lastTerrainQueryValid:true,lastMoveAttemptTerrainValid:true,lastMoveResult:'QA_TELEPORT'};
        movement={...movement,x:sourceFixedPosition.x,y:sourceFixedPosition.y,z:sourceFixedPosition.z,heading:512,motion:'STAND',terrainValid:true};
        qaInspectionMotionRef.current=null;
        beginPlayerMotion('STAND',performance.now());
        const local=sourcePositionToStageLocal(sourceFixedPosition.x,sourceFixedPosition.y,sourceFixedPosition.z,stageCenter,rootGroundOffsetWorld);
        playerRoot.position.set(local.x,local.y,local.z);
        playerRoot.rotation.y=(512/4096)*Math.PI*2;
        playerRoot.updateMatrixWorld(true);
        if(cameraModeRef.current==='ORIGINAL')updateOriginalCameraFromSourceState();
        return {status:'QA_TELEPORTED',sourceFixedPosition,worldPosition:sourceFixedToWorld(sourceFixedPosition),stageLocal:playerRoot.position.toArray(),heading:512};
      },
      setSourceCameraPitchForTest:(pitch:number)=>{
        if(process.env.NODE_ENV!=='development'||!targetingOnly||mapId!==19)return {status:'DEV_MAP19_QA_ONLY'};
        if(cameraModeRef.current!=='ORIGINAL')return {status:'CAMERA_NOT_ORIGINAL'};
        const requestedPitch=Math.trunc(pitch);
        if(!Number.isFinite(requestedPitch))return {status:'INVALID_PITCH'};
        sourceCameraPoseState.mode=0;
        sourceCameraPoseState.pitch=Math.max(SOURCE_CAMERA_PITCH.min,Math.min(SOURCE_CAMERA_PITCH.max,requestedPitch));
        sourceCameraWheelPitchTarget=null;
        setCameraSourceMode(0);
        updateOriginalCameraFromSourceState();
        return {status:'SOURCE_PITCH_SET',pitch:sourceCameraPoseState.pitch,sourceFixedPosition:{x:movement.x,y:movement.y,z:movement.z},playerRoot:playerRoot?.position.toArray()??null};
      },
      inspectFighterOcclusion:()=>{
        if(process.env.NODE_ENV!=='development'||!targetingOnly||mapId!==19)return {status:'DEV_MAP19_QA_ONLY'};
        const stage=stageRoot;
        if(!stage||!playerRoot||!sourceTerrain)return {status:'SOURCE_RUNTIME_NOT_READY'};
        scene.updateMatrixWorld(true);camera.updateMatrixWorld(true);playerRoot.updateWorldMatrix(true,true);
        const render=playerRenderSnapshot();
        const samples=(render?.parts??[]).filter((part:any)=>part.part==='body'||part.part==='head').map((part:any)=>{
          const point=new THREE.Vector3().fromArray(part.worldPosition);
          const cameraToPoint=point.clone().sub(camera.position),distance=cameraToPoint.length();
          cameraObstructionRaycaster.set(camera.position,cameraToPoint.normalize());
          cameraObstructionRaycaster.near=0;cameraObstructionRaycaster.far=distance;
          const hit=cameraObstructionRaycaster.intersectObject(stage,true).find((intersection:any)=>{
            if(!intersection.object?.isMesh||intersection.distance>=distance-0.25)return false;
            for(let current:THREE.Object3D|null=intersection.object;current;current=current.parent){if(!current.visible)return false;if(current===stage)break;}
            return true;
          })??null;
          if(!hit)return {part:part.part,point:point.toArray(),cameraDistanceToPart:distance,occluded:false,occluder:null};
          const mesh=hit.object as THREE.Mesh,bounds=new THREE.Box3().setFromObject(mesh);
          const materials=Array.isArray(mesh.material)?mesh.material:[mesh.material];
          const materialIndex=hit.face?.materialIndex??0,material:any=materials[materialIndex]??materials[0];
          const sourceFaces=mesh.userData?.sourceFaceIndices;
          return {part:part.part,point:point.toArray(),cameraDistanceToPart:distance,occluded:true,occluder:{name:mesh.name||null,type:mesh.type,
            sourceObjectIndex:mesh.userData?.sourceObjectIndex??null,sourcePrimitiveIndex:0,
            sourceMaterialIndex:mesh.userData?.sourceMaterialIndex??material?.userData?.sourceMaterialIndex??null,sourceFaceIndex:Array.isArray(sourceFaces)&&typeof hit.faceIndex==='number'?sourceFaces[hit.faceIndex]??null:null,
            sourceTexLinks:mesh.userData?.sourceTexLinks??null,geometryTriangleIndex:hit.faceIndex??null,
            materialIndex,materialName:material?.name??null,
            sourceStageMaterial:material?.userData?.pristonMaterialStages??null,materialType:material?.type??null,
            materialOpacity:material?.opacity??null,transparent:material?.transparent??null,alphaTest:material?.alphaTest??null,
            textureName:material?.map?.name??null,textureSource:material?.map?.image?.src??null,
            cameraDistanceToIntersection:hit.distance,intersectionPoint:hit.point.toArray(),bounds:{min:bounds.min.toArray(),max:bounds.max.toArray()}}};
        });
        const cameraTarget=cameraModeRef.current==='DEBUG'?controls.target:sourceCameraTarget;
        const playerWorld=playerRoot.getWorldPosition(new THREE.Vector3());
        return {status:'OCCLUSION_INSPECTED',mapId,renderMode:renderModeRef.current,lightingMode:lightingModeRef.current,
          camera:{mode:cameraModeRef.current,sourceMode:sourceCameraPoseState.mode,pitch:sourceCameraPoseState.pitch,yaw:sourceCameraPoseState.yaw,
            position:camera.position.toArray(),target:cameraTarget.toArray(),distance:camera.position.distanceTo(cameraTarget),distanceToPlayer:camera.position.distanceTo(playerWorld)},
          player:{sourceFixedPosition:{x:movement.x,y:movement.y,z:movement.z},worldPosition:sourceFixedToWorld({x:movement.x,y:movement.y,z:movement.z}),
            rootPosition:playerRoot.position.toArray(),rootWorldPosition:playerWorld.toArray(),visible:playerRoot.visible,
            parts:render?.parts??[],playerInFrustum:render?.culling?.frustumIntersectsBox??false},samples};
      },
      setCameraModeForTest:(mode:'ORIGINAL'|'DEBUG')=>{
        if(process.env.NODE_ENV!=='development')return {status:'DEV_ONLY'};
        if(mode==='ORIGINAL')enterOriginalCameraRef.current();
        else if(mode==='DEBUG')enterDebugCameraRef.current();
        else return {status:'INVALID_CAMERA_MODE'};
        return {status:'CAMERA_MODE_SET',mode,sourceFixedPosition:{x:movement.x,y:movement.y,z:movement.z},playerRoot:playerRoot?.position.toArray()??null};
      },
      resetSourceCamera:()=>{
          Object.assign(sourceCameraPoseState,SOURCE_CAMERA_DEFAULTS);
          sourceCameraWheelPitchTarget=null;
          updateOriginalCameraFromSourceState();
          return {status:'CAMERA_RESET',distance:sourceCameraPoseState.distance,pitch:sourceCameraPoseState.pitch,yaw:sourceCameraPoseState.yaw};
        },
      }:null;
    runtimeQaActionsRef.current=runtimeQaApi;
    if(runtimeQaApi)(window as any).__PRISONIDLE_RUNTIME_QA__=runtimeQaApi;
    bindTraceEntityId = playerEntity.id;
    traceBinding('source-spawn-selected', 'PASS', {entryIndex: playerEntry.index, sourceFixedPosition: playerEntity.sourceFixedPosition, terrainValid: playerEntry.terrainValid});
    traceBinding('player-entity-created', 'PASS', {characterClass: playerEntity.characterClass});
    traceBinding('player-source-fixed-assigned', 'PASS', {sourceFixedPosition: playerEntity.sourceFixedPosition});
    traceBinding('runtime-world-derived', 'PASS', {worldPosition: playerEntity.worldPosition, conversion: 'source fixed / 256'});
    const movementTelemetry = qaDestination && mapId === 19 ? {start: {...playerEntity.sourceFixedPosition}, destination: {...qaDestination}, mode: qaDestination.mode ?? 'WALK', ticks: 0, renderFrames: 0, terrainSamples: 0, minY: playerEntity.sourceFixedPosition.y, maxY: playerEntity.sourceFixedPosition.y, commandIssuedAt: performance.now(), firstTickAt: null as number | null, lastTickAt: null as number | null, arrivalAt: null as number | null, catchUpTicks: 0, droppedTicks: 0, renderedDirectionSamples: [] as any[], renderedFacingErrorDegrees: null as any, arrivalLogged: false} : null;
    if (qaDestination && mapId === 19) playerEntity = beginPlayerMovement(playerEntity, qaDestination, qaDestination.mode ?? 'WALK');
    let movement: any = {x: playerSpawn.engineX, y: playerSpawn.engineY, z: playerSpawn.engineZ, heading: initialFacing, motion: 'STAND', terrainValid: playerSpawn.terrainValid};
    // PlayerEntity already owns the settled terrain pY. SetPosi's initial
    // -2*fONE is not a persistent render offset (MoveAngle2 updates pY).
    const rootGroundOffsetWorld = 0;
    const modelGroundLiftWorld = 0;
    const sourceToWorld = CHARACTER_FIXED_TO_WORLD;
    // Physical events and the explicitly labeled QA hold driver share this exact
    // mutable key state; both are consumed only by the existing frame loop.
    const keys: Input = qaHeldInputRef?.current ?? {w:false,s:false,a:false,d:false,shift:false};
    keys.w=keys.s=keys.a=keys.d=keys.shift=false;
    // ActionGame.cpp owns the original arrow-key movement.  Letter keys are a
    // DEV alias, but both inputs feed the same SOURCE_FIXED movement object.
    const actionKeys = {up:false,down:false,left:false,right:false};
    const movementIntent=createPrisonIdleMovementIntentOwner();
    const trackMovementOwnerChange=(action:string,operation:()=>any)=>{
      if(process.env.NODE_ENV!=='development')return operation();
      const beforeSnapshot=movementIntent.getSnapshot();
      const result=operation();
      const afterSnapshot=movementIntent.getSnapshot();
      if(beforeSnapshot.owner!==afterSnapshot.owner)traceRuntimeEvent('MOVEMENT_OWNER_CHANGED',{from:beforeSnapshot.owner,to:afterSnapshot.owner,action,movementIntentGeneration:afterSnapshot.movementIntentGeneration});
      else if(beforeSnapshot.movementIntentGeneration!==afterSnapshot.movementIntentGeneration)traceRuntimeEvent('MOVEMENT_INTENT_GENERATION_CHANGED',{
        owner:afterSnapshot.owner,from:beforeSnapshot.movementIntentGeneration,to:afterSnapshot.movementIntentGeneration,action});
      return result;
    };
    const claimKeyboardMovement=()=>trackMovementOwnerChange('KEYBOARD_CLAIM',()=>movementIntent.claimKeyboard());
    const issueKeyboardMovement=()=>trackMovementOwnerChange('KEYBOARD_INTENT',()=>movementIntent.issueKeyboardIntent());
    const releaseKeyboardMovement=(held:boolean)=>trackMovementOwnerChange('KEYBOARD_RELEASE',()=>movementIntent.releaseKeyboard(held));
    const claimAutomaticMovement=(owner:string,held:boolean)=>{
      const accepted=trackMovementOwnerChange(`${owner}_CLAIM`,()=>movementIntent.claimAutomatic(owner,held));
      return accepted?movementIntent.captureGeneration():null;
    };
    const releaseMovementOwner=(owner:string,generation?:number)=>trackMovementOwnerChange(`${owner}_RELEASE`,()=>movementIntent.release(owner,generation));
    const hasCurrentMovementIntent=(owner:string,generation:any)=>movementIntent.isCurrentOwner(owner,generation);
    const keyboardMovementHeld=()=>Boolean(keys.w||keys.a||keys.s||keys.d||actionKeys.up||actionKeys.down||actionKeys.left||actionKeys.right);
    const inputSuppressedUntilRelease = new Set<string>();
    let attackUntil = 0;
    let attackStartedAt = 0;
    let attackStuckLogged = false;
    let attackMotionEventFrame: number|null = null;
    let attackEventLogged = false;
    let repeatAttackTargetId:string|null=null;
    let repeatAttackSelectionShifted=false;
    let activeAttackTelemetry: any = null;
    const combatQaActive=combatQaEnabled&&mapId===19&&player.className==='Fighter';
    let combatQaApi:any=null;
    combatQaTelemetryRef.current={attackRequests:0,attackAccepted:0,attackRejectedOutOfRange:0,attackRejectedVertical:0,attackStarted:0,hitFrames:0,accuracyRolls:0,hits:0,misses:0,damageEvents:0,criticalEvents:0,hpDepletedEvents:0,duplicateHitEvents:0,duplicateDamageEvents:0,staleTargetEvents:0,invalidTargetEvents:0,invalidHpEvents:0,unexpectedNegativeHpEvents:0,animationStackEvents:0,stuckAttackEvents:0,nonFiniteEvents:0,playerRootDriftEvents:0,monsterRootDriftEvents:0,equipmentDriftEvents:0};
    let movementTarget: any = null;
    let activeEnemyApproach: any = null;
    let activeGroundItemApproach: any = null;
    let lastReportedCombatActive=false;
    let playerLifecycleState='ALIVE';
    let movementTickAccumulator = 0;
    let targetMarker: THREE.Mesh | undefined;
    let targetMarkerStartedAt=0;
    const TARGET_MARKER_LIFETIME_MS=600;
    const showDestinationMarker=(destination:{x:number;y:number;z:number},color=0xffd23f)=>{
      if(!targetMarker){
        targetMarker=new THREE.Mesh(new THREE.RingGeometry(12,15,32),new THREE.MeshBasicMaterial({color,side:THREE.DoubleSide,
          transparent:true,opacity:.82,depthWrite:false,depthTest:true}));
        targetMarker.rotation.x=-Math.PI/2;
        targetMarker.renderOrder=2;
        targetMarker.userData.classification='WEB_INVENTED_DEBUG_ONLY';
        scene.add(targetMarker);
      }
      const material=targetMarker.material as THREE.MeshBasicMaterial;
      material.color.setHex(color);material.opacity=.82;targetMarker.scale.setScalar(1);targetMarker.visible=debugVisualIndicators;
      const terrainY=sourceTerrain?getHeight(destination.x,destination.z,{...movement,y:destination.y})??destination.y:destination.y;
      const local=sourcePositionToStageLocal(destination.x,terrainY,destination.z,stageCenter,rootGroundOffsetWorld);
      targetMarker.position.set(local.x,local.y+.04,local.z);
      targetMarkerStartedAt=performance.now();
      return local;
    };
    const cancelEnemyApproach=(reason:string,stopMovement=true,force=false)=>{
      if(!activeEnemyApproach||(!force&&!interactionCancelsPlayerTargetApproach(reason)))return false;
      const previous=activeEnemyApproach;activeEnemyApproach=null;movementTarget=null;
      releaseMovementOwner(previous.autoHunt?'AUTO_HUNT':'MONSTER_APPROACH',previous.movementIntentGeneration);
      if(stopMovement){
        playerEntity=stopPlayerMovement(playerEntity,reason);
        movement={...movement,x:playerEntity.sourceFixedPosition.x,y:playerEntity.sourceFixedPosition.y,z:playerEntity.sourceFixedPosition.z,heading:playerEntity.facing,motion:playerEntity.animationState};
      }
      if(targetMarker)targetMarker.visible=false;
      console.info('[player-interaction-v1] approach cancelled',JSON.stringify({reason,targetEntityId:previous.targetEntityId,authorityInstanceId:previous.authorityInstanceId,mapInstanceId:previous.mapInstanceId,sourceFixedPosition:{...playerEntity.sourceFixedPosition}}));
      return true;
    };
    const cancelGroundItemApproach=(reason:string,stopMovement=true)=>{
      if(!activeGroundItemApproach||!interactionCancelsGroundItemApproach(reason))return false;
      const previous=activeGroundItemApproach;activeGroundItemApproach=null;
      releaseMovementOwner(previous.autoHunt?'AUTO_HUNT':previous.kind==='MONEY'?'MONEY_APPROACH':'ITEM_APPROACH',previous.movementIntentGeneration);
      if(stopMovement){
        playerEntity=stopPlayerMovement(playerEntity,reason);
        movement={...movement,x:playerEntity.sourceFixedPosition.x,y:playerEntity.sourceFixedPosition.y,z:playerEntity.sourceFixedPosition.z,heading:playerEntity.facing,motion:playerEntity.animationState};
      }
      if(targetMarker)targetMarker.visible=false;
      lastPointerInteraction={...(lastPointerInteraction??{}),itemApproachResult:`CANCELLED_${reason}`,itemApproachAuthorityId:previous.groundMoneyAuthorityId??previous.groundItemAuthorityId};
      console.info('[ground-item-interaction-v1] approach cancelled',JSON.stringify({reason,groundItemAuthorityId:previous.groundItemAuthorityId??null,
        groundMoneyAuthorityId:previous.groundMoneyAuthorityId??null,mapInstanceId:previous.mapInstanceId,sourceFixedPosition:{...playerEntity.sourceFixedPosition}}));
      publishGroundLootVisualEvidenceSafely();
      return true;
    };
    const requestGroundItemPickup=(approach:any,playerPosition:{x:number;y:number;z:number},source:string)=>{
      const moneyPickup=approach.kind==='MONEY';
      const authorityId=moneyPickup?approach.groundMoneyAuthorityId:approach.groundItemAuthorityId;
      const position={x:Math.trunc(playerPosition.x),y:Math.trunc(playerPosition.y),z:Math.trunc(playerPosition.z)};
      const result=moneyPickup
        ? authorityStore?.pickupGroundMoney?.(authorityId,{expectedMapInstanceId:approach.mapInstanceId,playerPosition:position})
        : authorityStore?.pickupGroundItem?.(authorityId,{expectedMapInstanceId:approach.mapInstanceId,playerPosition:position});
      const pickupResult=result??{status:'PICKUP_AUTHORITY_UNAVAILABLE'};
      if(source==='AUTO_HUNT'&&Number.isInteger(approach.autoHuntSessionId)){
        autoHuntController.reportActionResult('PICKUP_LOOT',{kind:moneyPickup?'MONEY':'ITEM',lootId:authorityId,
          sessionId:approach.autoHuntSessionId,nowMs:performance.now()},pickupResult);
      }
      lastPickupTelemetry=pickupResult.pickupTelemetry??{groundAuthorityId:authorityId,result:pickupResult.status};
      lastPointerInteraction={...(lastPointerInteraction??{}),
        pickupRequestCreated:moneyPickup?typeof authorityStore?.pickupGroundMoney==='function':typeof authorityStore?.pickupGroundItem==='function',
        pickupRequestId:pickupResult.pickupTelemetry?.pickupRequestId??null,pickupResult:pickupResult.status,itemApproachResult:pickupResult.status,
        itemApproachAuthorityId:authorityId,pickupSource:source};
      publishGroundLootVisualEvidenceSafely();
      if(pickupResult.status==='PICKUP_SUCCESS'){
        if(activeGroundItemApproach?.groundItemAuthorityId===approach.groundItemAuthorityId||activeGroundItemApproach?.groundMoneyAuthorityId===approach.groundMoneyAuthorityId)activeGroundItemApproach=null;
        if(targetMarker)targetMarker.visible=false;
        if(!targetingOnly&&moneyPickup){onMoneyPickupSuccess?.(pickupResult.amount);playGameAudio('COIN_PICKUP');}
        if(!targetingOnly&&typeof pickupResult.itemCode==='string')onPickupSuccess?.(pickupResult.itemCode);
        if(!targetingOnly)setPlayerActionFeedback(moneyPickup?`+${pickupResult.amount} ${SOURCE_GOLD_CURRENCY_NAME}.`:'Item adicionado ao inventário.');
        console.info('[ground-item-interaction-v1] pickup completed',JSON.stringify({groundItemAuthorityId:approach.groundItemAuthorityId??null,
          groundMoneyAuthorityId:approach.groundMoneyAuthorityId??null,mapInstanceId:approach.mapInstanceId,itemCode:pickupResult.itemCode??null,
          amount:pickupResult.amount??null,distance:pickupResult.distance,inventorySlotIndex:pickupResult.itemInstance?.inventorySlotIndex,source}));
        return {accepted:true,result:pickupResult};
      }
      if(activeGroundItemApproach?.groundItemAuthorityId===approach.groundItemAuthorityId||activeGroundItemApproach?.groundMoneyAuthorityId===approach.groundMoneyAuthorityId)activeGroundItemApproach=null;
      if(targetMarker)targetMarker.visible=false;
      if(!targetingOnly)setPlayerActionFeedback(pickupResult.status==='INVENTORY_FULL'?'Inventário cheio.':pickupResult.status==='WALLET_LIMIT_EXCEEDED'?'Limite de Ouro atingido.':`Coleta: ${pickupResult.status.toLowerCase().replaceAll('_',' ')}.`);
      console.info('[ground-item-interaction-v1] pickup rejected',JSON.stringify({groundItemAuthorityId:approach.groundItemAuthorityId??null,
        groundMoneyAuthorityId:approach.groundMoneyAuthorityId??null,mapInstanceId:approach.mapInstanceId,status:pickupResult.status,source}));
      return {accepted:false,result:pickupResult};
    };
    const progressGroundItemApproach=(playerPosition:{x:number;y:number;z:number},source:string):{status:string;action:string;range?:any;pickupAccepted?:boolean;pickupResult?:any}=>{
      const approach=activeGroundItemApproach;if(!approach)return {status:'NO_ACTIVE_GROUND_ITEM_APPROACH',action:'NONE'};
      const currentMap=authorityStore?.getSnapshot?.().map??null;
      const isMoney=approach.kind==='MONEY';
      const authorityId=isMoney?approach.groundMoneyAuthorityId:approach.groundItemAuthorityId;
      const resolved=isMoney
        ? authorityStore?.resolveGroundMoneyAuthority?.(authorityId,approach.mapInstanceId)??{status:'GROUND_MONEY_AUTHORITY_UNAVAILABLE'}
        : authorityStore?.resolveGroundItemAuthority?.(authorityId,approach.mapInstanceId)??{status:'GROUND_ITEM_AUTHORITY_UNAVAILABLE'};
      const groundItem=isMoney?(resolved.status==='GROUND_MONEY_CURRENT'?resolved.groundMoney:null):(resolved.status==='GROUND_ITEM_CURRENT'?resolved.groundItem:null);
      const progress=dispatchPlayerGameplayCommand(playerGameplayCommands,'resolveGroundLootApproachProgress',{targetPresent:Boolean(groundItem),groundItemAuthorityId:isMoney?groundItem?.groundMoneyAuthorityId??authorityId:groundItem?.groundItemAuthorityId??authorityId,
        expectedGroundItemAuthorityId:authorityId,targetMapId:groundItem?.mapId??approach.mapId,currentMapId:currentMap?.mapId??mapId,
        targetMapInstanceId:groundItem?.mapInstanceId??approach.mapInstanceId,currentMapInstanceId:currentMap?.mapInstanceId??null,
        expectedMapInstanceId:approach.mapInstanceId,authorityStatus:isMoney&&resolved.status==='GROUND_MONEY_CURRENT'?'GROUND_ITEM_CURRENT':resolved.status,
        itemState:isMoney?(groundItem?.state==='ACTIVE'?'ON_GROUND':'MISSING'):groundItem?.state??'MISSING',
        playerState:authorityStore?.getSnapshot?.().character?.state??'MISSING',playerMapId:currentMap?.mapId??mapId,
        playerPosition,itemPosition:groundItem?.sourceFixedPosition});
      if(progress.action==='CANCEL'){
        const mapChanged=progress.status==='MAP_INSTANCE_CHANGED'||progress.status==='GROUND_ITEM_MAP_MISMATCH';
        cancelGroundItemApproach(mapChanged?'MAP_CHANGE':isMoney?'MONEY_EXPIRED':'ITEM_EXPIRED',true);
        if(!targetingOnly)setPlayerActionFeedback(mapChanged?'Pickup cancelled because the map changed.':isMoney?'Ouro não está mais disponível.':'That item is no longer available.');
      }else if(progress.action==='PICKUP'){
        const pickup=dispatchPlayerGameplayCommand(playerGameplayCommands,'requestGroundLootPickup',approach,playerPosition,source);
        return {...progress,pickupAccepted:pickup.accepted,pickupResult:pickup.result};
      }
      return progress;
    };
    const clickRecords: any[] = [];
    let activeClick: any = null;
    let clickSequence = 0;
    let clickAuditFrame = 0;
    let clickAuditBefore: any = null;
    const stationarySamples: any[] = [];
    let fighterDiagFrame = 0;
    let syncLogFramesRemaining = 0;
    let terrainQueryLogFramesRemaining = 0;
    let lastTerrainQuery: {x: number; z: number; height: number | null; hitCount: number; space: string} | null = null;
    const fighterDiagnostics = (label: string) => {
      if (!playerRoot || playerRuntimes.length < 2) return;
      playerRoot.updateWorldMatrix(true, true);
      const rootWorld = new THREE.Vector3(); playerRoot.getWorldPosition(rootWorld);
      const rootBox = new THREE.Box3().setFromObject(playerRoot);
      const children: any[] = [];
      const meshesByPart: Record<string, any[]> = {body: [], head: [], total: []};
      playerRoot.traverse((node: THREE.Object3D) => {
        const entry: any = {name: node.name, type: node.type, visible: node.visible, scale: node.scale.toArray(), position: node.position.toArray(), rotation: [node.rotation.x, node.rotation.y, node.rotation.z], frustumCulled: (node as any).frustumCulled};
        if (node instanceof THREE.Mesh) {
          const geometry = node.geometry as THREE.BufferGeometry;
          geometry.computeBoundingBox(); geometry.computeBoundingSphere();
          const materials = Array.isArray(node.material) ? node.material : [node.material];
          const part = node.userData.fighterPart || node.parent?.userData?.fighterPart || 'unknown';
          const meshBox = new THREE.Box3().setFromObject(node);
          const posAttr: any = geometry.getAttribute('position');
          entry.mesh = {part, visible: node.visible, material: materials.map(material => ({type: material.type, visible: material.visible, opacity: material.opacity, transparent: material.transparent, alphaTest: material.alphaTest, side: material.side, color: (material as any).color?.getHex?.() ?? null, map: Boolean((material as any).map)})), attributes: Object.fromEntries(Object.entries(geometry.attributes).map(([name, attr]: any) => [name, {type: attr.constructor?.name, count: attr.count, itemSize: attr.itemSize, normalized: attr.normalized, arrayType: attr.array?.constructor?.name, usage: attr.usage, version: attr.version, updateRanges: attr.updateRanges}])), vertices: posAttr?.count ?? 0, positionType: posAttr?.constructor?.name, positionItemSize: posAttr?.itemSize, positionNormalized: posAttr?.normalized, positionStride: posAttr?.data?.stride ?? null, indices: geometry.index?.count ?? null, indexType: geometry.index?.array?.constructor?.name ?? null, indexUsage: geometry.index?.usage, indexVersion: geometry.index?.version, drawRange: {...geometry.drawRange}, groups: geometry.groups.map(group => ({start: group.start, count: group.count, materialIndex: group.materialIndex})), boundingBox: geometry.boundingBox ? {min: geometry.boundingBox.min.toArray(), max: geometry.boundingBox.max.toArray()} : null, boundingSphere: geometry.boundingSphere ? {center: geometry.boundingSphere.center.toArray(), radius: geometry.boundingSphere.radius} : null, worldBox: {min: meshBox.min.toArray(), max: meshBox.max.toArray()}};
          meshesByPart.total.push(entry.mesh); meshesByPart[part]?.push(entry.mesh);
        }
        children.push(entry);
      });
      const partBox = (part: 'body'|'head') => {
        const box = new THREE.Box3(); let found = false;
        for (const mesh of meshesByPart[part]) { box.expandByPoint(new THREE.Vector3().fromArray(mesh.worldBox.min)); box.expandByPoint(new THREE.Vector3().fromArray(mesh.worldBox.max)); found = true; }
        return found ? {min: box.min.toArray(), max: box.max.toArray(), size: box.getSize(new THREE.Vector3()).toArray(), center: box.getCenter(new THREE.Vector3()).toArray()} : null;
      };
      const bodyCenter = partBox('body')?.center ?? rootWorld.toArray();
      const headCenter = partBox('head')?.center ?? rootWorld.toArray();
      const project = (point: number[]) => new THREE.Vector3().fromArray(point).project(camera).toArray();
      const frustum = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
      let firstMesh: THREE.Mesh | undefined;
      playerRoot.traverse(node => { if (!firstMesh && node instanceof THREE.Mesh) firstMesh = node; });
      const ancestors: any[] = []; let cursor: THREE.Object3D | null = firstMesh ?? playerRoot; while (cursor) { ancestors.push({type: cursor.type, name: cursor.name, visible: cursor.visible, layers: cursor.layers.mask, isMesh: (cursor as any).isMesh, renderOrder: cursor.renderOrder}); cursor = cursor.parent; }
      console.info(`[fighter] ${label}`, JSON.stringify({root: {visible: playerRoot.visible, parent: playerRoot.parent?.type, inScene: Boolean(scene.getObjectById(playerRoot.id)), position: playerRoot.position.toArray(), scale: playerRoot.scale.toArray(), rotation: [playerRoot.rotation.x, playerRoot.rotation.y, playerRoot.rotation.z], children: playerRoot.children.length, worldPosition: rootWorld.toArray()}, camera: {mode: cameraModeRef.current, sourceMode: sourceCameraPoseState.mode, position: camera.position.toArray(), target: sourceCameraTarget.toArray(), near: camera.near, far: camera.far, distance: camera.position.distanceTo(rootWorld), rootNdc: project(rootWorld.toArray()), bodyNdc: project(bodyCenter), headNdc: project(headCenter)}, culling: firstMesh ? {frustumIntersects: frustum.intersectsObject(firstMesh), frustumCulled: firstMesh.frustumCulled, layers: firstMesh.layers.mask, cameraLayers: camera.layers.mask, visible: firstMesh.visible, worldMatrixAutoUpdate: firstMesh.matrixAutoUpdate, parentVisible: firstMesh.parent?.visible, ancestorVisible: firstMesh.parent?.parent?.visible} : null, ancestors, renderer: {...renderer.info.render, webgl2: renderer.capabilities.isWebGL2, uintIndices: renderer.extensions.has('OES_element_index_uint'), glError: renderer.getContext().getError()}, children, meshCount: {body: meshesByPart.body.length, head: meshesByPart.head.length, total: meshesByPart.total.length}, box: {min: rootBox.min.toArray(), max: rootBox.max.toArray(), size: rootBox.getSize(new THREE.Vector3()).toArray(), center: rootBox.getCenter(new THREE.Vector3()).toArray()}, bodyBox: partBox('body'), headBox: partBox('head'), terrainY: (getHeight(movement.x, movement.z) ?? movement.y) * sourceToWorld - stageCenter.y, conversion: {sourceToWorld, modelGroundLiftWorld}}));
    };
    const playerRenderSnapshot = () => {
      if (!playerRoot) return null;
      playerRoot.updateWorldMatrix(true, true);
      camera.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(playerRoot);
      const sphere = box.getBoundingSphere(new THREE.Sphere());
      const frustum = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
      const firstMesh = playerRoot.children.flatMap(child => {
        const meshes: THREE.Mesh[] = [];
        child.traverse(node => { if (node instanceof THREE.Mesh) meshes.push(node); });
        return meshes;
      })[0];
      const worldPosition = playerRoot.getWorldPosition(new THREE.Vector3());
      const parts=playerRuntimes.map(runtime=>{
        const partBounds=new THREE.Box3();let meshCount=0,visibleMeshCount=0,worldPosition:number[]|null=null;
        for(const binding of runtime.meshes.values()){
          const segments=Array.isArray(binding)?binding:[{mesh:binding}];
          for(const segment of segments){
            const mesh=segment.mesh as THREE.Mesh;if(!(mesh instanceof THREE.Mesh))continue;
            meshCount+=1;let visible=mesh.visible;
            for(let ancestor:THREE.Object3D|null=mesh.parent;ancestor&&ancestor!==scene;ancestor=ancestor.parent)visible=visible&&ancestor.visible;
            if(visible)visibleMeshCount+=1;
            mesh.updateWorldMatrix(true,false);mesh.geometry.computeBoundingBox();
            const meshBounds=new THREE.Box3().setFromObject(mesh);if(!meshBounds.isEmpty())partBounds.union(meshBounds);
            if(!worldPosition)worldPosition=mesh.getWorldPosition(new THREE.Vector3()).toArray();
          }
        }
        const center=partBounds.isEmpty()?worldPosition:partBounds.getCenter(new THREE.Vector3()).toArray();
        return {part:runtime.part,visible:meshCount>0&&visibleMeshCount===meshCount&&playerRoot?.visible===true,visibleMeshCount,meshCount,
          worldPosition:center,bounds:partBounds.isEmpty()?null:{min:partBounds.min.toArray(),max:partBounds.max.toArray(),size:partBounds.getSize(new THREE.Vector3()).toArray()}};
      });
      return {root: {id: playerRoot.id, uuid: playerRoot.uuid, parentType: playerRoot.parent?.type ?? null, parentId: playerRoot.parent?.id ?? null, visible: playerRoot.visible, position: playerRoot.position.toArray(), worldPosition: worldPosition.toArray(), rotation: [playerRoot.rotation.x, playerRoot.rotation.y, playerRoot.rotation.z], scale: playerRoot.scale.toArray(), matrixWorld: playerRoot.matrixWorld.toArray()}, bounds: {min: box.min.toArray(), max: box.max.toArray(), sphere: {center: sphere.center.toArray(), radius: sphere.radius}}, culling: {frustumIntersectsBox: frustum.intersectsBox(box), frustumIntersectsSphere: frustum.intersectsSphere(sphere), firstMeshIntersects: firstMesh ? frustum.intersectsObject(firstMesh) : null, firstMeshVisible: firstMesh?.visible ?? null, firstMeshFrustumCulled: firstMesh?.frustumCulled ?? null}, parts, meshCount: playerRuntimes.reduce((sum, runtime) => sum + runtime.meshes.size, 0), camera: {position: camera.position.toArray(), near: camera.near, far: camera.far}};
    };
    const applyRenderMode = (mode: string) => {
      if (!stageRoot || mode === appliedRenderMode) return;
      stageRoot.traverse(node => {
        if (!(node instanceof THREE.Mesh)) return;
        const textured = node.userData.stageTexturedMaterial as THREE.Material | THREE.Material[] | undefined;
        if (!textured) return;
        const sourceMaterials = Array.isArray(textured) ? textured : [textured];
        const debugMaterials = sourceMaterials.map(source => {
          const sourceSide=source.side;
          if (mode === 'VERTEX_COLOR_ONLY') {
            const debug = source.clone() as THREE.MeshBasicMaterial;
            debug.map = null;
            debug.color.setRGB(1, 1, 1);
            debug.vertexColors = true;
            debug.wireframe = false;
            debug.needsUpdate = true;
            return debug;
          }
          return new THREE.MeshBasicMaterial({color: mode === 'NORMALS' ? 0x55aaff : 0xb0c8d8, wireframe: mode === 'WIREFRAME', side:sourceSide??THREE.FrontSide});
        });
        node.material = Array.isArray(textured) ? debugMaterials : debugMaterials[0];
      });
      if (mode === 'TEXTURED') stageRoot.traverse(node => { if (node instanceof THREE.Mesh && node.userData.stageTexturedMaterial) node.material = node.userData.stageTexturedMaterial; });
      appliedRenderMode = mode;
    };
    const applyLightingMode = (mode: string) => {
      if (!stageRoot || mode === appliedLightingMode) return;
      stageRoot.traverse(node => {
        if (!(node instanceof THREE.Mesh)) return;
        const geometry = node.geometry as THREE.BufferGeometry;
        const base = (geometry.userData.stageBaseColorAttribute as THREE.BufferAttribute | undefined) ?? geometry.getAttribute('color') as THREE.BufferAttribute | undefined;
        const night = geometry.getAttribute('_COLOR_NIGHT') as THREE.BufferAttribute | undefined;
        if (!base || !night) return;
        geometry.userData.stageBaseColorAttribute = base;
        geometry.setAttribute('color', mode === 'NIGHT' ? night : base);
        const materials = Array.isArray(node.material) ? node.material : [node.material];
        for (const material of materials) { if ('vertexColors' in (material as any) && !(material.userData as any)?.selfIllumRuntimeApplied) (material as any).vertexColors = true; material.needsUpdate = true; }
      });
      appliedLightingMode = mode;
    };
    cameraCycleRef.current=()=>{
      sourceCameraPoseState.mode=(sourceCameraPoseState.mode+1)%3;
      setCameraSourceMode(sourceCameraPoseState.mode);
      if(sourceCameraPoseState.mode===2){Object.assign(sourceCameraPoseState,SOURCE_CAMERA_DEFAULTS);sourceCameraWheelPitchTarget=null;}
    };
    const cycleMonsterTarget=(reverse:boolean)=>{
      if(!targetCycleEnabledRef.current||authorityStore?.getSnapshot?.().character?.state!=='ALIVE')return;
      const mapInstanceId=authorityStore?.getSnapshot?.().map?.mapInstanceId;
      const candidates=monsterRuntimeRecords.flatMap((record:any)=>{
        if(!record.root||record.root.parent!==scene||record.deathVisualRemoved||record.entity.mapId!==mapId)return [];
        const authority=authorityStore?.getMonsterForEntity(record.entity.id);
        if(!authority||authority.state!=='ALIVE'||authority.mapId!==mapId||authority.mapInstanceId!==mapInstanceId)return [];
        const distance=Math.hypot(record.entity.sourceFixedPosition.x-movement.x,record.entity.sourceFixedPosition.z-movement.z)/SOURCE_FIXED_ONE;
        return distance<=PRISONIDLE_TARGET_CYCLE_RANGE_V1?[{record,distance}]:[];
      }).sort((left:any,right:any)=>left.distance-right.distance||String(left.record.entity.id).localeCompare(String(right.record.entity.id)));
      if(!candidates.length)return;
      const current=candidates.findIndex((candidate:any)=>candidate.record.entity.id===selectedTargetRef.current?.id);
      const nextIndex=current<0?(reverse?candidates.length-1:0):(current+(reverse?-1:1)+candidates.length)%candidates.length;
      runPlayerGameplayCommand('selectMonster',candidates[nextIndex].record.entity);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if(event.code==='AltLeft'||event.code==='AltRight'){altLootLabelsHeld=true;event.preventDefault();}
      if(event.code==='Escape'){
        event.preventDefault();
        if(selectedTargetRef.current||repeatAttackTargetId)clearMonsterRef.current();
        return;
      }
      if(event.code==='Tab'&&targetCycleEnabledRef.current){
        const target=event.target as HTMLElement|null;
        if(target?.closest('button,input,textarea,select,[contenteditable="true"]')){key(event,true);return;}
        const override=prisonIdleAutoHuntManualOverrideReason('TARGET_CYCLE');
        if(override&&autoHuntControlRef?.current?.getSnapshot?.().enabled)autoHuntControlRef.current.deactivate?.(override);
        event.preventDefault();if(!event.repeat)cycleMonsterTarget(event.shiftKey);return;
      }
      if(event.code==='Space'&&autoHuntControlRef?.current?.getSnapshot?.().enabled){const override=prisonIdleAutoHuntManualOverrideReason('ATTACK');if(override)autoHuntControlRef.current.deactivate?.(override);}
      if(event.code==='Space'&&repeatAttackTargetId){event.preventDefault();return;}
      key(event,true);
    };
    const onKeyUp = (event: KeyboardEvent) => {
      if(event.code==='AltLeft'||event.code==='AltRight'){altLootLabelsHeld=false;altLootLabelLayer.style.display='none';event.preventDefault();}
      key(event,false);
      releaseKeyboardMovement(keyboardMovementHeld());
    };
    const key = (event: KeyboardEvent, down: boolean) => {
      if(inputSuppressedUntilRelease.has(event.code)) {
        if(!down) inputSuppressedUntilRelease.delete(event.code);
        else { event.preventDefault(); return; }
      }
      const name=event.key.toLowerCase();
      if(down&&(['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(event.code))){
        const wasHeld=event.code==='KeyW'?keys.w:event.code==='KeyA'?keys.a:event.code==='KeyS'?keys.s:event.code==='KeyD'?keys.d:
          event.code==='ArrowUp'?actionKeys.up:event.code==='ArrowDown'?actionKeys.down:event.code==='ArrowLeft'?actionKeys.left:actionKeys.right;
        if(!wasHeld){traceRuntimeEvent('MOVE_COMMAND_ISSUED',{source:'KEYBOARD',key:event.code,mode:keys.shift?'RUN':'WALK'});issueKeyboardMovement();}
        else claimKeyboardMovement();
        cancelEnemyApproach('PLAYER_MOVEMENT',true,true);cancelGroundItemApproach('PLAYER_MOVEMENT',true);
        if(movementTarget||activeClick){
          if(activeClick){clickRecords.push({...activeClick,finalSourceFixed:{...playerEntity.sourceFixedPosition},arrival:'INTERRUPTED_BY_KEYBOARD',result:'INTERRUPTED_BY_KEYBOARD',finalError:null});activeClick=null;}
          movementTarget=null;
          playerEntity=stopPlayerMovement(playerEntity,'PLAYER_MOVEMENT');
          movement={...movement,x:playerEntity.sourceFixedPosition.x,y:playerEntity.sourceFixedPosition.y,z:playerEntity.sourceFixedPosition.z,
            heading:playerEntity.facing,motion:playerEntity.animationState};
        }
      }
      if(down&&autoHuntControlRef?.current?.getSnapshot?.().enabled&&['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(event.code)){
        const override=prisonIdleAutoHuntManualOverrideReason('MOVEMENT');if(override)autoHuntControlRef.current.deactivate?.(override);
      }
      if(name==='w'||name==='s'||name==='a'||name==='d') { keys[name as 'w'|'s'|'a'|'d']=down; event.preventDefault(); }
      if(event.key==='Shift') keys.shift=down;
      if(event.code==='ArrowUp') { actionKeys.up=down; cameraKeys.up=down; event.preventDefault(); }
      if(event.code==='ArrowDown') { actionKeys.down=down; cameraKeys.down=down; event.preventDefault(); }
      if(event.code==='ArrowLeft') { actionKeys.left=down; cameraKeys.left=down; event.preventDefault(); }
      if(event.code==='ArrowRight') { actionKeys.right=down; cameraKeys.right=down; event.preventDefault(); }
      if(event.code==='PageUp') cameraKeys.pageUp=down;
      if(event.code==='PageDown') cameraKeys.pageDown=down;
      if(down && event.code==='KeyZ' && !event.repeat) cameraCycleRef.current();
      if(down && isSourceBasicAttackKey(event) && !event.repeat) {
        const target=event.target as HTMLElement|null;
        if(!target?.closest('button,input,textarea,select,[contenteditable="true"]')){event.preventDefault();runPlayerGameplayCommand('cancelGroundLootApproach','PLAYER_MOVEMENT',true);runPlayerGameplayCommand('startBasicAttack');}
      }
    };
    const clearInputState = () => {
      keys.w=keys.s=keys.a=keys.d=keys.shift=false;
      actionKeys.up=actionKeys.down=actionKeys.left=actionKeys.right=false;
      cameraKeys.up=cameraKeys.down=cameraKeys.left=cameraKeys.right=false;
      cameraKeys.pageUp=cameraKeys.pageDown=false;
      inputSuppressedUntilRelease.clear();
      releaseKeyboardMovement(false);
    };
    // Movement state is kept in the source fixed-point space.  The old
    // implementation approximated terrain by returning the Y of the nearest
    // monster SPP point, which made the first movement step jump to a
    // completely unrelated floor.  MoveAngle2's source collision path now
    // resolves floor and step/collision decisions from source terrain data.
    const getHeight = (x:number,z:number, current = {...movement, y: terrainReferenceY}) => {
      if (!sourceTerrain) return null;
      const accepted = sourceTerrain.checkNextMove(current, x, z);
      const height = accepted?.y ?? null;
      lastAnyTerrainQueryValid = height !== null && Number.isFinite(height);
      if (height !== null && Number.isFinite(height)) lastAcceptedTerrainY = Math.trunc(height);
      lastTerrainQuery = {x, z, height, hitCount: accepted ? 1 : 0, space: 'source-fixed'};
      return height;
    };
    const issueMonsterMove = (waypoint:'A'|'B'|'C') => {
      const record:any = monsterRuntimeRecords[0];
      if (mapId !== 19 || !record || !sourceTerrain || !record.patternSize) {
        setMonsterMovementQa({status:'SOURCE_RUNTIME_NOT_READY',waypoint,entityId:record?.entity?.id ?? null});
        return;
      }
      const movementAuthority=authorityStore?.getMonsterForEntity(record.entity.id);
      if(movementAuthority&&movementAuthority.state!=='ALIVE'){
        setMonsterMovementQa({status:'MOVE_REJECTED',result:'MONSTER_NOT_ALIVE',entityId:record.entity.id,state:movementAuthority.state});
        return;
      }
      const sourceWaypoint = MAP19_MONSTER_QA_WAYPOINTS[waypoint];
      const terrainY = sourceTerrain.getFloorHeight(sourceWaypoint.x,record.entity.sourceFixedPosition.y,sourceWaypoint.z,record.patternSize.objHeight);
      if (terrainY === null || !Number.isFinite(terrainY)) {
        setMonsterMovementQa({status:'MOVE_REJECTED',result:'INVALID_DESTINATION_TERRAIN',waypoint,sourceFixedDestination:{x:sourceWaypoint.x,z:sourceWaypoint.z}});
        console.info('[monster-movement-v1] destination rejected',JSON.stringify({waypoint,sourceWaypoint,terrainY}));
        return;
      }
      const destination = {x:sourceWaypoint.x,y:Math.trunc(terrainY),z:sourceWaypoint.z};
      const start = {...record.entity.sourceFixedPosition};
      record.entity = beginMonsterMovement(record.entity,destination,'WALK');
      record.currentAnimation = 'WALK';
      record.animationFrame = (findMonsterMotion(record.motionCatalog,'WALK')?.absoluteStart ?? 0);
      record.poseDirty = true;
      record.telemetry = {entityId:record.entity.id,waypoint,startSourceFixed:start,destinationSourceFixed:destination,endSourceFixed:null,ticks:0,sourceStepWorld:MONSTER_SOURCE_MAIN.moveAngleStepWorld,logicalTickHz:MONSTER_SOURCE_MAIN.characterMainHz,minY:start.y,maxY:start.y,facing:record.entity.facing,animation:'WALK',rootStart:record.root?.position.toArray() ?? null,rootEnd:null,result:'MOVING',commandedAt:performance.now()};
      setMonsterMovementQa({...record.telemetry,status:'MOVING'});
      console.info('[monster-movement-v1] command',JSON.stringify(record.telemetry));
    };
    moveMonsterRef.current = issueMonsterMove;
    resetMonsterRef.current = () => issueMonsterMove('A');
    attackTargetRef.current = () => {
      const telemetry=combatQaTelemetryRef.current;
      if(authorityStore?.getSnapshot?.().character?.state!=='ALIVE')return {status:'PLAYER_NOT_ALIVE',movementSideEffect:false,damage:null};
      telemetry.attackRequests+=1;
      const selectedId = selectedTargetRef.current?.id ?? targetState.targetEntityId;
      const record:any = selectedId ? monsterById.get(selectedId) : null;
      if (!record) {
        telemetry.invalidTargetEvents+=1;
        const result={status:'NO_TARGET',classification:'SOURCE_EXACT_TARGET_ID_GATE',movementSideEffect:false,damage:null};
        if(targetingOnly)setCombatQa(result); else setPlayerActionFeedback('Select a monster before attacking.'); console.info('[combat-runtime-v1]',JSON.stringify(result)); return result;
      }
      if (!player.motions.ATTACK) {
        const result={status:'ATTACK_MOTION_UNAVAILABLE',targetEntityId:selectedId,damage:null};
        if(targetingOnly)setCombatQa(result); else setPlayerActionFeedback('Basic attack animation is unavailable.'); console.info('[combat-runtime-v1]',JSON.stringify(result)); return result;
      }
      playerEntity = {...playerEntity,sourceFixedPosition:{x:movement.x,y:movement.y,z:movement.z},worldPosition:sourceFixedToWorld({x:movement.x,y:movement.y,z:movement.z}),facing:movement.heading,mapId,combatState:playerEntity.combatState ?? 'IDLE'};
      const authorityInstance=authorityStore?.getMonsterForEntity(selectedId);
      const authorityCheck=authorityInstance?authorityStore.resolveTargetAuthority(authorityInstance.authorityInstanceId):{status:'TARGET_ENTITY_UNMAPPED'};
      if(authorityCheck.status!=='TARGET_CURRENT'){
        if(authorityCheck.status==='STALE_AUTHORITY_INSTANCE'||authorityCheck.status==='STALE_TARGET')telemetry.staleTargetEvents+=1;
        else if(['TARGET_DEPLETED','TARGET_DYING','TARGET_DEAD','TARGET_NOT_ALIVE','INVALID_TARGET_HP'].includes(authorityCheck.status))telemetry.invalidTargetEvents+=1;
        if(authorityCheck.status==='TARGET_DYING')deathQaTelemetryRef.current.attacksRejectedDying+=1;
        if(authorityCheck.status==='TARGET_DEAD')deathQaTelemetryRef.current.attacksRejectedDead+=1;
        if(authorityCheck.status==='INVALID_TARGET_HP')telemetry.invalidHpEvents+=1;
        const details={status:authorityCheck.status,targetEntityId:selectedId,authorityInstanceId:authorityInstance?.authorityInstanceId??null,movementSideEffect:false,damage:null};
        if(targetingOnly)setCombatQa(details); else setPlayerActionFeedback('That monster can no longer be attacked.');return details;
      }
      const combatState=combatStateForEntity(selectedId);
      const result=attackTarget({player:playerEntity,target:record.entity,targetCombatState:combatState,attackMotion:player.motions.ATTACK,now:performance.now()});
      if (result.status !== 'ATTACK_STARTED' || !result.attack) {
        if(result.status==='OUT_OF_RANGE')telemetry.attackRejectedOutOfRange+=1;
        else if(result.status==='OUT_OF_VERTICAL_RANGE')telemetry.attackRejectedVertical+=1;
        else if(['NO_TARGET','INVALID_ENTITY','INVALID_TARGET_ID','DIFFERENT_MAP','TARGET_NOT_ALIVE','TARGET_DEPLETED','TARGET_DYING','TARGET_DEAD'].includes(result.status))telemetry.invalidTargetEvents+=1;
        const details={...result,status:result.status,targetEntityId:selectedId,movementSideEffect:false,hpBefore:combatState?.currentHp,hpAfter:combatState?.currentHp,damage:null};
        delete details.player; delete details.targetCombatState;
        if(targetingOnly)setCombatQa(details); else setPlayerActionFeedback(result.status==='OUT_OF_RANGE'?'Out of range. Move closer to attack.':result.status==='OUT_OF_VERTICAL_RANGE'?'Target is too far above or below.':'Target cannot be attacked right now.'); console.info('[combat-runtime-v1]',JSON.stringify(details)); return details;
      }
      const now=performance.now();
      if(attackUntil>now)telemetry.animationStackEvents+=1;
      const issuedSequence=authorityStore.issueAttackSequence(authorityInstance.authorityInstanceId);
      const claimedSequence=issuedSequence.status==='ATTACK_SEQUENCE_ISSUED'?authorityStore.claimAttackSequence(issuedSequence.sequence.attackSequenceId):issuedSequence;
      if(claimedSequence.status!=='ATTACK_SEQUENCE_CLAIMED'){
        const details={status:'ATTACK_SEQUENCE_REJECTED',authorityResult:claimedSequence,targetEntityId:selectedId,movementSideEffect:false,damage:null};
        if(targetingOnly)setCombatQa(details);return details;
      }
      playerEntity=result.player;
      telemetry.attackAccepted+=1;
      telemetry.attackStarted+=1;
      // PlayAttackFromPosi changes attack motion/facing but does not clear MoveFlag;
      // retain current browser movement intent and let its existing source-fixed owner advance it.
      movement={...movement,x:playerEntity.sourceFixedPosition.x,y:playerEntity.sourceFixedPosition.y,z:playerEntity.sourceFixedPosition.z,heading:playerEntity.facing,motion:'ATTACK'};
      attackStartedAt=now;
      attackEventLogged=false;
      attackMotionEventFrame=result.attack.eventFrames[0] ?? null;
      const attackSpanFrames=Math.max(1,(result.attack.motionEndFrame ?? player.motions.ATTACK.endFrame)-(result.attack.motionStartFrame ?? player.motions.ATTACK.startFrame));
      const playerCombatSnapshot=authorityStore.getPlayerCombatSnapshot();
      const attackSpeedFixed=playerCombatSnapshot.weapon?.attackSpeedWithTwoHandBonus??SOURCE_FIXED_ONE;
      const presentationFps=sourceAttackFrameRate({attackSpeedFixed,frameUnit:player.motions.ATTACK.frameUnit});
      attackUntil=now+(attackSpanFrames/presentationFps)*1000;
      attackStuckLogged=false;
      activeAttackTelemetry={attackSequenceId:issuedSequence.sequence.attackSequenceId,targetAuthorityInstanceId:authorityInstance.authorityInstanceId,targetEntityId:selectedId,startedAt:now,startSourceFixed:{...playerEntity.sourceFixedPosition},endSourceFixed:null,sourceFacing:playerEntity.facing,animation:player.motions.ATTACK,sourceEventFrame:attackMotionEventFrame,presentationFps,sourceAttackSpeed:'PLAYER_COMBAT_SNAPSHOT',accuracy:null,accuracyDecisionAt:null,clientSendDecision:'AUTHORITY_RESOLUTION_PENDING',networkSendPerformed:false,sendTiming:'COMMAND_ACCEPTANCE_AFTER_RANGE_GATE',rootStart:playerRoot?.position.toArray() ?? null,rootEnd:null,monsterRootStart:record.root?.position.toArray()??null,monsterRootEnd:null,damage:'AUTHORITY_RESOLUTION_PENDING',hpBefore:combatState?.currentHp,hpAfter:combatState?.currentHp};
      motionRef.current='ATTACK';
      setMotion('ATTACK');
      const damageResolution=authorityStore.resolveBasicPhysicalAttack(issuedSequence.sequence.attackSequenceId,{attackerPosition:{x:movement.x,y:movement.y,z:movement.z},targetPosition:{...record.entity.sourceFixedPosition}});
      const accuracy=damageResolution.accuracy??null;
      if(accuracy){telemetry.accuracyRolls+=1;if(accuracy.hit)telemetry.hits+=1;else telemetry.misses+=1;}
      if(damageResolution.status==='HIT'&&damageResolution.appliedDamage>0)telemetry.damageEvents+=1;
      if(damageResolution.criticalApplied)telemetry.criticalEvents+=1;
      if(damageResolution.hpDepleted)telemetry.hpDepletedEvents+=1;
      if(damageResolution.status==='DUPLICATE_DAMAGE')telemetry.duplicateDamageEvents+=1;
      if(damageResolution.status==='STALE_TARGET'||damageResolution.status==='STALE_AUTHORITY_INSTANCE')telemetry.staleTargetEvents+=1;
      if(damageResolution.status==='INVALID_TARGET_HP')telemetry.invalidHpEvents+=1;
      if(damageResolution.newHp<0&&!damageResolution.hpDepleted)telemetry.unexpectedNegativeHpEvents+=1;
      if(!targetingOnly&&damageResolution.status==='MISS')showFloatingCombatText({id:`${issuedSequence.sequence.attackSequenceId}:MISS`,entityId:selectedId,text:'MISS',kind:'MISS',startedAt:now,durationMs:900});
      else if(!targetingOnly&&damageResolution.status==='HIT'&&Number.isInteger(damageResolution.appliedDamage)&&damageResolution.appliedDamage>0){
        showFloatingCombatText({id:`${issuedSequence.sequence.attackSequenceId}:HIT`,entityId:selectedId,text:String(damageResolution.appliedDamage),kind:'DAMAGE',startedAt:now,durationMs:900});
      }
      activeAttackTelemetry.accuracy=accuracy;activeAttackTelemetry.accuracyDecisionAt=accuracy?now:null;
      activeAttackTelemetry.clientSendDecision=damageResolution.status==='MISS'?'SUPPRESSED_ACCURACY_MISS':accuracy?.hit?'SOURCE_SEND_GATE_PASS_LOCAL_AUTHORITY_RESOLVED':'AUTHORITY_REQUEST_REJECTED';
      activeAttackTelemetry.damageResolution=damageResolution;activeAttackTelemetry.damage=damageResolution.status==='HIT'?'CANONICAL_HP_APPLIED':damageResolution.status;
      activeAttackTelemetry.hpBefore=damageResolution.oldHp??combatState?.currentHp;activeAttackTelemetry.hpAfter=damageResolution.newHp??activeAttackTelemetry.hpBefore;
      if(damageResolution.hpDepleted){
        if(!targetingOnly&&damageResolution.status==='HIT'&&damageResolution.appliedDamage>0)playGameAudio('PLAYER_ATTACK');
        if(!targetingOnly)playGameAudio('MONSTER_DEATH');
        const deathAuthority=authorityStore.getMonsterForEntity(selectedId);
        deathQaTelemetryRef.current.deathTransitions=authorityStore.getDeathDiagnostics?.().deathTransitions??deathQaTelemetryRef.current.deathTransitions+1;
        deathQaTelemetryRef.current.lastTransition={eventId:deathAuthority?.deathEventId??`MONSTER_DEATH_STARTED:${issuedSequence.sequence.attackSequenceId}`,sourceEventId:`HP_DEPLETED:${issuedSequence.sequence.attackSequenceId}`,authorityInstanceId:deathAuthority?.authorityInstanceId??null,mapInstanceId:deathAuthority?.mapInstanceId??null,oldHp:damageResolution.oldHp,newHp:damageResolution.newHp,movementBefore:record.entity.movementState,sourceMotionState:'CHRMOTION_STATE_DEAD'};
        clearMonsterRef.current();
      }
      else if(!targetingOnly&&damageResolution.status==='HIT'&&damageResolution.appliedDamage>0){playGameAudio('PLAYER_ATTACK');playGameAudio('MONSTER_HIT');}
      const status=damageResolution.status==='MISS'?'ATTACK_MISSED':damageResolution.status==='HIT'?(damageResolution.hpDepleted?'ATTACK_HIT_TARGET_DEPLETED':'ATTACK_HIT'):damageResolution.status;
      const details={status,classification:'CANONICAL_AUTHORITY_SOURCE_BACKED_PHYSICAL_DAMAGE',attackSequenceId:issuedSequence.sequence.attackSequenceId,targetAuthorityInstanceId:authorityInstance.authorityInstanceId,targetEntityId:selectedId,range:result.range,sourceFacing:playerEntity.facing,accuracy,sendDecision:activeAttackTelemetry.clientSendDecision,animation:{name:'Fighter ATTACK',startFrame:result.attack.motionStartFrame,endFrame:result.attack.motionEndFrame,loop:false,eventFrames:result.attack.eventFrames,presentationFps,sourceAttackSpeed:'PLAYER_COMBAT_SNAPSHOT'},rootDrift:'PENDING',damage:activeAttackTelemetry.damage,damageResolution,hpBefore:activeAttackTelemetry.hpBefore,hpAfter:activeAttackTelemetry.hpAfter};
      if(targetingOnly)setCombatQa(details);
      else setPlayerActionFeedback(damageResolution.status==='MISS'?'Ataque errou.':damageResolution.hpDepleted?'Monstro derrotado.':'Acertou!');
      console.info('[combat-runtime-v1] command',JSON.stringify({...details,startSourceFixed:activeAttackTelemetry.startSourceFixed}));
      return details;
    };
    const combatSnapshot=()=>{
      const targetId=activeAttackTelemetry?.targetEntityId??selectedTargetRef.current?.id??targetState.targetEntityId??null;
      const record:any=targetId?monsterById.get(targetId):null;
      const worldPlayerRoot=playerRoot?.getWorldPosition(new THREE.Vector3()).toArray()??null;
      const worldMonsterRoot=record?.root?.getWorldPosition(new THREE.Vector3()).toArray()??null;
      const authority=record?authorityStore?.getMonsterForEntity(record.entity.id):null;
      const attachment=qaAttachmentRoots.get('RHAND');
      const slots=authorityStore?.getSnapshot().inventory.equipped??{};
      const canonicalEquipment=Object.fromEntries(['RHAND','LHAND','ARMOR'].map((slot:string)=>[slot,slots[slot]?.itemCode??'NONE']));
      const authoritySnapshot=authorityStore?.getSnapshot();
      const lifecycleSnapshot=authoritySnapshot?.monsterLifecycle;
      const deathDiagnostics=authorityStore?.getDeathDiagnostics?.()??{};
      const sourceFrameCounter=authority?authorityStore.getMonsterDeathFrameCount?.(authority.authorityInstanceId)??null:record?.corpseDarkeningFrameCounter??null;
      const targetAuthorityId=authoritySnapshot?.targetAuthorityInstanceId??null;
      const targetEntityId=authoritySnapshot?.entityAuthorities.find((entry:any)=>entry.authorityInstanceId===targetAuthorityId)?.entityId??null;
      const corpseDarkeningShaders=record?.corpseDarkeningMaterials?.map((material:THREE.Material)=>(material.userData as any)?.monsterCorpseDarkeningShader)??[];
      const monsterLifecycle={...deathQaTelemetryRef.current,...deathDiagnostics,
        events:lifecycleSnapshot?.events??[],deathFramesElapsed:sourceFrameCounter,
        corpseDarkeningState:{sourceFrameCounter,offsetPerRgbChannel:record?.corpseDarkeningOffset??0,events:record?.corpseDarkeningEvents??0,shaderCount:corpseDarkeningShaders.length,shaderStates:corpseDarkeningShaders,applied:Boolean(authority?.state==='DEAD'&&record?.root&&record?.corpseDarkeningOffset>0)},
        visualRoots:monsterRuntimeRecords.filter((candidate:any)=>candidate.root&&candidate.root.parent).length,
        corpseRoots:monsterRuntimeRecords.filter((candidate:any)=>candidate.entity.lifecycleState==='DEAD'&&candidate.root).length,
        authorityLeaks:monsterRuntimeRecords.filter((candidate:any)=>candidate.deathVisualRemoved&&authorityStore?.getMonsterForEntity(candidate.entity.id)).length,
        visualRootLeaks:monsterRuntimeRecords.filter((candidate:any)=>candidate.deathVisualRemoved&&candidate.root).length,
        animationLeaks:monsterRuntimeRecords.filter((candidate:any)=>candidate.deathAnimationLoopHandle).length,
        playerRootDrift:record?.deathRootStart&&playerRoot?Math.max(deathQaTelemetryRef.current.playerRootDrift,playerRoot.position.distanceTo(new THREE.Vector3().fromArray(record.deathRootStart.player.position))):deathQaTelemetryRef.current.playerRootDrift,
        monsterRootDrift:record?.deathRootStart&&record.root?Math.max(deathQaTelemetryRef.current.monsterRootDrift,record.root.position.distanceTo(new THREE.Vector3().fromArray(record.deathRootStart.monster.position))):deathQaTelemetryRef.current.monsterRootDrift,
        playerRotationDrift:record?.deathRootStart&&playerRoot?Math.max(deathQaTelemetryRef.current.playerRotationDrift,Math.abs(playerRoot.rotation.y-record.deathRootStart.player.rotationY)):deathQaTelemetryRef.current.playerRotationDrift,
        monsterRotationDrift:record?.deathRootStart&&record.root?Math.max(deathQaTelemetryRef.current.monsterRotationDrift,Math.abs(record.root.rotation.y-record.deathRootStart.monster.rotationY)):deathQaTelemetryRef.current.monsterRotationDrift,
        monsterScaleDrift:record?.deathRootStart&&record.root?Math.max(deathQaTelemetryRef.current.monsterScaleDrift,record.root.scale.distanceTo(new THREE.Vector3().fromArray(record.deathRootStart.monster.scale))):deathQaTelemetryRef.current.monsterScaleDrift,
        visual:record?{entityId:record.entity.id,state:authority?.state??record.entity.lifecycleState,rootPresent:Boolean(record.root),rootVisible:record.root?.visible??false,rootPosition:record.root?.position.toArray()??null,rootRotationY:record.root?.rotation.y??null,rootScale:record.root?.scale.toArray()??null,animation:record.currentAnimation,animationFrame:record.animationFrame,deathAnimationEventId:record.deathAnimationEventId,deathVisualRemoved:record.deathVisualRemoved}:null};
      deathQaTelemetryRef.current.playerRootDrift=monsterLifecycle.playerRootDrift;
      deathQaTelemetryRef.current.monsterRootDrift=monsterLifecycle.monsterRootDrift;
      const lootVisuals=[...groundDropVisuals.values()].map(({root,record})=>({groundItemAuthorityId:record.groundItemAuthorityId,dropEventId:record.dropEventId,
        itemCode:record.itemCode,status:record.status,visualRootExists:Boolean(root.parent),visualRootParent:root.parent===scene?'SCENE':root.parent?.name??null,
        sourceFixedPosition:record.sourceFixedPosition,terrainGroundedFixedPosition:record.terrainGroundedFixedPosition,worldPosition:record.worldPosition,
        stageLocal:root.position.toArray(),rotation:root.rotation.toArray(),scale:root.scale.toArray(),sourceAngles:record.sourceAngles,
        meshCount:record.meshCount??0,triangleCount:record.triangleCount??0,texturedMaterials:record.texturedMaterials??0,frustumCulledMeshes:record.frustumCulledMeshes??0}));
      const lootVisualSnapshot={rootsCreated:lootVisualDiagnostics.rootsCreated,rootsRemoved:lootVisualDiagnostics.rootsRemoved,
        rootsCurrent:groundDropVisuals.size,assetFailures:lootVisualDiagnostics.assetFailures,terrainFailures:lootVisualDiagnostics.terrainFailures,
        duplicateVisualRejects:lootVisualDiagnostics.duplicateVisualRejects,driftEvents:lootVisualDiagnostics.driftEvents,
        maxPositionDrift:lootVisualDiagnostics.maxPositionDrift,maxRotationDrift:lootVisualDiagnostics.maxRotationDrift,maxScaleDrift:lootVisualDiagnostics.maxScaleDrift};
      const snapshot={classification:'QA_RUNTIME_SNAPSHOT',qaEnabled:combatQaActive,mapId,currentMapInstanceId:authoritySnapshot?.map?.mapInstanceId??null,mapInstanceId:authorityStore?.getSnapshot().map.mapInstanceId??null,
        monsterAuthorityState:authority?.state??null,monsterCurrentHp:authority?.currentHp??null,monsterMotionState:record?.deathAnimationEventId?MONSTER_DEATH_SOURCE.motionState:record?.currentAnimation??null,
        deathAnimationActive:Boolean(authority?.state==='DYING'&&record?.deathAnimationStartedEventId===authority?.deathEventId&&record?.deathAnimationCompleteEventId!==authority?.deathEventId),
        deathAnimationFrame:record?.animationFrame??null,deathAnimationCompleted:Boolean(authority?.state==='DEAD'&&record?.deathAnimationCompleteEventId===authority?.deathEventId),deathCapturePaused:Boolean(record?.deathCapturePaused),deathCaptureFrameTarget:record?.deathCaptureFrameTarget??null,
        monsterVisualRootExists:Boolean(record?.root),monsterVisualRootVisible:record?.root?.visible??false,
        corpseState:authority?.state==='DEAD'&&record?.root?'DEAD_CORPSE_PERSISTING':authority?.state==='DYING'?'DYING':record?.deathVisualRemoved?'REMOVED':authority?.state??null,
        corpseDarkeningState:monsterLifecycle.corpseDarkeningState,targetEntityId,targetAuthorityId,monsterAuthorityExists:Boolean(authority),monsterMovementEnabled:authority?.state==='ALIVE',
        player:{id:playerEntity.id,className:player.className,sourceFixedPosition:{x:movement.x,y:movement.y,z:movement.z},facing:movement.heading,movementState:playerEntity.movementState,animation:motionRef.current,terrainValid:movement.terrainValid,root:playerRoot?.position.toArray()??null,worldRoot:worldPlayerRoot,combat:authorityStore?.getPlayerCombatSnapshot()??null},
        target:{entityId:record?.entity.id??null,authorityInstanceId:authority?.authorityInstanceId??null,templateId:authority?.templateId??null,mapInstanceId:authority?.mapInstanceId??null,state:authority?.state??null,terrainValid:record?.entity?.terrainValid??null,movementState:record?.entity?.movementState??null,selectedId:authoritySnapshot?.entityAuthorities.find((entry:any)=>entry.authorityInstanceId===authoritySnapshot.targetAuthorityInstanceId)?.entityId??null,sourceFixedPosition:record?{...record.entity.sourceFixedPosition}:null,root:record?.root?.position.toArray()??null,rootRotationY:record?.root?.rotation.y??null,rootScale:record?.root?.scale.toArray()??null,worldRoot:worldMonsterRoot,hp:authority?.currentHp??null,maxHp:authority?.maxHp??null,baseExperience:authority?.baseExperience??null,level:authority?.level??null,defence:authority?.defence??null,absorption:authority?.absorption??null},
        equipment:{armor:activeArmorCode,rhand:attachment?.code??'NONE',canonical:canonicalEquipment,lastDrift:{...lastEquipmentDrift},maxDrift:{...maxEquipmentDrift}},
        attack:{active:Boolean(attackUntil),attackSequenceId:activeAttackTelemetry?.attackSequenceId??null,targetAuthorityInstanceId:activeAttackTelemetry?.targetAuthorityInstanceId??null,targetEntityId:activeAttackTelemetry?.targetEntityId??null,accuracy:activeAttackTelemetry?.accuracy??null,sendDecision:activeAttackTelemetry?.clientSendDecision??null,networkSendPerformed:activeAttackTelemetry?.networkSendPerformed??false,eventFrame:attackMotionEventFrame??activeAttackTelemetry?.sourceEventFrame??null,presentationEventAt:activeAttackTelemetry?.presentationEventAt??null,presentationEventResult:activeAttackTelemetry?.presentationEventResult??null,result:activeAttackTelemetry?.result??null,sourceMovedDuringAttack:activeAttackTelemetry?.sourceMovedDuringAttack??null,rootDrift:activeAttackTelemetry?.rootDrift??null,monsterRootDrift:activeAttackTelemetry?.monsterRootDrift??null,equipmentDrift:activeAttackTelemetry?.equipmentDrift??null,hpBefore:activeAttackTelemetry?.hpBefore??null,hpAfter:activeAttackTelemetry?.hpAfter??null},
        telemetry:{...combatQaTelemetryRef.current},authorityCombat:{diagnostics:authorityStore?.getCombatDiagnostics?.()??null,events:authorityStore?.getSnapshot().combat.events??[],lastResolution:authorityStore?.getSnapshot().combat.lastDamageResolution??null},
        experience:{characterExperience:authoritySnapshot?.character?.experience??null,nextLevelExperience:authoritySnapshot?.character?.nextLevelExperience??null,
          inventoryItemCount:authoritySnapshot?.inventory?.items?.length??0,
          events:authoritySnapshot?.experience?.events??[],diagnostics:authoritySnapshot?.experience?.diagnostics??null},
        groundLoot:{instances:authoritySnapshot?.groundLoot?.instances??[],events:authoritySnapshot?.groundLoot?.events??[],diagnostics:authoritySnapshot?.groundLoot?.diagnostics??{},
          visuals:lootVisuals,visualDiagnostics:lootVisualSnapshot},pickup:lastPickupTelemetry,pointerInteraction:lastPointerInteraction,monsterLifecycle,fixture:combatQaApi?.fixture??null};
      if(![movement.x,movement.y,movement.z,movement.heading,...(worldPlayerRoot??[]),...(worldMonsterRoot??[])].every(Number.isFinite)){combatQaTelemetryRef.current.nonFiniteEvents+=1;deathQaTelemetryRef.current.nonFiniteEvents+=1;}
      return snapshot;
    };
    if(combatQaActive){
      combatQaApi={version:2,classification:'QA_ROUTE_ONLY',authority:'canonical runtime store and source snapshots',ready:()=>Boolean(sourceTerrain&&playerRoot&&playerBindingBound&&monsterRuntimeRecords[0]?.root&&monsterRuntimeRecords[0]?.patternSize&&authorityStore?.getPlayerCombatSnapshot().weapon?.code==='WA108'&&monsterRuntimeRecords[0]?.authorityInstanceId),snapshot:combatSnapshot,
        scriptRng:(streams:any)=>authorityStore?._qaSetRngResults?.(streams)??{status:'QA_RNG_SCRIPT_UNAVAILABLE'},
        setDeathCaptureFrame:(target:number|null)=>{const record:any=monsterRuntimeRecords[0];if(!record)throw new Error('Monster runtime record is unavailable');if(target!==null&&(!Number.isFinite(target)||target<0))throw new Error('Death capture frame must be a finite non-negative number or null');record.deathCaptureFrameTarget=target;record.deathCapturePaused=false;return {status:'DEATH_CAPTURE_FRAME_SET',target};},
        probeDeathAttack:()=>{const record:any=monsterRuntimeRecords[0],authority=record?authorityStore?.getMonsterForEntity(record.entity.id):null;if(!authority)return {status:'TARGET_REMOVED'};const result=authorityStore.issueAttackSequence(authority.authorityInstanceId);return {status:result.status,state:authority.state,authorityInstanceId:authority.authorityInstanceId,currentHp:authority.currentHp};},
        replayLatestExperienceReward:()=>{
          const events=authorityStore?.getSnapshot().monsterLifecycle.events??[];
          const death=[...events].reverse().find((event:any)=>event.type==='MONSTER_DEATH_STARTED');
          if(!death)return {status:'NO_KILL_CREDIT'};
          return authorityStore?._qaReplayExperienceReward?.(death.targetAuthorityInstanceId,death.mapInstanceId,death.eventId)??{status:'EXPERIENCE_REPLAY_UNAVAILABLE'};
        },
        replayLatestLootDrop:()=>{
          const events=authorityStore?.getSnapshot().groundLoot?.events??[];
          const loot=[...events].reverse().find((event:any)=>event.type==='MONSTER_LOOT_EVALUATED');
          if(!loot)return {status:'NO_LOOT_EVENT'};
          return authorityStore?._qaReplayLootDrop?.(loot.monsterAuthorityInstanceId,loot.mapInstanceId,loot.killCredit.deathEventId)??{status:'LOOT_REPLAY_UNAVAILABLE'};
        },
        resolveGroundItem:(groundItemAuthorityId:string,expectedMapInstanceId:string)=>authorityStore?.resolveGroundItemAuthority?.(groundItemAuthorityId,expectedMapInstanceId)??{status:'GROUND_ITEM_AUTHORITY_UNAVAILABLE'},
        setGroundItemPositionForTest:(groundItemAuthorityId:string,sourceFixedPosition:{x:number;y:number;z:number})=>{
          if(!sourceTerrain||!sourceFixedPosition||![sourceFixedPosition.x,sourceFixedPosition.y,sourceFixedPosition.z].every(Number.isInteger))return {status:'INVALID_SOURCE_FIXED_POSITION'};
          const floor=sourceTerrain.getFloorHeight(sourceFixedPosition.x,movement.y,sourceFixedPosition.z,sourceTerrain.constants.objHeight);
          if(floor===null||!Number.isFinite(floor)||Math.abs(floor-movement.y)>16384)return {status:'INVALID_QA_GROUND_ITEM_TERRAIN',floor};
          const grounded={x:sourceFixedPosition.x,y:Math.trunc(floor),z:sourceFixedPosition.z};
          const current=authorityStore?.resolveGroundItemAuthority?.(groundItemAuthorityId,authorityStore?.getSnapshot().map?.mapInstanceId);
          if(current?.status!=='GROUND_ITEM_CURRENT')return current??{status:'GROUND_ITEM_AUTHORITY_UNAVAILABLE'};
          const result=authorityStore?._qaSetGroundItemPositionForTest?.(groundItemAuthorityId,grounded)??{status:'QA_GROUND_ITEM_POSITION_FIXTURE_UNAVAILABLE'};
          if(result.status==='QA_GROUND_ITEM_POSITION_SET'){
            const visual=groundDropVisuals.get(groundItemAuthorityId);
            if(visual){
              const itemPose=sourceGroundItemPose({item:{code:current.groundItem.itemCode,category:current.groundItem.itemCategory},sourceX:grounded.x,sourceZ:grounded.z,sourceY:0,terrainHeightFixed:grounded.y});
              const stageLocal=sourceGroundItemStageLocal(itemPose,stageCenter.toArray());
              visual.root.position.set(stageLocal.x,stageLocal.y,stageLocal.z);visual.root.updateWorldMatrix(true,true);
              visual.root.userData.groundLootInstance={...visual.root.userData.groundLootInstance,sourceFixedPosition:grounded,terrainGroundedFixedPosition:itemPose.sourceFixedPosition,
                worldPosition:itemPose.worldPosition,stageLocal,sourceAngles:itemPose.sourceAngles};
              Object.assign(visual.record,{sourceFixedPosition:grounded,terrainGroundedFixedPosition:itemPose.sourceFixedPosition,worldPosition:itemPose.worldPosition,stageLocal,sourceAngles:itemPose.sourceAngles});
            }
          }
          return {...result,previousSourceFixedPosition:current.groundItem.sourceFixedPosition,terrainGrounded:true,terrainFloorFixed:grounded.y};
        },
        pickupGroundItem:(groundItemAuthorityId:string,expectedMapInstanceId=authorityStore?.getSnapshot().map?.mapInstanceId)=>{
          const result=authorityStore?.pickupGroundItem?.(groundItemAuthorityId,{expectedMapInstanceId,playerPosition:{x:movement.x,y:movement.y,z:movement.z}})??{status:'PICKUP_AUTHORITY_UNAVAILABLE'};
          lastPickupTelemetry=result.pickupTelemetry??{result:result.status,groundAuthorityId:groundItemAuthorityId};return result;
        },
        sourceFixedCanvasPoint:(position:{x:number;y:number;z:number})=>{
          if(!position||![position.x,position.y,position.z].every(Number.isInteger))return {status:'INVALID_SOURCE_FIXED_POSITION'};
          camera.updateMatrixWorld(true);const local=sourcePositionToStageLocal(position.x,position.y,position.z,stageCenter,rootGroundOffsetWorld);
          const projected=new THREE.Vector3(local.x,local.y,local.z).project(camera);const rect=renderer.domElement.getBoundingClientRect();
          return {status:'SOURCE_FIXED_CANVAS_POINT',sourceFixedPosition:{...position},stageLocal:local,
            x:rect.left+(projected.x+1)*rect.width/2,y:rect.top+(1-projected.y)*rect.height/2,
            ndc:{x:projected.x,y:projected.y,z:projected.z},insideViewport:projected.z>=-1&&projected.z<=1&&Math.abs(projected.x)<=1&&Math.abs(projected.y)<=1,
            canvas:{left:rect.left,top:rect.top,width:rect.width,height:rect.height}};
        },
        monsterCanvasPoint:(entityId:string)=>{
          const record=monsterById.get(entityId);if(!record?.root)return {status:'MONSTER_VISUAL_NOT_FOUND'};
          record.root.updateWorldMatrix(true,true);camera.updateMatrixWorld(true);const rect=renderer.domElement.getBoundingClientRect();
          const bounds=new THREE.Box3().setFromObject(record.root);if(bounds.isEmpty())return {status:'MONSTER_VISUAL_BOUNDS_EMPTY'};
          const corners:any[]=[];for(let mask=0;mask<8;mask++){
            const corner=new THREE.Vector3(mask&1?bounds.max.x:bounds.min.x,mask&2?bounds.max.y:bounds.min.y,mask&4?bounds.max.z:bounds.min.z).project(camera);
            corners.push({x:rect.left+(corner.x+1)*rect.width/2,y:rect.top+(1-corner.y)*rect.height/2});
          }
          const screenBounds={left:Math.min(...corners.map(point=>point.x)),right:Math.max(...corners.map(point=>point.x)),
            top:Math.min(...corners.map(point=>point.y)),bottom:Math.max(...corners.map(point=>point.y))};
          let raycastProbe:any=null;let probeCount=0;const samples=13;
          for(let row=0;row<samples&&!raycastProbe;row++)for(let column=0;column<samples&&!raycastProbe;column++){
            const x=screenBounds.left+(column+.5)*(screenBounds.right-screenBounds.left)/samples;
            const y=screenBounds.top+(row+.5)*(screenBounds.bottom-screenBounds.top)/samples;
            if(x<rect.left||x>rect.right||y<rect.top||y>rect.bottom)continue;
            const ndc=pointerToNdc(x,y,rect);if(!ndc)continue;
            const ray=new THREE.Raycaster();ray.setFromCamera(new THREE.Vector2(ndc.x,ndc.y),camera);
            const intersection=ray.intersectObjects(monsterRoots,true).find(hit=>!isSourceOutlinePassObject(hit.object)&&hit.object?.userData?.monsterEntityId===entityId);probeCount+=1;
            if(intersection)raycastProbe={screenX:x,screenY:y,objectName:intersection.object.name||null,objectUuid:intersection.object.uuid,
              distance:intersection.distance,point:intersection.point.toArray()};
          }
          return {status:'MONSTER_RAYCAST_CANVAS_POINT',entityId,screenBounds,raycastProbe,probeCount,
            canvas:{left:rect.left,top:rect.top,width:rect.width,height:rect.height}};
        },
        fillInventoryToCapacity:()=>authorityStore?._qaFillInventoryToCapacity?.()??{status:'QA_INVENTORY_FIXTURE_UNAVAILABLE'},
        groundLootCanvasPoint:(groundItemAuthorityId:string)=>{
          const visual=groundDropVisuals.get(groundItemAuthorityId);if(!visual)return {status:'GROUND_VISUAL_NOT_FOUND'};
          visual.root.updateWorldMatrix(true,true);camera.updateMatrixWorld(true);const rect=renderer.domElement.getBoundingClientRect();
          const rootWorld=visual.root.getWorldPosition(new THREE.Vector3()).project(camera);
          const rootPoint={x:rect.left+(rootWorld.x+1)*rect.width/2,y:rect.top+(1-rootWorld.y)*rect.height/2,
            insideViewport:rootWorld.z>=-1&&rootWorld.z<=1&&Math.abs(rootWorld.x)<=1&&Math.abs(rootWorld.y)<=1};
          const worldBounds=new THREE.Box3().setFromObject(visual.root);
          const projectedCorners:any[]=[];
          if(!worldBounds.isEmpty())for(let mask=0;mask<8;mask++){
            const corner=new THREE.Vector3(mask&1?worldBounds.max.x:worldBounds.min.x,mask&2?worldBounds.max.y:worldBounds.min.y,mask&4?worldBounds.max.z:worldBounds.min.z).project(camera);
            projectedCorners.push({x:rect.left+(corner.x+1)*rect.width/2,y:rect.top+(1-corner.y)*rect.height/2,z:corner.z});
          }
          const screenBounds=projectedCorners.length?{left:Math.min(...projectedCorners.map(point=>point.x)),right:Math.max(...projectedCorners.map(point=>point.x)),
            top:Math.min(...projectedCorners.map(point=>point.y)),bottom:Math.max(...projectedCorners.map(point=>point.y))}:null;
          let raycastProbe:any=null;let probeCount=0;
          if(screenBounds){
            const samples=9;
            for(let row=0;row<samples&&!raycastProbe;row++)for(let column=0;column<samples&&!raycastProbe;column++){
              const x=screenBounds.left+(column+.5)*(screenBounds.right-screenBounds.left)/samples;
              const y=screenBounds.top+(row+.5)*(screenBounds.bottom-screenBounds.top)/samples;
              if(x<rect.left||x>rect.right||y<rect.top||y>rect.bottom)continue;
              const ndc=pointerToNdc(x,y,rect);if(!ndc)continue;
              const ray=new THREE.Raycaster();ray.setFromCamera(new THREE.Vector2(ndc.x,ndc.y),camera);
              const intersection=ray.intersectObjects([visual.root],true)[0];probeCount+=1;
              if(intersection)raycastProbe={screenX:x,screenY:y,objectName:intersection.object.name||null,objectUuid:intersection.object.uuid,
                distance:intersection.distance,point:intersection.point.toArray()};
            }
          }
          return {status:'GROUND_VISUAL_CANVAS_POINT',x:rootPoint.x,y:rootPoint.y,insideViewport:rootPoint.insideViewport,rootPoint,
            worldBounds:worldBounds.isEmpty()?null:{min:worldBounds.min.toArray(),max:worldBounds.max.toArray()},screenBounds,raycastProbe,probeCount,
            canvas:{left:rect.left,top:rect.top,width:rect.width,height:rect.height}};
        },
        probeLateDeathCallbacks:()=>{const record:any=monsterRuntimeRecords[0],origin=record?.deathRootStart;if(!record||!origin)return {status:'NO_DEATH_CALLBACK_CONTEXT'};const start=authorityStore?.startMonsterDeathAnimation(origin.authorityInstanceId,origin.mapInstanceId,origin.deathEventId);const complete=authorityStore?.completeMonsterDeath(origin.authorityInstanceId,origin.mapInstanceId,origin.deathEventId);const advance=authorityStore?.advanceMonsterDeathLifecycle(origin.authorityInstanceId,origin.mapInstanceId,1);const statuses=[start?.status,complete?.status,advance?.status];if(statuses.every(status=>status==='STALE_AUTHORITY_INSTANCE'))deathQaTelemetryRef.current.lateCallbackEvents+=1;return {statuses,allRejectedAsStale:statuses.every(status=>status==='STALE_AUTHORITY_INSTANCE'),authorityExists:Boolean(authorityStore?.getMonsterForEntity(record.entity.id))};},
        probeDeathMovement:()=>{const record:any=monsterRuntimeRecords[0],authority=record?authorityStore?.getMonsterForEntity(record.entity.id):null;if(!record||!authority)return {status:'TARGET_REMOVED'};const before={...record.entity.sourceFixedPosition};issueMonsterMove('B');const after={...record.entity.sourceFixedPosition};return {status:authority.state==='ALIVE'?'MONSTER_STILL_ALIVE':'MOVE_REJECTED',state:authority.state,movementState:record.entity.movementState,sourceFixedPosition:after,positionUnchanged:before.x===after.x&&before.y===after.y&&before.z===after.z};},
        resetTarget:()=>{
          const record:any=monsterRuntimeRecords[0],authority=record?authorityStore?.getMonsterForEntity(record.entity.id):null;
          if(!authority||!record?.root)return {status:'TARGET_NOT_AVAILABLE'};
          const reset=authorityStore.resetMonster(authority.authorityInstanceId);
          if(reset.status==='MONSTER_RESET'){
            record.authorityInstanceId=reset.monsterInstance.authorityInstanceId;
            record.entity={...record.entity,lifecycleState:'ALIVE',combatState:'ALIVE',movementState:'IDLE',destinationSourceFixed:null,movementMode:null,animationState:'STAND'};
            record.currentAnimation='STAND';record.animationFrame=findMonsterMotion(record.motionCatalog,'STAND')?.absoluteStart??8000;
            record.deathAnimationEventId=null;record.deathAnimationStartedEventId=null;record.deathAnimationCompleteEventId=null;record.deathRootStart=null;record.deathVisualRemoved=false;record.corpseDarkeningFrameCounter=null;record.corpseDarkeningOffset=0;record.corpseDarkeningEvents=0;record.corpseDarkeningUniforms.forEach((uniform:{value:number})=>uniform.value=0);record.poseDirty=true;
            const local=deriveMonsterRenderPosition(record.entity,stageCenter,0);record.root.position.set(local.x,local.y,local.z);
            record.root.visible=true;record.root.userData.monsterAnimation='STAND';
            clearMonsterRef.current();
          }
          return reset;
        },
        replayLastResolution:()=>{const sequenceId=activeAttackTelemetry?.attackSequenceId,record=activeAttackTelemetry?.targetEntityId?monsterById.get(activeAttackTelemetry.targetEntityId):null;if(!sequenceId)return {status:'NO_RESOLUTION_TO_REPLAY'};const result=authorityStore.resolveBasicPhysicalAttack(sequenceId,{attackerPosition:{x:movement.x,y:movement.y,z:movement.z},targetPosition:{...record?.entity?.sourceFixedPosition}});if(result.status==='DUPLICATE_DAMAGE'){combatQaTelemetryRef.current.duplicateDamageEvents+=1;if(activeAttackTelemetry?.damageResolution?.hit)combatQaTelemetryRef.current.duplicateHitEvents+=1;}return result;},
        prepareInRangeFixture:(targetEntityId?:string)=>{
          const record:any=targetEntityId?monsterById.get(targetEntityId):monsterRuntimeRecords[0];
          if(mapId!==19||!sourceTerrain||!playerRoot||!playerBindingBound||!record?.root||!record.patternSize)return {status:'SOURCE_RUNTIME_NOT_READY'};
          const playerPosition={x:Math.trunc(movement.x),y:Math.trunc(movement.y),z:Math.trunc(movement.z)};
          const playerFloor=sourceTerrain.getFloorHeight(playerPosition.x,playerPosition.y,playerPosition.z,sourceTerrain.constants.objHeight);
          if(playerFloor===null||!Number.isFinite(playerFloor)||Math.abs(playerFloor-playerPosition.y)>16384)return {status:'PLAYER_TERRAIN_INVALID',playerPosition,playerFloor};
          const offsets=[[40,0],[0,40],[-40,0],[0,-40],[30,30],[-30,30],[30,-30],[-30,-30],[20,0],[0,20],[-20,0],[0,-20]];
          let placement:any=null;
          for(const [dxWorld,dzWorld] of offsets){
            const x=playerPosition.x+dxWorld*SOURCE_FIXED_ONE,z=playerPosition.z+dzWorld*SOURCE_FIXED_ONE;
            const y=sourceTerrain.getFloorHeight(x,playerPosition.y,z,record.patternSize.objHeight);
            if(y===null||!Number.isFinite(y)||Math.abs(y-playerPosition.y)>16384)continue;
            const candidate={x,y:Math.trunc(y),z};
            const range=sourceNormalMeleeRange(playerPosition,candidate);
            if(!range.horizontalInRange||!range.verticalInRange)continue;
            placement={...candidate,range,offsetWorld:{x:dxWorld,z:dzWorld}};break;
          }
          if(!placement)return {status:'NO_TERRAIN_VALID_IN_RANGE_FIXTURE'};
          const before={...record.entity.sourceFixedPosition};
          record.entity={...record.entity,sourceFixedPosition:{x:placement.x,y:placement.y,z:placement.z},worldPosition:sourceFixedToWorld({x:placement.x,y:placement.y,z:placement.z}),movementState:'IDLE',destinationSourceFixed:null,movementMode:null,animationState:'STAND',lifecycleState:'ALIVE',combatState:'ALIVE',terrainValid:true};
          if(record.root){const fixtureLocal=deriveMonsterRenderPosition(record.entity,stageCenter,0);record.root.position.set(fixtureLocal.x,fixtureLocal.y,fixtureLocal.z);record.root.rotation.y=(((record.entity.facing/4096)*Math.PI*2));record.root.updateMatrixWorld(true);}
          record.currentAnimation='STAND';record.animationFrame=findMonsterMotion(record.motionCatalog,'STAND')?.absoluteStart??8000;record.poseDirty=true;record.telemetry=null;
          const authorityInstance=authorityStore?.getMonsterForEntity(record.entity.id);
          if(authorityInstance?.state!=='ALIVE')return {status:'TARGET_NOT_ALIVE',targetEntityId:record.entity.id,state:authorityInstance?.state??null};
          const reset=authorityInstance?authorityStore.resetMonster(authorityInstance.authorityInstanceId):null;
          if(reset?.status==='MONSTER_RESET')record.authorityInstanceId=reset.monsterInstance.authorityInstanceId;
          record.deathAnimationEventId=null;record.deathAnimationStartedEventId=null;record.deathAnimationCompleteEventId=null;record.deathRootStart=null;record.deathVisualRemoved=false;record.corpseDarkeningFrameCounter=null;record.corpseDarkeningOffset=0;record.corpseDarkeningEvents=0;record.corpseDarkeningUniforms.forEach((uniform:{value:number})=>uniform.value=0);
          const counters=combatQaTelemetryRef.current;for(const key of Object.keys(counters))counters[key]=0;
          Object.assign(deathQaTelemetryRef.current,{deathTransitions:0,deathAnimationStarts:0,deathAnimationCompletes:0,duplicateDeathTransitions:0,duplicateDeathAnimations:0,attacksRejectedDying:0,attacksRejectedDead:0,corpseRemovals:0,corpseDarkeningEvents:0,lateCallbackEvents:0,invalidLifecycleEvents:0,playerRootDrift:0,monsterRootDrift:0,playerRotationDrift:0,monsterRotationDrift:0,monsterScaleDrift:0,lastTransition:null,lastAnimationStart:null,lastAnimationComplete:null,lastDarkeningUpdate:null,lastRemoval:null});
          selectMonsterRef.current(record.entity);
          combatQaApi.fixture={classification:'QA_COMBAT_IN_RANGE_FIXTURE',entityId:record.entity.id,authorityInstanceId:record.authorityInstanceId,mapInstanceId:authorityInstance?.mapInstanceId??null,playerTerrainY:playerFloor,playerSourceFixedPosition:playerPosition,targetSourceFixedPosition:{...record.entity.sourceFixedPosition},originalTargetSourceFixedPosition:before,horizontalDistanceSourceFixed:placement.range.horizontalDistanceWorld*SOURCE_FIXED_ONE,horizontalDistanceWorld:placement.range.horizontalDistanceWorld,verticalDeltaSourceFixed:placement.range.verticalDeltaFixed,horizontalStrictInside:placement.range.horizontalInRange,verticalInclusiveInside:placement.range.verticalInRange,targetTerrainValid:true,terrainSource:'Map 19 source terrain mesh adapter',offsetWorld:placement.offsetWorld,gameplayTeleport:false};
          console.info('[combat-qa-v1] in-range fixture',JSON.stringify(combatQaApi.fixture));
          return {status:'QA_FIXTURE_READY',...combatQaApi.fixture};
        },
        boundaryCases:()=>{const p={x:movement.x,y:movement.y,z:movement.z};const within=(target:{x:number;y:number;z:number})=>sourceNormalMeleeRange(p,target);return {insideRange:within({x:p.x-12799,y:p.y,z:p.z}),exactRange:within({x:p.x-12800,y:p.y,z:p.z}),outsideRange:within({x:p.x-13056,y:p.y,z:p.z}),verticalInside:within({x:p.x-40*256,y:p.y+16383,z:p.z}),verticalBoundary:within({x:p.x-40*256,y:p.y+16384,z:p.z}),verticalOutside:within({x:p.x-40*256,y:p.y+16385,z:p.z})};},
        probeBoundaryAttacks:()=>{
          const record:any=monsterRuntimeRecords[0];
          const targetState=record?combatStateForEntity(record.entity.id):null;
          if(!record||!playerEntity||!targetState)return {status:'SOURCE_RUNTIME_NOT_READY'};
          const p={x:movement.x,y:movement.y,z:movement.z};
          const probe=(sourceFixedPosition:{x:number;y:number;z:number})=>{
            const target={...record.entity,sourceFixedPosition};
            const result=attackTarget({player:{...playerEntity,sourceFixedPosition:{...p},combatState:'IDLE'},target,targetCombatState:targetState,attackMotion:player.motions.ATTACK,now:0});
            return {status:result.status,movementSideEffect:false,hpBefore:targetState.currentHp,hpAfter:targetState.currentHp};
          };
          return {classification:'QA_NON_MUTATING_ATTACK_COMMAND_PROBES',inside:probe({x:p.x-12799,y:p.y,z:p.z}),exact:probe({x:p.x-12800,y:p.y,z:p.z}),outside:probe({x:p.x-13056,y:p.y,z:p.z}),verticalInside:probe({x:p.x-40*256,y:p.y+16383,z:p.z}),verticalBoundary:probe({x:p.x-40*256,y:p.y+16384,z:p.z}),verticalOutside:probe({x:p.x-40*256,y:p.y+16385,z:p.z})};
        },
        selectTarget:(id:string)=>{const record:any=monsterById.get(id);if(!record)return {status:'INVALID_TARGET_ID'};const selected=authorityStore?.selectTargetByEntity(id);if(selected?.status!=='TARGET_SELECTED')return {status:selected?.status??'TARGET_NOT_AVAILABLE',targetEntityId:id};selectMonsterRef.current(record.entity);return {status:'TARGET_SELECTED',targetEntityId:id};},
        clearTarget:()=>{clearMonsterRef.current();return {status:'TARGET_CLEARED'};},
        attack:()=>attackTargetRef.current(),
        setMotion:(name:string)=>{if(!['STAND','WALK','RUN'].includes(name))throw new Error('QA motion must be STAND, WALK, or RUN');setMotion(name);return name;},
        holdMovement:(held:('w'|'a'|'s'|'d'|'shift')[]=['w'])=>{clearInputState();for(const key of held)keys[key]=true;return {status:'QA_INPUT_HELD',held:held.slice()};},
        releaseMovement:()=>{clearInputState();return {status:'QA_INPUT_RELEASED'};}};
      (window as any).__COMBAT_QA__=combatQaApi;
    }
    const updateOriginalCameraFromSourceState = () => {
      if (cameraModeRef.current !== 'ORIGINAL') return;
      const pose = sourceCameraPose({x: movement.x, y: movement.y, z: movement.z}, stageCenter, {...sourceCameraPoseState, rootGroundOffsetWorld, terrain: sourceTerrain});
      const local = pose.stageLocal;
      sourceCameraTarget.set(local.target.x, local.target.y, local.target.z);
      camera.position.set(local.camera.x, local.camera.y, local.camera.z);
      camera.lookAt(sourceCameraTarget);
      camera.near = 20;
      camera.far = 4000;
      const fov = sourceProjectionFovDegrees(camera.aspect || 1);
      const projectionKey = `${camera.aspect}:${fov}:20:4000`;
      if (projectionKey !== lastProjectionKey) {
        camera.fov = fov;
        camera.updateProjectionMatrix();
        lastProjectionKey = projectionKey;
      }
      camera.updateMatrixWorld(true);
    };
    const clickAuditSnapshot = (label:string) => {
      if (!clickAuditBefore || !playerRoot) return;
      const local = sourcePositionToStageLocal(movement.x, movement.y, movement.z, stageCenter, rootGroundOffsetWorld);
      const rootWorld = playerRoot.getWorldPosition(new THREE.Vector3());
      console.info('[input] click movement audit', JSON.stringify({label,source:{x:movement.x,y:movement.y,z:movement.z,heading:movement.heading},stageLocal:local,playerRoot:{position:playerRoot.position.toArray(),world:rootWorld.toArray(),visible:playerRoot.visible,rotationY:playerRoot.rotation.y},movementTarget:movementTarget ? {sourceX:movementTarget.sourceX,sourceZ:movementTarget.sourceZ,moveMode:movementTarget.moveMode} : null,camera:{position:camera.position.toArray(),target:sourceCameraTarget.toArray(),distance:camera.position.distanceTo(rootWorld),pitch:sourceCameraPoseState.pitch,yaw:sourceCameraPoseState.yaw}}));
    };
    enterOriginalCameraRef.current = () => {
      Object.assign(sourceCameraPoseState, SOURCE_CAMERA_DEFAULTS);
      sourceCameraWheelPitchTarget=null;
      cameraTickAccumulator = 0;
      cameraModeRef.current = 'ORIGINAL';
      setCameraMode('ORIGINAL');
      setCameraSourceMode(SOURCE_CAMERA_DEFAULTS.mode);
      controls.enabled = false;
      updateOriginalCameraFromSourceState();
    };
    enterDebugCameraRef.current = () => {
      if(playerRoot&&followRef.current){
        const previousTarget=cameraModeRef.current==='ORIGINAL'?sourceCameraTarget.toArray():controls.target.toArray();
        const pose=followCameraPose(camera.position.toArray(),previousTarget,playerRoot.position.toArray());
        camera.position.fromArray(pose.cameraPosition);
        controls.target.fromArray(pose.target);
        camera.lookAt(controls.target);
      }
      cameraModeRef.current = 'DEBUG';
      setCameraMode('DEBUG');
      controls.enabled = true;
    };
    const advanceOriginalCamera = (dt:number) => {
      cameraTickAccumulator += dt * 70;
      while (cameraTickAccumulator >= 1) {
        cameraTickAccumulator -= 1;
        if (sourceCameraPoseState.mode === 2) {
          sourceCameraPoseState.pitch = SOURCE_CAMERA_DEFAULTS.pitch;
          sourceCameraPoseState.distance = SOURCE_CAMERA_DEFAULTS.distance;
          sourceCameraWheelPitchTarget=null;
        } else {
          if (cameraKeys.up) Object.assign(sourceCameraPoseState, sourceZoomStep(sourceCameraPoseState, -1));
          if (cameraKeys.down) Object.assign(sourceCameraPoseState, sourceZoomStep(sourceCameraPoseState, 1));
          if (cameraKeys.left) sourceCameraPoseState.yaw = (sourceCameraPoseState.yaw - 16) & 4095;
          if (cameraKeys.right) sourceCameraPoseState.yaw = (sourceCameraPoseState.yaw + 16) & 4095;
          if (cameraKeys.pageUp) Object.assign(sourceCameraPoseState, sourcePitchStep(sourceCameraPoseState, 1));
          if (cameraKeys.pageDown) Object.assign(sourceCameraPoseState, sourcePitchStep(sourceCameraPoseState, -1));
          if(sourceCameraWheelPitchTarget!==null){
            const delta=sourceCameraWheelPitchTarget-sourceCameraPoseState.pitch;
            sourceCameraPoseState.pitch=Math.abs(delta)<=8?sourceCameraWheelPitchTarget:sourceCameraPoseState.pitch+Math.sign(delta)*8;
            if(sourceCameraPoseState.pitch===sourceCameraWheelPitchTarget)sourceCameraWheelPitchTarget=null;
          }
        }
      }
    };
    let lastNow = performance.now();
    let lastWorldUiProjectionAt=0;
    const resize = () => {
      const width = element.clientWidth || 800;
      const height = Math.max(360, element.clientHeight || 560);
      camera.aspect = width / height;
      camera.near = 20;
      camera.far = 4000;
      const fov = sourceProjectionFovDegrees(camera.aspect);
      const projectionKey = `${camera.aspect}:${fov}:20:4000`;
      if (projectionKey !== lastProjectionKey) {
        camera.fov = fov;
        camera.updateProjectionMatrix();
        lastProjectionKey = projectionKey;
      }
      renderer.setSize(width, height, false);
    };
    const loader = new GLTFLoader();
    let scheduleStarterRespawn=(_record:any,_mapInstanceId:string)=>{};
    traceBinding('stage-asset-requested', 'REQUESTED', {url: `${stageAssetUrl}?v=${encodeURIComponent(metadata.glb.sha256)}`});
    loader.load(`${stageAssetUrl}?v=${encodeURIComponent(metadata.glb.sha256)}`, async gltf => {
      if (disposed) { traceBinding('stage-asset-completed-after-cleanup', 'SKIPPED', {reason: 'effect already cleaned up'}); return; }
      traceBinding('stage-asset-loaded', 'PASS', {sceneChildren: gltf.scene.children.length});
      const texturesByIndex = new Map<number, THREE.Texture>();
      const textureDependencyFailures: number[] = [];
      const sourceTextureIndices = new Set<number>();
      for (const material of ((gltf as any).parser?.json?.materials ?? [])) {
        const metadata = material?.extras?.pristonMaterialStages;
        for (const stage of metadata?.stages ?? []) if (Number.isInteger(stage.textureIndex)) sourceTextureIndices.add(stage.textureIndex);
        for (const index of metadata?.animatedSequence?.frameTextureIndices ?? []) if (Number.isInteger(index)) sourceTextureIndices.add(index);
      }
      await Promise.all([...sourceTextureIndices].map(async textureIndex => {
        try {
          const texture = await (gltf as any).parser.getDependency('texture', textureIndex);
          if (texture?.isTexture) texturesByIndex.set(textureIndex, texture as THREE.Texture);
          else textureDependencyFailures.push(textureIndex);
        } catch {
          textureDependencyFailures.push(textureIndex);
        }
      }));
      const textureVariants = new Map<string, THREE.Texture>();
      const firstTextureSampling = new Map<number, string>();
      const resolveStageTexture = (textureIndex: number, sampling: unknown) => {
        const sourceTexture = texturesByIndex.get(textureIndex);
        if (!sourceTexture) return undefined;
        const samplingKey = JSON.stringify(sampling ?? null);
        const variantKey = `${textureIndex}:${samplingKey}`;
        const cached = textureVariants.get(variantKey);
        if (cached) return cached;
        const priorSampling = firstTextureSampling.get(textureIndex);
        const texture = priorSampling === undefined || priorSampling === samplingKey ? sourceTexture : sourceTexture.clone();
        if (texture !== sourceTexture) sourceStageTextureVariants.add(texture);
        firstTextureSampling.set(textureIndex, priorSampling ?? samplingKey);
        textureVariants.set(variantKey, texture);
        return texture;
      };
      stageRoot = gltf.scene;
      const terrainBinding = createStageTerrainBinding({mapId, explicitData: sourceTerrainData, map19Data: map19TerrainData, map2Data: map2TerrainData});
      sourceTerrain = terrainBinding.terrain;
      traceBinding('stage-root-created', 'PASS', {rootId: stageRoot.id, rootUuid: stageRoot.uuid});
      traceBinding('source-terrain-adapter-created', sourceTerrain ? 'PASS' : 'FAIL', {terrainSource: terrainBinding.source, explicitSlug: sourceTerrainData?.slug ?? null});
      const sourceMaterialPipelineRows: Array<{sourceMaterialIndex: number | null; status: string; reason: string | null}> = [];
      stageRoot.traverse(node => {
        if (!(node instanceof THREE.Mesh)) return;
        const sourceMaterials = Array.isArray(node.material) ? node.material : [node.material];
        const runtimeMaterials = sourceMaterials.map(source => {
          let material = source;
          applyStageMaterialColorState(material, material.userData as any);
          material = applyStageNormalMaterialState(material, Boolean((node.geometry as THREE.BufferGeometry).getAttribute('color')));
          material = applyStageSelfIllumState(material, material.userData as any);
          applyStageCullState(material, material.userData as any);
          applyStageAlphaBlendState(material, (material.userData as any)?.alphaBlend);
          const exportedStages = (material.userData as any)?.pristonMaterialStages;
          if (!exportedStages) applyStageTextureSamplerState(material, (material.userData as any)?.textureSampling);
          const sourceMaterialIndex = Number.isInteger((material.userData as any)?.sourceMaterialIndex) ? Number((material.userData as any).sourceMaterialIndex) : null;
          if (exportedStages) {
            const animatedSequence = exportedStages.animatedSequence;
            const stages = (exportedStages.stages ?? []).map((stage: any) => ({
              ...stage,
              runtimeTexture: Number.isInteger(stage.textureIndex) ? resolveStageTexture(stage.textureIndex, stage.textureSampling) : undefined
            }));
            const runtimeFrameTextures = (animatedSequence?.frameTextureIndices ?? []).map((textureIndex: number) =>
              resolveStageTexture(textureIndex, stages[0]?.textureSampling));
            const sourceStageMetadata = {
              ...exportedStages,
              alphaBlend: (material.userData as any)?.alphaBlend,
              stages,
              animatedSequence: animatedSequence ? {...animatedSequence, runtimeFrameTextures} : null
            };
            const built = buildSourceStageMaterial({baseMaterial: material, stageMetadata: sourceStageMetadata, texturesByIndex, geometry: node.geometry, cache: sourceStageMaterialCache});
            sourceMaterialPipelineRows.push({sourceMaterialIndex, status: built.status, reason: built.reason ?? null});
            if (built.status === 'BUILT' && built.material) {
              material = built.material;
              material.needsUpdate = true;
            } else if (built.status === 'UNSUPPORTED') {
              material.userData = {...material.userData, sourceStageMaterialStatus: built.status, sourceStageMaterialReason: built.reason};
            }
          }
          return material;
        });
        node.material = Array.isArray(node.material) ? runtimeMaterials : runtimeMaterials[0];
        node.userData.stageTexturedMaterial = node.material;
      });
      const sourceMaterialPipelineCounts = sourceMaterialPipelineRows.reduce((counts: Record<string, number>, row) => {
        counts[row.status] = (counts[row.status] ?? 0) + 1;
        return counts;
      }, {});
      traceBinding('source-stage-material-pipeline', sourceMaterialPipelineRows.some(row => row.status === 'UNSUPPORTED') || textureDependencyFailures.length ? 'PARTIAL' : 'PASS', {
        counts: sourceMaterialPipelineCounts,
        textureDependencyFailures,
        unsupported: sourceMaterialPipelineRows.filter(row => row.status === 'UNSUPPORTED')
      });
      scene.add(stageRoot);
      traceRuntimeEvent('STAGE_ROOT_ATTACHED',{rootId:stageRoot.id,visible:stageRoot.visible});
      traceRuntimeEvent('MAP_LOAD_COMPLETED',{rootId:stageRoot.id,terrainReady:Boolean(sourceTerrain)});
      sceneAxes = new THREE.AxesHelper(120);
      if(targetingOnly)scene.add(sceneAxes);
      const box = new THREE.Box3().setFromObject(stageRoot);
      const center = box.getCenter(new THREE.Vector3());
      const size = box.getSize(new THREE.Vector3());
      stageCenter.copy(center);
      stageRoot.position.sub(center);
      traceBinding('stage-center-and-recenter-ready', 'PASS', {center: center.toArray(), stageBounds: {min: box.min.toArray(), max: box.max.toArray()}, recenteredRootPosition: stageRoot.position.toArray()});
      const loadCanonicalGroundItemAsset=(root:THREE.Group,itemCode:string,isActive:()=>boolean,onLoaded:(metrics:any)=>void,onError:(error:unknown)=>void)=>{
        const assetPath=`/api/generated-items/${encodeURIComponent(itemCode)}/ground.glb`;
        loader.load(assetPath,gltf=>{
          if(disposed||!isActive()){markerGeometryDispose(gltf.scene);return;}
          gltf.scene.traverse(node=>{
            node.userData.qaGroundItemCode=itemCode;node.userData.groundLootItemCode=itemCode;
            if(node instanceof THREE.Mesh){node.frustumCulled=true;const materials=Array.isArray(node.material)?node.material:[node.material];materials.forEach(material=>applyOriginalGroundMaterialState(material,material));}
          });
          root.add(gltf.scene);root.updateWorldMatrix(true,true);
          const bounds=new THREE.Box3().setFromObject(root);const size=bounds.getSize(new THREE.Vector3());
          let meshCount=0,triangleCount=0,texturedMaterials=0;
          root.traverse(node=>{if(!(node instanceof THREE.Mesh))return;meshCount++;const geometry=node.geometry as THREE.BufferGeometry;
            triangleCount+=geometry.index?geometry.index.count/3:geometry.getAttribute('position').count/3;
            const materials=Array.isArray(node.material)?node.material:[node.material];texturedMaterials+=materials.filter((material:any)=>Boolean(material.map)).length;});
          onLoaded({bounds:{min:bounds.min.toArray(),max:bounds.max.toArray(),size:size.toArray()},meshCount,triangleCount,texturedMaterials,
            frustumCulledMeshes:meshCount,materialsPreserved:true});
        },undefined,error=>{if(!disposed&&isActive())onError(error);});
      };
      const itemQaRecords: any[] = [];
      const publishItemQa = () => {
        const evidence = {mapId, count: qaGroundItems.length, loaded: itemQaRecords.filter(record => record.status === 'LOADED').length, failed: itemQaRecords.filter(record => record.status === 'FAILED' || record.status === 'INVALID_TERRAIN').length, items: itemQaRecords};
        element.dataset.groundItemRuntimeQa = JSON.stringify(evidence);
        traceBinding('qa-ground-item-state-published', 'INFO', {count: evidence.count, loaded: evidence.loaded, failed: evidence.failed});
        onGroundItemEvidence?.(evidence);
        console.info('[item-world-qa] static world sentinel matrix', JSON.stringify(evidence));
      };
      if (targetingOnly && sourceTerrain && qaGroundItems.length) {
        qaGroundItems.forEach((item, index) => {
          const sourceX = playerSpawn.engineX + item.offsetCells[0] * SOURCE_FIXED_ONE;
          const sourceZ = playerSpawn.engineZ + item.offsetCells[1] * SOURCE_FIXED_ONE;
          const terrainHeightFixed = sourceTerrain?.getFloorHeight(sourceX, playerSpawn.engineY, sourceZ, sourceTerrain.constants.objHeight) ?? null;
          if (terrainHeightFixed === null || !Number.isFinite(terrainHeightFixed)) {
            itemQaRecords.push({code:item.code, sourceModel:item.sourceModel, status:'INVALID_TERRAIN', sourceFixedXZ:[sourceX,sourceZ]});
            publishItemQa();
            return;
          }
          const pose = sourceGroundItemPose({item, sourceX, sourceZ, sourceY:0, terrainHeightFixed});
          const stageLocal = sourceGroundItemStageLocal(pose, center.toArray());
          const root = new THREE.Group();
          root.name = `qa-ground-item-${item.code}-${index}`;
          root.userData.qaGroundItem = {code:item.code, sourceModel:item.sourceModel, sourceFixedPosition:pose.sourceFixedPosition, worldPosition:pose.worldPosition, stageLocal, sourceAngles:pose.sourceAngles, scale:pose.scale, terrainHeightFixed};
          root.position.set(stageLocal.x, stageLocal.y, stageLocal.z);
          root.rotation.set(pose.rotation.x, pose.rotation.y, pose.rotation.z, 'XYZ');
          root.userData.qaGroundItemAnchor={position:root.position.toArray(),rotation:root.rotation.toArray(),scale:root.scale.toArray()};
          root.visible=groundItemSetRef.current==='FULL_20'||index<12;
          scene.add(root);
          qaGroundItemRoots.push(root);
          qaGroundItemRootsRef.current.push(root);
          const record:any = {code:item.code, category:item.category, sourceModel:item.sourceModel, assetPath:`/api/generated-items/${item.code}/ground.glb`, status:'LOADING', sourceFixedPosition:pose.sourceFixedPosition, worldPosition:pose.worldPosition, stageLocal, terrainHeightFixed, sourceAngles:pose.sourceAngles, rootRotation:root.rotation.toArray(), scale:root.scale.toArray()};
          itemQaRecords.push(record);
          loadCanonicalGroundItemAsset(root,item.code,()=>true,metrics=>{
            Object.assign(record,{...metrics,status:'LOADED',visible:root.visible&&metrics.meshCount>0});publishItemQa();
          },error=>{Object.assign(record,{status:'FAILED',error:String(error)});publishItemQa();});
        });
      }
      publishGroundLootVisualEvidence=()=>{
        const canvasRect=renderer.domElement.getBoundingClientRect();
        const records=[...groundDropVisuals.values()].map(({root,record})=>{
          root.updateWorldMatrix(true,true);
          const worldBox=new THREE.Box3().setFromObject(root);
          const corners=[new THREE.Vector3(worldBox.min.x,worldBox.min.y,worldBox.min.z),new THREE.Vector3(worldBox.min.x,worldBox.min.y,worldBox.max.z),
            new THREE.Vector3(worldBox.min.x,worldBox.max.y,worldBox.min.z),new THREE.Vector3(worldBox.min.x,worldBox.max.y,worldBox.max.z),
            new THREE.Vector3(worldBox.max.x,worldBox.min.y,worldBox.min.z),new THREE.Vector3(worldBox.max.x,worldBox.min.y,worldBox.max.z),
            new THREE.Vector3(worldBox.max.x,worldBox.max.y,worldBox.min.z),new THREE.Vector3(worldBox.max.x,worldBox.max.y,worldBox.max.z)];
          const projectedCorners=corners.map(point=>point.project(camera));
          const screenXs=projectedCorners.map(point=>canvasRect.left+(point.x+1)*canvasRect.width/2);
          const screenYs=projectedCorners.map(point=>canvasRect.top+(1-point.y)*canvasRect.height/2);
          const projectedAnchor=root.getWorldPosition(new THREE.Vector3()).project(camera);
          return {groundItemAuthorityId:record.groundItemAuthorityId,dropEventId:record.dropEventId,
          itemCode:record.itemCode,status:record.status,visualRootExists:Boolean(root.parent),visualRootParent:root.parent===scene?'SCENE':root.parent?.name??null,
          sourceFixedPosition:record.sourceFixedPosition,terrainGroundedFixedPosition:record.terrainGroundedFixedPosition,worldPosition:record.worldPosition,
          stageLocal:root.position.toArray(),rotation:root.rotation.toArray(),scale:root.scale.toArray(),sourceAngles:record.sourceAngles,
          meshCount:record.meshCount??0,triangleCount:record.triangleCount??0,texturedMaterials:record.texturedMaterials??0,
          frustumCulledMeshes:record.frustumCulledMeshes??0,failed:record.status==='FAILED'||record.status==='INVALID_TERRAIN',
          screenProjection:{anchor:{x:canvasRect.left+(projectedAnchor.x+1)*canvasRect.width/2,y:canvasRect.top+(1-projectedAnchor.y)*canvasRect.height/2,depth:projectedAnchor.z},
            bounds:{left:Math.min(...screenXs),top:Math.min(...screenYs),right:Math.max(...screenXs),bottom:Math.max(...screenYs)},
            inCameraFrustum:projectedCorners.some(point=>point.z>=-1&&point.z<=1),canvas:{left:canvasRect.left,top:canvasRect.top,width:canvasRect.width,height:canvasRect.height}}};
        });
        const snapshot=authorityStore?.getSnapshot();
        const telemetry=projectLootTelemetry({deathEvents:snapshot?.monsterLifecycle?.events??[],lootEvents:snapshot?.groundLoot?.events??[],
          groundItems:snapshot?.groundLoot?.instances??[],groundMoney:snapshot?.groundMoney?.instances??[],moneyEvents:snapshot?.groundMoney?.events??[],
          visualCreatedIds:[...lootVisualAuthorityIdsCreated],moneyVisualCreatedIds:[...moneyVisualAuthorityIdsCreated],
          playerSourceFixedPosition:playerEntity?.sourceFixedPosition??null,nowMs:performance.now()});
        const moneyRecords=[...groundMoneyVisuals.values()].map(({record})=>record);
        const evidence={mapId,mapInstanceId:snapshot?.map?.mapInstanceId??null,count:records.length,loaded:records.filter(row=>row.status==='LOADED').length,
          failed:records.filter(row=>row.failed).length,diagnostics:{...lootVisualDiagnostics,moneyRootsCurrent:groundMoneyVisuals.size},items:records,money:moneyRecords,
          walletGold:snapshot?.walletGold??0,activeGroundMoneyCount:snapshot?.groundMoney?.instances?.length??0,
          activeApproach:activeGroundItemApproach?{groundItemAuthorityId:activeGroundItemApproach.groundItemAuthorityId??null,
            groundMoneyAuthorityId:activeGroundItemApproach.groundMoneyAuthorityId??null,mapInstanceId:activeGroundItemApproach.mapInstanceId,
            destinationSourceFixed:activeGroundItemApproach.destinationSourceFixed,approach:activeGroundItemApproach.approach}:null,
          lootTelemetry:{classification:'READ_ONLY_RUNTIME_OBSERVER',kills:telemetry},lastPickupTelemetry,lastPointerInteraction};
        element.dataset.groundLootRuntimeQa=JSON.stringify(evidence);
        return evidence;
      };
      const disposeGroundDropVisual=(groundItemAuthorityId:string)=>{
        const visual=groundDropVisuals.get(groundItemAuthorityId);if(!visual)return false;
        visual.active=false;visual.root.parent?.remove(visual.root);markerGeometryDispose(visual.root);groundDropVisuals.delete(groundItemAuthorityId);
        altLootLabelNodes.get(groundItemAuthorityId)?.remove();altLootLabelNodes.delete(groundItemAuthorityId);
        lootVisualDiagnostics.rootsRemoved+=1;publishGroundLootVisualEvidenceSafely();return true;
      };
      const disposeGroundMoneyVisual=(groundMoneyAuthorityId:string)=>{
        const visual=groundMoneyVisuals.get(groundMoneyAuthorityId);if(!visual)return false;
        visual.active=false;visual.root.parent?.remove(visual.root);markerGeometryDispose(visual.root);groundMoneyVisuals.delete(groundMoneyAuthorityId);
        const labelId=`MONEY:${groundMoneyAuthorityId}`;altLootLabelNodes.get(labelId)?.remove();altLootLabelNodes.delete(labelId);
        publishGroundLootVisualEvidenceSafely();return true;
      };
      const syncAuthorityGroundDropVisuals=()=>{
        const snapshot=authorityStore?.getSnapshot();
        const mapInstanceId=snapshot?.map?.mapInstanceId;
        const activeInstances=(snapshot?.groundLoot?.instances??[]).filter((item:any)=>item.mapInstanceId===mapInstanceId&&item.mapId===mapId);
        const activeIds=new Set(activeInstances.map((item:any)=>item.groundItemAuthorityId));
        for(const id of [...groundDropVisuals.keys()])if(!activeIds.has(id))disposeGroundDropVisual(id);
        for(const instance of activeInstances){
          if(groundDropVisuals.has(instance.groundItemAuthorityId))continue;
          const definition=canonicalGroundItemByCode.get(String(instance.itemCode).toUpperCase());
          if(!definition||definition.id!==instance.itemDefinitionId){lootVisualDiagnostics.assetFailures+=1;continue;}
          const position=instance.sourceFixedPosition;
          const terrainHeightFixed=sourceTerrain?.getFloorHeight(position.x,position.y,position.z,sourceTerrain.constants.objHeight)??null;
          if(terrainHeightFixed===null||!Number.isFinite(terrainHeightFixed)||Math.abs(terrainHeightFixed-position.y)>=32*SOURCE_FIXED_ONE){
            lootVisualDiagnostics.terrainFailures+=1;continue;
          }
          const itemPose=sourceGroundItemPose({item:{code:instance.itemCode,category:instance.itemCategory},sourceX:position.x,sourceZ:position.z,sourceY:0,terrainHeightFixed});
          const stageLocal=sourceGroundItemStageLocal(itemPose,center.toArray());
          const root=new THREE.Group();root.name=`ground-loot-${instance.groundItemAuthorityId}`;
          root.userData.groundLootInstance={groundItemAuthorityId:instance.groundItemAuthorityId,dropEventId:instance.dropEventId,
            killEventId:instance.killEventId,itemDefinitionId:instance.itemDefinitionId,itemCode:instance.itemCode,
            mapInstanceId:instance.mapInstanceId,sourceFixedPosition:instance.sourceFixedPosition,terrainGroundedFixedPosition:itemPose.sourceFixedPosition,
            worldPosition:itemPose.worldPosition,stageLocal,sourceAngles:itemPose.sourceAngles,authority:'GROUND_ITEM_INSTANCE'};
          root.position.set(stageLocal.x,stageLocal.y,stageLocal.z);
          root.rotation.set(itemPose.rotation.x,itemPose.rotation.y,itemPose.rotation.z,'XYZ');
          const lootMarker=new THREE.Mesh(new THREE.RingGeometry(.62,.82,24),new THREE.MeshBasicMaterial({color:0xcbb16f,side:THREE.DoubleSide,transparent:true,opacity:.38,depthWrite:false}));
          lootMarker.rotation.x=-Math.PI/2;lootMarker.position.y=.035;lootMarker.renderOrder=1;lootMarker.visible=debugVisualIndicators;lootMarker.userData.classification='WEB_INVENTED_DEBUG_ONLY';lootMarker.raycast=()=>{};root.add(lootMarker);
          const anchor={position:root.position.toArray(),rotation:root.rotation.toArray(),scale:root.scale.toArray()};
          root.userData.groundLootAnchor=anchor;scene.add(root);
          const record:any={groundItemAuthorityId:instance.groundItemAuthorityId,dropEventId:instance.dropEventId,itemCode:instance.itemCode,
            itemDefinitionId:instance.itemDefinitionId,mapInstanceId:instance.mapInstanceId,sourceFixedPosition:instance.sourceFixedPosition,
            terrainGroundedFixedPosition:itemPose.sourceFixedPosition,worldPosition:itemPose.worldPosition,stageLocal,sourceAngles:itemPose.sourceAngles,
            sourceOffsetIndex:instance.sourceOffsetIndex,assetPath:`/api/generated-items/${encodeURIComponent(instance.itemCode)}/ground.glb`,status:'LOADING'};
          const visual={root,record,active:true};groundDropVisuals.set(instance.groundItemAuthorityId,visual);lootVisualAuthorityIdsCreated.add(instance.groundItemAuthorityId);lootVisualDiagnostics.rootsCreated+=1;
          loadCanonicalGroundItemAsset(root,instance.itemCode,()=>visual.active&&groundDropVisuals.get(instance.groundItemAuthorityId)===visual,metrics=>{
            Object.assign(record,{...metrics,status:metrics.meshCount?'LOADED':'FAILED',sourceScale:root.scale.toArray(),stationaryAnchor:anchor});
            if(!metrics.meshCount)lootVisualDiagnostics.assetFailures+=1;publishGroundLootVisualEvidenceSafely();
          },error=>{record.status='FAILED';record.error=String(error);lootVisualDiagnostics.assetFailures+=1;publishGroundLootVisualEvidenceSafely();});
        }
        const activeMoney=(snapshot?.groundMoney?.instances??[]).filter((money:any)=>money.mapInstanceId===mapInstanceId&&money.mapId===mapId&&money.state==='ACTIVE');
        const activeMoneyIds=new Set(activeMoney.map((money:any)=>money.groundMoneyAuthorityId));
        for(const id of [...groundMoneyVisuals.keys()])if(!activeMoneyIds.has(id))disposeGroundMoneyVisual(id);
        for(const money of activeMoney){
          if(groundMoneyVisuals.has(money.groundMoneyAuthorityId))continue;
          const position=money.sourceFixedPosition;
          const terrainHeightFixed=sourceTerrain?.getFloorHeight(position.x,position.y,position.z,sourceTerrain.constants.objHeight)??null;
          if(terrainHeightFixed===null||!Number.isFinite(terrainHeightFixed)||Math.abs(terrainHeightFixed-position.y)>=32*SOURCE_FIXED_ONE){lootVisualDiagnostics.terrainFailures+=1;continue;}
          const coinPose=sourceGroundItemPose({item:{code:'GG101',category:'MISC'},sourceX:position.x,sourceZ:position.z,sourceY:0,terrainHeightFixed});
          const stageLocal=sourceGroundItemStageLocal(coinPose,center.toArray());
          const root=new THREE.Group();root.name=`ground-money-${money.groundMoneyAuthorityId}`;
          root.userData.groundMoneyInstance={groundMoneyAuthorityId:money.groundMoneyAuthorityId,dropEventId:money.dropEventId,
            killEventId:money.killEventId,monsterAuthorityInstanceId:money.monsterAuthorityInstanceId,amount:money.amount,
            currencyName:SOURCE_GOLD_CURRENCY_NAME,mapId:money.mapId,mapInstanceId:money.mapInstanceId,
            sourceFixedPosition:money.sourceFixedPosition,worldPosition:money.worldPosition,authority:'GROUND_MONEY_INSTANCE'};
          root.position.set(stageLocal.x,stageLocal.y,stageLocal.z);root.rotation.set(coinPose.rotation.x,coinPose.rotation.y,coinPose.rotation.z,'XYZ');
          const coinMaterial=new THREE.MeshBasicMaterial({map:groundMoneyCoinTexture,transparent:true,alphaTest:.04,side:THREE.DoubleSide,depthWrite:false,toneMapped:false});
          const coin=new THREE.Mesh(new THREE.PlaneGeometry(.76,.76),coinMaterial);coin.name='source-DRCOIN-textured-plane';coin.rotation.x=-Math.PI/2;coin.position.y=.035;coin.castShadow=false;coin.receiveShadow=false;coin.raycast=()=>{};root.add(coin);
          const groundRing=new THREE.Mesh(new THREE.RingGeometry(.58,.74,24),new THREE.MeshBasicMaterial({color:0xf0c54e,side:THREE.DoubleSide,transparent:true,opacity:.48,depthWrite:false}));
          groundRing.rotation.x=-Math.PI/2;groundRing.position.y=.035;groundRing.renderOrder=2;groundRing.visible=debugVisualIndicators;groundRing.userData.classification='WEB_INVENTED_DEBUG_ONLY';groundRing.raycast=()=>{};root.add(groundRing);
          root.add(createGroundMoneyHitTarget(THREE));
          const anchor={position:root.position.toArray(),rotation:root.rotation.toArray(),scale:root.scale.toArray()};
          root.userData.groundMoneyAnchor=anchor;scene.add(root);
          const record:any={groundMoneyAuthorityId:money.groundMoneyAuthorityId,dropEventId:money.dropEventId,killEventId:money.killEventId,
            amount:money.amount,currencyName:SOURCE_GOLD_CURRENCY_NAME,mapInstanceId:money.mapInstanceId,sourceFixedPosition:money.sourceFixedPosition,
            worldPosition:money.worldPosition,stageLocal,sourceAngles:coinPose.sourceAngles,assetPath:'bin/Client/image/Sinimage/Items/DropItem/itDRCOIN.smd',
            textureAssetPath:'bin/Client/image/Sinimage/Items/DropItem/DRcoin.tga',runtimeTexturePath:'/assets/ground-money/DRcoin.png',
            status:'SOURCE_DRCOIN_TEXTURED_PLANE_V1',meshCount:2,stationaryAnchor:anchor};
          groundMoneyVisuals.set(money.groundMoneyAuthorityId,{root,record,active:true});
          moneyVisualAuthorityIdsCreated.add(money.groundMoneyAuthorityId);
        }
        return publishGroundLootVisualEvidenceSafely();
      };
      if(authorityStore){unsubscribeGroundLoot=authorityStore.subscribe(syncAuthorityGroundDropVisuals);syncAuthorityGroundDropVisuals();}
      const monsterAssetPromises=new Map<string,Promise<any>>();
      const loadMonsterAsset=(candidateId:string)=>{
        let pending=monsterAssetPromises.get(candidateId);
        if(!pending){pending=fetch(`/api/generated-monsters/${encodeURIComponent(candidateId)}/asset.json`).then(response=>{if(!response.ok)throw Error(`${candidateId} asset manifest unavailable: HTTP ${response.status}`);return response.json();}).then((payload:any)=>{const asset=payload.asset??payload;if(typeof asset.generatedModel!=='string')throw Error(`${candidateId} has no generated model path`);return {...asset,motionCatalog:payload.motionCatalog??asset.motionCatalog??[]};});monsterAssetPromises.set(candidateId,pending);}
        return pending;
      };
      const attachMonsterVisual=(entity:any,record:any)=>{
        const monsterRoot = new THREE.Group();
        monsterRoot.name = entity.id;
        monsterRoot.userData.monsterEntity = record?.entity ?? entity;
        const local = deriveMonsterRenderPosition(record?.entity ?? entity, stageCenter, 0);
        monsterRoot.position.set(local.x, local.y, local.z);
        monsterRoot.scale.setScalar(1 / SOURCE_FIXED_ONE);
        monsterRoot.rotation.y = (((record?.entity.facing ?? entity.facing) / 4096) * Math.PI * 2);
        if(record) record.root=monsterRoot;
        monsterRoots.push(monsterRoot);
        scene.add(monsterRoot);
        loadMonsterAsset(entity.candidateId).then((asset:any)=>new Promise<{gltf:any;asset:any}>((resolve,reject)=>loader.load(`/api/generated-monsters/${encodeURIComponent(entity.candidateId)}/${asset.generatedModel}`,gltf=>resolve({gltf,asset}),undefined,reject))).then(({gltf:monsterGltf,asset}:any)=>{
          if (disposed||record?.deathVisualRemoved) {markerGeometryDispose(monsterGltf.scene);return;}
          monsterGltf.scene.userData.monsterAnimation='Stand';
          record.visualTemplate=monsterGltf.scene;
          const presentation=cloneMonsterPresentationScene(record.visualTemplate,record);
          presentation.userData.monsterAnimation='Stand';
          presentation.traverse(node=>{if(isSourceOutlinePassObject(node))return;node.userData.monsterEntityId=entity.id;if(node instanceof THREE.Mesh)node.frustumCulled=false;});
          monsterRoot.add(presentation);
          Promise.all([asset.runtimeData?fetch(`/api/generated-monsters/${encodeURIComponent(entity.candidateId)}/${asset.runtimeData}`).then(response=>{if(!response.ok)throw Error(`${entity.candidateId} source motion runtime unavailable: HTTP ${response.status}`);return response.json();}):Promise.resolve(null),Promise.resolve(asset.motionCatalog)]).then(([runtime,motionCatalog])=>{
            if(disposed||!record||record.deathVisualRemoved)return;
            if(!runtime)throw Error(`${entity.candidateId} has no animated source runtime data`);
            record.runtime=runtime;record.motionCatalog=motionCatalog;
            record.patternSize=deriveMonsterPatternSize(runtime.objects);
            const stand=findMonsterMotion(motionCatalog,'STAND');
            record.animationFrame=stand?.absoluteStart??8000;
            record.poseDirty=true;
            record.visualReady=true;
            console.info('[monster-runtime] source rig ready',JSON.stringify({entityId:entity.id,motions:motionCatalog.map((clip:any)=>({name:clip.name,start:clip.startFrame,end:clip.endFrame,eventFrames:clip.eventFrames??[]})),patternSize:record.patternSize,meshCount:record.meshes.size,boneCount:runtime.bones?.length}));
          }).catch(error=>{if(!disposed){console.warn('[monster-runtime] source motion runtime unavailable',error);setMonsterMovementQa({status:'RUNTIME_ASSET_UNAVAILABLE',entityId:entity.id,error:String(error)});}});
        }).catch(error=>{if(!disposed)console.error('[monster-runtime] visual model load failed',entity.id,error);});
      };
      for (const entity of monsters) attachMonsterVisual(entity,monsterById.get(entity.id));
      const hoverQaScreenPoint=(record:any,sourceFixedPosition:any)=>{
        const local=deriveMonsterRenderPosition({...record.entity,sourceFixedPosition},stageCenter,0);
        const point=new THREE.Vector3(local.x,local.y+(record.patternSize?.objHeight??2048)/SOURCE_FIXED_ONE*.58,local.z).applyMatrix4(scene.matrixWorld);
        const projected=point.clone().project(camera),rect=renderer.domElement.getBoundingClientRect();
        const x=rect.left+(projected.x+1)*rect.width/2,y=rect.top+(1-projected.y)*rect.height/2;
        return {x,y,ndcX:projected.x,ndcY:projected.y,visible:projected.z>=-1&&projected.z<=1&&Math.abs(projected.x)<=1&&Math.abs(projected.y)<=1};
      };
      const setHoverQaMonsterPosition=(record:any,position:any)=>{
        const authority=authorityStore?.getMonsterForEntity(record?.entity?.id);
        if(!record?.root||!authority||authority.state!=='ALIVE')return {status:'TARGET_NOT_ALIVE',entityId:record?.entity?.id??null};
        const result=authorityStore?._qaSetMonsterSourcePosition?.(authority.authorityInstanceId,authority.mapInstanceId,position);
        if(result?.status!=='QA_MONSTER_POSITION_SET')return result??{status:'QA_POSITION_FIXTURE_API_UNAVAILABLE'};
        record.entity={...record.entity,sourceFixedPosition:{...position},worldPosition:sourceFixedToWorld(position),movementState:'IDLE',destinationSourceFixed:null,movementMode:null,animationState:'STAND',terrainValid:true};
        record.telemetry=null;record.poseDirty=true;
        const local=deriveMonsterRenderPosition(record.entity,stageCenter,0);
        record.root.position.set(local.x,local.y,local.z);record.root.updateMatrixWorld(true);
        return {status:'QA_MONSTER_POSITION_SET',entityId:record.entity.id,candidateId:record.entity.candidateId,monsterName:authority.displayName,
          sourceFixedPosition:{...position},worldPosition:sourceFixedToWorld(position),authorityInstanceId:authority.authorityInstanceId};
      };
      const hoverQaTerrainPosition=(record:any,anchor:any,direction:any,distance:number)=>{
      if(!sourceTerrain||!record?.patternSize)return null;
      const x=Math.trunc(anchor.x+direction.x*distance*SOURCE_FIXED_ONE),z=Math.trunc(anchor.z+direction.z*distance*SOURCE_FIXED_ONE);
      const y=sourceTerrain.getFloorHeight(x,anchor.y,z,record.patternSize.objHeight);
      return typeof y==='number'&&Number.isInteger(y)?{x,y:Math.trunc(y),z}:null;
      };
      const prepareHoverQaFixture=()=>{
        if(!hoverQaActive||process.env.NODE_ENV!=='development')return {status:'DEV_HOVER_QA_ONLY'};
        if(mapId!==19||player.className!=='Fighter'||!sourceTerrain||!playerRoot||!playerBindingBound)return {status:'SOURCE_RUNTIME_NOT_READY'};
        const x=-203564,z=14005017;
        const y=sourceTerrain.getFloorHeight(x,Math.trunc(movement.y),z,2169);
        if(typeof y!=='number'||!Number.isInteger(y))return {status:'FIXTURE_PLAYER_TERRAIN_INVALID',sourceFixedPosition:{x,y,z}};
        const playerPosition={x,y:Math.trunc(y),z};
        clearInputState();movementIntent.reset();movementTarget=null;activeClick=null;
        playerEntity={...playerEntity,sourceFixedPosition:playerPosition,worldPosition:sourceFixedToWorld(playerPosition),facing:512,
          movementState:'IDLE',destinationSourceFixed:null,movementMode:'WALK',animationState:'STAND',terrainValid:true,lastTerrainQueryValid:true,lastMoveAttemptTerrainValid:true,lastMoveResult:'HOVER_QA_FIXTURE'};
        movement={...movement,...playerPosition,heading:512,motion:'STAND',terrainValid:true};qaInspectionMotionRef.current=null;
        beginPlayerMotion('STAND',performance.now());
        const playerLocal=sourcePositionToStageLocal(playerPosition.x,playerPosition.y,playerPosition.z,stageCenter,rootGroundOffsetWorld);
        playerRoot.position.set(playerLocal.x,playerLocal.y,playerLocal.z);playerRoot.rotation.y=(512/4096)*Math.PI*2;playerRoot.updateMatrixWorld(true);
        if(cameraModeRef.current==='ORIGINAL')updateOriginalCameraFromSourceState();
        clearMonsterRef.current();camera.updateMatrixWorld(true);scene.updateMatrixWorld(true);
        const candidates=monsterRuntimeRecords.filter((record:any)=>record.entity.spawnClassification==='PRISONIDLE_GAMEPLAY_ENCOUNTERS'&&
          record.entity.gameplayEncounterRef&&record.visualReady&&record.root?.parent===scene&&!record.deathVisualRemoved&&
          authorityStore?.getMonsterForEntity(record.entity.id)?.state==='ALIVE'&&record.patternSize);
        if(candidates.length<2){hoverQaFixtureStatus='AGUARDANDO DUAS INSTÂNCIAS CANÔNICAS COM ASSETS';return {status:'CANONICAL_MONSEN_FIXTURES_NOT_READY',available:candidates.length};}
        const cameraRight=new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld,0);cameraRight.y=0;
        if(cameraRight.lengthSq()<1e-8)return {status:'CAMERA_SCREEN_RIGHT_UNAVAILABLE'};
        cameraRight.normalize();
        const playerProjected=new THREE.Vector3(playerLocal.x,playerLocal.y+2,playerLocal.z).applyMatrix4(scene.matrixWorld).project(camera);
        const playerRect=renderer.domElement.getBoundingClientRect();
        const playerScreenX=playerRect.left+(playerProjected.x+1)*playerRect.width/2;
        const aRecord=candidates[0],bRecord=candidates[1];
        let selectedPair:any=null;
        for(const aSign of [-1,1]){
          const aPosition=hoverQaTerrainPosition(aRecord,playerPosition,{x:cameraRight.x*aSign,z:cameraRight.z*aSign},40);
          if(!aPosition||!sourceNormalMeleeRange(playerPosition,aPosition).inRange)continue;
          const aScreen=hoverQaScreenPoint(aRecord,aPosition);
          if(!aScreen.visible)continue;
          for(const bSign of [1,-1])for(const bDistance of [160,180,200,220,240]){
            const bPosition=hoverQaTerrainPosition(bRecord,playerPosition,{x:cameraRight.x*bSign,z:cameraRight.z*bSign},bDistance);
            if(!bPosition)continue;
            const bScreen=hoverQaScreenPoint(bRecord,bPosition);
            if(!bScreen.visible||Math.abs(bScreen.x-aScreen.x)<Math.max(52,renderer.domElement.clientWidth*.055))continue;
            if(!((aScreen.x<playerScreenX&&bScreen.x>playerScreenX)||(bScreen.x<playerScreenX&&aScreen.x>playerScreenX)))continue;
            const left=aScreen.x<bScreen.x?aScreen:bScreen,right=aScreen.x<bScreen.x?bScreen:aScreen;
            if(!(left.x<playerScreenX&&right.x>playerScreenX))continue;
            selectedPair={aPosition,bPosition};break;
          }
          if(selectedPair)break;
        }
        if(!selectedPair)return {status:'NO_VISIBLE_VALID_TERRAIN_PAIR',playerFixed:playerPosition,cameraRight:cameraRight.toArray()};
        const movedA=setHoverQaMonsterPosition(aRecord,selectedPair.aPosition);
        if(movedA.status!=='QA_MONSTER_POSITION_SET')return movedA;
        const movedB=setHoverQaMonsterPosition(bRecord,selectedPair.bPosition);
        if(movedB.status!=='QA_MONSTER_POSITION_SET')return movedB;
        hoverQaAssignments={A:aRecord.entity.id,B:bRecord.entity.id};hoverQaFixtureStatus='FIXTURE CANÔNICA PRONTA';hoverQaDistancePreset=null;
        hoveredMonsterEntityIdRef.current=null;
        return {status:'HOVER_QA_CANONICAL_FIXTURE_READY',mapId,classification:'DEV_QA_CANONICAL_MAP19_MONSTERS',playerSourceFixedPosition:playerPosition,
          mobA:{...movedA,slotId:aRecord.entity.gameplayEncounterRef,canonicalId:aRecord.entity.candidateId,screenXY:selectedPair.aPosition?hoverQaScreenPoint(aRecord,selectedPair.aPosition):null},
          mobB:{...movedB,slotId:bRecord.entity.gameplayEncounterRef,canonicalId:bRecord.entity.candidateId,screenXY:selectedPair.bPosition?hoverQaScreenPoint(bRecord,selectedPair.bPosition):null},
          attackRangeWorld:50,gameplayTeleport:false};
      };
      const setHoverQaDistance=(targetDistance:number)=>{
        if(!hoverQaActive||!HOVER_QA_DISTANCE_PRESETS.includes(targetDistance))return {status:'INVALID_HOVER_QA_DISTANCE'};
        const record=monsterById.get(hoverQaAssignments.A),authority=record?authorityStore?.getMonsterForEntity(record.entity.id):null;
        if(!record?.root||!record.patternSize||authority?.state!=='ALIVE')return {status:'HOVER_QA_MOB_A_NOT_READY'};
        camera.updateMatrixWorld(true);
        const cameraForward=camera.getWorldDirection(new THREE.Vector3());cameraForward.y=0;
        if(cameraForward.lengthSq()<1e-8)return {status:'CAMERA_FORWARD_UNAVAILABLE'};
        cameraForward.normalize();
        const anchor={x:Math.trunc(movement.x),y:Math.trunc(movement.y),z:Math.trunc(movement.z)};
        let nearest:any=null;
        for(let offset=-600;offset<=1800;offset+=8){
          const position=hoverQaTerrainPosition(record,anchor,cameraForward,offset);
          if(!position)continue;
          const local=deriveMonsterRenderPosition({...record.entity,sourceFixedPosition:position},stageCenter,0);
          const rootWorld=new THREE.Vector3(local.x,local.y,local.z).applyMatrix4(scene.matrixWorld);
          const actualDistance=camera.position.distanceTo(rootWorld);
          if(Math.abs(actualDistance-targetDistance)>(nearest?.error??Infinity))continue;
          const screen=hoverQaScreenPoint(record,position);
          if(!screen.visible)continue;
          nearest={position,actualDistance,error:Math.abs(actualDistance-targetDistance),screen};
        }
        if(!nearest||nearest.error>36)return {status:'TARGET_CAMERA_DISTANCE_NOT_REACHABLE_ON_VISIBLE_TERRAIN',targetDistance,nearestValidDistance:nearest?.actualDistance??null};
        const moved=setHoverQaMonsterPosition(record,nearest.position);
        if(moved.status!=='QA_MONSTER_POSITION_SET')return moved;
        hoverQaDistancePreset=targetDistance;hoverQaFixtureStatus=`MOB A POSICIONADO PARA ${targetDistance}`;
        return {status:'HOVER_QA_DISTANCE_POSITIONED',targetDistance,cameraDistance:nearest.actualDistance,sourceExpected:sourceHoverOutlineIntensity(nearest.actualDistance),
          webActual:record.selectionOutlineOffsetRatio??0,sourceFixedPosition:nearest.position,screenXY:nearest.screen};
      };
      buildHoverQaSnapshot=()=>{
        const rect=renderer.domElement.getBoundingClientRect();camera.updateMatrixWorld(true);scene.updateMatrixWorld(true);
        const mobInfo=(label:string)=>{
          const id=hoverQaAssignments[label as 'A'|'B'],record=id?monsterById.get(id):null,authority=record?authorityStore?.getMonsterForEntity(id):null;
          if(!record)return null;
          const world=record.root?.getWorldPosition(new THREE.Vector3())??null;
          const bounds=record.root?new THREE.Box3().setFromObject(record.root):null;
          const boxCenter=bounds&&!bounds.isEmpty()?bounds.getCenter(new THREE.Vector3()):world?.clone()??null;
          const projected=boxCenter?.clone().project(camera)??null;
          const screen=projected?{x:Math.round(rect.left+(projected.x+1)*rect.width/2),y:Math.round(rect.top+(1-projected.y)*rect.height/2)}:null;
          const cameraDistance=world?camera.position.distanceTo(world):null;
          const inFrustum=Boolean(record.root?.visible&&authority?.state==='ALIVE'&&!record.deathVisualRemoved&&projected&&projected.z>=-1&&projected.z<=1&&Math.abs(projected.x)<=1&&Math.abs(projected.y)<=1);
          const materials:any[]=[];
          record.root?.traverse((node:THREE.Object3D)=>{if(!(node instanceof THREE.Mesh))return;for(const material of Array.isArray(node.material)?node.material:[node.material])if(!material.userData?.isSourceOutlinePass&&!materials.includes(material))materials.push(material);});
          const alphaMaterials=materials.filter(material=>material.transparent||material.opacity<1||material.alphaTest>0);
          return {entityId:id,canonicalId:record.entity.candidateId,name:authority?.displayName??record.entity.displayName??record.entity.candidateId,
            sourcePosition:{...record.entity.sourceFixedPosition},worldPosition:sourceFixedToWorld(record.entity.sourceFixedPosition),rootXYZ:record.root?.position.toArray()??null,screenXY:screen,inFrustum,
            cameraDistance,sourceExpected:cameraDistance===null?0:sourceHoverOutlineIntensity(cameraDistance),animation:record.currentAnimation,animationFrame:record.animationFrame,
            outlineAnimationFrame:record.animationFrame,outlineVisible:Boolean(record.selectionOutlineMeshes?.some((mesh:any)=>mesh.visible)),
            outlineIntensity:record.selectionOutlineOffsetRatio??0,outlineColor:'rgba(255, 30, 0, 255)',normalTint:'+40 / +60 / +60 RGB',
            alphaMaterials:alphaMaterials.map(material=>({name:material.name||'unnamed',texture:material.map?.name||null,transparent:Boolean(material.transparent),opacity:material.opacity,alphaTest:material.alphaTest,format:material.map?.format??null}))};
        };
        const mobs={A:mobInfo('A'),B:mobInfo('B')};
        for(const label of ['A','B']){
          const node=element.querySelector<HTMLElement>(`[data-hover-qa-marker="${label}"]`),mob=mobs[label as 'A'|'B'];
          if(!node)continue;
          node.style.display=mob?.inFrustum&&mob.screenXY?'block':'none';
          if(mob?.screenXY)node.style.transform=`translate3d(${mob.screenXY.x-rect.left}px,${mob.screenXY.y-rect.top}px,0) translate(-50%,-100%)`;
        }
        const hoveredId=hoveredMonsterEntityIdRef.current;
        const hoveredRecord=hoveredId?monsterById.get(hoveredId):null,hoveredAuthority=hoveredRecord?authorityStore?.getMonsterForEntity(hoveredId):null;
        const hoveredWorld=hoveredRecord?.root?.getWorldPosition(new THREE.Vector3())??null;
        const activeOutlines=monsterRuntimeRecords.filter((record:any)=>record.selectionFeedbackActive&&record.selectionOutlineMeshes?.some((mesh:any)=>mesh.visible));
        const activeOutline=activeOutlines[0]??null;
        const attackTargetId=playerEntity?.attackTargetEntityId??null;
        const attackRecord=attackTargetId?monsterById.get(attackTargetId):null;
        const attackAuthority=attackRecord?authorityStore?.getMonsterForEntity(attackTargetId):null;
        const playerWorld=playerRoot?.getWorldPosition(new THREE.Vector3())??null;
        const rawRaycast=hoverQaPointerState.raycast;
        const alphaMaterials=[...(mobs.A?.alphaMaterials??[]),...(mobs.B?.alphaMaterials??[])];
        return {status:hoverQaFixtureStatus,pointer:{...hoverQaPointerState,ndcX:Number.isFinite(hoverQaPointerState.ndcX)?hoverQaPointerState.ndcX:null,ndcY:Number.isFinite(hoverQaPointerState.ndcY)?hoverQaPointerState.ndcY:null},
          raycast:rawRaycast??{object:null,entityId:null,entityType:null,monsterName:null},
          hover:{entityId:hoveredAuthority?.state==='ALIVE'&&!hoveredRecord?.deathVisualRemoved?hoveredId:null,name:hoveredAuthority?.displayName??null,
            distance:hoveredWorld?camera.position.distanceTo(hoveredWorld):null},
          attack:{entityId:attackTargetId,name:attackAuthority?.displayName??attackRecord?.entity?.displayName??null},
          outline:{entityId:activeOutline?.entity.id??null,visible:Boolean(activeOutline),intensity:activeOutline?.selectionOutlineOffsetRatio??0,
            color:'rgba(255, 30, 0, 255)',activeCount:activeOutlines.length,sourceExpected:activeOutline?.root?sourceHoverOutlineIntensity(camera.position.distanceTo(activeOutline.root.getWorldPosition(new THREE.Vector3()))):0},
          player:{sourceXYZ:{x:Math.trunc(movement.x),y:Math.trunc(movement.y),z:Math.trunc(movement.z)},rootXYZ:playerRoot?.position.toArray()??null},
          camera:{mode:cameraModeRef.current,distance:camera.position.distanceTo(cameraModeRef.current==='DEBUG'?controls.target:sourceCameraTarget),pitch:sourceCameraPoseState.pitch},
          mobs,alphaCase:alphaMaterials.length?alphaMaterials:`ALPHA CASE NOT AVAILABLE IN CURRENT FIXTURE`,distancePreset:hoverQaDistancePreset,
          ringStatus:'DISABLED — no hover/selection ground ring'};
      };
      if(hoverQaActive)hoverQaApiRef.current={ready:()=>Boolean(sourceTerrain&&playerRoot&&playerBindingBound&&monsterRuntimeRecords.filter((record:any)=>record.entity.spawnClassification==='PRISONIDLE_GAMEPLAY_ENCOUNTERS'&&record.visualReady&&record.root?.parent===scene).length>=2),
        prepare:prepareHoverQaFixture,setDistance:setHoverQaDistance,snapshot:buildHoverQaSnapshot};
      scheduleStarterRespawn=(removedRecord:any,expectedMapInstanceId:string)=>{
        const slot=removedRecord.entity.gameplayEncounterRef;
        if(targetingOnly||!slot||!starterSpawnBySlot.has(slot)||starterRespawnTimers.has(slot))return;
        // PRISONIDLE_STARTER_RESPAWN_V1 starts after authority corpse removal.
        const timer=window.setTimeout(()=>{
          starterRespawnTimers.delete(slot);
          if(disposed||authorityStore?.getSnapshot?.().map?.mapInstanceId!==expectedMapInstanceId)return;
          if(monsterRuntimeRecords.some((row:any)=>!row.deathVisualRemoved&&row.entity.gameplayEncounterRef===slot))return;
          const template:any=starterSpawnBySlot.get(slot);
          const generation=(starterRespawnGenerations.get(slot)??0)+1;
          const entity=createMonsterEntity({id:`${template.id}:respawn:${generation}`,candidateId:template.candidateId,
            monsterCode:template.monsterCode,mapId:template.mapId,mapInstanceId:expectedMapInstanceId,sourceSpawnRef:null,gameplayEncounterRef:slot as any,
            spawnClassification:'PRISONIDLE_GAMEPLAY_ENCOUNTERS' as any,encounterId:template.encounterId as any,
            sourcePosition:{...template.sourceFixedPosition},facing:template.facing});
          const created=authorityStore?.syncMapMonsterEntities([entity])?.[0];
          if(created?.status!=='MONSTER_INSTANCE_CREATED')return;
          starterRespawnGenerations.set(slot,generation);
          const retiredIndex=monsterRuntimeRecords.indexOf(removedRecord);
          if(retiredIndex>=0)monsterRuntimeRecords.splice(retiredIndex,1);
          monsterById.delete(removedRecord.entity.id);
          if(removedRecord.visualTemplate){markerGeometryDispose(removedRecord.visualTemplate);removedRecord.visualTemplate=null;}
          const record=createMonsterRecord(entity);
          monsterRuntimeRecords.push(record);monsterById.set(entity.id,record);
          attachMonsterVisual(entity,record);
          setRespawnedMonsters(previous=>[...previous.filter(row=>row.gameplayEncounterRef!==slot),entity]);
        },PRISONIDLE_STARTER_RESPAWN_MS);
        starterRespawnTimers.set(slot,timer);
      };
      const chooseMonster=(entity:any)=>{ cancelEnemyApproach('MONSTER',true);repeatAttackTargetId=null;const selected=monsterById.get(entity.id)?.entity??entity;const visualOnlySelection=targetingOnly&&selected.sourceStatus==='VISUAL_TEST_ONLY_NO_COMBAT';const resolution=visualOnlySelection?null:authorityStore?.selectTargetByEntity(entity.id);if(resolution&&resolution.status!=='TARGET_SELECTED')return;selectedTargetRef.current=selected;const record:any=monsterById.get(entity.id);if(record?.root){record.root.getWorldPosition(monsterSelectionRingWorld);monsterSelectionRing.position.set(monsterSelectionRingWorld.x,monsterSelectionRingWorld.y+.04,monsterSelectionRingWorld.z);monsterSelectionRing.visible=debugVisualIndicators;}else monsterSelectionRing.visible=false;setSelectedTarget(selected);setTargetState(state=>selectTarget(state,entity.id));if(targetingOnly)setTargetDistanceDebug(targetTelemetry({...playerEntity,worldPosition:sourceFixedToWorld(movement)},selected)?.horizontalDistance??null);console.info('[targeting-v1] selected',JSON.stringify({...targetTelemetry({...playerEntity,worldPosition:sourceFixedToWorld(movement)},selected),authorityInstanceId:resolution?.authorityInstanceId??null,classification:visualOnlySelection?'VISUAL_ONLY_NO_COMBAT':undefined})); };
      const clearMonster=()=>{repeatAttackTargetId=null;repeatAttackSelectionShifted=false;cancelEnemyApproach('TARGET_CLEARED',true,true);authorityStore?.clearTarget();monsterSelectionRing.visible=false;selectedTargetRef.current=null;setSelectedTarget(null);setTargetState(state=>clearTarget(state));if(targetingOnly)setTargetDistanceDebug(null);console.info('[targeting-v1] cleared');};
      selectMonsterRef.current=chooseMonster; clearMonsterRef.current=clearMonster;
      const markerSize = Math.max(size.x, size.y, size.z) / 320;
      markerRoot = new THREE.Group();
      const markerGeometry = new THREE.SphereGeometry(markerSize, 10, 8);
      const markerMaterial = new THREE.MeshStandardMaterial({color: 0xff8a35, emissive: 0x7a2500, emissiveIntensity: 1.3, roughness: .55, depthTest: false, depthWrite: false});
      for (const point of points) {
        const marker = new THREE.Mesh(markerGeometry, markerMaterial);
        // Stage GLB uses [source X, source Y/height, source Z].  Resolve-stage-heights
        // names the horizontal source-Z coordinate webY and the terrain height webZ.
        marker.position.set(point.webX - center.x, point.webZ - center.y + markerSize, point.webY - center.z);
        marker.renderOrder = -10;
        marker.userData.spawnIndex = point.index;
        markerRoot.add(marker);
      }
      scene.add(markerRoot);
      playerRoot = new THREE.Group();
      v1VisualRoot = new THREE.Group();
      v1VisualRoot.name = 'player-visual-runtime-v1';
      playerRoot.add(v1VisualRoot);
      v1VisualRuntime = new V1PlayerVisualRuntime(playerRoot,v1VisualRoot);
      traceBinding('fighter-render-root-created', 'PASS', {rootId: playerRoot.id, rootUuid: playerRoot.uuid});
      const legacyInitialPlayerLocal = sourcePositionToStageLocal(playerSpawn.engineX, playerSpawn.engineY, playerSpawn.engineZ, center, rootGroundOffsetWorld);
      const initialPlayerLocal = applyPlayerRenderPosition(playerEntity, playerRoot, center.toArray(), rootGroundOffsetWorld);
      if (legacyInitialPlayerLocal.x !== initialPlayerLocal.x || legacyInitialPlayerLocal.y !== initialPlayerLocal.y || legacyInitialPlayerLocal.z !== initialPlayerLocal.z) throw new Error('PlayerEntity render conversion mismatch');
      traceBinding('render-adapter-received-player-entity', 'PASS', {legacyInitialPlayerLocal, adaptedStageLocal: initialPlayerLocal});
      traceBinding('stage-local-derived', [initialPlayerLocal.x, initialPlayerLocal.y, initialPlayerLocal.z].every(Number.isFinite) ? 'PASS' : 'FAIL', {runtimeWorldPosition: playerEntity.worldPosition, stageCenter: center.toArray(), stageLocal: initialPlayerLocal});
      playerRoot.position.set(initialPlayerLocal.x, initialPlayerLocal.y, initialPlayerLocal.z);
      scene.add(playerRoot);
      if(player.className==='Fighter'&&mapId===19){
        void (async()=>{
          const assetRoot=`/api/generated-character/${player.assetBase??'fighter'}/runtime-v2`;
          try{
            v2Pool=new BonePool(4096,{batchUploads:true});
            v2Skeleton=await loadSkeletonV2(`${assetRoot}/fighter-m1.skel.json`,`${assetRoot}/fighter-m1.core.bin`,v2Controller.signal);
            v2Allocation=v2Pool.allocate(v2Skeleton.metadata.boneCount);
            const palette={skeleton:v2Skeleton,allocation:v2Allocation};
            const body=await loadModelV2(`${assetRoot}/fighter-body.model.json`,`${assetRoot}/fighter-body.model.bin`,`${assetRoot}/fighter-m1.skel.json`,`${assetRoot}/fighter-m1.core.bin`,v2Pool,v2Controller.signal,palette);
            v2Models.push(body);
            const head=await loadModelV2(`${assetRoot}/fighter-head.model.json`,`${assetRoot}/fighter-head.model.bin`,`${assetRoot}/fighter-m1.skel.json`,`${assetRoot}/fighter-m1.core.bin`,v2Pool,v2Controller.signal,palette);
            v2Models.push(head);
            if(disposed)throw new DOMException('Player Runtime V2 initialization cancelled','AbortError');
            v2Player=new AnimationPlayerV2(v2Skeleton,v2Pool,v2Allocation);
            v2Player.update('stand-10',v2Skeleton.metadata.clips['stand-10'].startTick);
            v2VisualRoot=new THREE.Group();v2VisualRoot.name='player-visual-runtime-v2';v2VisualRoot.scale.setScalar(1/256);v2VisualRoot.position.y=player.grounding?.modelGroundLiftWorld??0;
            v2Models.forEach(model=>v2VisualRoot!.add(model.mesh));
            v2WeaponMount=new THREE.Group();v2WeaponMount.name='right-weapon-mount-v2';v2WeaponMount.matrixAutoUpdate=false;v2VisualRoot.add(v2WeaponMount);
            playerRoot!.add(v2VisualRoot);
            v2Attachments=new FighterAttachmentsV2(v2Player);
            v2VisualRuntime=new V2PlayerVisualRuntime(playerRoot!,v2VisualRoot,v2Player,v2Pool,v2Skeleton.metadata.clips,(armor,headVisible)=>{
              for(const model of v2Models){if(model.metadata.id==='fighter-body')model.mesh.visible=armor!=='DA118';if(model.metadata.id==='fighter-head')model.mesh.visible=headVisible;}
              if(v2Armor)v2Armor.mesh.visible=armor==='DA118';
            });
            v2Ready=true;v2VisualRoot.visible=false;v2Pool.flushUploads();
            console.info('[player-visual-runtime] V2 CORE ready',JSON.stringify({bones:v2Skeleton.metadata.boneCount,clips:Object.keys(v2Skeleton.metadata.clips),capacity:v2Pool.capacity,used:v2Pool.usedBoneSlots,free:v2Pool.capacity-v2Pool.usedBoneSlots,initialMode:v2Flag?'V2_REQUESTED':'V1_DEFAULT'}));
            if(v2Requested)setPlayerRuntime(true,v2Flag?'environment-flag':'dev-control');
            void loadSkeletonV2Segment(v2Skeleton,'secondary',v2Controller.signal).then(result=>console.info('[player-visual-runtime] SECONDARY loaded',JSON.stringify(result))).catch(error=>{if(!disposed)console.warn('[player-visual-runtime] SECONDARY unavailable; unsupported requests remain on V1',String(error));});
            void loadModelV2(`${assetRoot}/fighter-armor-da118.model.json`,`${assetRoot}/fighter-armor-da118.model.bin`,`${assetRoot}/fighter-m1.skel.json`,`${assetRoot}/fighter-m1.core.bin`,v2Pool,v2Controller.signal,palette).then(model=>{
              if(disposed){disposeModelV2(model,v2Pool!);return;}
              v2Armor=model;model.mesh.visible=false;v2VisualRoot!.add(model.mesh);
              if(v2Requested)setPlayerRuntime(true,'DA118-ready');
            }).catch(error=>{if(!disposed)console.warn('[player-visual-runtime] optional DA118 visual unavailable; V1 remains available',String(error));});
            const weaponLoader=new GLTFLoader();
            void weaponLoader.loadAsync('/api/generated-assets/item-wa108-equipped.glb').then(gltf=>{
              if(disposed){markerGeometryDispose(gltf.scene);return;}
              v2Weapon=gltf.scene;v2WeaponMount!.add(gltf.scene);
              if(v2Requested)setPlayerRuntime(true,'WA108-ready');
            }).catch(error=>{if(!disposed)console.warn('[player-visual-runtime] optional WA108 visual unavailable; V1 remains available',String(error));});
          }catch(error){
            v2FailureReason=String(error);
            if(v2Allocation&&v2Pool&&!v2Allocation.released)v2Pool.release(v2Allocation);
            for(const model of v2Models)if(v2Pool)disposeModelV2(model,v2Pool);
            v2Models=[];v2Ready=false;v2Enabled=false;v2Requested=false;v2VisualRuntime=null;
            v2VisualRoot?.removeFromParent();v2Pool?.dispose();
            if(v1VisualRoot)v1VisualRoot.visible=true;
            if(v2VisualRoot)v2VisualRoot.visible=false;
            if(!disposed)publishPlayerRuntimeMode('V1');
            if(!disposed)console.warn('[player-visual-runtime] critical V2 asset failure; using V1',String(error));
          }
        })();
      }
      traceBinding('fighter-render-root-attached', playerRoot.parent === scene ? 'PASS' : 'FAIL', {rootId: playerRoot.id, parentType: playerRoot.parent?.type, sceneId: scene.id, position: playerRoot.position.toArray(), visible: playerRoot.visible, scale: playerRoot.scale.toArray()});
      if(targetingOnly)sceneAxes.position.copy(playerRoot.position);
      let triangles = 0;
      stageRoot.traverse(node => {
        if (!(node instanceof THREE.Mesh)) return;
        const geometry = node.geometry as THREE.BufferGeometry;
        triangles += geometry.index ? geometry.index.count / 3 : geometry.getAttribute('position').count / 3;
      });
      const loadMs = performance.now() - started;
      setMetrics(current => ({...current, loadMs, triangles}));
      updateOriginalCameraFromSourceState();
      if (targetMarker && selectedTargetRef.current?.position) targetMarker.position.set(selectedTargetRef.current.position.x, selectedTargetRef.current.position.y + 2, selectedTargetRef.current.position.z);
      applyRenderMode(renderModeRef.current);
      applyLightingMode(lightingModeRef.current);
      fitRef.current=()=>{enterDebugCameraRef.current(); const currentFit=fitStageCamera({min: box.min.toArray(), max: box.max.toArray()}, camera.aspect, camera.fov, 1.12); camera.near=currentFit.near; camera.far=currentFit.far; camera.position.fromArray(currentFit.position); controls.target.fromArray(currentFit.target); camera.updateProjectionMatrix(); controls.update(); console.info('[spatial] FIT STAGE (DEBUG CAMERA)', {expectedWorldCenter:currentFit.center, actualTarget:controls.target.toArray(), cameraPosition:camera.position.toArray(), near:camera.near, far:camera.far});};
      fitActorsRef.current=()=>{const readyRecords=monsterRuntimeRecords.filter((record:any)=>record.visualReady&&record.root?.parent===scene&&!record.deathVisualRemoved);if(readyRecords.length<monsters.length){const result={status:'MONSTER_MODELS_STILL_LOADING',ready:readyRecords.length,expected:monsters.length};setActorFitStatus(`${readyRecords.length}/${monsters.length} mobs prontos; aguardando modelos`);return result;}enterDebugCameraRef.current();followRef.current=false;setFollowCamera(false);const bounds=new THREE.Box3();const roots:THREE.Object3D[]=[];if(playerRoot?.parent)roots.push(playerRoot);for(const record of readyRecords)if(record.root)roots.push(record.root);for(const root of roots){root.updateWorldMatrix(true,true);bounds.expandByObject(root);}if(!roots.length||bounds.isEmpty()){const result={status:'NO_LOADED_ACTORS',actorCount:roots.length,expected:monsters.length+1};setActorFitStatus(`${readyRecords.length}/${monsters.length} mobs prontos; sem limites visuais`);return result;}const actorFit=fitStageCamera({min:bounds.min.toArray(),max:bounds.max.toArray()},camera.aspect,camera.fov,1.3);controls.enableDamping=false;camera.near=actorFit.near;camera.far=actorFit.far;camera.position.fromArray(actorFit.position);controls.target.fromArray(actorFit.target);camera.lookAt(controls.target);camera.updateProjectionMatrix();controls.update();camera.lookAt(controls.target);const result={status:'ACTORS_FITTED',actorCount:roots.length,readyMonsters:readyRecords.length,expected:monsters.length,center:actorFit.center,size:actorFit.size,distance:actorFit.distance,targetAfterControls:controls.target.toArray(),cameraAfterControls:camera.position.toArray()};setActorFitStatus(`${readyRecords.length}/${monsters.length} mobs prontos · alvo ${actorFit.center.map((value:number)=>Math.round(value)).join(',')}`);console.info('[spatial] FIT ACTORS (DEBUG CAMERA)',JSON.stringify(result));return result;};
      fitTargetRef.current=()=>{const target=selectedTargetRef.current;const record=monsterRuntimeRecords.find((candidate:any)=>candidate.entity.id===target?.id);if(!record?.root||!record.visualReady){const result={status:'SELECTED_MONSTER_MODEL_NOT_READY',entityId:target?.id??null};setActorFitStatus('Selecione um mob com modelo pronto');return result;}enterDebugCameraRef.current();followRef.current=false;setFollowCamera(false);record.root.updateWorldMatrix(true,true);const bounds=new THREE.Box3().setFromObject(record.root);if(bounds.isEmpty()){const result={status:'SELECTED_MONSTER_BOUNDS_EMPTY',entityId:record.entity.id};setActorFitStatus('O modelo selecionado não tem limites visuais');return result;}const center=bounds.getCenter(new THREE.Vector3());const playerSide=playerRoot?new THREE.Vector3(playerRoot.position.x-center.x,0,playerRoot.position.z-center.z):new THREE.Vector3(0,0,0);const cameraDirection=playerSide.lengthSq()>1e-4?[playerSide.x,Math.max(1,playerSide.length()*0.75),playerSide.z]:[1,1.2,1];const targetFit=fitStageCamera({min:bounds.min.toArray(),max:bounds.max.toArray()},camera.aspect,camera.fov,1.6,cameraDirection);const framedFit=offsetStageCameraFit(targetFit,[0,-targetFit.size[1]*0.32,0]);controls.enableDamping=false;camera.near=framedFit.near;camera.far=framedFit.far;camera.position.fromArray(framedFit.position);controls.target.fromArray(framedFit.target);camera.lookAt(controls.target);camera.updateProjectionMatrix();controls.update();camera.lookAt(controls.target);const name=record.entity.displayName??record.entity.candidateId;const result={status:'SELECTED_ACTOR_FITTED',entityId:record.entity.id,name,center:targetFit.center,size:targetFit.size,distance:targetFit.distance,cameraDirection,verticalFramingOffset:targetFit.size[1]*0.32};setActorFitStatus(`Alvo enquadrado: ${name}`);console.info('[spatial] FIT SELECTED ACTOR (DEBUG CAMERA)',JSON.stringify(result));return result;};
      const initialRoot = playerRoot?.position.toArray() ?? [0, 0, 0];
      const initialTerrain = playerSpawn.webZ;
      const stageDiagnostics = {stageBounds:{min:box.min.toArray(),max:box.max.toArray(),center:center.toArray(),size:size.toArray()}, fighter:{rootPosition:initialRoot,rootScale:playerRoot?.scale.toArray() ?? [1,1,1], terrainY:initialTerrain, rootGroundOffsetWorld, modelGroundLiftWorld, rootYMinusTerrain:(initialRoot[1] + center.y) - playerSpawn.webZ, sourcePlayerEntry:[playerSpawn.webX,playerSpawn.webZ,playerSpawn.webY], sourcePlayerEntryIndex:playerSpawn.index, sourceSpawn0:[points[0]?.webX ?? 0,points[0]?.webZ ?? 0,points[0]?.webY ?? 0], expectedSpawn0:[-17,862.390625,57770]}, camera:{mode:'ORIGINAL',sourceMode:sourceCameraPoseState.mode,pitch:sourceCameraPoseState.pitch,yaw:sourceCameraPoseState.yaw,distance:sourceCameraPoseState.distance,target:sourceCameraTarget.toArray()}, stationaryFrames:0};
      console.info('[spatial] stage/fighter baseline', stageDiagnostics);
      setSpatialDiagnostics(stageDiagnostics);
      setStatus(`Loaded real stage: ${points.length} spawn markers aligned to terrain.`);
      playerStarted = performance.now();
      playerMotionStartedAt = playerStarted;
      const removeHandRoot = (hand:string) => {
        const current=qaAttachmentRoots.get(hand);
        if(!current)return;
        current.root.removeFromParent();
        markerGeometryDispose(current.root);
        qaAttachmentRoots.delete(hand);
      };
      function setPlayerRuntime(enabled:boolean, reason='manual') {
        v2Requested=enabled;
        const v1Ready=playerRuntimes.length===2;
        const equipment=resolvePlayerRuntimeV2Equipment({armor:activeArmorCode,armorReady:Boolean(v2Armor),attachments:[...qaAttachmentRoots].map(([hand,value])=>({hand,code:value.code})),weaponReady:Boolean(v2Weapon)});
        if(enabled&&(!v2Ready||equipment.status!=='V2')){
          if(v2Ready&&!v1Ready&&v2VisualRoot){
            v2Enabled=true;v2VisualRoot.visible=true;v1VisualRoot!.visible=false;v2VisualRuntime?.setVisible(true);publishPlayerRuntimeMode('V2');
          }else{
          v2Enabled=false;
          if(v1VisualRoot)v1VisualRoot.visible=true;
          if(v2VisualRoot)v2VisualRoot.visible=false;
          v1VisualRuntime?.setVisible(true);
          v2VisualRuntime?.setVisible(false);
          qaAttachmentRoots.forEach(value=>{value.root.visible=true;});
          publishPlayerRuntimeMode('V1');
          }
          const fallbackReason=!v2Ready?'V2_CORE_NOT_READY':equipment.reason;
          console.warn('[player-visual-runtime] V1 fallback',JSON.stringify({reason:fallbackReason,requested:reason,armor:activeArmorCode,attachments:[...qaAttachmentRoots].map(([hand,value])=>({hand,code:value.code}))}));
          return false;
        }
        if(!enabled&&!v1Ready&&v2Ready&&v2VisualRoot){v2Enabled=true;v2VisualRoot.visible=true;v1VisualRoot!.visible=false;v2VisualRuntime?.setVisible(true);publishPlayerRuntimeMode('V2');console.info('[player-visual-runtime] V1 switch deferred until its body and head finish loading');return false;}
        v2Enabled=enabled;
        if(v1VisualRoot)v1VisualRoot.visible=!enabled;
        if(v2VisualRoot)v2VisualRoot.visible=enabled;
        v1VisualRuntime?.setVisible(!enabled);
        v2VisualRuntime?.setVisible(enabled);
        qaAttachmentRoots.forEach(value=>{value.root.visible=!enabled;});
        if(v2WeaponMount)v2WeaponMount.visible=enabled&&[...qaAttachmentRoots].some(([hand,value])=>hand==='RHAND'&&value.code==='WA108');
        if(v2Armor)v2Armor.mesh.visible=enabled&&activeArmorCode==='DA118';
        v2Models.forEach(model=>{if(model.metadata.id==='fighter-body')model.mesh.visible=enabled&&activeArmorCode!=='DA118';if(model.metadata.id==='fighter-head')model.mesh.visible=enabled;});
        publishPlayerRuntimeMode(enabled?'V2':'V1');
        return true;
      }
      playerRuntimeDevControl={enable:()=>setPlayerRuntime(true,'dev-control'),disable:()=>setPlayerRuntime(false,'dev-control'),toggle:()=>setPlayerRuntime(!v2Enabled,'dev-control'),getState:()=>({mode:v2Enabled?'V2':'V1',ready:v2Ready,requested:v2Requested,flagDefault:v2Flag,capacity:v2Pool?.capacity??4096,used:v2Pool?.usedBoneSlots??0,free:v2Pool?.freeBoneSlots??4096,highWaterMark:v2Pool?.highWaterMark??0,allocationFailures:v2Pool?.allocationFailures??0,reason:v2Ready?null:v2FailureReason??'V2_CORE_NOT_READY'})};
      if(process.env.NODE_ENV==='development'&&mapId===19)(window as any).__PRISTON_RUNTIME_V2_PLAYER__=playerRuntimeDevControl;
      const applyWorldQaComposition = async () => {
        const selection={...compositionSelectionRef.current};
        const revision=++compositionRevision;
        const bodyRuntimeRecord=playerRuntimes.find(runtime=>runtime.part==='body');
        if(!playerRoot||!baseBodyRecord||!bodyRuntimeRecord||playerRuntimes.length!==2)return;
        const beforeSource={...movement};
        const beforeRoot=playerRoot.position.toArray();
        const beforeTerrain=sourceTerrain?.getFloorHeight(movement.x,movement.y,movement.z)??null;
        setCompositionEvidence({status:'APPLYING',className:player.className,selection});
        try {
          if(!worldQaCanEquipTogether(selection.rhandCode,selection.lhandCode))throw Error('Source ITEM_CLASS_WEAPON_TWO prohibits displaying an item in the other hand slot');
          for(const [hand,code] of [['RHAND',selection.rhandCode],['LHAND',selection.lhandCode]] as const){if(code!=='NONE'&&!worldQaItemsForClass(player.className,hand).includes(code))throw Error(`${code} is not source-valid in ${hand} for ${player.className}`);}
          const manifestItems=qaItemManifestRef.current;
          const loadHand=async(hand:'RHAND'|'LHAND',code:string)=>{
            const current=qaAttachmentRoots.get(hand);
            if(current?.code===code)return;
            removeHandRoot(hand);
            if(code==='NONE')return;
            if(!worldQaItemsForClass(player.className,hand).includes(code))throw Error(`${code} has no source-validated ${player.className}/${hand} slot`);
            const item=manifestItems.find(entry=>entry.canonicalCode===code);
            const equipped=item?.generated?.equipped;
            if(!equipped?.generated||!equipped.validation?.valid)throw Error(`${code}: validated equipped GLB unavailable`);
            const characterRuntime=playerMotionRuntimes.current.body?.runtime;
            const boneNames=new Set((characterRuntime?.motions?.STAND?.bones??characterRuntime?.bones??[]).map((bone:any)=>bone.name));
            const sourceObject=worldQaAttachmentSourceObject(hand,code);
            if(!boneNames.has(sourceObject))throw Error(`${player.className}: source attachment bone ${sourceObject} is unavailable`);
            const gltf=await loader.loadAsync(qaAssetUrl(equipped.generated));
            if(disposed||revision!==compositionRevision){markerGeometryDispose(gltf.scene);return;}
            gltf.scene.traverse(node=>{if(node instanceof THREE.Mesh){const geometry=node.geometry as THREE.BufferGeometry;if(!geometry.getAttribute('position'))throw Error(`${code}: equipped mesh has no positions`);const materials=Array.isArray(node.material)?node.material:[node.material];for(const material of materials){const map=(material as THREE.MeshStandardMaterial).map;if(map){map.colorSpace=THREE.SRGBColorSpace;map.flipY=false;map.needsUpdate=true;}}}});
            const root=new THREE.Group(); root.name=`qa-world-attachment-${hand}-${code}`; root.matrixAutoUpdate=false; root.userData.qaAttachment={code,hand,sourceObject}; root.add(gltf.scene); v1VisualRoot!.add(root);
            qaAttachmentRoots.set(hand,{code,sourceObject,root});
          };

          await Promise.all([loadHand('RHAND',selection.rhandCode),loadHand('LHAND',selection.lhandCode)]);
          if(disposed||revision!==compositionRevision)return;

          const selectedArmor=selection.armorCode;
          if(selectedArmor!==activeArmorCode){
            if(selectedArmor==='NONE'){
              if(activeArmorScene){activeArmorScene.removeFromParent();markerGeometryDispose(activeArmorScene);activeArmorScene=null;}
              if(!baseBodyRecord.scene.parent)v1VisualRoot!.add(baseBodyRecord.scene);
              bodyRuntimeRecord.objects=baseBodyRecord.objects; bodyRuntimeRecord.meshes=baseBodyRecord.meshes; activeArmorCode='NONE';
            }else{
              const item=manifestItems.find(entry=>entry.canonicalCode===selectedArmor);
              const variant=item?.generated?.armor?.[player.className];
              if(!variant?.generated)throw Error(`${selectedArmor}: no source-resolved armor for ${player.className}`);
              const glbUrl=qaAssetUrl(variant.generated);
              const runtimeUrl=qaAssetUrl(variant.generated.replace(/body\.glb$/,'body-runtime.json'));
              const [gltf,response]=await Promise.all([loader.loadAsync(glbUrl),fetch(runtimeUrl)]);
              if(!response.ok){markerGeometryDispose(gltf.scene);throw Error(`${selectedArmor}/${player.className}: armor runtime HTTP ${response.status}`);}
              const armorRuntime=await response.json();
              if(disposed||revision!==compositionRevision){markerGeometryDispose(gltf.scene);return;}
              const meshesBySourceObject=new Map<number,THREE.Mesh[]>();
              const collectSourceMeshes=(node:THREE.Object3D,inheritedObjectIndex:number|null=null)=>{
                const candidate=Number(node.userData.sourceObjectIndex);
                const sourceObjectIndex=Number.isInteger(candidate)?candidate:inheritedObjectIndex;
                if(node instanceof THREE.Mesh){
                  if(sourceObjectIndex!==null){const group=meshesBySourceObject.get(sourceObjectIndex)??[];group.push(node);meshesBySourceObject.set(sourceObjectIndex,group);}
                  const materials=Array.isArray(node.material)?node.material:[node.material];
                  for(const material of materials){const map=(material as THREE.MeshStandardMaterial).map;if(map){map.colorSpace=THREE.SRGBColorSpace;map.flipY=false;map.needsUpdate=true;}}
                }
                for(const child of node.children)collectSourceMeshes(child,sourceObjectIndex);
              };
              collectSourceMeshes(gltf.scene);
              const boneNames=new Set((playerMotionRuntimes.current.body?.runtime?.motions?.STAND?.bones??playerMotionRuntimes.current.body?.runtime?.bones??[]).map((bone:any)=>bone.name));
              const objects=armorRuntime.objects??[];
              const {bindings:meshes,incompatible}=buildArmorRuntimePrimitiveBindings(objects,meshesBySourceObject,boneNames);
              if(!objects.length||objects.length!==meshes.size||incompatible.length){markerGeometryDispose(gltf.scene);throw Error(`${selectedArmor}/${player.className}: source Physique / GLB primitive mapping mismatch (${incompatible.length} of ${objects.length} objects; ${JSON.stringify(incompatible.slice(0,4))})`);}
              if(activeArmorScene){activeArmorScene.removeFromParent();markerGeometryDispose(activeArmorScene);}
              else v1VisualRoot!.remove(baseBodyRecord.scene);
              gltf.scene.name=`qa-world-armor-${selectedArmor}-${player.className}`;
              gltf.scene.position.y=modelGroundLiftWorld;
              v1VisualRoot!.add(gltf.scene);
              bodyRuntimeRecord.objects=objects; bodyRuntimeRecord.meshes=meshes; activeArmorScene=gltf.scene; activeArmorCode=selectedArmor;
            }
          }
          if(disposed||revision!==compositionRevision)return;
          if(v2Requested)setPlayerRuntime(true,'equipment-change');
          const afterTerrain=sourceTerrain?.getFloorHeight(movement.x,movement.y,movement.z)??null;
          const afterRoot=playerRoot.position.toArray();
          const sourcePositionAfter={x:movement.x,y:movement.y,z:movement.z};
          const invariant={sourceFixedPositionUnchanged:beforeSource.x===movement.x&&beforeSource.y===movement.y&&beforeSource.z===movement.z,runtimeWorldPositionUnchanged:sourceFixedToWorld(sourcePositionAfter).x===sourceFixedToWorld(beforeSource).x&&sourceFixedToWorld(sourcePositionAfter).y===sourceFixedToWorld(beforeSource).y&&sourceFixedToWorld(sourcePositionAfter).z===sourceFixedToWorld(beforeSource).z,stageLocalRootUnchanged:beforeRoot.every((value,index)=>value===afterRoot[index]),terrainYUnchanged:beforeTerrain===afterTerrain};
          const attachments=Object.fromEntries([...qaAttachmentRoots].map(([hand,value])=>[hand,{code:value.code,sourceObject:value.sourceObject,visible:value.root.visible}]));
          setCompositionEvidence({status:Object.values(invariant).every(Boolean)?'APPLIED_POSITION_INVARIANT_PASS':'APPLIED_POSITION_INVARIANT_FAIL',className:player.className,armorCode:activeArmorCode,authorityEquipment,armorBodyObjects:bodyRuntimeRecord.objects.length,headPreserved:playerRuntimes.some(runtime=>runtime.part==='head'),attachments,invariant,sourceFixedPositionBefore:{x:beforeSource.x,y:beforeSource.y,z:beforeSource.z},sourceFixedPositionAfter:sourcePositionAfter,runtimeWorldPositionBefore:sourceFixedToWorld(beforeSource),runtimeWorldPositionAfter:sourceFixedToWorld(sourcePositionAfter),stageLocalRootBefore:beforeRoot,stageLocalRootAfter:afterRoot,terrainYBefore:beforeTerrain,terrainYAfter:afterTerrain});
        }catch(error){if(!disposed&&revision===compositionRevision)setCompositionEvidence({status:'COMPOSITION_FAILED',className:player.className,selection,error:String(error)});}
      };
      applyWorldQaCompositionRef.current=()=>{void applyWorldQaComposition();};
      for (const part of [player.body, player.head]) {
        const partName = part === player.body ? 'body' : 'head';
        const modelUrl = `/api/generated-character/${player.assetBase ?? 'fighter'}/${part.model}`;
        const runtimeUrl = `/api/generated-character/${player.assetBase ?? 'fighter'}/${part.motionsRuntime}`;
        traceBinding('character-assets-requested', 'REQUESTED', {part: partName, characterClass: player.className, assetBase: player.assetBase ?? 'fighter', modelUrl, runtimeUrl});
        Promise.all([
          new Promise<any>((resolve, reject) => loader.load(modelUrl, gltf => { traceBinding('character-model-loaded', 'PASS', {part: partName, modelUrl, meshRootChildren: gltf.scene.children.length}); resolve(gltf); }, undefined, error => { traceBinding('character-model-failed', 'FAIL', {part: partName, modelUrl, reason: String(error)}); reject(error); })),
          fetch(runtimeUrl).then(response => {
            traceBinding('character-runtime-response', response.ok ? 'PASS' : 'FAIL', {part: partName, runtimeUrl, httpStatus: response.status});
            if (!response.ok) throw Error(`runtime HTTP ${response.status}`);
            return response.json();
          }).then(runtime => {
            const adapted = adaptCharacterRuntime(runtime);
            traceBinding('character-runtime-adapted', 'PASS', {part: partName, boneCount: adapted.bones?.length ?? adapted.motions?.STAND?.bones?.length ?? null, objectCount: adapted.objects?.length ?? null});
            return adapted;
          })
        ]).then(([gltf, runtime]) => {
          if (disposed || !playerRoot) { traceBinding('character-part-completed-after-cleanup', 'SKIPPED', {part: partName, reason: disposed ? 'effect cleaned up before both promises completed' : 'render root unavailable'}); return; }
          const meshes = new Map<number, THREE.Mesh>();
          gltf.scene.traverse((node: THREE.Object3D) => { if (node instanceof THREE.Mesh) { node.frustumCulled=false; meshes.set(Number(node.userData.sourceObjectIndex), node); } });
          playerMotionRuntimes.current[partName] = {runtime, meshes};
          console.info(`[spatial] fighter part loaded ${partName} meshes=${meshes.size}`);
          playerRuntimes.push({bones: runtime.motions.STAND.bones, objects: runtime.objects, meshes, part: part === player.body ? 'body' : 'head'});
          if(part===player.body)baseBodyRecord={scene:gltf.scene,runtimeRecord:playerRuntimes[playerRuntimes.length-1],objects:runtime.objects,meshes};
          gltf.scene.position.y = modelGroundLiftWorld;
          gltf.scene.userData.fighterPart = partName;
          gltf.scene.traverse((node: THREE.Object3D) => { node.userData.fighterPart = partName; });
          v1VisualRoot!.add(gltf.scene);
          playerRoot!.scale.setScalar(1);
          traceBinding('fighter-part-attached', 'PASS', {part: partName, rootId: playerRoot!.id, childCount: playerRoot!.children.length, meshes: meshes.size});
          if (playerRuntimes.length === 2) { fighterDiagnostics('loaded-bind'); applyWorldQaCompositionRef.current(); }
        }).catch(error => {
          traceBinding('character-part-load-failed', disposed ? 'SKIPPED' : 'FAIL', {part: partName, modelUrl, runtimeUrl, reason: String(error), effectDisposed: disposed});
          if (!disposed) setStatus(`Stage loaded; Fighter pilot asset unavailable: ${String(error)}`);
        });
      }
    }, undefined, error => {
      traceBinding('stage-asset-failed', disposed ? 'SKIPPED' : 'FAIL', {reason: String(error), effectDisposed: disposed});
      if (!disposed) setStatus(`Stage load failed: ${error instanceof Error ? error.message : 'generated GLB unavailable'}`);
    });
    const autoHuntRuntimeAvailable=()=>{
      const snapshot=authorityStore?.getSnapshot?.(),currentMap=snapshot?.map;
      return Boolean(!targetingOnly&&playerBindingBound&&sourceTerrain&&currentMap?.mapId===mapId&&
        typeof currentMap?.mapInstanceId==='string'&&currentMap.mapInstanceId&&snapshot?.character?.state==='ALIVE'&&
        ['x','y','z'].every(key=>Number.isInteger((movement as any)[key])));
    };
    let lastAutoHuntTraceTransition='';
    const autoHuntController=createPrisonIdleAutoHuntController({onSnapshot:snapshot=>{
      const transition=snapshot.lastTransition;
      if(transition){
        const signature=`${transition.from}:${transition.to}:${transition.reason}:${transition.atMs}`;
        if(signature!==lastAutoHuntTraceTransition){
          lastAutoHuntTraceTransition=signature;
          traceRuntimeEvent('AUTO_HUNT_TRANSITION',{...transition,rangeLevel:snapshot.rangeLevel,homeRadius:snapshot.homeRadius,
            targetId:snapshot.currentTargetId,lootId:snapshot.currentLootEntityId,lootKind:snapshot.currentLootKind});
          if(transition.to==='APPROACH_TARGET'&&transition.reason==='TARGET_ACQUIRED')traceRuntimeEvent('AUTO_HUNT_TARGET_ACQUIRED',{
            targetId:snapshot.currentTargetId,authorityId:snapshot.currentTargetAuthorityId});
        }
      }
      autoHuntSnapshotCallbackRef.current?.({...snapshot,available:autoHuntRuntimeAvailable()});
    }});
    const runtimeEventTrace=process.env.NODE_ENV==='development'?createPrisonIdleRuntimeEventTrace({capacity:200,clock:()=>performance.now(),context:()=>{
      const current=authorityStore?.getSnapshot?.(),fixed={x:Math.trunc(movement.x),y:Math.trunc(movement.y),z:Math.trunc(movement.z)};
      return {mapId,mapInstanceId:current?.map?.mapInstanceId??null,playerFixed:fixed,playerWorld:sourceFixedToWorld(fixed),
        playerRender:playerRoot?.position.toArray()??null,movementOwner:movementIntent.getSnapshot().owner,
        movementIntentGeneration:movementIntent.getSnapshot().movementIntentGeneration,
        autoHuntState:autoHuntController.getSnapshot().state,cameraPosition:camera.position.toArray()};
    }}):null;
    traceRuntimeEvent=(type,details={})=>{runtimeEventTrace?.record(type,details);};
    const runtimeTraceGlobalApi=runtimeEventTrace?{version:1,capacity:runtimeEventTrace.capacity,
      events:(options:any={})=>runtimeEventTrace.events(options),last:(count=25)=>runtimeEventTrace.last(count),
      summary:()=>runtimeEventTrace.summary(),clear:()=>runtimeEventTrace.clear()}:null;
    runtimeTraceApi=runtimeTraceGlobalApi;
    if(runtimeTraceApi)(window as any).__PRISONIDLE_RUNTIME_TRACE__=runtimeTraceApi;
    const tracedAuthorityEventIds=new Set<string>();
    const canvasPresentation=()=>{
      const canvas=renderer.domElement,rect=canvas.getBoundingClientRect();let hiddenAncestor:string|null=null;
      for(let node:HTMLElement|null=canvas;node;node=node.parentElement){
        const style=window.getComputedStyle(node);
        if(style.display==='none'||style.visibility==='hidden'||style.visibility==='collapse'||Number(style.opacity)===0){hiddenAncestor=node.className||node.tagName;break;}
      }
      const connected=canvas.isConnected&&element.contains(canvas),cssHidden=Boolean(hiddenAncestor);
      return {connected,visible:connected&&rect.width>0&&rect.height>0&&!cssHidden,width:rect.width,height:rect.height,cssHidden,hiddenAncestor};
    };
    const collectAuthorityTraceEvents=(current:any)=>{
      if(!current)return;
      const processEvents=(rows:any[],group:string,handler:(event:any)=>void)=>{
        for(const [index,event] of (rows??[]).entries()){
          const identity=String(event?.eventId??`${group}:${event?.type??'event'}:${index}`);
          const key=`${group}:${identity}`;if(tracedAuthorityEventIds.has(key))continue;
          tracedAuthorityEventIds.add(key);handler(event);
        }
      };
      processEvents(current.monsterLifecycle?.events,'lifecycle',event=>{
        if(event.type!=='MONSTER_DEATH_STARTED')return;
        const monster=current.monsters?.find((row:any)=>row.authorityInstanceId===event.targetAuthorityInstanceId);
        traceRuntimeEvent('MONSTER_DEATH_STARTED',{authorityId:event.targetAuthorityInstanceId,killEventId:event.killCredit?.killEventId??null,
          spawnClassification:monster?.spawnClassification??null});
        if(monster?.spawnClassification==='PRISONIDLE_GAMEPLAY_ENCOUNTERS')traceRuntimeEvent('STARTER_MONSTER_KILLED',{
          authorityId:event.targetAuthorityInstanceId,killEventId:event.killCredit?.killEventId??null});
      });
      processEvents(current.experience?.events,'experience',event=>traceRuntimeEvent(event.type,{eventId:event.eventId??null,killEventId:event.killEventId??null,
        experience:event.finalExperience??null,oldExperience:event.oldExperience??null,newExperience:event.newExperience??null}));
      processEvents(current.groundMoney?.events,'money',event=>{
        if(event.type==='STARTER_GOLD_GUARANTEED')traceRuntimeEvent(event.type,{eventId:event.eventId,amount:event.amount,killEventId:event.killEventId,
          spawnClassification:'PRISONIDLE_GAMEPLAY_ENCOUNTERS',amountSource:'PRISONIDLE_STARTER_GOLD_V1'});
        else if(event.type==='GROUND_MONEY_DROPPED'){
          const money=current.groundMoney?.instances?.find((row:any)=>row.groundMoneyAuthorityId===event.groundMoneyAuthorityId);
          traceRuntimeEvent(event.type,{eventId:event.eventId,groundMoneyAuthorityId:event.groundMoneyAuthorityId,amount:event.amount,
            spawnClassification:money?.spawnClassification??null,amountSource:money?.amountSource??'SOURCE_NATURAL_MONEY'});
        }else if(event.type==='GROUND_MONEY_PICKED_UP')traceRuntimeEvent(event.type,{eventId:event.eventId,groundMoneyAuthorityId:event.groundMoneyAuthorityId,
          amount:event.amount,oldWalletGold:event.oldWalletGold,newWalletGold:event.newWalletGold});
      });
      processEvents(current.groundLoot?.events,'groundLoot',event=>{
        if(event.type==='GROUND_ITEM_PICKED_UP')traceRuntimeEvent(event.type,{eventId:event.eventId,groundItemAuthorityId:event.groundItemAuthorityId,itemCode:event.itemCode});
      });
    };
    const runtimeTraceTimer=runtimeEventTrace?window.setInterval(()=>{
      if(disposed)return;
      const current=authorityStore?.getSnapshot?.(),autoHunt=autoHuntController.getSnapshot();
      collectAuthorityTraceEvents(current);
      const fixed={x:Math.trunc(movement.x),y:Math.trunc(movement.y),z:Math.trunc(movement.z)};
      const canvas=canvasPresentation(),cameraTarget=(cameraModeRef.current==='DEBUG'?controls.target:sourceCameraTarget).toArray();
      const nearestRecord=monsterRuntimeRecords.map((record:any)=>({record,distance:record.aiDiagnostics?.horizontalDistanceWorld??Infinity}))
        .sort((a:any,b:any)=>a.distance-b.distance)[0]?.record??null;
      const nearestAuthority=nearestRecord?authorityStore?.getMonsterForEntity?.(nearestRecord.entity.id):null;
      const cameraValid=[...camera.position.toArray(),...cameraTarget,camera.near,camera.far,camera.fov,camera.zoom].every(Number.isFinite)&&
        camera.near>0&&camera.far>camera.near&&camera.fov>0&&camera.fov<180&&camera.zoom>0;
      runtimeEventTrace.observe({mapId,mapInstanceId:current?.map?.mapInstanceId??null,
        player:{canonicalFixed:[fixed.x,fixed.y,fixed.z],world:(()=>{const world=sourceFixedToWorld(fixed);return [world.x,world.y,world.z];})(),render:playerRoot?.position.toArray()??null,
          owner:movementIntent.getSnapshot().owner,movementIntentGeneration:movementIntent.getSnapshot().movementIntentGeneration,motion:motionRef.current,motionStartedAtMs:playerMotionStartedAt,
          movementState:playerEntity?.movementState??null,lastMoveResult:playerEntity?.lastMoveResult??lastMoveResult,hp:current?.character?.currentHp??null},
        autoHunt:{enabled:autoHunt.enabled,state:autoHunt.state,homePosition:autoHunt.homePosition,homeRadius:autoHunt.homeRadius,
          distanceFromHome:autoHunt.distanceFromHome,currentTargetId:autoHunt.currentTargetId,currentLootEntityId:autoHunt.currentLootEntityId},
        camera:{position:camera.position.toArray(),target:cameraTarget,mode:cameraModeRef.current,near:camera.near,far:camera.far,fov:camera.fov,zoom:camera.zoom,valid:cameraValid},
        world:{stageReady:Boolean(stageRoot&&sourceTerrain),stageRootAttached:Boolean(stageRoot?.parent===scene),stageRootVisible:stageRoot?.visible??false},
        canvas,
        nearestMonster:nearestRecord?{id:nearestRecord.entity.id,authorityId:nearestAuthority?.authorityInstanceId??null,
          spawnClassification:nearestAuthority?.spawnClassification??nearestRecord.entity.spawnClassification??null,
          combatContractReady:nearestAuthority?.combatContractReady===true,state:nearestRecord.aggroState,
          horizontalDistanceWorld:nearestRecord.aiDiagnostics?.horizontalDistanceWorld??null}:null,
        monsters:monsterRuntimeRecords.map((record:any)=>{const authority=authorityStore?.getMonsterForEntity?.(record.entity.id);return {id:record.entity.id,
          state:record.aggroState??record.entity?.lifecycleState??'UNKNOWN',attackCycleId:record.attackCycleId??null,hp:authority?.currentHp??null};})});
    },250):null;
    const playtestDebugApi=runtimeEventTrace&&playtestDebugEnabled?(()=>{
      const snapshot=()=>{
        const raw:any=runtimeQaApi?.snapshot?.()??{},canvas=canvasPresentation(),cameraSnapshot=raw.camera??{};
        const cameraValid=[...(cameraSnapshot.position??[]),...(cameraSnapshot.target??[]),cameraSnapshot.near,cameraSnapshot.far,cameraSnapshot.fov,cameraSnapshot.zoom].every(Number.isFinite)&&
          cameraSnapshot.near>0&&cameraSnapshot.far>cameraSnapshot.near&&cameraSnapshot.fov>0&&cameraSnapshot.fov<180&&cameraSnapshot.zoom>0;
        const playerSnapshot=raw.player??{},monster=raw.nearestMonster??null,auto=raw.autoHunt??null,world=raw.world??{};
        const xyz=(value:any)=>Array.isArray(value)?value:[value?.x,value?.y,value?.z];
        return {mapId:raw.mapId??mapId,mapInstanceId:raw.mapInstanceId??null,
          player:{state:raw.playerAuthority?.state??null,hp:playerSnapshot.hp??null,maxHp:playerSnapshot.maxHp??null,
            movementOwner:playerSnapshot.intentOwner?.owner??'NONE',movementIntentGeneration:playerSnapshot.intentOwner?.movementIntentGeneration??0,
            heldKeys:playerSnapshot.heldKeys??null,movementState:playerSnapshot.movementState??null,visualMotion:playerSnapshot.motion??null,
            inputType:playerSnapshot.inputType??'NONE',moving:playerSnapshot.moving??false,movementMode:playerSnapshot.movementMode??null,
            heading:playerSnapshot.heading??null,lastMovementTick:playerSnapshot.lastMovementTick??null,
            requestedMotion:playerSnapshot.requestedMotion??null,effectiveMotion:playerSnapshot.effectiveMotion??playerSnapshot.motion??null,
            previewMotion:playerSnapshot.previewMotion??null,bodyMotion:playerSnapshot.bodyMotion??null,headMotion:playerSnapshot.headMotion??null,
            poseAppliedMotion:playerSnapshot.poseAppliedMotion??null,bodyFrame:playerSnapshot.bodyFrame??null,headFrame:playerSnapshot.headFrame??null,frameTimerMs:playerSnapshot.frameTimerMs??null,
            sourceMotionIndex:playerSnapshot.sourceMotionIndex??null,sourceKeyFrame:playerSnapshot.sourceKeyFrame??null,animationPhase:playerSnapshot.animationPhase??null,
            bonePoseVersion:playerSnapshot.bonePoseVersion??null,poseChanging:playerSnapshot.poseChanging??false,
            fixedXYZ:playerSnapshot.canonicalFixed??null,worldXYZ:playerSnapshot.world??null,renderXYZ:playerSnapshot.render??null},
          model:raw.model??null,lifecycle:raw.lifecycle??null,
          monster:monster?{slot:monster.slotId,authorityId:monster.authorityId,spawnClassification:monster.spawnClassification,
            combatContractReady:monster.combatContractReady,state:monster.state,hp:monster.hp,maxHp:monster.maxHp,
            horizontalDistance:monster.distanceWorld,verticalDistance:monster.verticalDistanceWorld,sight:monster.sight,
            aggroEligible:monster.aggroEligible,attackEligible:monster.attackEligible,attackCycle:monster.attackCycleId,
            impactPending:monster.impactDueAt!==null&&monster.impactResolvedAt==null,lastHit:monster.lastHit,
            lastDamage:monster.damage,playerHpBefore:monster.hpBefore,playerHpAfter:monster.hpAfter}:null,
          autoHunt:auto?{enabled:auto.enabled,state:auto.state,rangeLevel:auto.rangeLevel,radius:auto.selectedRadius,homeFixed:auto.homeFixed,
            distanceFromHome:auto.distanceFromHome,targetId:auto.targetId,targetAuthorityId:auto.targetAuthorityId,lootId:auto.lootId,lootKind:auto.lootKind,
            lastTransition:auto.lastTransition,lastStopReason:auto.lastStopReason}:null,
        world:{status:!world.stageReady?'LOADING':world.stageReady&&(world.stageRootAttached===false||world.stageRootVisible===false||!canvas.visible||!cameraValid)?'ANOMALY':'OK',
            mapInstanceId:raw.mapInstanceId??null,stageReady:world.stageReady??false,stageAttached:world.stageRootAttached??false,
            stageVisible:world.stageRootVisible??false,canvas,canvasCssHidden:canvas.cssHidden,playerRender:raw.model??null,camera:{...cameraSnapshot,valid:cameraValid},playerFinite:
              [...xyz(playerSnapshot.world),...xyz(playerSnapshot.canonicalFixed),...xyz(playerSnapshot.render)].every(value=>Number.isFinite(value))},
          traceSummary:runtimeEventTrace.summary(),counters:runtimeEventTrace.counters(),lastEvents:runtimeEventTrace.last(10),lastAnomaly:runtimeEventTrace.lastAnomaly()};
      };
      const bundle=()=>({schemaVersion:1,summary:runtimeEventTrace.summary(),snapshot:snapshot(),counters:runtimeEventTrace.counters(),
        lastEvents:runtimeEventTrace.last(30),lastAnomaly:runtimeEventTrace.lastAnomaly()});
      return {version:1,capacity:runtimeEventTrace.capacity,snapshot,summary:()=>({trace:runtimeEventTrace.summary(),counters:runtimeEventTrace.counters()}),
        trace:()=>runtimeEventTrace.events(),last:(count=25)=>runtimeEventTrace.last(count),clear:()=>runtimeEventTrace.clear(),
        mark:(label='')=>runtimeEventTrace.record('USER_MARK',{label:String(label).slice(0,80)}),
        exportJson:()=>JSON.stringify(bundle(),(_key,value)=>typeof value==='number'&&!Number.isFinite(value)?String(value):value,2),
        copySummary:async()=>{
          if(!navigator.clipboard?.writeText)return {status:'CLIPBOARD_UNAVAILABLE'};
          await navigator.clipboard.writeText(JSON.stringify({summary:runtimeEventTrace.summary(),snapshot:snapshot(),counters:runtimeEventTrace.counters()},null,2));
          return {status:'COPIED'};
        },
        copyJson:async()=>{
          if(!navigator.clipboard?.writeText)return {status:'CLIPBOARD_UNAVAILABLE'};
          await navigator.clipboard.writeText(JSON.stringify(bundle(),(_key,value)=>typeof value==='number'&&!Number.isFinite(value)?String(value):value,2));
          return {status:'COPIED'};
        },
        copyDiagnostic:async()=>{
          if(!navigator.clipboard?.writeText)return {status:'CLIPBOARD_UNAVAILABLE'};
          await navigator.clipboard.writeText(JSON.stringify(bundle(),(_key,value)=>typeof value==='number'&&!Number.isFinite(value)?String(value):value,2));
          return {status:'COPIED'};
        },
        manualSnapshot:()=>{const diagnostic=snapshot();const event=runtimeEventTrace.record('MANUAL_SNAPSHOT',{snapshot:diagnostic});return {event,snapshot:diagnostic};},
        lastAnomaly:()=>runtimeEventTrace.lastAnomaly()};
    })():null;
    if(playtestDebugApi)(window as any).__PRISONIDLE_PLAYTEST__=playtestDebugApi;
    let autoHuntRangeRing:THREE.Mesh|undefined;
    let autoHuntRangeRingHomeKey='';
    let autoHuntVisualRadius=0,autoHuntRadiusFrom=0,autoHuntRadiusTo=0,autoHuntRadiusChangedAt=0;
    const syncAutoHuntRangeRing=(now:number)=>{
      const state=autoHuntController.getSnapshot(),home=state.homePosition;
      if(!debugVisualIndicators||!state.enabled||!home||!sourceTerrain){if(autoHuntRangeRing)autoHuntRangeRing.visible=false;return;}
      if(!autoHuntRangeRing){
        autoHuntRangeRing=new THREE.Mesh(new THREE.RingGeometry(.985,1,128),new THREE.MeshBasicMaterial({color:0xd0a653,
          side:THREE.DoubleSide,transparent:true,opacity:.18,depthWrite:false,depthTest:true}));
        autoHuntRangeRing.userData.classification='WEB_INVENTED_DEBUG_ONLY';
        autoHuntRangeRing.rotation.x=-Math.PI/2;autoHuntRangeRing.renderOrder=1;scene.add(autoHuntRangeRing);
      }
      const key=`${state.mapInstanceId}:${home.x}:${home.y}:${home.z}`;
      if(key!==autoHuntRangeRingHomeKey){
        autoHuntRangeRingHomeKey=key;
        const floor=sourceTerrain.getFloorHeight(home.x,home.y,home.z,sourceTerrain.constants.objHeight);
        const local=sourcePositionToStageLocal(home.x,typeof floor==='number'&&Number.isFinite(floor)?Math.trunc(floor):home.y,home.z,stageCenter,rootGroundOffsetWorld);
        autoHuntRangeRing.position.set(local.x,local.y+.05,local.z);
      }
      const nextRadius=state.homeRadius??PRISONIDLE_AUTO_HUNT_RANGE_LEVELS_V1[2];
      if(autoHuntRadiusTo!==nextRadius){autoHuntRadiusFrom=autoHuntVisualRadius||nextRadius;autoHuntRadiusTo=nextRadius;autoHuntRadiusChangedAt=now;}
      const alpha=Math.max(0,Math.min(1,(now-autoHuntRadiusChangedAt)/280));
      const eased=alpha*alpha*(3-2*alpha);
      autoHuntVisualRadius=autoHuntRadiusFrom+(autoHuntRadiusTo-autoHuntRadiusFrom)*eased;
      const pulse=1+.003*Math.sin(now*.0015);
      autoHuntRangeRing.scale.set(autoHuntVisualRadius*pulse,autoHuntVisualRadius*pulse,1);
      const material=autoHuntRangeRing.material as THREE.MeshBasicMaterial;
      material.opacity=.16+.025*(.5+.5*Math.sin(now*.0015));autoHuntRangeRing.visible=true;
    };
    let autoHuntLastTickAt=0,autoHuntWasAvailable=false,autoHuntUiLastPublishedAt=0,activeAutoHuntReturn=false,activeAutoHuntReturnGeneration:number|null=null,activeAutoHuntTargetId:string|null=null;
    const autoHuntSnapshot=()=>{
      const snapshot=autoHuntController.getSnapshot();
      return {...snapshot,available:autoHuntRuntimeAvailable(),playerPosition:{x:movement.x,y:movement.y,z:movement.z}};
    };
    const publishAutoHuntSnapshot=(force=true,now=performance.now())=>{
      if(!force&&now-autoHuntUiLastPublishedAt<250)return;
      autoHuntUiLastPublishedAt=now;
      autoHuntSnapshotCallbackRef.current?.(autoHuntSnapshot());
    };
    const cancelAutoHuntActions=(reason:string,previous=autoHuntController.getSnapshot())=>{
      const targetId=previous.currentTargetId??activeAutoHuntTargetId;
      if(activeEnemyApproach?.autoHunt||activeEnemyApproach?.targetEntityId===targetId)cancelEnemyApproach(reason,true,true);
      if(activeGroundItemApproach?.autoHunt)cancelGroundItemApproach('PLAYER_MOVEMENT',true);
      if(repeatAttackTargetId&&repeatAttackTargetId===targetId)repeatAttackTargetId=null;
      repeatAttackSelectionShifted=false;
      if(targetId&&selectedTargetRef.current?.id===targetId)clearMonsterRef.current();
      activeAutoHuntTargetId=null;
      if(activeAutoHuntReturn){
        activeAutoHuntReturn=false;
        activeAutoHuntReturnGeneration=null;
        playerEntity=stopPlayerMovement(playerEntity,reason);
        movement={...movement,x:playerEntity.sourceFixedPosition.x,y:playerEntity.sourceFixedPosition.y,z:playerEntity.sourceFixedPosition.z,heading:playerEntity.facing,motion:playerEntity.animationState};
        movementTarget=null;
        if(targetMarker)targetMarker.visible=false;
      }
    };
    const deactivateAutoHunt=(reason='USER_TOGGLE')=>{
      const previous=autoHuntController.getSnapshot();
      const result=autoHuntController.deactivate(reason);
      if(previous.enabled)cancelAutoHuntActions(reason,previous);
      publishAutoHuntSnapshot();
      return result;
    };
    const fixedPlayerPosition=()=>({x:Math.trunc(movement.x),y:Math.trunc(movement.y),z:Math.trunc(movement.z)});
    const currentAutoHuntContext=(nowMs=performance.now())=>{
      const snapshot=authorityStore?.getSnapshot?.();
      const currentMap=snapshot?.map;
      const position=fixedPlayerPosition();
      const controllerState=autoHuntController.getSnapshot();
      const currentMonsters=monsterRuntimeRecords.map((record:any)=>{
        const entity=record.entity,authority=authorityStore?.getMonsterForEntity?.(entity.id)??null;
        if(!authority)return {entityId:entity.id,authorityInstanceId:record.authorityInstanceId??null,mapId:entity.mapId,
          mapInstanceId:entity.mapInstanceId??null,state:'MISSING',entityState:entity.lifecycleState??'REMOVED',accessible:false,
          authorityCurrent:false,sourceFixedPosition:entity.sourceFixedPosition};
        const resolved=authorityStore?.resolveTargetAuthority?.(authority.authorityInstanceId);
        return {entityId:entity.id,authorityInstanceId:authority.authorityInstanceId,mapId:authority.mapId,mapInstanceId:authority.mapInstanceId,
          state:authority.state,entityState:entity.lifecycleState??'ALIVE',authorityCurrent:resolved?.status==='TARGET_CURRENT',
          accessible:Boolean(sourceTerrain&&!record.deathVisualRemoved&&record.root?.parent===scene),sourceFixedPosition:entity.sourceFixedPosition,
          spawnClassification:authority.spawnClassification,combatContractReady:authority.combatContractReady===true,
          runtimeClassification:authority.runtimeClassification??'VISUAL_ONLY',sight:authority.sight};
      });
      const currentLoot=[...(snapshot?.groundLoot?.instances??[]).map((item:any)=>{
        const resolved=authorityStore?.resolveGroundItemAuthority?.(item.groundItemAuthorityId,item.mapInstanceId);
        return {kind:'ITEM',id:item.groundItemAuthorityId,mapId:item.mapId,mapInstanceId:item.mapInstanceId,state:item.state,
          authorityCurrent:resolved?.status==='GROUND_ITEM_CURRENT',sourceFixedPosition:item.sourceFixedPosition,itemCategory:item.itemCategory,expiresAtMs:item.expiresAtMs};
      }),...(snapshot?.groundMoney?.instances??[]).map((money:any)=>{
        const resolved=authorityStore?.resolveGroundMoneyAuthority?.(money.groundMoneyAuthorityId,money.mapInstanceId);
        return {kind:'MONEY',id:money.groundMoneyAuthorityId,mapId:money.mapId,mapInstanceId:money.mapInstanceId,state:money.state,
          authorityCurrent:resolved?.status==='GROUND_MONEY_CURRENT',sourceFixedPosition:money.sourceFixedPosition,expiresAtMs:money.expiresAtMs};
      })];
      const target=currentMonsters.find((candidate:any)=>candidate.entityId===controllerState.currentTargetId);
      const targetRange=target?.sourceFixedPosition?sourceNormalMeleeRange(position,target.sourceFixedPosition):null;
      const loot=currentLoot.find((candidate:any)=>candidate.id===controllerState.currentLootEntityId&&candidate.kind===controllerState.currentLootKind);
      const lootRange=loot?.sourceFixedPosition?sourceGroundItemPickupRange(position,loot.sourceFixedPosition):null;
      const destination=playerEntity.destinationSourceFixed;
      const home=controllerState.homePosition;
      const playerMovingToHome=Boolean(activeAutoHuntReturn&&playerEntity.movementState==='MOVING'&&destination&&home&&
        destination.x===home.x&&destination.z===home.z);
      return {nowMs,mapId:currentMap?.mapId??mapId,mapInstanceId:currentMap?.mapInstanceId??null,
        characterState:snapshot?.character?.state??'MISSING',playerPosition:position,
        currentHp:snapshot?.character?.currentHp,maxHp:snapshot?.character?.maxHp,currentMp:snapshot?.character?.currentMp,maxMp:snapshot?.character?.maxMp,
        monsters:currentMonsters,loot:currentLoot,targetInMeleeRange:Boolean(targetRange?.inRange),
        activeEnemyApproachTargetId:activeEnemyApproach?.targetEntityId??null,playerMovingToTarget:Boolean(activeEnemyApproach&&playerEntity.movementState==='MOVING'),
        repeatAttackTargetId,attackBusy:attackUntil>nowMs,
        activeLootApproachKey:activeGroundItemApproach?`${activeGroundItemApproach.kind==='MONEY'?'MONEY':'ITEM'}:${activeGroundItemApproach.groundMoneyAuthorityId??activeGroundItemApproach.groundItemAuthorityId}`:null,
        playerMovingToLoot:Boolean(activeGroundItemApproach&&playerEntity.movementState==='MOVING'),lootInPickupRange:Boolean(lootRange?.inRange),
        playerMovingToHome,homeRadius:controllerState.homeRadius,rangeLevel:controllerState.rangeLevel,
        inventoryFull:(snapshot?.inventory?.items?.filter((item:any)=>item.location==='INVENTORY').length??0)>=(snapshot?.inventory?.capacity??Infinity)};
    };
    const showAutoHuntDestination=(destination:{x:number;y:number;z:number})=>{
      showDestinationMarker(destination,0x79bdd7);
    };
    const gameplayCommandOperations:any={
      selectMonster:(entity:any)=>selectMonsterRef.current(entity),
      resolveMonsterClick:(input:any)=>resolvePlayerEnemyClick(input),
      resolveMonsterApproachProgress:(input:any)=>resolvePlayerEnemyApproachProgress(input),
      startBasicAttack:()=>attackTargetRef.current(),
      issuePlayerMove:(player:any,destination:any,mode:'WALK'|'RUN'='WALK')=>{
        const result=issueMoveCommand(player,destination,mode);
        traceRuntimeEvent(result.accepted?'MOVE_COMMAND_ISSUED':'MOVE_REJECTED',{source:'GAMEPLAY_COMMAND',mode,
          fromSourceFixed:player.sourceFixedPosition?{...player.sourceFixedPosition}:null,destinationSourceFixed:destination,status:result.accepted?'ACCEPTED':'REJECTED'});
        return result;
      },
      stopPlayerMovement:(player:any,reason?:string)=>stopPlayerMovement(player,reason),
      cancelMonsterApproach:(reason:string,stopMovement=true,force=false)=>cancelEnemyApproach(reason,stopMovement,force),
      resolveGroundLootApproachProgress:(input:any)=>resolveGroundItemApproachProgress(input),
      planGroundLootApproach:(input:any)=>planGroundItemApproach(input),
      requestGroundLootPickup:(approach:any,position:{x:number;y:number;z:number},source:string)=>requestGroundItemPickup(approach,position,source),
      cancelGroundLootApproach:(reason:string,stopMovement=true)=>cancelGroundItemApproach(reason,stopMovement)
    };
    const playerGameplayCommands=createPlayerGameplayCommandAdapter(gameplayCommandOperations);
    const runPlayerGameplayCommand=(name:string,...args:any[])=>dispatchPlayerGameplayCommand(playerGameplayCommands,name,...args);
    const autoHuntPorts={
      cancelActions:(intent:any)=>{cancelAutoHuntActions(intent.reason);return {status:'AUTO_ACTIONS_CANCELLED'};},
      cancelTargetAction:(intent:any)=>{repeatAttackTargetId=null;runPlayerGameplayCommand('cancelMonsterApproach',intent.reason??'TARGET_CLEARED',true,true);if(selectedTargetRef.current?.id===intent.targetId)clearMonsterRef.current();if(activeAutoHuntTargetId===intent.targetId)activeAutoHuntTargetId=null;return {status:'TARGET_ACTION_CANCELLED'};},
      cancelLootAction:()=>{runPlayerGameplayCommand('cancelGroundLootApproach','ITEM_EXPIRED',true);return {status:'LOOT_ACTION_CANCELLED'};},
      approachTarget:(intent:any)=>{
        if(intent?.sessionId!==autoHuntController.getSnapshot().sessionId||!autoHuntController.getSnapshot().enabled)return {status:'STALE_MOVEMENT_INTENT'};
        const record:any=monsterById.get(intent.targetId),authority=authorityStore?.getMonsterForEntity?.(intent.targetId)??null;
        if(!record||record.deathVisualRemoved||record.root?.parent!==scene||!authority||authority.authorityInstanceId!==intent.authorityInstanceId)
          return {status:'TARGET_NOT_ACCESSIBLE'};
        activeAutoHuntTargetId=intent.targetId;
        runPlayerGameplayCommand('cancelGroundLootApproach','MONSTER',true);runPlayerGameplayCommand('cancelMonsterApproach','MONSTER',true,true);
        playerEntity=stopPlayerMovement(playerEntity,'AUTO_HUNT_TARGET');
        movement={...movement,x:playerEntity.sourceFixedPosition.x,y:playerEntity.sourceFixedPosition.y,z:playerEntity.sourceFixedPosition.z,heading:playerEntity.facing,motion:playerEntity.animationState};
        movementTarget=null;runPlayerGameplayCommand('selectMonster',record.entity);
        if(selectedTargetRef.current?.id!==intent.targetId){activeAutoHuntTargetId=null;return {status:'TARGET_SELECTION_REJECTED'};}
        repeatAttackTargetId=intent.targetId;repeatAttackSelectionShifted=false;
        const resolved=authorityStore?.resolveTargetAuthority?.(authority.authorityInstanceId)??{status:'TARGET_AUTHORITY_UNAVAILABLE'};
        const currentMap=authorityStore?.getSnapshot?.().map;
        const interaction=runPlayerGameplayCommand('resolveMonsterClick',{targetPresent:Boolean(!record.deathVisualRemoved&&record.root?.parent===scene),
          targetEntityId:intent.targetId,expectedTargetEntityId:intent.targetId,targetMapId:record.entity.mapId,currentMapId:mapId,
          targetMapInstanceId:authority.mapInstanceId,currentMapInstanceId:currentMap?.mapInstanceId??null,
          targetAuthorityInstanceId:authority.authorityInstanceId,expectedAuthorityInstanceId:intent.authorityInstanceId,
          authorityStatus:resolved.status,authorityState:authority.state,entityState:record.entity.lifecycleState??'ALIVE',
          playerPosition:fixedPlayerPosition(),targetPosition:record.entity.sourceFixedPosition,sourceTerrain,
          collisionFootprint:{objWidth:2512,objHeight:2169}});
        if(interaction.action==='ATTACK_ONCE'){
          const attack=runPlayerGameplayCommand('startBasicAttack');
          return {status:['ATTACK_HIT','ATTACK_MISSED','ATTACK_HIT_TARGET_DEPLETED'].includes(attack?.status)?'ATTACK_STARTED':attack?.status??'ATTACK_FAILED',attack};
        }
        if(interaction.action!=='APPROACH'){
          repeatAttackTargetId=null;activeAutoHuntTargetId=null;clearMonsterRef.current();return {status:interaction.status??'TARGET_APPROACH_REJECTED'};
        }
        const movementIntentGeneration=claimAutomaticMovement('AUTO_HUNT',keyboardMovementHeld());
        if(movementIntentGeneration===null)return {status:'MANUAL_MOVEMENT_PRIORITY'};
        const issued=runPlayerGameplayCommand('issuePlayerMove',playerEntity,interaction.destinationSourceFixed,'WALK');
        if(!issued.accepted){releaseMovementOwner('AUTO_HUNT',movementIntentGeneration);repeatAttackTargetId=null;activeAutoHuntTargetId=null;clearMonsterRef.current();return {status:'MOVE_REJECTED'};}
        playerEntity=issued.player;movement={...movement,motion:'WALK'};
        activeEnemyApproach={targetEntityId:intent.targetId,authorityInstanceId:authority.authorityInstanceId,mapInstanceId:currentMap.mapInstanceId,
          destinationSourceFixed:{...interaction.destinationSourceFixed},startSourceFixed:{...playerEntity.sourceFixedPosition},startedAt:performance.now(),autoHunt:true,movementIntentGeneration};
        showAutoHuntDestination(interaction.destinationSourceFixed);
        return {status:'APPROACH_READY',destinationSourceFixed:interaction.destinationSourceFixed};
      },
      engageTarget:(intent:any)=>{
        if(intent?.sessionId!==autoHuntController.getSnapshot().sessionId||!autoHuntController.getSnapshot().enabled)return {status:'STALE_MOVEMENT_INTENT'};
        if(keyboardMovementHeld()||movementIntent.getSnapshot().owner==='KEYBOARD')return {status:'MANUAL_MOVEMENT_PRIORITY'};
        const record:any=monsterById.get(intent.targetId);
        if(!record||record.deathVisualRemoved)return {status:'STALE_TARGET'};
        activeAutoHuntTargetId=intent.targetId;
        if(selectedTargetRef.current?.id!==intent.targetId)runPlayerGameplayCommand('selectMonster',record.entity);
        repeatAttackTargetId=intent.targetId;repeatAttackSelectionShifted=false;
        const result=runPlayerGameplayCommand('startBasicAttack');
        if(!['ATTACK_HIT','ATTACK_MISSED','ATTACK_HIT_TARGET_DEPLETED','ATTACK_STARTED'].includes(result?.status))repeatAttackTargetId=null;
        return result??{status:'ATTACK_FAILED'};
      },
      approachLoot:(intent:any)=>{
        if(intent?.sessionId!==autoHuntController.getSnapshot().sessionId||!autoHuntController.getSnapshot().enabled)return {status:'STALE_MOVEMENT_INTENT'};
        const isMoney=intent.kind==='MONEY',authorityId=intent.lootId,currentMap=authorityStore?.getSnapshot?.().map;
        const resolved=isMoney?authorityStore?.resolveGroundMoneyAuthority?.(authorityId,intent.mapInstanceId??currentMap?.mapInstanceId):
          authorityStore?.resolveGroundItemAuthority?.(authorityId,intent.mapInstanceId??currentMap?.mapInstanceId);
        const loot=isMoney?(resolved?.status==='GROUND_MONEY_CURRENT'?resolved.groundMoney:null):
          (resolved?.status==='GROUND_ITEM_CURRENT'?resolved.groundItem:null);
        if(!loot)return {status:'STALE_LOOT'};
        const position=fixedPlayerPosition(),authorityStatus=isMoney?'GROUND_ITEM_CURRENT':resolved.status;
        const progress=runPlayerGameplayCommand('resolveGroundLootApproachProgress',{targetPresent:true,groundItemAuthorityId:authorityId,expectedGroundItemAuthorityId:authorityId,
          targetMapId:loot.mapId,currentMapId:currentMap?.mapId,targetMapInstanceId:loot.mapInstanceId,currentMapInstanceId:currentMap?.mapInstanceId,
          expectedMapInstanceId:loot.mapInstanceId,authorityStatus,itemState:isMoney?(loot.state==='ACTIVE'?'ON_GROUND':'MISSING'):loot.state,
          playerState:authorityStore?.getSnapshot?.().character?.state??'MISSING',playerMapId:currentMap?.mapId,playerPosition:position,itemPosition:loot.sourceFixedPosition});
        const approach={kind:isMoney?'MONEY':'ITEM',...(isMoney?{groundMoneyAuthorityId:authorityId}:{groundItemAuthorityId:authorityId}),
          mapId:loot.mapId,mapInstanceId:loot.mapInstanceId,autoHunt:true,autoHuntSessionId:intent.sessionId,source:'AUTO_HUNT'};
        if(progress.action==='PICKUP')return runPlayerGameplayCommand('requestGroundLootPickup',approach,position,'AUTO_HUNT').result;
        if(progress.action!=='CONTINUE')return {status:progress.status};
        const plan=runPlayerGameplayCommand('planGroundLootApproach',{playerPosition:position,itemPosition:loot.sourceFixedPosition,sourceTerrain,
          collisionFootprint:{objWidth:2512,objHeight:2169}});
        if(plan.status!=='APPROACH_READY')return {status:plan.status};
        const movementIntentGeneration=claimAutomaticMovement('AUTO_HUNT',keyboardMovementHeld());
        if(movementIntentGeneration===null)return {status:'MANUAL_MOVEMENT_PRIORITY'};
        runPlayerGameplayCommand('cancelMonsterApproach','GROUND_ITEM',true,true);runPlayerGameplayCommand('cancelGroundLootApproach','GROUND_ITEM',true);
        repeatAttackTargetId=null;clearMonsterRef.current();
        playerEntity=stopPlayerMovement(playerEntity,'AUTO_HUNT_LOOT');
        movement={...movement,x:playerEntity.sourceFixedPosition.x,y:playerEntity.sourceFixedPosition.y,z:playerEntity.sourceFixedPosition.z,heading:playerEntity.facing,motion:playerEntity.animationState};
        const issued=runPlayerGameplayCommand('issuePlayerMove',playerEntity,plan.destinationSourceFixed,'WALK');
        if(!issued.accepted){releaseMovementOwner('AUTO_HUNT',movementIntentGeneration);return {status:'MOVE_REJECTED'};}
        playerEntity=issued.player;movement={...movement,motion:'WALK'};
        activeGroundItemApproach={...approach,destinationSourceFixed:{...plan.destinationSourceFixed},targetSourceFixed:{...loot.sourceFixedPosition},approach:plan.approach,startedAt:performance.now(),movementIntentGeneration};
        showAutoHuntDestination(plan.destinationSourceFixed);
        return {status:'APPROACH_READY',destinationSourceFixed:plan.destinationSourceFixed};
      },
      pickupLoot:(intent:any)=>{
        if(intent?.sessionId!==autoHuntController.getSnapshot().sessionId||!autoHuntController.getSnapshot().enabled)return {status:'STALE_MOVEMENT_INTENT'};
        const currentMap=authorityStore?.getSnapshot?.().map,position=fixedPlayerPosition(),isMoney=intent.kind==='MONEY';
        const resolved=isMoney?authorityStore?.resolveGroundMoneyAuthority?.(intent.lootId,intent.mapInstanceId):
          authorityStore?.resolveGroundItemAuthority?.(intent.lootId,intent.mapInstanceId);
        const loot=isMoney?(resolved?.status==='GROUND_MONEY_CURRENT'?resolved.groundMoney:null):
          (resolved?.status==='GROUND_ITEM_CURRENT'?resolved.groundItem:null);
        if(!loot||loot.mapInstanceId!==currentMap?.mapInstanceId)return {status:'STALE_LOOT'};
        const approach={kind:isMoney?'MONEY':'ITEM',...(isMoney?{groundMoneyAuthorityId:intent.lootId}:{groundItemAuthorityId:intent.lootId}),
          mapId:loot.mapId,mapInstanceId:loot.mapInstanceId,autoHunt:true,autoHuntSessionId:intent.sessionId,source:'AUTO_HUNT'};
        return runPlayerGameplayCommand('requestGroundLootPickup',approach,position,'AUTO_HUNT').result;
      },
      returnHome:(intent:any)=>{
        if(intent?.sessionId!==autoHuntController.getSnapshot().sessionId||!autoHuntController.getSnapshot().enabled)return {status:'STALE_MOVEMENT_INTENT'};
        const movementIntentGeneration=claimAutomaticMovement('RETURN_HOME',keyboardMovementHeld());
        if(movementIntentGeneration===null)return {status:'MANUAL_MOVEMENT_PRIORITY'};
        const fail=(status:string)=>{releaseMovementOwner('RETURN_HOME',movementIntentGeneration);return {status};};
        cancelAutoHuntActions('AUTO_HUNT_RETURN');
        const home=intent.homePosition;
        if(!home||!sourceTerrain)return fail('SOURCE_TERRAIN_UNAVAILABLE');
        const floor=sourceTerrain.getFloorHeight(home.x,movement.y??home.y,home.z,sourceTerrain.constants.objHeight);
        if(typeof floor!=='number'||!Number.isFinite(floor))return fail('RETURN_HOME_TERRAIN_UNAVAILABLE');
        const destination={x:home.x,y:Math.trunc(floor),z:home.z};
        const playerFixedBefore=fixedPlayerPosition(),cameraBefore={position:camera.position.toArray(),target:sourceCameraTarget.toArray()};
        playerEntity=stopPlayerMovement(playerEntity,'AUTO_HUNT_RETURN');
        const issued=runPlayerGameplayCommand('issuePlayerMove',playerEntity,destination,'WALK');
        if(!issued.accepted)return fail('RETURN_HOME_MOVE_REJECTED');
        playerEntity=issued.player;movement={...movement,motion:'WALK'};activeAutoHuntReturn=true;activeAutoHuntReturnGeneration=movementIntentGeneration;
        const playerFixedAfter={...playerEntity.sourceFixedPosition},cameraAfter={position:camera.position.toArray(),target:sourceCameraTarget.toArray()};
        const controller=autoHuntController.getSnapshot();
        traceRuntimeEvent('AUTO_HUNT_RETURN_STARTED',{destinationSourceFixed:destination,playerFixedBefore,playerFixedAfter,
          cameraBefore,cameraAfter,homeFixed:{...home},selectedRadius:controller.homeRadius,distanceFromHome:controller.distanceFromHome,
          movementIntentGeneration});
        traceRuntimeEvent('MOVE_COMMAND_ISSUED',{source:'AUTO_HUNT_RETURN',destinationSourceFixed:destination,movementIntentGeneration,
          playerFixedBefore,playerFixedAfter,homeFixed:{...home},selectedRadius:controller.homeRadius,distanceFromHome:controller.distanceFromHome});
        showAutoHuntDestination(destination);
        return {status:'RETURN_HOME_STARTED',destinationSourceFixed:destination};
      },
      returnComplete:(_intent:any)=>{
        if(!autoHuntController.getSnapshot().enabled||activeAutoHuntReturnGeneration===null||
          !hasCurrentMovementIntent('RETURN_HOME',activeAutoHuntReturnGeneration))return {status:'STALE_MOVEMENT_INTENT'};
        const playerFixedBefore=fixedPlayerPosition(),cameraBefore={position:camera.position.toArray(),target:sourceCameraTarget.toArray()};
        const controller=autoHuntController.getSnapshot();
        activeAutoHuntReturn=false;
        releaseMovementOwner('RETURN_HOME',activeAutoHuntReturnGeneration);activeAutoHuntReturnGeneration=null;
        playerEntity=runPlayerGameplayCommand('stopPlayerMovement',playerEntity,'AUTO_HUNT_RETURN_COMPLETE');
        movement={...movement,x:playerEntity.sourceFixedPosition.x,y:playerEntity.sourceFixedPosition.y,z:playerEntity.sourceFixedPosition.z,heading:playerEntity.facing,motion:playerEntity.animationState};
        movementTarget=null;if(targetMarker)targetMarker.visible=false;
        const playerFixedAfter=fixedPlayerPosition(),cameraAfter={position:camera.position.toArray(),target:sourceCameraTarget.toArray()};
        traceRuntimeEvent('AUTO_HUNT_RETURN_COMPLETED',{playerFixedBefore,playerFixedAfter,cameraBefore,cameraAfter,
          homeFixed:controller.homePosition,selectedRadius:controller.homeRadius,distanceFromHome:controller.distanceFromHome});
        traceRuntimeEvent('RETURN_COMPLETED',{playerFixedBefore,playerFixedAfter,cameraBefore,cameraAfter,
          destinationFixed:controller.homePosition,homeFixed:controller.homePosition,selectedRadius:controller.homeRadius,distanceFromHome:controller.distanceFromHome});
        return {status:'RETURN_HOME_COMPLETE'};
      }
    };
    Object.assign(gameplayCommandOperations,autoHuntPorts);
    const controlApi={
      activate:()=>{
        if(!playerBindingBound||!sourceTerrain)return {status:'RUNTIME_AUTHORITY_UNAVAILABLE'};
        const context=currentAutoHuntContext(performance.now());
        const result=autoHuntController.activate(context);
        if(result.status==='AUTO_HUNT_ON'){
          autoHuntLastTickAt=0;activeAutoHuntTargetId=null;
          runPlayerGameplayCommand('cancelMonsterApproach','PLAYER_MOVEMENT',true,true);runPlayerGameplayCommand('cancelGroundLootApproach','PLAYER_MOVEMENT',true);
          playerEntity=stopPlayerMovement(playerEntity,'AUTO_HUNT_ACTIVATED');
          movement={...movement,x:playerEntity.sourceFixedPosition.x,y:playerEntity.sourceFixedPosition.y,z:playerEntity.sourceFixedPosition.z,heading:playerEntity.facing,motion:playerEntity.animationState};
          movementTarget=null;activeAutoHuntReturn=false;clearMonsterRef.current();publishAutoHuntSnapshot();
        }
        return result;
      },
      setRangeLevel:(level:number)=>autoHuntController.setRangeLevel(level),
      deactivate:deactivateAutoHunt,
      getSnapshot:autoHuntController.getSnapshot
    };
    if(!targetingOnly&&autoHuntControlRef)autoHuntControlRef.current=controlApi;
    publishAutoHuntSnapshot();
    const autoHuntQaApi=()=>({...autoHuntSnapshot(),
        autoHuntEnabled:autoHuntController.getSnapshot().enabled,autoHuntState:autoHuntController.getSnapshot().state,
        targetSearchRangeWorld:PRISONIDLE_AUTO_HUNT_TARGET_RANGE_V1,homeRadiusWorld:autoHuntController.getSnapshot().homeRadius,
        rangeLevel:autoHuntController.getSnapshot().rangeLevel,returnTriggerWorld:autoHuntController.getSnapshot().returnTrigger,lootRangeWorld:PRISONIDLE_AUTO_HUNT_LOOT_RANGE_V1,
        schedulerHz:PRISONIDLE_AUTO_HUNT_SCHEDULER_HZ_V1,
        targetApproach:activeEnemyApproach?{targetEntityId:activeEnemyApproach.targetEntityId,mapInstanceId:activeEnemyApproach.mapInstanceId}:null,
        lootApproach:activeGroundItemApproach?{kind:activeGroundItemApproach.kind,authorityId:activeGroundItemApproach.groundMoneyAuthorityId??activeGroundItemApproach.groundItemAuthorityId}:null,
        repeatAttackTargetId});
    if(process.env.NODE_ENV==='development')(window as any).__PRISONIDLE_AUTO_HUNT_QA__=autoHuntQaApi;
    const dispatchAutoHuntTick=(now:number)=>{
      const current=autoHuntController.getSnapshot();
      if(!current.enabled)return;
      if(now-autoHuntLastTickAt<1000/PRISONIDLE_AUTO_HUNT_SCHEDULER_HZ_V1)return;
      autoHuntLastTickAt=now;
      if(current.state==='WAITING'&&now<current.nextTargetSearchAt){publishAutoHuntSnapshot(false,now);return;}
      const intent=autoHuntController.tick(currentAutoHuntContext(now));
      if(!intent){publishAutoHuntSnapshot(false,now);return;}
      const result=dispatchPrisonIdleAutoHuntCommand(intent,playerGameplayCommands)??{status:'AUTO_HUNT_ACTION_FAILED'};
      if(['APPROACH_TARGET','ENGAGE_TARGET','APPROACH_LOOT','PICKUP_LOOT'].includes(intent.type))
        autoHuntController.reportActionResult(intent.type,intent,result);
      publishAutoHuntSnapshot(false,now);
    };
    const draw = (now: number) => {
      const frameDt = Math.min(.1, Math.max(0, (now-lastNow)/1000)); lastNow = now;
      authorityStore?.advanceGroundLootLifecycle?.();
      for(const {root} of groundDropVisuals.values()){
        const anchor=(root.userData.groundLootAnchor??{}) as {position?:number[];rotation?:number[];scale?:number[]};
        const position=root.position.toArray() as number[],rotation=root.rotation.toArray().slice(0,3) as number[],scale=root.scale.toArray() as number[];
        const positionDrift=anchor.position?Math.hypot(...position.map((value:number,index:number)=>value-(anchor.position?.[index]??value))):0;
        const rotationDrift=anchor.rotation?Math.hypot(...rotation.map((value:number,index:number)=>value-(anchor.rotation?.[index]??value))):0;
        const scaleDrift=anchor.scale?Math.hypot(...scale.map((value:number,index:number)=>value-(anchor.scale?.[index]??value))):0;
        lootVisualDiagnostics.maxPositionDrift=Math.max(lootVisualDiagnostics.maxPositionDrift,positionDrift);
        lootVisualDiagnostics.maxRotationDrift=Math.max(lootVisualDiagnostics.maxRotationDrift,rotationDrift);
        lootVisualDiagnostics.maxScaleDrift=Math.max(lootVisualDiagnostics.maxScaleDrift,scaleDrift);
        if(positionDrift>1e-5||rotationDrift>1e-5||scaleDrift>1e-5)lootVisualDiagnostics.driftEvents+=1;
      }
      let currentInputEvidence:any={held:{w:keys.w,s:keys.s,a:keys.a,d:keys.d,shift:keys.shift},cameraRelativeDirection:null,cameraRelativeHeading:null,heading:null,mode:keys.shift?'RUN':'WALK',keyboardActive:false};
      if (!firstRenderRecorded && stageRoot) {
        firstRenderRecorded = true;
        setMetrics(current => ({...current, firstRenderMs: now - started}));
      }
      if (playerStarted) {
        const binding = evaluatePlayerRenderBinding({
          stageReady: Boolean(stageRoot),
          terrainReady: Boolean(sourceTerrain),
          playerEntityReady: Boolean(playerEntity?.sourceFixedPosition && playerEntity?.worldPosition),
          bodyReady: playerRuntimes.some(runtime => runtime.part === 'body'),
          headReady: playerRuntimes.some(runtime => runtime.part === 'head'),
          renderRootAttached: Boolean(playerRoot && playerRoot.parent === scene),
          stageLocalFinite: Boolean(playerRoot && playerRoot.position.toArray().every(Number.isFinite)),
        });
        const missingSignature = binding.missing.join(',');
        if (missingSignature !== lastBindingMissingSignature) {
          traceBinding('bound-predicate-evaluated', binding.bound ? 'PASS' : 'PENDING', {predicate: 'stageReady && terrainReady && playerEntityReady && bodyReady && headReady && renderRootAttached && stageLocalFinite', missing: binding.missing, partCount: playerRuntimes.length});
          lastBindingMissingSignature = missingSignature;
        }
        if (binding.bound && !playerBindingBound) {
          playerBindingBound = true;
          traceBinding('player-state-bound', 'PASS', {predicate: 'stageReady && terrainReady && playerEntityReady && bodyReady && headReady && renderRootAttached && stageLocalFinite', partCount: playerRuntimes.length});
        }
      }
      if (playerStarted && playerRuntimes.length) {
        let playerAuthorityState=authorityStore?.getSnapshot?.().character?.state??'MISSING';
        if(playerAuthorityState==='DEAD'&&playerLifecycleState!=='DEAD'){
          keys.w=keys.s=keys.a=keys.d=keys.shift=false;actionKeys.up=actionKeys.down=actionKeys.left=actionKeys.right=false;
          movementTarget=null;activeGroundItemApproach=null;attackUntil=0;targetMarker&&(targetMarker.visible=false);
          clearMonsterRef.current();
          playerEntity=stopPlayerMovement(playerEntity,'PLAYER_DEAD');
          movement={...movement,x:playerEntity.sourceFixedPosition.x,y:playerEntity.sourceFixedPosition.y,z:playerEntity.sourceFixedPosition.z,heading:playerEntity.facing,motion:'STAND'};
          beginPlayerMotion(player.motions.DEAD?'DEAD':'STAND',now);
          playerLifecycleState='DEAD';
        }else if(playerAuthorityState==='RESPAWNING'&&playerLifecycleState!=='RESPAWNING'){
          movementTarget=null;activeEnemyApproach=null;activeGroundItemApproach=null;attackUntil=0;targetMarker&&(targetMarker.visible=false);
          const spawnFixed={x:playerSpawn.engineX,y:playerSpawn.engineY,z:playerSpawn.engineZ};
          playerEntity={...playerEntity,sourceFixedPosition:spawnFixed,worldPosition:sourceFixedToWorld(spawnFixed),facing:initialFacing,
            movementState:'IDLE',destinationSourceFixed:null,movementMode:null,animationState:'STAND',lastMoveResult:'IDLE'};
          movement={...movement,x:spawnFixed.x,y:spawnFixed.y,z:spawnFixed.z,heading:initialFacing,motion:'STAND',terrainValid:playerSpawn.terrainValid};
          clearMonsterRef.current();beginPlayerMotion('STAND',now);
          const respawn=authorityStore?.completePlayerRespawn?.();
          playerAuthorityState=respawn?.status==='PLAYER_RESPAWNED'?'ALIVE':'RESPAWNING';
          playerLifecycleState=playerAuthorityState;
        }
        if(playerAuthorityState==='ALIVE')playerLifecycleState='ALIVE';
        if(playerAuthorityState!=='ALIVE'){
          keys.w=keys.s=keys.a=keys.d=keys.shift=false;actionKeys.up=actionKeys.down=actionKeys.left=actionKeys.right=false;
          movementTarget=null;activeEnemyApproach=null;activeGroundItemApproach=null;attackUntil=0;repeatAttackTargetId=null;
        }
        const selectedRecord=selectedTargetRef.current?.id ? monsterById.get(selectedTargetRef.current.id) : null;
        if(repeatAttackTargetId){
          const repeatedId=repeatAttackTargetId;
          const repeatedAuthority=authorityStore?.getMonsterForEntity(repeatAttackTargetId);
          const currentMap=authorityStore?.getSnapshot?.().map;
          const targetStillCurrent=Boolean(selectedTargetRef.current?.id===repeatAttackTargetId&&selectedRecord&&!selectedRecord.deathVisualRemoved&&selectedRecord.root?.parent===scene&&
            repeatedAuthority?.state==='ALIVE'&&repeatedAuthority.mapInstanceId===currentMap?.mapInstanceId&&repeatedAuthority.mapId===mapId);
          if(!targetStillCurrent){repeatAttackTargetId=null;if(selectedTargetRef.current?.id===repeatedId)clearMonsterRef.current();}
          else if(!sourceNormalMeleeRange({x:movement.x,y:movement.y,z:movement.z},selectedRecord.entity.sourceFixedPosition).inRange&&activeEnemyApproach?.targetEntityId!==repeatedId){
            repeatAttackTargetId=null;if(!targetingOnly)setPlayerActionFeedback('Fora de alcance.');
          }
        }
        if(selectedRecord?.root&&!selectedRecord.deathVisualRemoved){selectedRecord.root.getWorldPosition(monsterSelectionRingWorld);monsterSelectionRing.position.set(monsterSelectionRingWorld.x,monsterSelectionRingWorld.y+.04,monsterSelectionRingWorld.z);monsterSelectionRing.visible=debugVisualIndicators;}
        else monsterSelectionRing.visible=false;
        if (selectedRecord) { selectedTargetRef.current=selectedRecord.entity; if(targetingOnly&&now-lastQaTargetDistanceUpdateAt>=250){lastQaTargetDistanceUpdateAt=now;setTargetDistanceDebug(targetTelemetry({...playerEntity,worldPosition:sourceFixedToWorld(movement)},selectedRecord.entity)?.horizontalDistance??null);} }
        const previousMovement = movement;
        let frameSourceTick:any=null;
        terrainReferenceY = movement.y;
        const actionHeading = sourceHeadingForActionKeys(movement.heading, actionKeys);
        let cameraRelativeHeading:number|null=null;
        let cameraRelativeInput:any=null;
        if(keys.w||keys.a||keys.s||keys.d){
          const cameraForward=cameraForwardScratch;
          camera.getWorldDirection(cameraForward);
          const cameraRight=cameraRightScratch.set(1,0,0).applyQuaternion(camera.quaternion);
          cameraRelativeInput=cameraRelativeInputDirection(keys,{x:cameraForward.x,z:cameraForward.z},{x:cameraRight.x,z:cameraRight.z});
          cameraRelativeHeading=cameraRelativeInput.heading;
        }
        let manualHeading:number|null = actionHeading ?? cameraRelativeHeading;
        const manualMode:'WALK'|'RUN' = keys.shift ? 'RUN' : 'WALK';
        let manualSignature = manualHeading === null ? '' : `${manualHeading}:${manualMode}`;
        let keyboardActive = manualSignature !== '';
        if(keyboardMovementHeld())claimKeyboardMovement();else releaseKeyboardMovement(false);
        currentInputEvidence={held:{w:keys.w,s:keys.s,a:keys.a,d:keys.d,shift:keys.shift},cameraRelativeDirection:cameraRelativeInput?.direction??null,cameraRelativeHeading,heading:manualHeading,mode:manualMode,keyboardActive};
        if(activeEnemyApproach&&!hasCurrentMovementIntent(activeEnemyApproach.autoHunt?'AUTO_HUNT':'MONSTER_APPROACH',activeEnemyApproach.movementIntentGeneration))
          cancelEnemyApproach('STALE_MOVEMENT_INTENT',false,true);
        if(activeGroundItemApproach&&!hasCurrentMovementIntent(activeGroundItemApproach.autoHunt?'AUTO_HUNT':activeGroundItemApproach.kind==='MONEY'?'MONEY_APPROACH':'ITEM_APPROACH',activeGroundItemApproach.movementIntentGeneration))
          cancelGroundItemApproach('STALE_MOVEMENT_INTENT',false);
        if(movementTarget&&!hasCurrentMovementIntent('CLICK_MOVE',movementTarget.movementIntentGeneration))movementTarget=null;
        if(activeAutoHuntReturn&&activeAutoHuntReturnGeneration!==null&&!hasCurrentMovementIntent('RETURN_HOME',activeAutoHuntReturnGeneration)){
          activeAutoHuntReturn=false;activeAutoHuntReturnGeneration=null;
        }
        if(activeEnemyApproach&&keyboardActive)cancelEnemyApproach('PLAYER_MOVEMENT',false);
        if(activeGroundItemApproach&&keyboardActive)cancelGroundItemApproach('PLAYER_MOVEMENT',false);
        if(activeEnemyApproach){
          const approach=activeEnemyApproach;
          const record:any=monsterById.get(approach.targetEntityId);
          const currentAuthority=authorityStore?.getMonsterForEntity(approach.targetEntityId)??null;
          const authorityResolution=currentAuthority?authorityStore?.resolveTargetAuthority(currentAuthority.authorityInstanceId):{status:'TARGET_ENTITY_UNMAPPED'};
          const currentMapInstanceId=authorityStore?.getSnapshot?.().map?.mapInstanceId??null;
          const progress:any=runPlayerGameplayCommand('resolveMonsterApproachProgress',{
            targetPresent:Boolean(selectedTargetRef.current?.id===approach.targetEntityId&&record&&!record.deathVisualRemoved&&record.root?.parent===scene),
            targetEntityId:approach.targetEntityId,expectedTargetEntityId:approach.targetEntityId,
            targetMapId:record?.entity?.mapId,currentMapId:mapId,targetMapInstanceId:currentAuthority?.mapInstanceId??null,currentMapInstanceId,
            targetAuthorityInstanceId:currentAuthority?.authorityInstanceId??null,expectedAuthorityInstanceId:approach.authorityInstanceId,
            authorityStatus:authorityResolution?.status??'TARGET_AUTHORITY_UNAVAILABLE',authorityState:currentAuthority?.state??'MISSING',
            entityState:record?.entity?.lifecycleState??'REMOVED',playerPosition:{x:movement.x,y:movement.y,z:movement.z},targetPosition:record?.entity?.sourceFixedPosition
          });
          if(progress.action==='CANCEL'){
            cancelEnemyApproach(progress.status,true,true);
            setPlayerActionFeedback(progress.status==='TARGET_REMOVED'||progress.status==='TARGET_DEAD'||progress.status==='TARGET_DYING'?'That monster can no longer be attacked.':'Approach cancelled.');
          }else if(progress.action==='ATTACK_ONCE'){
            const finalSourceFixed={x:movement.x,y:movement.y,z:movement.z};
            console.info('[player-interaction-v1] approach complete',JSON.stringify({targetEntityId:approach.targetEntityId,authorityInstanceId:approach.authorityInstanceId,mapInstanceId:approach.mapInstanceId,
              startSourceFixed:approach.startSourceFixed,finalSourceFixed,finalDistanceWorld:progress.range.horizontalDistanceWorld,sourceRangeWorld:progress.range.horizontalRangeWorld,attackOnce:true}));
            cancelEnemyApproach('APPROACH_RANGE_REACHED',true,true);
            lastPointerInteraction={...(lastPointerInteraction??{}),approachResult:'RANGE_REACHED',approachFinalSourceFixed:finalSourceFixed,attackRequestCreated:true};
            const attackResult=runPlayerGameplayCommand('startBasicAttack');
            console.info('[player-interaction-v1] approach attack request',JSON.stringify({targetEntityId:approach.targetEntityId,status:attackResult?.status??'NO_RESULT'}));
          }
        }
        if(activeGroundItemApproach){
          const progress=progressGroundItemApproach({x:movement.x,y:movement.y,z:movement.z},'FRAME');
          if(progress.pickupAccepted){
            playerEntity=stopPlayerMovement(playerEntity,'GROUND_ITEM_PICKED_UP');
            movement={...movement,x:playerEntity.sourceFixedPosition.x,y:playerEntity.sourceFixedPosition.y,z:playerEntity.sourceFixedPosition.z,heading:playerEntity.facing,motion:playerEntity.animationState};
          }else if(activeGroundItemApproach&&progress.action==='CONTINUE'&&playerEntity.movementState!=='MOVING'){
            cancelGroundItemApproach('APPROACH_FAILED',false);
            if(!targetingOnly)setPlayerActionFeedback(playerEntity.lastMoveResult==='MOVE_REJECTED'?'The item is blocked from here.':'Could not reach the item.');
          }
        }
        if (keyboardActive) {
          if (playerEntity.destinationSourceFixed && activeClick) {
            clickRecords.push({...activeClick, finalSourceFixed:{...playerEntity.sourceFixedPosition}, arrival:'INTERRUPTED_BY_KEYBOARD', result:'INTERRUPTED_BY_KEYBOARD', finalError:null});
            console.info('[click-move-qa] interrupted by keyboard',JSON.stringify(clickRecords.at(-1)));
            activeClick=null;
          }
          // Manual input replaces an active destination at the last accepted
          // source-fixed position; the renderer never owns a second trajectory.
          if (playerEntity.movementState !== 'MOVING' || playerEntity.destinationSourceFixed || playerEntity.movementMode !== manualMode || playerEntity.facing !== manualHeading) {
            playerEntity=beginPlayerDirectionalMovement(playerEntity,manualHeading as number,manualMode);
          }
          movementTarget=null;
        } else if (!playerEntity.destinationSourceFixed && playerEntity.movementState === 'MOVING') {
          playerEntity=stopPlayerMovement(playerEntity);
        }
        if (playerEntity.movementState === 'MOVING' && playerEntity.destinationSourceFixed) {
          if (movementTelemetry) movementTelemetry.renderFrames++;
          movementTickAccumulator += frameDt * SOURCE_TICK_RATE;
          const sourceTicks = Math.trunc(movementTickAccumulator);
          movementTickAccumulator -= sourceTicks;
          if (sourceTicks > 0) {
            if (movementTelemetry && movementTelemetry.firstTickAt === null) movementTelemetry.firstTickAt = performance.now();
            if (movementTelemetry && sourceTicks > 1) movementTelemetry.catchUpTicks += sourceTicks - 1;
            const yBeforeStep=playerEntity.sourceFixedPosition.y;
            const moveResultBefore=playerEntity.lastMoveResult;
            let previousTickHeading=playerEntity.facing;
            let groundItemPickupAcceptedDuringTick=false,groundItemApproachCancelledDuringTick=false,executedSourceTicks=0;
            for(let sourceTick=0;sourceTick<sourceTicks&&playerEntity.movementState==='MOVING';sourceTick+=1){
              playerEntity=updatePlayerEntityMovement(playerEntity,1,(x:number,z:number,current:{x:number;y:number;z:number})=>{
                const value=getHeight(x,z,current);if(movementTelemetry)movementTelemetry.terrainSamples++;if(activeClick)activeClick.terrainSamples++;return value;
              },(tick:any)=>{
                frameSourceTick={...tick,headingBeforeTick:previousTickHeading,logicalTick:++facingLogicalTick,lastMovementTickTimestamp:performance.now()};
                recordMovementTickDiagnostic(tick,activeClick?'MOUSE':'NONE');
                previousTickHeading=tick.sourceHeading;
                const progress=progressGroundItemApproach(tick.sourceFixedPosition,'MOVEMENT_TICK');
                if(progress.pickupAccepted)groundItemPickupAcceptedDuringTick=true;
                if(progress.action==='CANCEL')groundItemApproachCancelledDuringTick=true;
              });
              executedSourceTicks+=1;
              if(groundItemPickupAcceptedDuringTick||groundItemApproachCancelledDuringTick){
                playerEntity=stopPlayerMovement(playerEntity,groundItemPickupAcceptedDuringTick?'GROUND_ITEM_PICKED_UP':'GROUND_ITEM_APPROACH_CANCELLED');
                break;
              }
            }
            lastAnyTerrainQueryValid=playerEntity.lastTerrainQueryValid;
            lastMoveTerrainQueryValid=playerEntity.lastTerrainQueryValid;
            lastMoveAttemptTerrainValid=playerEntity.lastMoveAttemptTerrainValid;
            lastMoveResult=playerEntity.lastMoveResult;
            if(lastMoveResult==='MOVE_REJECTED'&&moveResultBefore!=='MOVE_REJECTED')recordQaEvents({moveRejectedEvents:1});
            if(playerEntity.sourceFixedPosition.y!==yBeforeStep&&lastAcceptedTerrainY!==playerEntity.sourceFixedPosition.y)recordQaEvents({fallEvents:1});
            if (movementTelemetry) { movementTelemetry.ticks += executedSourceTicks; movementTelemetry.lastTickAt = performance.now(); movementTelemetry.minY = Math.min(movementTelemetry.minY, playerEntity.sourceFixedPosition.y); movementTelemetry.maxY = Math.max(movementTelemetry.maxY, playerEntity.sourceFixedPosition.y); }
            if (activeClick) { activeClick.ticks += executedSourceTicks; activeClick.finalSourceFixed = {...playerEntity.sourceFixedPosition}; }
            if (movementTelemetry && playerEntity.movementState === 'IDLE') movementTelemetry.arrivalAt = performance.now();
            if (activeClick && playerEntity.movementState === 'IDLE') { const moveWasRejected=playerEntity.lastMoveResult==='MOVE_REJECTED'; const finished = {...activeClick, finalSourceFixed: {...playerEntity.sourceFixedPosition}, arrival: moveWasRejected ? 'MOVE_REJECTED' : 'ARRIVED', finalError: {x: playerEntity.sourceFixedPosition.x - activeClick.sourceFixedDestination.x, y: playerEntity.sourceFixedPosition.y - activeClick.sourceFixedDestination.y, z: playerEntity.sourceFixedPosition.z - activeClick.sourceFixedDestination.z}, result: moveWasRejected ? 'MOVE_REJECTED' : 'ARRIVED'}; clickRecords.push(finished); console.info('[click-move-qa] arrival', JSON.stringify(finished)); activeClick = null; movementTarget=null;releaseMovementOwner('CLICK_MOVE',finished.movementIntentGeneration); }
          }
          movement = {...movement, x: playerEntity.sourceFixedPosition.x, y: playerEntity.sourceFixedPosition.y, z: playerEntity.sourceFixedPosition.z, heading: playerEntity.facing, motion: playerEntity.animationState, terrainValid: playerEntity.terrainValid};
        } else if (keyboardActive && manualHeading !== null) {
          if (movementTelemetry) movementTelemetry.renderFrames++;
          movementTickAccumulator += frameDt * SOURCE_TICK_RATE;
          const sourceTicks = Math.trunc(movementTickAccumulator);
          movementTickAccumulator -= sourceTicks;
          if (sourceTicks > 0) {
            const yBeforeStep=playerEntity.sourceFixedPosition.y;
            const moveResultBefore=playerEntity.lastMoveResult;
            let previousTickHeading=playerEntity.facing;
            playerEntity=updatePlayerEntityDirectionalMovement(playerEntity,manualHeading,sourceTicks,(x:number,z:number,current:{x:number;y:number;z:number})=>{const value=getHeight(x,z,current);if(movementTelemetry)movementTelemetry.terrainSamples++;return value;},(tick:any)=>{frameSourceTick={...tick,headingBeforeTick:previousTickHeading,logicalTick:++facingLogicalTick,lastMovementTickTimestamp:performance.now()};recordMovementTickDiagnostic(tick,'WASD');previousTickHeading=tick.sourceHeading;});
            lastAnyTerrainQueryValid=playerEntity.lastTerrainQueryValid;
            lastMoveTerrainQueryValid=playerEntity.lastTerrainQueryValid;
            lastMoveAttemptTerrainValid=playerEntity.lastMoveAttemptTerrainValid;
            lastMoveResult=playerEntity.lastMoveResult;
            if(lastMoveResult==='MOVE_REJECTED'&&moveResultBefore!=='MOVE_REJECTED'){
              recordQaEvents({moveRejectedEvents:1});
              console.info('[player-input-v1] terrain rejected manual input',JSON.stringify({heading:manualHeading,mode:manualMode,sourceFixedPosition:playerEntity.sourceFixedPosition}));
            }
            if(playerEntity.sourceFixedPosition.y!==yBeforeStep&&lastAcceptedTerrainY!==playerEntity.sourceFixedPosition.y)recordQaEvents({fallEvents:1});
            if(movementTelemetry){movementTelemetry.ticks+=sourceTicks;movementTelemetry.lastTickAt=performance.now();movementTelemetry.minY=Math.min(movementTelemetry.minY,playerEntity.sourceFixedPosition.y);movementTelemetry.maxY=Math.max(movementTelemetry.maxY,playerEntity.sourceFixedPosition.y);}
          }
          movement={...movement,x:playerEntity.sourceFixedPosition.x,y:playerEntity.sourceFixedPosition.y,z:playerEntity.sourceFixedPosition.z,heading:playerEntity.facing,motion:playerEntity.animationState,terrainValid:playerEntity.terrainValid};
        } else {
          const yBeforeStep=movement.y;
          const moveResultBefore=lastMoveResult;
          const movementTargetActive=Boolean(movementTarget);
          movement = {...movement,x:playerEntity.sourceFixedPosition.x,y:playerEntity.sourceFixedPosition.y,z:playerEntity.sourceFixedPosition.z,heading:playerEntity.facing,motion:attackUntil?'ATTACK':playerEntity.animationState,terrainValid:playerEntity.terrainValid};
          const attemptedMove=movementTargetActive||keyboardActive;
          const telemetry=updatePlayerMoveTelemetry({lastMoveTerrainQueryValid,lastMoveAttemptTerrainValid,lastMoveResult},{lastAnyTerrainQueryValid,attemptedMove,movementTargetActive,targetReached:false,targetCancelled:false,terrainValid:movement.terrainValid});
          lastMoveTerrainQueryValid=telemetry.lastMoveTerrainQueryValid;
          lastMoveAttemptTerrainValid=telemetry.lastMoveAttemptTerrainValid;
          lastMoveResult=telemetry.lastMoveResult;
          if(lastMoveResult==='MOVE_REJECTED'&&moveResultBefore!=='MOVE_REJECTED')recordQaEvents({moveRejectedEvents:1});
          if(movement.y!==yBeforeStep&&lastAcceptedTerrainY!==movement.y)recordQaEvents({fallEvents:1});
        }
        if(activeEnemyApproach&&playerEntity.lastMoveResult==='MOVE_REJECTED'){
          const approach=activeEnemyApproach;
          cancelEnemyApproach('MOVE_REJECTED',true,true);
          setPlayerActionFeedback('The direct approach is blocked here.');
          console.info('[player-interaction-v1] approach movement rejected',JSON.stringify({targetEntityId:approach.targetEntityId,destinationSourceFixed:approach.destinationSourceFixed,sourceFixedPosition:{...playerEntity.sourceFixedPosition},lastMoveResult:playerEntity.lastMoveResult}));
        }
        if(movement.targetReached||movement.targetCancelled) movementTarget=null;
        const qaMotionPreview=targetingOnly&&playerAuthorityState==='ALIVE'&&qaInspectionMotionRef.current&&!keys.w&&!keys.s&&!keys.a&&!keys.d&&!movementTarget&&playerEntity.movementState!=='MOVING'?qaInspectionMotionRef.current:null;
        const lifecycleMotion=playerAuthorityState==='DEAD'?(player.motions.DEAD?'DEAD':'STAND'):playerAuthorityState==='RESPAWNING'?'STAND':null;
        if(lifecycleMotion){qaInspectionMotionRef.current=null;if(movement.motion!==lifecycleMotion)movement={...movement,motion:lifecycleMotion};if(motionRef.current!==lifecycleMotion)beginPlayerMotion(lifecycleMotion,now);}
        else if(attackUntil){if(motionRef.current!=='ATTACK')beginPlayerMotion('ATTACK',now);}
        else if(qaMotionPreview){if(motionRef.current!==qaMotionPreview){qaInspectionMotionRef.current=qaMotionPreview;beginPlayerMotion(qaMotionPreview,now);}}
        else if(motionRef.current!==movement.motion){qaInspectionMotionRef.current=null;beginPlayerMotion(movement.motion,now);}
        if(targetingOnly&&now-lastQaDebugUpdateAt>=250){lastQaDebugUpdateAt=now;setDebug({x:movement.x,y:movement.y,z:movement.z,heading:movement.heading,terrainValid:movement.terrainValid,initialized:playerBindingBound});}
        if (playerRoot) {
          const rootBefore = playerRoot.position.toArray();
          const playerLocal = sourcePositionToStageLocal(movement.x, movement.y, movement.z, stageCenter, rootGroundOffsetWorld);
          playerRoot.position.set(playerLocal.x, playerLocal.y, playerLocal.z);
          playerRoot.rotation.y = sourceHeadingToCharacterRenderYaw(movement.heading);
          const sourceChanged = movement.x !== previousMovement.x || movement.y !== previousMovement.y || movement.z !== previousMovement.z;
          if(sourceChanged){
            playerRoot.updateWorldMatrix(true,false);
            const q=playerRoot.getWorldQuaternion(playerWorldQuaternionScratch);
            const forward=facingForwardScratch.set(0,0,-1).applyQuaternion(q);
            const classified=classifyRenderedFacingSample(previousMovement,movement,{x:forward.x,z:forward.z},frameSourceTick);
            const facing=classified.measurement;
            if(mapId===19&&qaDestination&&frameSourceTick){
              const aggregate=measureHorizontalFacingError(previousMovement,movement,{x:forward.x,z:forward.z});
              if(aggregate.valid&&aggregate.angularErrorDegrees!==null&&aggregate.angularErrorDegrees>1&&classified.classification!=='MOVE_REJECTED_TRANSITION_ARTIFACT'){
                facingTelemetry.legacyWarningsReclassified++;
                console.info('[facing-forensics] legacy warning reclassified',JSON.stringify({timestamp:performance.now(),renderFrameTimestamp:now,frame:fighterDiagFrame,logicalTick:frameSourceTick.logicalTick,movementState:playerEntity.movementState,animationState:motionRef.current.toUpperCase(),previousSourceFixed:{x:previousMovement.x,y:previousMovement.y,z:previousMovement.z},sourceFixedPosition:{x:movement.x,y:movement.y,z:movement.z},deltaX:movement.x-previousMovement.x,deltaZ:movement.z-previousMovement.z,horizontalDistance:aggregate.horizontalDistance,destinationSourceFixed:frameSourceTick.destinationSourceFixed,remainingDistance:frameSourceTick.remainingDistance,targetReached:frameSourceTick.clamped,moveResult:playerEntity.lastMoveResult,sourceHeading:movement.heading,headingBeforeFinalTick:frameSourceTick.headingBeforeTick,renderHeading:playerRoot.rotation.y,renderedForward:aggregate.renderedForward,movementVector:aggregate.sourceDirection,angularErrorDegrees:aggregate.angularErrorDegrees,lastMovementTickTimestamp:frameSourceTick.lastMovementTickTimestamp,normalSourceDelta:frameSourceTick.normalSourceDelta,actualClampedDelta:frameSourceTick.actualSourceDelta,classification:frameSourceTick.clamped?'DESTINATION_CLAMP_ARTIFACT':'STALE_HEADING_TELEMETRY'}));
              }
            }
            if(classified.classification==='ARRIVAL_QUANTIZATION_VECTOR')facingTelemetry.arrivalQuantizationSamples++;
            if(classified.classification==='MOVE_REJECTED_TRANSITION_ARTIFACT')facingTelemetry.rejectedTransitionSamples++;
            if(classified.classification==='MEANINGFUL_MOVEMENT_VECTOR'&&facing?.valid&&facing.angularErrorDegrees!==null){facingTelemetry.meaningfulFacingSamples++;facingTelemetry.maxMeaningfulAngularError=Math.max(facingTelemetry.maxMeaningfulAngularError,facing.angularErrorDegrees);}
            if(facing?.valid&&facing.angularErrorDegrees!==null&&facing.sourceDirection&&facing.renderedForward&&facing.horizontalDistance>0&&facing.dot!==null){
              if(!maxFacingErrorEvidence||facing.angularErrorDegrees>maxFacingErrorSinceSample){
                maxFacingErrorSinceSample=facing.angularErrorDegrees;
                maxFacingErrorEvidence={previousSourceFixed:frameSourceTick?.previousSourceFixed??{x:previousMovement.x,y:previousMovement.y,z:previousMovement.z},sourceFixedPosition:frameSourceTick?.sourceFixedPosition??{x:movement.x,y:movement.y,z:movement.z},framePreviousSourceFixed:{x:previousMovement.x,y:previousMovement.y,z:previousMovement.z},frameSourceFixedPosition:{x:movement.x,y:movement.y,z:movement.z},deltaX:(frameSourceTick?.actualSourceDelta?.x??movement.x-previousMovement.x),deltaZ:(frameSourceTick?.actualSourceDelta?.z??movement.z-previousMovement.z),destinationSourceFixed:frameSourceTick?.destinationSourceFixed??playerEntity.destinationSourceFixed,remainingDistance:frameSourceTick?.remainingDistance??null,targetReached:frameSourceTick?.clamped??Boolean(movement.targetReached),normalSourceDelta:frameSourceTick?.normalSourceDelta??null,actualSourceDelta:frameSourceTick?.actualSourceDelta??null,sourceHeading:movement.heading,renderHeading:playerRoot.rotation.y,sourceDirection:facing.sourceDirection,renderedForward:facing.renderedForward,horizontalDistance:facing.horizontalDistance,dot:facing.dot,angularErrorDegrees:facing.angularErrorDegrees,movementState:playerEntity.movementState,animationState:motionRef.current.toUpperCase(),moveResult:playerEntity.lastMoveResult,classification:classified.classification,logicalTick:frameSourceTick?.logicalTick??null,lastMovementTickTimestamp:frameSourceTick?.lastMovementTickTimestamp??null,renderFrameTimestamp:now,frame:fighterDiagFrame};
              }
              movedSinceSample=true;
            }
          }
          const movementActive=playerEntity.movementState==='MOVING'||Boolean(movementTarget)||keyboardActive;
          if(movementActive&&motionRef.current.toUpperCase()!==String(movement.motion).toUpperCase())animationMismatchFrames+=1;else animationMismatchFrames=0;
          if (movementTelemetry && sourceChanged && movementTelemetry.renderedDirectionSamples.length < 256) {
            playerRoot.updateWorldMatrix(true, false);
            const q = playerRoot.getWorldQuaternion(playerWorldQuaternionScratch);
            const visualForward = facingForwardScratch.set(0,0,-1).applyQuaternion(q);
            const visualFacing = measureHorizontalFacingError(previousMovement,movement,{x:visualForward.x,z:visualForward.z});
            if(visualFacing.valid)movementTelemetry.renderedDirectionSamples.push({sourceDelta:{x:movement.x-previousMovement.x,z:movement.z-previousMovement.z},sourceTravel:visualFacing.sourceDirection,rootRotationY:playerRoot.rotation.y,visualForwardAxis:CHARACTER_MODEL_VISUAL_FORWARD_AXIS,worldVisualForward:{x:visualForward.x,z:visualForward.z},angularErrorDegrees:visualFacing.angularErrorDegrees});
          }
          if (movementTelemetry && movementTelemetry.arrivalAt !== null && !movementTelemetry.arrivalLogged) {
            movementTelemetry.arrivalLogged = true;
            const errors = movementTelemetry.renderedDirectionSamples.map((sample:any) => sample.angularErrorDegrees as number);
            const stats = (values:number[]) => values.length ? {min:Math.min(...values),max:Math.max(...values),mean:values.reduce((sum,value)=>sum+value,0)/values.length}:null;
            movementTelemetry.renderedFacingErrorDegrees={visualForwardAxis:CHARACTER_MODEL_VISUAL_FORWARD_AXIS,visualForward:stats(errors)};
            console.info('[movement-qa] arrival', JSON.stringify({...movementTelemetry, qaRecordCompletedAt: performance.now(), fixedStepMs: 1000 / 70, deltaClampMs: 100, commandToArrivalMs: movementTelemetry.arrivalAt - movementTelemetry.commandIssuedAt, firstTickToArrivalMs: movementTelemetry.arrivalAt - (movementTelemetry.firstTickAt ?? movementTelemetry.arrivalAt), expectedFirstTickToArrivalMs: Math.max(0, movementTelemetry.ticks - 1) * (1000 / 70), accumulatorRemainder: movementTickAccumulator, end: playerEntity.sourceFixedPosition, finalError: {x: playerEntity.sourceFixedPosition.x - movementTelemetry.destination.x, y: playerEntity.sourceFixedPosition.y - movementTelemetry.destination.y, z: playerEntity.sourceFixedPosition.z - movementTelemetry.destination.z}, result: playerEntity.lastMoveResult}));
          }
          if (sourceChanged && syncLogFramesRemaining === 0) syncLogFramesRemaining = 12;
          if (sourceChanged && terrainQueryLogFramesRemaining === 0) terrainQueryLogFramesRemaining = 12;
          if (syncLogFramesRemaining > 0) {
            console.info('[fighter] source/root sync', JSON.stringify({sourceSpace: 'source-fixed', sourceBefore: {x: previousMovement.x, y: previousMovement.y, z: previousMovement.z}, sourceAfter: {x: movement.x, y: movement.y, z: movement.z}, terrainQuery: lastTerrainQuery, world: {x: movement.x * sourceToWorld, y: movement.y * sourceToWorld, z: movement.z * sourceToWorld}, recentered: playerLocal, rootBefore, rootAfter: playerRoot.position.toArray(), worldPosition: playerRoot.getWorldPosition(new THREE.Vector3()).toArray()}));
            syncLogFramesRemaining--;
          }
          if (terrainQueryLogFramesRemaining > 0) terrainQueryLogFramesRemaining--;
        }
        if (motionRef.current==='ATTACK' && now>=attackUntil) {
          if(!attackStuckLogged&&now>attackUntil+1000){combatQaTelemetryRef.current.stuckAttackEvents+=1;attackStuckLogged=true;}
          attackUntil=0;
          const rootEnd=playerRoot?.position.toArray()??null;
          const rootDrift=activeAttackTelemetry?.rootStart&&rootEnd?Math.hypot(rootEnd[0]-activeAttackTelemetry.rootStart[0],rootEnd[1]-activeAttackTelemetry.rootStart[1],rootEnd[2]-activeAttackTelemetry.rootStart[2]):null;
          const targetRecord:any=activeAttackTelemetry?.targetEntityId?monsterById.get(activeAttackTelemetry.targetEntityId):null;
          const monsterRootEnd=targetRecord?.root?.position.toArray()??null;
          const monsterRootStart=activeAttackTelemetry?.monsterRootStart??null;
          const monsterRootDrift=monsterRootStart&&monsterRootEnd?Math.hypot(monsterRootEnd[0]-monsterRootStart[0],monsterRootEnd[1]-monsterRootStart[1],monsterRootEnd[2]-monsterRootStart[2]):null;
          const sourceMoved=activeAttackTelemetry?.startSourceFixed&&(activeAttackTelemetry.startSourceFixed.x!==movement.x||activeAttackTelemetry.startSourceFixed.y!==movement.y||activeAttackTelemetry.startSourceFixed.z!==movement.z);
          if(activeAttackTelemetry){activeAttackTelemetry.endSourceFixed={x:movement.x,y:movement.y,z:movement.z};activeAttackTelemetry.rootEnd=rootEnd;activeAttackTelemetry.rootDrift=rootDrift;activeAttackTelemetry.sourceMovedDuringAttack=Boolean(sourceMoved);activeAttackTelemetry.monsterRootEnd=monsterRootEnd;activeAttackTelemetry.monsterRootDrift=monsterRootDrift;activeAttackTelemetry.equipmentDrift={...lastEquipmentDrift};activeAttackTelemetry.endedAt=now;activeAttackTelemetry.result='ANIMATION_COMPLETE_DAMAGE_ALREADY_RESOLVED_AT_COMMAND_ACCEPTANCE';}
          if(rootDrift!==null&&rootDrift>0.01&&!sourceMoved)combatQaTelemetryRef.current.playerRootDriftEvents+=1;
          if(monsterRootDrift!==null&&monsterRootDrift>0.01)combatQaTelemetryRef.current.monsterRootDriftEvents+=1;
          if(Math.max(lastEquipmentDrift.translation,lastEquipmentDrift.rotationDegrees,lastEquipmentDrift.scale,lastEquipmentDrift.matrixResidual)>0.01)combatQaTelemetryRef.current.equipmentDriftEvents+=1;
          playerEntity={...playerEntity,combatState:'IDLE',animationState:playerEntity.movementState==='MOVING'?playerEntity.animationState:'STAND'};
          attackStartedAt=0; attackMotionEventFrame=null; attackEventLogged=false;
          const recoveryMotion=playerEntity.movementState==='MOVING'?playerEntity.animationState:'STAND';
          beginPlayerMotion(recoveryMotion,now); movement={...movement,motion:recoveryMotion};
          const continuedTargetId=repeatAttackTargetId;
          if(continuedTargetId){
            const continuedRecord:any=monsterById.get(continuedTargetId);
            const continuedAuthority=authorityStore?.getMonsterForEntity(continuedTargetId);
            const currentMap=authorityStore?.getSnapshot?.().map;
            const stillValid=Boolean(selectedTargetRef.current?.id===continuedTargetId&&continuedRecord&&!continuedRecord.deathVisualRemoved&&continuedRecord.root?.parent===scene&&
              continuedAuthority?.state==='ALIVE'&&continuedAuthority.mapId===mapId&&continuedAuthority.mapInstanceId===currentMap?.mapInstanceId);
            const inRange=stillValid&&sourceNormalMeleeRange({x:movement.x,y:movement.y,z:movement.z},continuedRecord.entity.sourceFixedPosition).inRange;
            if(stillValid&&inRange&&authorityStore?.getSnapshot?.().character?.state==='ALIVE')runPlayerGameplayCommand('startBasicAttack');
            else{
              repeatAttackTargetId=null;
              if(!stillValid)clearMonsterRef.current();
              else if(!targetingOnly)setPlayerActionFeedback('Fora de alcance.');
            }
          }
          const endDetails={status:'ATTACK_ANIMATION_COMPLETE',targetEntityId:activeAttackTelemetry?.targetEntityId,rootDrift,sourceMovedDuringAttack:Boolean(sourceMoved),monsterRootDrift,equipmentDrift:{...lastEquipmentDrift},sourceRootUnchanged:!sourceMoved&&rootDrift!==null&&rootDrift<0.01,damage:'CANONICAL_AUTHORITY_RESOLVED_AT_COMMAND_ACCEPTANCE',hpBefore:activeAttackTelemetry?.hpBefore,hpAfter:activeAttackTelemetry?.hpAfter};
          setCombatQa(endDetails); console.info('[combat-runtime-v1] complete',JSON.stringify({...endDetails,telemetry:activeAttackTelemetry}));
        }
        const selected = player.motions[motionRef.current] || player.stand;
        const span = Math.max(1, selected.endFrame - selected.startFrame);
        const activeSnapshot=authorityStore?.getPlayerCombatSnapshot();
        const activeAttackFps=sourceAttackFrameRate({attackSpeedFixed:activeSnapshot?.attackSpeedWithTwoHandBonus??SOURCE_FIXED_ONE,frameUnit:selected.frameUnit});
        const attackElapsedFrames=motionRef.current==='ATTACK'&&attackStartedAt ? Math.max(0,(now-attackStartedAt)/1000*activeAttackFps) : null;
        const frame = attackElapsedFrames === null
          ? sourceCharacterAnimationFrame({motion:motionRef.current,startFrame:selected.startFrame,endFrame:selected.endFrame,startedAtMs:playerMotionStartedAt,nowMs:now,frameUnit:selected.frameUnit,moveSpeed:sourceCharacterAnimationMoveSpeed(motionRef.current)})
          : (selected.startFrame + Math.min(span,attackElapsedFrames)) * selected.frameUnit;
        let v2FrameApplied=false;
        if(!v2Requested&&v2Enabled&&playerRuntimes.length===2){v2Enabled=false;v2VisualRuntime?.setVisible(false);v1VisualRuntime?.setVisible(true);publishPlayerRuntimeMode('V1');}
        if(v2Requested&&v2Ready&&v2VisualRuntime&&v2Skeleton&&v2Pool){
          const mapping=resolvePlayerRuntimeV2Clip(motionRef.current,frame,v2Skeleton.metadata.clips);
          const equipment=resolvePlayerRuntimeV2Equipment({armor:activeArmorCode,armorReady:Boolean(v2Armor),attachments:[...qaAttachmentRoots].map(([hand,value])=>({hand,code:value.code})),weaponReady:Boolean(v2Weapon)});
          if(mapping.status==='V2'&&equipment.status==='V2'){
            v2VisualRuntime.setPosition(playerRoot!.position);
            v2VisualRuntime.setHeading(playerRoot!.rotation.y);
            v2VisualRuntime.setMotion(motionRef.current);
            v2VisualRuntime.setSourceTick(frame);
            v2VisualRuntime.setEquipment(activeArmorCode);
            v2VisualRuntime.setHead(true);
            v2VisualRuntime.setVisible(true);
            const fallbackReason=v2VisualRuntime.update();
            if(!fallbackReason){
              v2FrameApplied=true;v2Enabled=true;
              if(playerRuntimeModeRef.current!=='V2')publishPlayerRuntimeMode('V2');
              v1VisualRuntime?.setVisible(false);
              qaAttachmentRoots.forEach(value=>{value.root.visible=false;});
              if(v2WeaponMount){
                const equippedWeapon=[...qaAttachmentRoots].some(([hand,value])=>hand==='RHAND'&&value.code==='WA108');
                v2WeaponMount.visible=equippedWeapon;
                if(equippedWeapon&&v2Attachments){v2WeaponMount.matrix.fromArray(v2Attachments.attachment('weapon-right').matrix4);v2WeaponMount.matrixWorldNeedsUpdate=true;}
              }
              if(now-v2LastDebugAt>=1500){console.info('[player-visual-runtime] frame',JSON.stringify({gameplayState:authorityStore?.getSnapshot?.().character?.state??'ALIVE',sourceMotion:motionRef.current,sourceTick:frame,v2Clip:mapping.clipId,v2LocalTick:mapping.localTick,equipment:activeArmorCode,boneBase:v2Allocation?.base,bonePool:{capacity:v2Pool.capacity,used:v2Pool.usedBoneSlots,free:v2Pool.capacity-v2Pool.usedBoneSlots}}));v2LastDebugAt=now;}
            }
          }else{
            const reason=mapping.status!=='V2'?mapping.reason:equipment.reason;
            const key=`${motionRef.current}:${reason}`;
            if(v2LastFallback!==key){console.warn('[player-visual-runtime] V1 motion/equipment fallback',JSON.stringify({gameplayState:authorityStore?.getSnapshot?.().character?.state??'ALIVE',requestedMotion:motionRef.current,sourceTick:frame,missingClip:mapping.clipId,reason,fallback:'V1'}));v2LastFallback=key;}
            if(playerRuntimes.length===2){v2Enabled=false;if(playerRuntimeModeRef.current!=='V1')publishPlayerRuntimeMode('V1');v2VisualRuntime.setVisible(false);v1VisualRuntime?.setVisible(true);qaAttachmentRoots.forEach(value=>{value.root.visible=true;});if(v2WeaponMount)v2WeaponMount.visible=false;}
            else{v2Enabled=true;v2VisualRuntime.setVisible(true);v1VisualRuntime?.setVisible(false);if(mapping.status==='V2'){v2VisualRuntime.setMotion(motionRef.current);v2VisualRuntime.setSourceTick(frame);v2VisualRuntime.setEquipment('NONE');v2VisualRuntime.setHead(true);v2VisualRuntime.update();}if(playerRuntimeModeRef.current!=='V2')publishPlayerRuntimeMode('V2');}
          }
        }else{
          v1VisualRuntime?.setPosition(playerRoot!.position);v1VisualRuntime?.setHeading(playerRoot!.rotation.y);
          v1VisualRuntime?.setMotion(motionRef.current);v1VisualRuntime?.setSourceTick(frame);v1VisualRuntime?.setVisible(true);
        }
        runtimePoseDiagnostics.sampledMotion=motionRef.current;
        runtimePoseDiagnostics.sampledSourceTime=frame;
        if (attackElapsedFrames !== null && !attackEventLogged && attackMotionEventFrame !== null && attackElapsedFrames*selected.frameUnit>=attackMotionEventFrame) {
          attackEventLogged=true;
          combatQaTelemetryRef.current.hitFrames+=1;
          const eventAt=now;
          if(activeAttackTelemetry){activeAttackTelemetry.presentationEventAt=eventAt;activeAttackTelemetry.presentationEventFrame=attackMotionEventFrame;activeAttackTelemetry.presentationEventResult='SOURCE_MOTION_EVENT_PRESENTATION_ONLY_NOT_DAMAGE_SEND';}
          const eventDetails={status:'SOURCE_MOTION_PRESENTATION_EVENT',targetEntityId:activeAttackTelemetry?.targetEntityId,eventFrame:attackMotionEventFrame,elapsedPresentationFrames:attackElapsedFrames,accuracySendDecision:activeAttackTelemetry?.clientSendDecision,damageResolutionTiming:'LOCAL_AUTHORITY_AT_COMMAND_ACCEPTANCE',networkSendPerformed:false,damage:'CANONICAL_AUTHORITY_ALREADY_RESOLVED',hpBefore:activeAttackTelemetry?.hpBefore,hpAfter:activeAttackTelemetry?.hpAfter};
          setCombatQa(eventDetails); console.info('[combat-runtime-v1] motion event',JSON.stringify(eventDetails));
        }
        let bodyWorlds:Map<string,any>|null = null;
        let requestedPoseApplied=true,poseGeometryUpdated=false,poseBoneCount=0;
        const sampleRunPose=process.env.NODE_ENV==='development'&&motionRef.current==='RUN'&&
          (runtimePoseDiagnostics.lastRunPoseSampleAt===null||now-runtimePoseDiagnostics.lastRunPoseSampleAt>=250);
        if(sampleRunPose)runtimePoseDiagnostics.positionAttributeUpdates=0;
        if(!v2FrameApplied) for (const runtime of playerRuntimes) {
          const dynamic = playerMotionRuntimes.current[runtime.part];
          const requestedMotion=dynamic?.runtime?.motions?.[motionRef.current];
          const appliedMotion=requestedMotion?.bones?.length?motionRef.current:'STAND';
          if(dynamic){
            runtime.bones=dynamic.runtime.motions[appliedMotion]?.bones??dynamic.runtime.motions.STAND.bones;
            if(appliedMotion!==motionRef.current)requestedPoseApplied=false;
          }else requestedPoseApplied=false;
          poseBoneCount=Math.max(poseBoneCount,runtime.bones?.length??0);
          let worlds=playerWorldsScratch.get(runtime.part);
          if(!worlds){worlds=new Map<string,any>();playerWorldsScratch.set(runtime.part,worlds);}
          worlds.clear();
          for(const entry of evaluateSmbAtFrame(runtime.bones, frame) as any[])worlds.set(entry.name,entry.worldMatrix);
          if(runtime.part==='body'&&sampleRunPose){
            const names=['Bip01','Bip01 Pelvis','Bip01 L Thigh','Bip01 R Thigh','Bip01 L Foot','Bip01 R Foot','Bip01 L UpperArm','Bip01 R UpperArm'];
            const nextBones=names.flatMap(name=>{const matrix=worlds.get(name);return matrix?[{name,matrix:Array.from(matrix as ArrayLike<number>)}]:[];});
            let boneDelta=0;
            for(const current of nextBones){const previous=runtimePoseDiagnostics.runBoneMatrixSamples.find((row:any)=>row.name===current.name);
              if(previous)for(let i=0;i<Math.min(previous.matrix.length,current.matrix.length);i++)boneDelta=Math.max(boneDelta,Math.abs(current.matrix[i]-previous.matrix[i]));}
            const nextVertices:any[]=[],seenBones=new Set<string>();
            for(const object of runtime.objects){
              const sourceIndices=object.expandedSourceIndices??[];
              for(let i=0;i<Math.min(sourceIndices.length,512)&&seenBones.size<6;i++){
                const sourceIndex=sourceIndices[i],boneName=object.physiqueReferences[sourceIndex];
                if(!/Bip01 (?:L|R) (?:Thigh|Foot|UpperArm)/.test(boneName??'')||seenBones.has(boneName))continue;
                const matrix=worlds.get(boneName),vertex=object.vertices[sourceIndex];if(!matrix||!vertex)continue;
                seenBones.add(boneName);nextVertices.push({bone:boneName,sourceIndex,point:worldFormPhysiqueWeb(vertex,matrix)});
              }
              if(seenBones.size>=6)break;
            }
            let vertexDelta=0;
            for(const current of nextVertices){const previous=runtimePoseDiagnostics.runVertexSamples.find((row:any)=>row.bone===current.bone&&row.sourceIndex===current.sourceIndex);
              if(previous)vertexDelta=Math.max(vertexDelta,Math.hypot(current.point[0]-previous.point[0],current.point[1]-previous.point[1],current.point[2]-previous.point[2]));}
            runtimePoseDiagnostics.runBoneMatrixDelta=boneDelta;
            runtimePoseDiagnostics.runBoneMatrixSamples=nextBones;
            runtimePoseDiagnostics.runVertexDelta=vertexDelta;
            runtimePoseDiagnostics.runVertexSamples=nextVertices;
            runtimePoseDiagnostics.lastRunPoseSampleAt=now;
          }
          if(runtime.part==='body')bodyWorlds=worlds;
          for (const object of runtime.objects) {
            const meshBinding = runtime.meshes.get(object.index); if (!meshBinding) continue;
            const segments = Array.isArray(meshBinding) ? meshBinding : [{mesh:meshBinding,expandedSourceIndices:object.expandedSourceIndices}];
            for(const segment of segments){
              const {mesh,expandedSourceIndices}=segment;
              const position = mesh.geometry.getAttribute('position') as THREE.BufferAttribute;
              const normal = mesh.geometry.getAttribute('normal') as THREE.BufferAttribute;
              expandedSourceIndices.forEach((sourceIndex: number, expandedIndex: number) => {
                const vertex = object.vertices[sourceIndex], matrix = worlds.get(object.physiqueReferences[sourceIndex]); if (!matrix) return;
                const point = worldFormPhysiqueWeb(vertex, matrix) as number[];
                const n = worldFormPhysiqueNormal({x: vertex.nx, y: vertex.ny, z: vertex.nz}, matrix) as number[];
                const length = Math.hypot(...n) || 1;
                position.setXYZ(expandedIndex, point[0], point[1], point[2]); normal.setXYZ(expandedIndex, n[0] / length, n[1] / length, n[2] / length);
              });
              position.needsUpdate = true; normal.needsUpdate = true; poseGeometryUpdated=true;
              if(motionRef.current==='RUN')runtimePoseDiagnostics.positionAttributeUpdates+=1;
            }
          }
        }
        if(poseGeometryUpdated){
          runtimePoseDiagnostics.poseAppliedMotion=requestedPoseApplied?motionRef.current:'FALLBACK_STAND';
          runtimePoseDiagnostics.bonePoseVersion+=1;
          runtimePoseDiagnostics.runtimeBoneCount=poseBoneCount;
          runtimePoseDiagnostics.applicationCount+=1;
          runtimePoseDiagnostics.lastAppliedAt=now;
        }
        if(playerRoot&&bodyWorlds?.size){
          playerRoot.updateWorldMatrix(true,false);
          let maximumTranslation=0,maximumRotationDegrees=0,maximumScale=0,maximumMatrixResidual=0,attachmentCount=0;
          for(const [hand,attachment] of qaAttachmentRoots){
            const source=bodyWorlds.get(attachment.sourceObject);
            if(!source)continue;
            const local=sourceHandMatrixToWeb(source);
            attachment.root.matrix.copy(local); attachment.root.matrixWorldNeedsUpdate=true;
            attachment.root.updateWorldMatrix(true,false);
            const drift=measureRelativeAttachmentDrift({parentWorld:playerRoot.matrixWorld,attachmentWorld:attachment.root.matrixWorld,expectedLocal:local});
            maximumTranslation=Math.max(maximumTranslation,drift.translation);
            maximumRotationDegrees=Math.max(maximumRotationDegrees,drift.rotationDegrees);
            maximumScale=Math.max(maximumScale,drift.scale);
            maximumMatrixResidual=Math.max(maximumMatrixResidual,drift.matrixResidual);
            attachmentCount+=1;
          }
          lastEquipmentDrift={translation:maximumTranslation,rotationDegrees:maximumRotationDegrees,scale:maximumScale,matrixResidual:maximumMatrixResidual,attachments:attachmentCount};
          maxEquipmentDrift.translation=Math.max(maxEquipmentDrift.translation,maximumTranslation);
          maxEquipmentDrift.rotationDegrees=Math.max(maxEquipmentDrift.rotationDegrees,maximumRotationDegrees);
          maxEquipmentDrift.scale=Math.max(maxEquipmentDrift.scale,maximumScale);
          maxEquipmentDrift.matrixResidual=Math.max(maxEquipmentDrift.matrixResidual,maximumMatrixResidual);
        }
        if (playerRuntimes.length === 2 && fighterDiagFrame++ % 60 === 0) fighterDiagnostics(`animated-${motionRef.current}`);
        // Start the stationary audit only after both Fighter parts are attached.
        // The body and head GLBs load concurrently; sampling with just the head
        // would produce a false Box3 minY (the head is ~37 world units above
        // the grounded body) and make the diagnostics look like a placement
        // regression even though the completed model is correctly lifted.
        if (playerRuntimes.length === 2 && !keys.w && !keys.s && !keys.a && !keys.d && !movementTarget && !attackUntil && playerRoot && stationarySamples.length < 120) {
          const rootWorld = new THREE.Vector3(); playerRoot.getWorldPosition(rootWorld);
          const modelWorld = new THREE.Box3().setFromObject(playerRoot);
          const terrainWorldY = (getHeight(movement.x, movement.z) ?? movement.y) * sourceToWorld - stageCenter.y;
          stationarySamples.push({frame: stationarySamples.length + 1, rootPosition: rootWorld.toArray(), rootScale: playerRoot.scale.toArray(), terrainY: terrainWorldY, rootYMinusTerrain: rootWorld.y - terrainWorldY, worldBoxMinY: modelWorld.min.y, worldBoxMaxY: modelWorld.max.y, meshMinYMinusTerrain: modelWorld.min.y - terrainWorldY, meshMinYRelativeRoot: modelWorld.min.y - rootWorld.y, animation: motionRef.current});
          if (stationarySamples.length === 120) {
            setSpatialDiagnostics((previous: any) => ({...(previous ?? {}), stationaryFrames: 120, stationary: stationarySamples, stationaryRootYRange: [Math.min(...stationarySamples.map(sample => sample.rootPosition[1])), Math.max(...stationarySamples.map(sample => sample.rootPosition[1]))], stationaryMeshMinYRange: [Math.min(...stationarySamples.map(sample => sample.worldBoxMinY)), Math.max(...stationarySamples.map(sample => sample.worldBoxMinY))]}));
            console.info('[spatial] stationary 120-frame audit', {samples: stationarySamples, rootYRange: [Math.min(...stationarySamples.map(sample => sample.rootPosition[1])), Math.max(...stationarySamples.map(sample => sample.rootPosition[1]))]});
          }
        }
      }
      {
        monsterMainAccumulator.value += frameDt * MONSTER_SOURCE_MAIN.characterMainHz;
        const monsterMainTicks=Math.trunc(monsterMainAccumulator.value);
        monsterMainAccumulator.value-=monsterMainTicks;
        if (monsterMainTicks>0) for (const record of monsterRuntimeRecords as any[]) {
          for (let tick=0;tick<monsterMainTicks;tick+=1) {
            if(record.deathVisualRemoved)break;
            const authority=authorityStore?.getMonsterForEntity(record.entity.id);
            if(!authority){
              if(record.aiDiagnostics)record.aiDiagnostics.monsterAiRegistered=false;
              if(record.authorityInstanceId&&record.deathAnimationEventId)disposeMonsterVisual(record);
              break;
            }
            const previousAuthorityInstanceId=record.authorityInstanceId;
            record.authorityInstanceId=authority.authorityInstanceId;
            const currentMap=authorityStore?.getSnapshot?.().map;
            if(record.aiDiagnostics){
              record.aiDiagnostics.monsterAiRegistered=authority.entityId===record.entity.id&&authority.authorityInstanceId===record.authorityInstanceId&&
                (!previousAuthorityInstanceId||previousAuthorityInstanceId===authority.authorityInstanceId)&&
                authority.mapId===record.entity.mapId&&authority.mapInstanceId===record.entity.mapInstanceId&&authority.mapInstanceId===currentMap?.mapInstanceId&&currentMap?.mapId===mapId;
              record.aiDiagnostics.playerReferencePresent=Boolean(authorityStore?.getSnapshot?.().character&&playerEntity?.id);
            }
            const dying=authority.state==='DYING'||authority.state==='DEAD';
            if(dying){
              cancelMonsterAttackCycle(record,authority);
              record.aggroState=authority.state;
              record.returningToSpawn=false;
              if(record.deathAnimationEventId!==authority.deathEventId){
                record.deathRootStart={authorityInstanceId:authority.authorityInstanceId,mapInstanceId:authority.mapInstanceId,deathEventId:authority.deathEventId,player:{position:playerRoot?.position.toArray()??[0,0,0],rotationY:playerRoot?.rotation.y??0,scale:playerRoot?.scale.toArray()??[1,1,1]},monster:{position:record.root?.position.toArray()??[0,0,0],rotationY:record.root?.rotation.y??0,scale:record.root?.scale.toArray()??[1,1,1]}};
                record.deathAnimationEventId=authority.deathEventId;
                deathQaTelemetryRef.current.lastTransition={eventId:authority.deathEventId,authorityInstanceId:authority.authorityInstanceId,mapInstanceId:authority.mapInstanceId,rawHp:authority.currentHp,state:authority.state};
              }
              record.entity={...record.entity,lifecycleState:authority.state,combatState:authority.state,movementState:'IDLE',destinationSourceFixed:null,movementMode:null,animationState:'DEAD'};
              record.telemetry=null;
            }else{
              record.entity={...record.entity,lifecycleState:'ALIVE',combatState:'ALIVE'};
            }
            if(!dying&&!targetingOnly&&record.entity.spawnClassification==='PRISONIDLE_GAMEPLAY_ENCOUNTERS'){
              const playerState=authorityStore?.getSnapshot?.().character?.state??'MISSING';
              const playerPosition={x:Math.trunc(movement.x),y:Math.trunc(movement.y),z:Math.trunc(movement.z)};
              const attackClip=findMonsterMotion(record.motionCatalog,'ATTACK');
              const aiResult=tickPrisonIdleStarterMonsterAiV1({record,authority,authorityStore,playerState,playerPosition,
                spawnPosition:record.spawnSourceFixed,expectedMapId:mapId,expectedMapInstanceId:currentMap?.mapInstanceId,nowMs:now,
                attackAnimationDurationMs:sourceMonsterMotionDurationMs(attackClip),
                onCancelCycle:(r:any=record,a:any=authority,reason?:string)=>cancelMonsterAttackCycle(r,a,reason)});
              const attack=aiResult.attackResolution;
              if(attack)traceRuntimeEvent('MONSTER_ATTACK_IMPACT',{entityId:record.entity.id,attackCycleId:record.attackCycleId??null,
                status:attack.status,hit:attack.hit===true,damage:attack.damage??null,playerHpBefore:attack.oldHp??null,
                playerHpAfter:attack.newHp??authorityStore?.getSnapshot?.().character?.currentHp??null,
                playerHp:authorityStore?.getSnapshot?.().character?.currentHp??null});
              if(attack&&['PLAYER_DAMAGED','PLAYER_DIED','MONSTER_ATTACK_MISSED'].includes(attack.status)){
                if(!targetingOnly)showFloatingCombatText({id:attack.attackEventId??record.aiDiagnostics.attackCycleId,entityId:playerEntity.id,
                  text:attack.hit?`-${attack.damage}`:'MISS',kind:attack.hit?'PLAYER_DAMAGE':'MISS',startedAt:now,durationMs:950});
                onPlayerCombatFeedback?.(attack);
                if(attack.status==='PLAYER_DIED'){
                  record.attackCycleId=null;record.attackCycleStartedAt=0;record.attackResolved=false;record.aggroState='IDLE';
                  record.entity={...record.entity,movementState:'IDLE',destinationSourceFixed:null,movementMode:null,animationState:'STAND'};
                  for(const otherRecord of monsterRuntimeRecords as any[]){
                    if(otherRecord===record)continue;
                    const otherAuthority=authorityStore?.getMonsterForEntity(otherRecord.entity.id);
                    cancelMonsterAttackCycle(otherRecord,otherAuthority);
                    if(otherRecord.entity.spawnClassification==='PRISONIDLE_GAMEPLAY_ENCOUNTERS'){
                      otherRecord.aggroState='IDLE';otherRecord.returningToSpawn=false;otherRecord.chaseDestination=null;
                      otherRecord.entity={...otherRecord.entity,movementState:'IDLE',destinationSourceFixed:null,movementMode:null,animationState:'STAND'};
                    }
                  }
                  clearMonsterRef.current();
                  keys.w=keys.s=keys.a=keys.d=keys.shift=false;actionKeys.up=actionKeys.down=actionKeys.left=actionKeys.right=false;
                  movementTarget=null;activeEnemyApproach=null;activeGroundItemApproach=null;attackUntil=0;
                  playerLifecycleState='DEAD';
                  playerEntity=stopPlayerMovement(playerEntity,'PLAYER_DEATH');
                  const deathMotion=player.motions.DEAD?'DEAD':'STAND';
                  movement={...movement,motion:deathMotion};beginPlayerMotion(deathMotion,now);
                }
              }
            }
            if (!dying&&record.entity.movementState==='MOVING' && sourceTerrain && record.patternSize) {
              record.entity=updateMonsterMovement(record.entity,1,{patternSize:record.patternSize,checkNextMove:(current:any,x:number,z:number,pattern:any)=>sourceTerrain?.checkNextMove(current,x,z,pattern)??null});
              if (record.telemetry) {
                record.telemetry.ticks+=1;
                record.telemetry.minY=Math.min(record.telemetry.minY,record.entity.sourceFixedPosition.y);
                record.telemetry.maxY=Math.max(record.telemetry.maxY,record.entity.sourceFixedPosition.y);
                record.telemetry.facing=record.entity.facing;
                record.telemetry.endSourceFixed={...record.entity.sourceFixedPosition};
              }
            }
            if(record.aiDiagnostics){record.aiDiagnostics.monsterState=record.aggroState;}
            const animationState=record.entity.animationState;
            const clip=dying?findMonsterDeathMotion(record.motionCatalog):findMonsterMotion(record.motionCatalog,animationState);
            if (animationState!==record.currentAnimation) {
              record.currentAnimation=animationState;
              record.animationFrame=clip?.absoluteStart??record.animationFrame;
              if(dying&&clip&&record.deathAnimationStartedEventId!==authority.deathEventId){
                const started=authorityStore?.startMonsterDeathAnimation(authority.authorityInstanceId,authority.mapInstanceId,authority.deathEventId);
                if(started?.status==='MONSTER_DEATH_ANIMATION_STARTED'){
                  record.deathAnimationStartedEventId=authority.deathEventId;
                  deathQaTelemetryRef.current.deathAnimationStarts+=1;
                  deathQaTelemetryRef.current.lastAnimationStart={eventId:authority.deathEventId,motion:'Dead',motionState:'CHRMOTION_STATE_DEAD',startFrame:clip.startFrame,endFrame:clip.endFrame,absoluteStartFrame:clip.absoluteStart,absoluteEndFrame:clip.absoluteEnd,loop:false,startTime:performance.now()};
                }
              }
            } else if(animationState==='ATTACK'&&record.aggroState==='ATTACK'&&clip){
              // Visual playback cannot gate the authority hit or recovery.
              record.animationFrame=Math.min(clip.absoluteEnd,record.animationFrame+MONSTER_SOURCE_MAIN.frameStep);
            }else if(clip){
              record.animationFrame=dying?advanceMonsterDeathFrame(record.animationFrame,clip,1):advanceMonsterMotionFrame(record.animationFrame,clip,1);
            }
            if(dying&&authority.state==='DYING'&&record.deathCaptureFrameTarget!==null){
              if(record.deathCapturePaused){record.animationFrame=record.deathCaptureFrameTarget;}
              else if(record.animationFrame>=record.deathCaptureFrameTarget){record.animationFrame=record.deathCaptureFrameTarget;record.deathCapturePaused=true;}
            }
            if(dying&&authority.state==='DYING'&&clip&&record.animationFrame>=clip.absoluteEnd&&record.deathAnimationCompleteEventId!==authority.deathEventId){
              const completed=authorityStore?.completeMonsterDeath(authority.authorityInstanceId,authority.mapInstanceId,authority.deathEventId);
              if(completed?.status==='MONSTER_DEAD'){
                record.deathAnimationCompleteEventId=authority.deathEventId;
                deathQaTelemetryRef.current.deathAnimationCompletes+=1;
                deathQaTelemetryRef.current.lastAnimationComplete={eventId:authority.deathEventId,authorityInstanceId:authority.authorityInstanceId,mapInstanceId:authority.mapInstanceId,finalFrame:record.animationFrame,completionTime:performance.now()};
              }
            }
            if(dying){
              const lifetime=authorityStore?.advanceMonsterDeathLifecycle(authority.authorityInstanceId,authority.mapInstanceId,1);
              if(lifetime?.status==='MONSTER_REMOVED'){
                const cleaned=disposeMonsterVisual(record);
                if(cleaned){
                  if(selectedTargetRef.current?.id===record.entity.id)clearMonsterRef.current();
                  deathQaTelemetryRef.current.corpseRemovals+=1;
                  deathQaTelemetryRef.current.lastRemoval={authorityInstanceId:authority.authorityInstanceId,mapInstanceId:authority.mapInstanceId,sourceFrameCounter:lifetime.deathFrameCounter,at:performance.now()};
                  scheduleStarterRespawn(record,authority.mapInstanceId);
                }
                break;
              }
              if(lifetime?.status==='MONSTER_DEATH_LIFECYCLE_ADVANCED')updateMonsterCorpseDarkening(record,lifetime.deathFrameCounter,deathQaTelemetryRef.current);
              else deathQaTelemetryRef.current.invalidLifecycleEvents+=1;
            }
            record.poseDirty=true;
            if (record.root) {
              const local=deriveMonsterRenderPosition(record.entity,stageCenter,0);
              record.root.position.set(local.x,local.y,local.z);
              record.root.rotation.y=(((record.entity.facing/4096)*Math.PI*2));
              record.root.userData.monsterEntity=record.entity;
              record.root.userData.monsterAnimation=animationState;
              record.root.userData.monsterLifecycleState=record.entity.lifecycleState;
              if(selectedTargetRef.current?.id===record.entity.id)monsterSelectionRing.position.set(local.x,local.y+.04,local.z);
            }
            if (record.telemetry && record.entity.movementState!=='MOVING') {
              const expected=deriveMonsterRenderPosition(record.entity,stageCenter,0);
              const rootEnd=record.root?.position.toArray()??null;
              const rootPositionError=rootEnd?Math.hypot(rootEnd[0]-expected.x,rootEnd[1]-expected.y,rootEnd[2]-expected.z):null;
              record.telemetry.endSourceFixed={...record.entity.sourceFixedPosition};
              record.telemetry.rootEnd=rootEnd;
              record.telemetry.rootDelta=rootEnd&&record.telemetry.rootStart?rootEnd.map((value:number,index:number)=>value-record.telemetry.rootStart[index]):null;
              record.telemetry.rootPositionError=rootPositionError;
              record.telemetry.arrivalErrorSourceFixed={x:record.entity.sourceFixedPosition.x-record.telemetry.destinationSourceFixed.x,y:record.entity.sourceFixedPosition.y-record.telemetry.destinationSourceFixed.y,z:record.entity.sourceFixedPosition.z-record.telemetry.destinationSourceFixed.z};
              record.telemetry.result=record.entity.lastMoveResult==='MOVE_REJECTED'?'MOVE_REJECTED':'ARRIVED';
              record.telemetry.completedAt=performance.now();
              setMonsterMovementQa({...record.telemetry,status:record.telemetry.result});
              console.info('[monster-movement-v1] complete',JSON.stringify(record.telemetry));
              record.telemetry=null;
            } else if (record.telemetry) {
              setMonsterMovementQa({...record.telemetry,status:'MOVING'});
            }
          }
        }
        const starterCombatActive=!targetingOnly&&monsterRuntimeRecords.some((record:any)=>record.entity.spawnClassification==='PRISONIDLE_GAMEPLAY_ENCOUNTERS'&&['CHASE','ATTACK'].includes(record.aggroState));
        if(starterCombatActive!==lastReportedCombatActive){lastReportedCombatActive=starterCombatActive;onCombatStateChange?.(starterCombatActive);}
      }
      for (const record of monsterRuntimeRecords as any[]) {
        if (!record.root||!record.runtime||!record.poseDirty) continue;
        const clip=record.currentAnimation==='DEAD'?findMonsterDeathMotion(record.motionCatalog):findMonsterMotion(record.motionCatalog,record.currentAnimation);
        if (!clip) continue;
        const worlds:Map<string,any>=record.worldsScratch;worlds.clear();
        for(const entry of evaluateSmbAtFrame(record.runtime.bones,record.animationFrame) as any[])worlds.set(entry.name,entry.worldMatrix);
        for (const object of record.runtime.objects) {
          const mesh=record.meshes.get(object.index); if(!mesh) continue;
          const position=mesh.geometry.getAttribute('position') as THREE.BufferAttribute|null;
          const normal=mesh.geometry.getAttribute('normal') as THREE.BufferAttribute|null;
          if(!position) continue;
          object.expandedSourceIndices.forEach((sourceIndex:number,expandedIndex:number)=>{
            const vertex=object.vertices[sourceIndex],matrix=worlds.get(object.physiqueReferences[sourceIndex]); if(!matrix) return;
            const point=worldFormPhysique(vertex,matrix),n=worldFormPhysiqueNormal({x:vertex.nx,y:vertex.ny,z:vertex.nz},matrix),length=Math.hypot(...n)||1;
            position.setXYZ(expandedIndex,point[0],point[1],point[2]);
            if(normal) normal.setXYZ(expandedIndex,n[0]/length,n[1]/length,n[2]/length);
          });
          position.needsUpdate=true;
          if(normal) normal.needsUpdate=true;
          mesh.geometry.boundingBox=null;mesh.geometry.boundingSphere=null;
        }
        record.poseDirty=false;
      }
      if (cameraModeRef.current === 'ORIGINAL') {
        advanceOriginalCamera(frameDt);
      if (playerRoot) updateOriginalCameraFromSourceState();
        controls.enabled = false;
      } else {
        controls.enabled = true;
        if (followRef.current && playerRoot) {
          const followPose=followCameraPose(camera.position.toArray(),controls.target.toArray(),playerRoot.position.toArray());
          camera.position.fromArray(followPose.cameraPosition);
          controls.target.fromArray(followPose.target);
        }
        controls.update();
      }
      if(!starterEncounterReadabilityLogged){
        const starterRecords=monsterRuntimeRecords.filter((record:any)=>record.entity.spawnClassification==='PRISONIDLE_GAMEPLAY_ENCOUNTERS');
        if(stageRoot&&sourceTerrain&&playerRoot&&starterRecords.length===6&&starterRecords.every((record:any)=>record.root?.parent===scene&&record.patternSize)){
          starterEncounterReadabilityLogged=true;
          scene.updateMatrixWorld(true);
          const frustum=new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
          const entrySourceFixed={x:playerEntry.sourceX*SOURCE_FIXED_ONE,y:playerEntry.terrainHeightFixed,z:playerEntry.sourceZ*SOURCE_FIXED_ONE};
          const starterDetails=starterRecords.map((record:any)=>{
            const position=record.entity.sourceFixedPosition;
            const floor=sourceTerrain?.getFloorHeight(position.x,position.y,position.z,sourceTerrain.constants.objHeight)??null;
            const footprint=record.patternSize??{objWidth:2512,objHeight:2169};
            const footprintValid=floor===position.y&&[[4,0],[-4,0],[0,4],[0,-4]].every(([dx,dz])=>
              Boolean(sourceTerrain?.checkNextMove(position,position.x+dx*SOURCE_FIXED_ONE,position.z+dz*SOURCE_FIXED_ONE,footprint)));
            const approach=planPlayerTargetApproach({playerPosition:entrySourceFixed,targetPosition:position,sourceTerrain,
              collisionFootprint:{objWidth:2512,objHeight:2169}});
            const bounds=new THREE.Box3().setFromObject(record.root);
            const center=bounds.getCenter(new THREE.Vector3());
            const cameraToMonster=center.clone().sub(camera.position);
            const distanceToMonster=cameraToMonster.length();
            let sceneryHit:any=null;
            if(distanceToMonster>0&&stageRoot){
              cameraObstructionRaycaster.set(camera.position,cameraToMonster.clone().normalize());
              cameraObstructionRaycaster.near=0;cameraObstructionRaycaster.far=distanceToMonster;
              sceneryHit=cameraObstructionRaycaster.intersectObject(stageRoot,true).find((intersection:any)=>{
                if(!intersection.object?.isMesh)return false;
                for(let current:THREE.Object3D|null=intersection.object;current;current=current.parent){if(!current.visible)return false;if(current===stageRoot)break;}
                return true;
              })??null;
            }
            const lineOfSightClear=!sceneryHit||sceneryHit.distance>=distanceToMonster-12;
            const inCurrentView=frustum.intersectsBox(bounds);
            return {encounterRef:record.entity.gameplayEncounterRef,sourceFixedPosition:{...position},distanceFromEntryWorld:Math.hypot(position.x-entrySourceFixed.x,position.z-entrySourceFixed.z)/SOURCE_FIXED_ONE,
              terrainValid:floor===position.y,terrainFloorFixed:floor,footprintValid,visible:Boolean(record.root.visible),inCurrentCameraFrustum:inCurrentView,
              sceneryLineOfSightClear:lineOfSightClear,majorSceneryOcclusion:sceneryHit?{name:sceneryHit.object?.name||null,type:sceneryHit.object?.type??null,distance:sceneryHit.distance,point:sceneryHit.point?.toArray?.()??null}:null,
              discoverability:inCurrentView&&lineOfSightClear?'VISIBLE_NOW':inCurrentView?'SCENERY_OCCLUDED':'OUTSIDE_CURRENT_CAMERA_VIEW',
              directLocalApproach:{status:approach.status,destinationSourceFixed:approach.destinationSourceFixed??null,pathfinding:false}};
          });
          const sourceCount=monsterRuntimeRecords.filter((record:any)=>record.entity.sourceSpawnRef!==null).length;
          console.info('[starter-encounter-readability-v1]',JSON.stringify({mapId,sourceMonsterCount:sourceCount,gameplayMonsterCount:starterRecords.length,
            entrySourceFixed:entrySourceFixed,playerSourceFixed:{x:movement.x,y:movement.y,z:movement.z},cameraPosition:camera.position.toArray(),cameraTarget:sourceCameraTarget.toArray(),
            cameraYaw:sourceCameraPoseState.yaw,cameraPitch:sourceCameraPoseState.pitch,encounters:starterDetails}));
        }
      }
      if (clickAuditBefore && clickAuditFrame < 30) {
        clickAuditFrame += 1;
        if (clickAuditFrame === 1 || clickAuditFrame === 5 || clickAuditFrame === 30) clickAuditSnapshot(`frame-${clickAuditFrame}`);
        if (clickAuditFrame >= 30) { clickAuditFrame = 0; clickAuditBefore = null; }
      }
      if (targetingOnly && playerRoot && playerRuntimes.length === 2 && fighterDiagFrame % 15 === 0) {
        playerRoot.updateWorldMatrix(true, true);
        const playerWorld = new THREE.Vector3(); playerRoot.getWorldPosition(playerWorld);
        const forward = new THREE.Vector3(); camera.getWorldDirection(forward);
        const toPlayer = playerWorld.clone().sub(camera.position);
        const frustum = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
        const playerBox = new THREE.Box3().setFromObject(playerRoot);
        const sourceFixedPosition={x:movement.x,y:movement.y,z:movement.z};
        const worldPosition=sourceFixedToWorld(sourceFixedPosition);
        const terrainY=sourceTerrain?.getFloorHeight(movement.x,movement.y,movement.z)??null;
        const terrainHeightValid=Number.isFinite(terrainY);
        const terrainYErrorFixed=terrainHeightValid?Math.abs((terrainY as number)-movement.y):null;
        const currentPlayerTerrainValid=terrainHeightValid&&terrainYErrorFixed!==null&&terrainYErrorFixed<=2;
        const renderedDirection={moving:movedSinceSample&&maxFacingErrorEvidence?.horizontalDistance>0,classification:maxFacingErrorEvidence?.classification??null,horizontalDistance:maxFacingErrorEvidence?.horizontalDistance??0,angularErrorDegrees:movedSinceSample?maxFacingErrorSinceSample:null,maximumErrorEvidence:maxFacingErrorEvidence};
        maxFacingErrorSinceSample=0;movedSinceSample=false;maxFacingErrorEvidence=null;
        let maxGroundItemPositionDrift=0,maxGroundItemRotationDrift=0,maxGroundItemScaleDrift=0;
        for(const root of qaGroundItemRoots){const anchor=root.userData.qaGroundItemAnchor;if(!anchor)continue;maxGroundItemPositionDrift=Math.max(maxGroundItemPositionDrift,root.position.distanceTo(new THREE.Vector3().fromArray(anchor.position)));maxGroundItemRotationDrift=Math.max(maxGroundItemRotationDrift,Math.abs(root.rotation.x-anchor.rotation[0]),Math.abs(root.rotation.y-anchor.rotation[1]),Math.abs(root.rotation.z-anchor.rotation[2]));maxGroundItemScaleDrift=Math.max(maxGroundItemScaleDrift,root.scale.distanceTo(new THREE.Vector3().fromArray(anchor.scale)));}
        const cameraFollowActive=cameraModeRef.current==='ORIGINAL'||(cameraModeRef.current==='DEBUG'&&followRef.current);
        const cameraPlayerVisible=frustum.intersectsBox(playerBox);
        const evidence:any={className:player.className,mapId,sourceFixedPosition,worldPosition,stageLocal:playerRoot.position.toArray(),stageCenter:stageCenter.toArray(),terrainY,terrainYErrorFixed,currentPlayerTerrainValid,lastAnyTerrainQueryValid,lastMoveTerrainQueryValid,lastMoveAttemptTerrainValid,lastMoveResult,terrainValid:currentPlayerTerrainValid,input:currentInputEvidence,rootOffset:rootGroundOffsetWorld,modelLift:modelGroundLiftWorld,visualMinY:playerBox.min.y+stageCenter.y,animation:motionRef.current.toUpperCase(),movementMotion:String(movement.motion).toUpperCase(),entityMovementState:playerEntity.movementState,entityMovementMode:playerEntity.movementMode,entityAnimationState:playerEntity.animationState,animationMismatchFrames,parts:playerRuntimes.length,movement:movementTelemetry,renderedDirection,facingTelemetry:{...facingTelemetry},cameraFollowActive,cameraPlayerVisible,cameraMode:cameraModeRef.current,cameraPosition:camera.position.toArray(),cameraTarget:(cameraModeRef.current==='DEBUG'?controls.target:sourceCameraTarget).toArray(),equipmentDrift:lastEquipmentDrift,equipmentDriftMaximum:{...maxEquipmentDrift},groundItemDrift:{maxPosition:maxGroundItemPositionDrift,maxRotation:maxGroundItemRotationDrift,maxScale:maxGroundItemScaleDrift,count:qaGroundItemRoots.length},composition:{armorCode:activeArmorCode,attachments:Object.fromEntries([...qaAttachmentRoots].map(([hand,value])=>[hand,{code:value.code,sourceObject:value.sourceObject}]))},frame:fighterDiagFrame};
        const sampled=recordWorldSoakSample(qaCounters,previousQaSample,evidence);qaCounters=sampled.telemetry;previousQaSample=evidence;evidence.qaCounterEvents=sampled.events;evidence.qaCounterTotals={...qaCounters};
        if(sampled.events.realFacingDesyncEvents)console.warn('[world-soak] real facing desync',JSON.stringify({timestamp:performance.now(),frame:fighterDiagFrame,...evidence.renderedDirection}));
        if(sampled.events.cameraLostPlayerEvents)console.warn('[world-soak] camera lost player',JSON.stringify({timestamp:performance.now(),frame:fighterDiagFrame,mapId,sourceFixedPosition,stageLocal:evidence.stageLocal,cameraMode:evidence.cameraMode,cameraPosition:evidence.cameraPosition,cameraTarget:evidence.cameraTarget,playerVisible:evidence.cameraPlayerVisible}));
        setRuntimeEvidence(evidence); onRuntimeEvidenceRef.current?.(evidence);
        setCameraDiagnostics({position: camera.position.toArray(), target: (cameraModeRef.current==='DEBUG'?controls.target:sourceCameraTarget).toArray(), distance: camera.position.distanceTo(playerWorld), forward: forward.toArray(), playerNdc: playerWorld.clone().project(camera).toArray(), dot: forward.dot(toPlayer), visible: cameraPlayerVisible, near: camera.near, far: camera.far, playerNearestDistance: playerBox.distanceToPoint(camera.position)});
      }
      if(groundDropVisuals.size>0&&fighterDiagFrame%15===0)publishGroundLootVisualEvidenceSafely();
      applyRenderMode(renderModeRef.current);
      applyLightingMode(lightingModeRef.current);
      camera.updateMatrixWorld(true);
      if(now-lastWorldUiProjectionAt>=1000/30){
        lastWorldUiProjectionAt=now;
      const canvasWidth=element.clientWidth,canvasHeight=element.clientHeight;
      if(canvasWidth>0&&canvasHeight>0){
        for(const event of floatingCombatTextsRef.current){
          const node=floatingCombatTextNodes.current.get(event.id);
          const record:any=monsterById.get(event.entityId);
          const world=record?.root?record.root.getWorldPosition(floatingCombatWorld):event.entityId==='fighter-player'&&playerRoot?playerRoot.getWorldPosition(floatingCombatWorld):null;
          if(!node||!world||(record?.deathVisualRemoved)){if(node)node.style.display='none';continue;}
          const progress=Math.max(0,Math.min(1,(now-event.startedAt)/event.durationMs));
          world.y+=(record?.patternSize?.objHeight??2_048)/SOURCE_FIXED_ONE*.68;
          const projected=world.project(camera);
          const visible=projected.z>=-1&&projected.z<=1&&Math.abs(projected.x)<=1.15&&Math.abs(projected.y)<=1.15;
          node.style.display=visible?'block':'none';
          if(visible){
            node.style.transform=`translate3d(${(projected.x+1)*canvasWidth/2}px,${(1-projected.y)*canvasHeight/2-progress*34}px,0) translate(-50%,-100%)`;
            node.style.opacity=String(1-progress);
          }
        }
        for(const record of monsterRuntimeRecords as any[]){
          const node=monsterNameplateNodes.current.get(record.entity.id);
          if(!node)continue;
          const authority=authorityStore?.getMonsterForEntity(record.entity.id);
          const visualOnly=record.entity.sourceStatus==='VISUAL_TEST_ONLY_NO_COMBAT';
          const targeted=selectedTargetRef.current?.id===record.entity.id;
          const distance=Math.hypot(record.entity.sourceFixedPosition.x-movement.x,record.entity.sourceFixedPosition.z-movement.z)/SOURCE_FIXED_ONE;
          const world=record.root?.getWorldPosition(floatingCombatWorld)??null;
          if(world)world.y+=2.3;
          const projected=world?.project(camera)??null;
          const insideCamera=Boolean(projected&&projected.z>=-1&&projected.z<=1&&Math.abs(projected.x)<=1.08&&Math.abs(projected.y)<=1.08);
          const visible=Boolean((visualOnly||authority?.state==='ALIVE')&&!record.deathVisualRemoved&&projected&&(targeted||(insideCamera&&distance<=420)));
          node.hidden=!visible;
          node.classList.toggle('player-monster-nameplate--targeted',targeted);
          node.classList.toggle('player-monster-nameplate--visual-only',visualOnly);
          node.classList.toggle('player-monster-nameplate--attacking',record.aggroState==='ATTACK');
          if(!visible||!projected)continue;
          const left=(projected.x*.5+.5)*canvasWidth,top=(.5-projected.y*.5)*canvasHeight;
          node.style.transform=`translate3d(${targeted?Math.min(Math.max(58,left),Math.max(58,canvasWidth-58)):left}px,${targeted?Math.min(Math.max(88,top),Math.max(88,canvasHeight-18)):top}px,0) translate(-50%,-100%)`;
          const nameNode=node.querySelector<HTMLElement>('[data-nameplate-name]');
          const levelNode=node.querySelector<HTMLElement>('[data-nameplate-level]');
          const aggroNode=node.querySelector<HTMLElement>('[data-nameplate-aggro]');
          const hpNode=node.querySelector<HTMLElement>('[data-nameplate-hp]');
          const title=authority?.displayName??record.entity.displayName??'Monsen';
          if(nameNode&&nameNode.textContent!==title)nameNode.textContent=title;
          const level=authority?.level??record.entity.level;
          if(levelNode&&levelNode.textContent!==`Lv.${level}`)levelNode.textContent=`Lv.${level}`;
          if(aggroNode)aggroNode.textContent=['CHASE','ATTACK'].includes(record.aggroState)?'!':'';
          if(hpNode?.parentElement)hpNode.parentElement.hidden=visualOnly;
          if(hpNode&&authority)hpNode.style.width=`${Math.max(0,Math.min(100,(authority.currentHp/authority.maxHp)*100))}%`;
        }
        if(altLootLabelsHeld)updateAltLootLabels(canvasWidth,canvasHeight);
      }
      }
      if(now-minimapLastPublishedAt>=1000/PRISONIDLE_MINIMAP_UPDATE_HZ){
        minimapLastPublishedAt=now;
        const snapshot=authorityStore?.getSnapshot?.();
        const currentMap=snapshot?.map;
        if(currentMap?.mapId===mapId&&typeof currentMap.mapInstanceId==='string'){
          const authorities=new Map<string,any>((snapshot.monsters??[]).map((authority:any)=>[authority.authorityInstanceId,authority] as [string,any]));
          const monsterMarkers:any[]=[];
          for(const record of monsterRuntimeRecords){
            if(record.deathVisualRemoved||!record.authorityInstanceId||!record.entity?.sourceFixedPosition)continue;
            const authority=authorities.get(record.authorityInstanceId);
            if(!authority||authority.state!=='ALIVE'||authority.mapId!==currentMap.mapId||authority.mapInstanceId!==currentMap.mapInstanceId)continue;
            monsterMarkers.push({authority,worldPosition:sourceFixedToWorld(record.entity.sourceFixedPosition)});
          }
          const groundItems=(snapshot.groundLoot?.instances??[]).filter((item:any)=>item.mapId===currentMap.mapId&&item.mapInstanceId===currentMap.mapInstanceId)
            .map((item:any)=>({groundItemAuthorityId:item.groundItemAuthorityId,mapId:item.mapId,mapInstanceId:item.mapInstanceId,
              worldPosition:sourceFixedToWorld(item.sourceFixedPosition)}));
          const groundMoney=(snapshot.groundMoney?.instances??[]).filter((money:any)=>money.mapId===currentMap.mapId&&money.mapInstanceId===currentMap.mapInstanceId&&money.state==='ACTIVE')
            .map((money:any)=>({groundMoneyAuthorityId:money.groundMoneyAuthorityId,amount:money.amount,mapId:money.mapId,mapInstanceId:money.mapInstanceId,
              state:money.state,worldPosition:sourceFixedToWorld(money.sourceFixedPosition)}));
          camera.getWorldDirection(minimapCameraDirectionScratch);
          const autoHunt=minimapVisible?autoHuntController.getSnapshot():null;
          minimapSnapshotRef.current={mapId:currentMap.mapId,mapInstanceId:currentMap.mapInstanceId,
            playerPosition:sourceFixedToWorld({x:movement.x,y:movement.y,z:movement.z}),heading:playerEntity.facing,
            facingDirection:characterVisualForwardFromRenderYaw(playerRoot?.rotation.y??sourceHeadingToCharacterRenderYaw(playerEntity.facing)),
            cameraDirection:{x:minimapCameraDirectionScratch.x,z:minimapCameraDirectionScratch.z},monsters:monsterMarkers,
            groundItems,groundMoney,targetAuthorityInstanceId:snapshot.targetAuthorityInstanceId,
            autoHunt:autoHunt?{...autoHunt,homeWorldPosition:autoHunt.enabled&&autoHunt.homePosition?sourceFixedToWorld(autoHunt.homePosition):null}:null};
        }
      }
      if(!targetingOnly){
        dispatchAutoHuntTick(now);
        const available=Boolean(playerBindingBound&&sourceTerrain&&authorityStore?.getSnapshot?.().map?.mapInstanceId);
        if(available!==autoHuntWasAvailable){autoHuntWasAvailable=available;publishAutoHuntSnapshot(true,now);}
      }
      syncAutoHuntRangeRing(now);
      if(targetMarker?.visible){
        const age=now-targetMarkerStartedAt;
        if(age>=TARGET_MARKER_LIFETIME_MS)targetMarker.visible=false;
        else (targetMarker.material as THREE.MeshBasicMaterial).opacity=.82*(1-age/TARGET_MARKER_LIFETIME_MS);
      }
      for (const material of sourceStageMaterialCache.values()) updateSourceStageMaterialTime(material, now);
      const selectionViewport=renderer.getDrawingBufferSize(new THREE.Vector2());
      for(const record of monsterRuntimeRecords as any[]){
        const authority=authorityStore?.getMonsterForEntity(record.entity.id);
        const isHovered=hoveredMonsterEntityIdRef.current===record.entity.id;
        const active=resolveSingleHoverEntityId(isHovered?record.entity.id:null,{alive:authority?.state==='ALIVE',visualAvailable:!record.deathVisualRemoved&&record.root?.visible===true&&record.root?.parent===scene})!==null;
        if(isHovered&&!active)hoveredMonsterEntityIdRef.current=null;
        const monsterWorld=record.root?.getWorldPosition(new THREE.Vector3())??new THREE.Vector3();
        const cameraDistance=camera.position.distanceTo(monsterWorld);
        updateMonsterSelectionFeedback(record,active,cameraDistance,selectionViewport.x,selectionViewport.y);
      }
      if(hoverQaActive&&now-hoverQaSnapshotPublishedAt>=125){hoverQaSnapshotPublishedAt=now;setHoverQaSnapshot(buildHoverQaSnapshot());}
      renderer.render(scene, camera);
      if (playerBindingBound && !firstPlayerRenderRecorded) {
        firstPlayerRenderRecorded = true;
        traceBinding('first-render-with-fighter-root', 'PASS', playerRenderSnapshot() ?? {reason: 'render root disappeared before the first bound frame'});
      }
      animation = requestAnimationFrame(draw);
    };
    resize();
    const onWindowBlur = () => { clearInputState(); repeatAttackTargetId=null;repeatAttackSelectionShifted=false;rightDragPointer=null; renderer.domElement.style.cursor='grab'; };
    const onVisibilityChange = () => { if(document.hidden){clearInputState();repeatAttackTargetId=null;repeatAttackSelectionShifted=false;} };
    const enableManualSourceCamera = () => {
      sourceCameraPoseState.mode = 0;
      setCameraSourceMode(0);
    };
    const onWheel = (e: WheelEvent) => {
      if (cameraModeRef.current !== 'ORIGINAL' || e.deltaY === 0) return;
      e.preventDefault();
      enableManualSourceCamera();
      const pitchBase=sourceCameraWheelPitchTarget??sourceCameraPoseState.pitch;
      const sourceWheelDelta=e.deltaY<0?120:-120;
      sourceCameraWheelPitchTarget=Math.max(SOURCE_CAMERA_PITCH.min,Math.min(SOURCE_CAMERA_PITCH.max,pitchBase+sourceWheelDelta));
    };
    const onPointer = (e: PointerEvent) => {
      if(e.button===2&&cameraModeRef.current==='ORIGINAL'){
        e.preventDefault();e.stopPropagation();
        enableManualSourceCamera();
        rightDragPointer={id:e.pointerId,x:e.clientX,y:e.clientY};
        renderer.domElement.style.cursor='grabbing';
        renderer.domElement.setPointerCapture(e.pointerId);
        return;
      }
      if(e.button!==0||!stageRoot||!playerRoot||cameraModeRef.current!=='ORIGINAL') return;
      if(authorityStore?.getSnapshot?.().character?.state!=='ALIVE')return;
      if(keyboardMovementHeld()){
        claimKeyboardMovement();
        if(autoHuntControlRef?.current?.getSnapshot?.().enabled)autoHuntControlRef.current.deactivate?.('MANUAL_MOVEMENT');
        cancelEnemyApproach('PLAYER_MOVEMENT',false,true);cancelGroundItemApproach('PLAYER_MOVEMENT',false);
        return;
      }
      e.preventDefault(); e.stopPropagation();
      const rect=renderer.domElement.getBoundingClientRect();
       const ndc=pointerToNdc(e.clientX,e.clientY,rect);
       if(!ndc)return;
       const ray=pointerRaycaster;
       ray.setFromCamera(pointerNdcScratch.set(ndc.x,ndc.y),camera);
      const monsterIntersections=ray.intersectObjects(monsterRoots,true);
      const monsterHit=monsterIntersections.find(hit=>!isSourceOutlinePassObject(hit.object)&&hit.object?.userData?.monsterEntityId);
       const groundLootRoots=[...groundDropVisuals.values()].map(visual=>visual.root);
       const groundMoneyRoots=[...groundMoneyVisuals.values()].map(visual=>visual.root);
       const groundLootRootFor=(object:THREE.Object3D|null):THREE.Object3D|null=>{
         for(let current=object;current;current=current.parent)if(current.userData?.groundLootInstance||current.userData?.groundMoneyInstance)return current;
         return null;
       };
       const groundItemIntersections=ray.intersectObjects(groundLootRoots,true);
       const itemHit=groundItemIntersections.find(hit=>groundLootRootFor(hit.object));
       const groundMoneyIntersections=ray.intersectObjects(groundMoneyRoots,true);
       const moneyHit=groundMoneyIntersections.find(hit=>groundLootRootFor(hit.object));
      const hit=raycastStageTerrain(ray, camera, stageRoot, e.clientX, e.clientY, rect);
      const terrainIntersections=ray.intersectObject(stageRoot,true).filter((intersection:any)=>{
        if(!intersection.object?.isMesh)return false;
        for(let current:THREE.Object3D|null=intersection.object;current;current=current.parent){
          if(!current.visible)return false;
          if(current===stageRoot)break;
        }
        return true;
      });
       const selectedTerrainHit=terrainIntersections[0]??hit;
      selectedTerrainHit?.object?.updateWorldMatrix?.(true,false);
      const terrainNormal=selectedTerrainHit?.face?.normal
        ? selectedTerrainHit.face.normal.clone().applyMatrix3(new THREE.Matrix3().getNormalMatrix(selectedTerrainHit.object.matrixWorld)).normalize()
        : null;
      const terrainHitSourceFixed=selectedTerrainHit
        ? stageLocalToSourcePosition({x:selectedTerrainHit.point.x,y:selectedTerrainHit.point.y,z:selectedTerrainHit.point.z},stageCenter,rootGroundOffsetWorld)
        : null;
      const terrainSurfaceFloorAtClick=terrainHitSourceFixed&&sourceTerrain
        ? sourceTerrain.getFloorHeight(terrainHitSourceFixed.x,terrainHitSourceFixed.y,terrainHitSourceFixed.z,sourceTerrain.constants.objHeight)
        : null;
      const terrainMovementFloorAtClick=terrainHitSourceFixed&&sourceTerrain
        ? sourceTerrain.getFloorHeight(terrainHitSourceFixed.x,movement.y,terrainHitSourceFixed.z,sourceTerrain.constants.objHeight)
        : null;
      const terrainSurface=resolveTerrainClickSurface({hit:selectedTerrainHit,normalWorld:terrainNormal?{x:terrainNormal.x,y:terrainNormal.y,z:terrainNormal.z}:null,
        hitSourceYFixed:terrainHitSourceFixed?.y??null,terrainFloorFixed:terrainSurfaceFloorAtClick});
       const action=resolveNormalWorldPointerAction({monsterHit:Boolean(monsterHit),groundItemHit:Boolean(itemHit||moneyHit),terrainHit:Boolean(hit)});
      if(action!=='MONSTER')hoveredMonsterEntityIdRef.current=null;
      if(!targetingOnly&&autoHuntController.getSnapshot().enabled&&
        (action==='TERRAIN'||(action==='MONSTER'&&monsterHit)||(action==='GROUND_ITEM'&&(itemHit||moneyHit)))){
        const override=prisonIdleAutoHuntManualOverrideReason(action==='TERRAIN'?'TERRAIN_CLICK':action==='MONSTER'?'MONSTER_CLICK':moneyHit?'MONEY_CLICK':'ITEM_CLICK');
        if(override)deactivateAutoHunt(override);
      }
      const summarizeUserData=(data:any)=>{
        const summary:any={keys:Object.keys(data??{})};
        for(const key of ['monsterEntityId','authority','qaTargetHighlight'])if(data?.[key]!==undefined)summary[key]=data[key];
         if(data?.groundLootInstance){const identity=data.groundLootInstance;summary.groundLootInstance=Object.fromEntries(
           ['groundItemAuthorityId','dropEventId','killEventId','itemDefinitionId','itemCode','mapInstanceId','authority'].filter(key=>identity[key]!==undefined).map(key=>[key,identity[key]]));}
         if(data?.groundMoneyInstance){const identity=data.groundMoneyInstance;summary.groundMoneyInstance=Object.fromEntries(
           ['groundMoneyAuthorityId','dropEventId','killEventId','amount','mapInstanceId','authority'].filter(key=>identity[key]!==undefined).map(key=>[key,identity[key]]));}
        if(data?.monsterEntity){const identity=data.monsterEntity;summary.monsterEntity=Object.fromEntries(
          ['id','candidateId','monsterCode','displayName'].filter(key=>identity[key]!==undefined).map(key=>[key,identity[key]]));}
        return summary;
      };
      const describeIntersection=(category:string,intersection:any)=>{
        const chain:any[]=[];
        for(let current:THREE.Object3D|null=intersection.object;current&&chain.length<24;current=current.parent)chain.push({name:current.name||null,uuid:current.uuid,type:current.type,userData:summarizeUserData(current.userData)});
        return {category,name:intersection.object?.name||null,uuid:intersection.object?.uuid??null,type:intersection.object?.type??null,
          distance:intersection.distance,point:intersection.point?.toArray?.()??null,parentRootChain:chain,userData:summarizeUserData(intersection.object?.userData)};
      };
       const groundVisualRoot=itemHit?groundLootRootFor(itemHit.object):moneyHit?groundLootRootFor(moneyHit.object):null;
       const visualIdentity=groundVisualRoot?.userData?.groundLootInstance??groundVisualRoot?.userData?.groundMoneyInstance??null;
       const moneyIdentity=groundVisualRoot?.userData?.groundMoneyInstance??null;
      const monsterEntityId=monsterHit?.object?.userData?.monsterEntityId??null;
      const monsterEntity=monsterEntityId?(monsterById.get(monsterEntityId)?.entity??monsters.find(item=>item.id===monsterEntityId)??null):null;
      const monsterAuthority=monsterEntity?authorityStore?.getMonsterForEntity?.(monsterEntity.id)??null:null;
       const orderedIntersections=[...monsterIntersections.map(intersection=>describeIntersection('MONSTER',intersection)),
         ...groundItemIntersections.map(intersection=>describeIntersection('GROUND_ITEM',intersection)),
         ...groundMoneyIntersections.map(intersection=>describeIntersection('GROUND_MONEY',intersection)),
         ...terrainIntersections.slice(0,8).map((intersection:any)=>describeIntersection('TERRAIN',intersection))].sort((left,right)=>left.distance-right.distance);
      lastPointerInteraction={at:new Date().toISOString(),pointer:{screenX:e.clientX,screenY:e.clientY,button:e.button,pointerId:e.pointerId,
          eventTarget:{tagName:(e.target as HTMLElement|null)?.tagName??null,className:(e.target as HTMLElement|null)?.className?.toString?.()??null},
          canvasRect:{left:rect.left,top:rect.top,width:rect.width,height:rect.height},ndc:{x:ndc.x,y:ndc.y}},
         raycaster:{intersectionCount:orderedIntersections.length,counts:{monster:monsterIntersections.length,groundItem:groundItemIntersections.length,
           groundMoney:groundMoneyIntersections.length,terrain:terrainIntersections.length},orderedIntersections},
         candidates:{monster:{hit:Boolean(monsterHit),entityId:monsterEntityId,authorityInstanceId:monsterAuthority?.authorityInstanceId??null},
           groundItem:{hit:Boolean(itemHit),visualRootName:groundVisualRoot?.name??null,visualRootUuid:groundVisualRoot?.uuid??null,
             groundItemAuthorityId:visualIdentity?.groundItemAuthorityId??null,itemCode:visualIdentity?.itemCode??null,
             mapInstanceId:visualIdentity?.mapInstanceId??null},
           groundMoney:{hit:Boolean(moneyHit),groundMoneyAuthorityId:moneyIdentity?.groundMoneyAuthorityId??null,amount:moneyIdentity?.amount??null,
             mapInstanceId:moneyIdentity?.mapInstanceId??null},
          terrain:{hit:Boolean(hit),objectName:selectedTerrainHit?.object?.name??null,objectUuid:selectedTerrainHit?.object?.uuid??null,
            faceIndex:selectedTerrainHit?.faceIndex??null,point:selectedTerrainHit?.point?.toArray?.()??null,
            normalWorld:terrainNormal?.toArray?.()??null,sourceFixedHitPosition:terrainHitSourceFixed,
            sourceTerrainFloorFixed:terrainSurfaceFloorAtClick,movementFloorFixed:terrainMovementFloorAtClick,surfaceStatus:terrainSurface.status}},
         chosenInteraction:action,chosenAuthorityId:action==='MONSTER'?monsterAuthority?.authorityInstanceId??null:action==='GROUND_ITEM'?
           moneyIdentity?.groundMoneyAuthorityId??visualIdentity?.groundItemAuthorityId??null:null,
        pickupRequestCreated:false,pickupRequestId:null,pickupResult:null,terrainMoveRequestCreated:false,terrainMoveResult:null};
      if(action==='TERRAIN')console.info('[terrain-click-resolver-v1] selection',JSON.stringify({pointer:lastPointerInteraction.pointer,
        intersections:terrainIntersections.slice(0,8).map((intersection:any)=>({name:intersection.object?.name||null,type:intersection.object?.type??null,
          distance:intersection.distance,faceIndex:intersection.faceIndex,point:intersection.point?.toArray?.()??null})),
        selectedFace:{name:selectedTerrainHit?.object?.name||null,type:selectedTerrainHit?.object?.type??null,faceIndex:selectedTerrainHit?.faceIndex??null,
          normalWorld:terrainNormal?.toArray?.()??null,point:selectedTerrainHit?.point?.toArray?.()??null},
        sourceFixedHitPosition:terrainHitSourceFixed,sourceTerrainFloorFixed:terrainSurfaceFloorAtClick,movementFloorFixed:terrainMovementFloorAtClick,surfaceStatus:terrainSurface.status,
        playerSourceFixed:{x:movement.x,y:movement.y,z:movement.z},movementRequested:false}));
      if(action==='MONSTER'&&monsterHit){
        const entity=monsterEntity;
        if(entity){
          if(activeClick){clickRecords.push({...activeClick,finalSourceFixed:{...playerEntity.sourceFixedPosition},arrival:'REPLACED_BY_MONSTER',result:'REPLACED_BY_MONSTER',finalError:null});activeClick=null;}
          cancelGroundItemApproach('MONSTER',true);
          cancelEnemyApproach('MONSTER',true);
          movementTarget=null;
          playerEntity=stopPlayerMovement(playerEntity,'MONSTER_TARGET_SELECTED');
          movement={...movement,x:playerEntity.sourceFixedPosition.x,y:playerEntity.sourceFixedPosition.y,z:playerEntity.sourceFixedPosition.z,heading:playerEntity.facing,motion:playerEntity.animationState};
          if(targetMarker)targetMarker.visible=false;
          runPlayerGameplayCommand('selectMonster',entity);
          repeatAttackTargetId=selectedTargetRef.current?.id===entity.id?entity.id:null;
          repeatAttackSelectionShifted=Boolean(e.shiftKey&&repeatAttackTargetId);
          lastPointerInteraction.monsterTargetRequestCreated=true;
          const record:any=monsterById.get(entity.id);
          const currentAuthority=authorityStore?.getMonsterForEntity(entity.id)??null;
          hoveredMonsterEntityIdRef.current=currentAuthority?.state==='ALIVE'?entity.id:null;
          const authorityResolution=currentAuthority?authorityStore?.resolveTargetAuthority(currentAuthority.authorityInstanceId):{status:'TARGET_ENTITY_UNMAPPED'};
          const currentMapInstanceId=authorityStore?.getSnapshot?.().map?.mapInstanceId??null;
          const interaction:any=runPlayerGameplayCommand('resolveMonsterClick',{
            targetPresent:Boolean(record&&!record.deathVisualRemoved&&record.root?.parent===scene),
            targetEntityId:entity.id,expectedTargetEntityId:entity.id,targetMapId:entity.mapId,currentMapId:mapId,
            targetMapInstanceId:currentAuthority?.mapInstanceId??null,currentMapInstanceId,
            targetAuthorityInstanceId:currentAuthority?.authorityInstanceId??null,expectedAuthorityInstanceId:monsterAuthority?.authorityInstanceId??null,
            authorityStatus:authorityResolution?.status??'TARGET_AUTHORITY_UNAVAILABLE',authorityState:currentAuthority?.state??'MISSING',
            entityState:record?.entity?.lifecycleState??'REMOVED',
            playerPosition:{x:movement.x,y:movement.y,z:movement.z},targetPosition:record?.entity?.sourceFixedPosition,
            sourceTerrain,collisionFootprint:{objWidth:2512,objHeight:2169}
          });
          lastPointerInteraction.approachStatus=interaction.status;
          if(interaction.action==='ATTACK_ONCE'){
            lastPointerInteraction.attackRequestCreated=true;
            lastPointerInteraction.attackResult=runPlayerGameplayCommand('startBasicAttack')?.status??null;
          }else if(interaction.action==='APPROACH'){
            const movementIntentGeneration=claimAutomaticMovement('MONSTER_APPROACH',keyboardMovementHeld());
            if(movementIntentGeneration===null){lastPointerInteraction.approachResult='MANUAL_MOVEMENT_PRIORITY';return;}
            const issued=runPlayerGameplayCommand('issuePlayerMove',playerEntity,interaction.destinationSourceFixed,'WALK');
            if(issued.accepted){
              playerEntity=issued.player;
              movement={...movement,motion:'WALK'};
              activeEnemyApproach={targetEntityId:entity.id,authorityInstanceId:currentAuthority.authorityInstanceId,mapInstanceId:currentMapInstanceId,
                destinationSourceFixed:{...interaction.destinationSourceFixed},startSourceFixed:{...playerEntity.sourceFixedPosition},startedAt:performance.now(),movementIntentGeneration};
              showDestinationMarker(interaction.destinationSourceFixed,0xffd23f);
              lastPointerInteraction.approachRequestCreated=true;
              lastPointerInteraction.approachDestinationSourceFixed={...interaction.destinationSourceFixed};
              lastPointerInteraction.approachResult='APPROACHING';
              setPlayerActionFeedback(`Approaching ${entity.displayName??'monster'}...`);
              console.info('[player-interaction-v1] approach started',JSON.stringify({targetEntityId:entity.id,authorityInstanceId:currentAuthority.authorityInstanceId,mapInstanceId:currentMapInstanceId,
                startSourceFixed:{...playerEntity.sourceFixedPosition},destinationSourceFixed:{...interaction.destinationSourceFixed},initialDistanceWorld:interaction.range.horizontalDistanceWorld,
                destinationDistanceWorld:interaction.destinationRange.horizontalDistanceWorld,movementMode:'WALK',pathfinding:false}));
            }else{
              releaseMovementOwner('MONSTER_APPROACH',movementIntentGeneration);
              lastPointerInteraction.approachResult='MOVE_REJECTED';
              setPlayerActionFeedback('Unable to approach that monster.');
            }
          }else{
            lastPointerInteraction.approachResult=interaction.status;
            const message=interaction.status==='DIRECT_APPROACH_BLOCKED'?'That monster is blocked from here.':interaction.status==='OUT_OF_VERTICAL_RANGE'||interaction.status==='DESTINATION_OUT_OF_VERTICAL_RANGE'?'That monster is too far above or below.':'That monster cannot be approached right now.';
            setPlayerActionFeedback(message);
            console.info('[player-interaction-v1] click rejected',JSON.stringify({targetEntityId:entity.id,status:interaction.status,authorityInstanceId:currentAuthority?.authorityInstanceId??null,mapInstanceId:currentMapInstanceId}));
          }
        }
        return;
      }
      if(action==='GROUND_ITEM'&&(itemHit||moneyHit)){
          // Clicking a ground item owns this input. Cancel an older route so an
          // out-of-range result cannot keep walking to an unrelated terrain point.
          if(activeClick){
            clickRecords.push({...activeClick,finalSourceFixed:{...playerEntity.sourceFixedPosition},arrival:'REPLACED_BY_GROUND_ITEM',result:'REPLACED_BY_GROUND_ITEM',finalError:null});
            activeClick=null;
          }
          cancelGroundItemApproach('GROUND_ITEM',true);
          cancelEnemyApproach('GROUND_ITEM',true);
          movementTarget=null;
          playerEntity=stopPlayerMovement(playerEntity,'GROUND_ITEM_INTERACTION');
          movement={...movement,x:playerEntity.sourceFixedPosition.x,y:playerEntity.sourceFixedPosition.y,z:playerEntity.sourceFixedPosition.z,heading:playerEntity.facing,motion:playerEntity.animationState};
          if(targetMarker)targetMarker.visible=false;
          clearMonsterRef.current();
          if(visualIdentity?.groundItemAuthorityId||visualIdentity?.groundMoneyAuthorityId){
            const isMoney=Boolean(visualIdentity.groundMoneyAuthorityId);
            const groundItemAuthorityId=visualIdentity.groundItemAuthorityId??null;
            const groundMoneyAuthorityId=visualIdentity.groundMoneyAuthorityId??null;
            const authorityId=isMoney?groundMoneyAuthorityId:groundItemAuthorityId;
            const expectedMapInstanceId=visualIdentity.mapInstanceId;
            const currentMap=authorityStore?.getSnapshot?.().map??null;
            const resolved=isMoney
              ? authorityStore?.resolveGroundMoneyAuthority?.(authorityId,expectedMapInstanceId)??{status:'GROUND_MONEY_AUTHORITY_UNAVAILABLE'}
              : authorityStore?.resolveGroundItemAuthority?.(authorityId,expectedMapInstanceId)??{status:'GROUND_ITEM_AUTHORITY_UNAVAILABLE'};
            const groundItem=isMoney?(resolved.status==='GROUND_MONEY_CURRENT'?resolved.groundMoney:null):(resolved.status==='GROUND_ITEM_CURRENT'?resolved.groundItem:null);
            const approach={kind:isMoney?'MONEY':'ITEM',...(isMoney?{groundMoneyAuthorityId}:{groundItemAuthorityId}),mapId:groundItem?.mapId??mapId,mapInstanceId:expectedMapInstanceId};
            const progress=runPlayerGameplayCommand('resolveGroundLootApproachProgress',{targetPresent:Boolean(groundItem),groundItemAuthorityId:isMoney?groundItem?.groundMoneyAuthorityId??authorityId:groundItem?.groundItemAuthorityId??authorityId,
              expectedGroundItemAuthorityId:authorityId,targetMapId:groundItem?.mapId??mapId,currentMapId:currentMap?.mapId??mapId,
              targetMapInstanceId:groundItem?.mapInstanceId??expectedMapInstanceId,currentMapInstanceId:currentMap?.mapInstanceId??null,
              expectedMapInstanceId,authorityStatus:isMoney&&resolved.status==='GROUND_MONEY_CURRENT'?'GROUND_ITEM_CURRENT':resolved.status,
              itemState:isMoney?(groundItem?.state==='ACTIVE'?'ON_GROUND':'MISSING'):groundItem?.state??'MISSING',
              playerState:authorityStore?.getSnapshot?.().character?.state??'MISSING',playerMapId:currentMap?.mapId??mapId,
              playerPosition:{x:movement.x,y:movement.y,z:movement.z},itemPosition:groundItem?.sourceFixedPosition});
            if(progress.action==='PICKUP'){
              lastPointerInteraction.itemApproachResult='IN_RANGE';
              runPlayerGameplayCommand('requestGroundLootPickup',approach,{x:movement.x,y:movement.y,z:movement.z},'NORMAL_ITEM_CLICK');
            }else if(progress.action==='CONTINUE'){
              const plan=runPlayerGameplayCommand('planGroundLootApproach',{playerPosition:{x:movement.x,y:movement.y,z:movement.z},itemPosition:groundItem.sourceFixedPosition,
                sourceTerrain,collisionFootprint:{objWidth:2512,objHeight:2169}});
              if(plan.status==='APPROACH_READY'){
                const movementOwner=approach.kind==='MONEY'?'MONEY_APPROACH':'ITEM_APPROACH';
                const movementIntentGeneration=claimAutomaticMovement(movementOwner,keyboardMovementHeld());
                if(movementIntentGeneration===null){lastPointerInteraction.itemApproachResult='MANUAL_MOVEMENT_PRIORITY';return;}
                const issued=runPlayerGameplayCommand('issuePlayerMove',playerEntity,plan.destinationSourceFixed,'WALK');
                if(issued.accepted){
                  playerEntity=issued.player;movement={...movement,motion:'WALK'};activeGroundItemApproach={...approach,
                    destinationSourceFixed:{...plan.destinationSourceFixed},targetSourceFixed:{...groundItem.sourceFixedPosition},approach:plan.approach,
                    startedAt:performance.now(),movementIntentGeneration};
                  showDestinationMarker(plan.destinationSourceFixed,0xffd23f);
                  lastPointerInteraction.approachRequestCreated=true;lastPointerInteraction.approachStatus=plan.status;
                  lastPointerInteraction.approachDestinationSourceFixed={...plan.destinationSourceFixed};lastPointerInteraction.approachStrategy=plan.approach;
                  lastPointerInteraction.itemApproachAuthorityId=groundItemAuthorityId;lastPointerInteraction.itemApproachResult='APPROACHING';
                  if(!targetingOnly)setPlayerActionFeedback(isMoney?`Approaching ${groundItem.amount} ${SOURCE_GOLD_CURRENCY_NAME}...`:`Approaching ${groundItem.itemCode??'item'}...`);
                  console.info('[ground-item-interaction-v1] approach started',JSON.stringify({groundItemAuthorityId,groundMoneyAuthorityId,
                    itemCode:groundItem.itemCode??null,amount:groundItem.amount??null,
                    mapInstanceId:expectedMapInstanceId,startSourceFixed:{...playerEntity.sourceFixedPosition},destinationSourceFixed:plan.destinationSourceFixed,
                    targetSourceFixed:groundItem.sourceFixedPosition,approach:plan.approach,pathfinding:false,teleport:false}));
                }else{
                  releaseMovementOwner(movementOwner,movementIntentGeneration);
                  lastPointerInteraction.itemApproachResult='MOVE_REJECTED';
                  if(!targetingOnly)setPlayerActionFeedback(isMoney?'Unable to approach that Ouro.':'Unable to approach that item.');
                }
              }else{
                lastPointerInteraction.itemApproachResult=plan.status;
                if(!targetingOnly)setPlayerActionFeedback(plan.status==='OUT_OF_VERTICAL_RANGE'?(isMoney?'Ouro is too far above or below.':'That item is too far above or below.'):(isMoney?'The Ouro is blocked from here.':'The item is blocked from here.'));
                console.info('[ground-item-interaction-v1] approach blocked',JSON.stringify({groundItemAuthorityId,groundMoneyAuthorityId,status:plan.status,
                  mapInstanceId:expectedMapInstanceId,sourceFixedPosition:{...playerEntity.sourceFixedPosition}}));
              }
            }else{
              lastPointerInteraction.itemApproachResult=progress.status;
              if(!targetingOnly)setPlayerActionFeedback(progress.status==='MAP_INSTANCE_CHANGED'?'Pickup cancelled because the map changed.':'That item is no longer available.');
            }
            publishGroundLootVisualEvidenceSafely();
          }
          return;
      }
      if(action==='TERRAIN'){cancelGroundItemApproach('TERRAIN',true);clearMonsterRef.current();}
      if(action!=='TERRAIN'||!hit||!sourceTerrain){
        if(action==='TERRAIN')lastPointerInteraction.terrainMoveResult='NO_SOURCE_TERRAIN_OR_HIT';
        return;
      }
      if(!terrainSurface.walkable){
        lastAnyTerrainQueryValid=false;lastMoveTerrainQueryValid=false;lastMoveAttemptTerrainValid=false;lastMoveResult='MOVE_REJECTED';recordQaEvents({moveRejectedEvents:1});
        lastPointerInteraction.terrainMoveResult=terrainSurface.status;
        console.info('[terrain-click-resolver-v1] rejected',JSON.stringify({pointer:lastPointerInteraction.pointer,
          playerSourceFixed:{x:movement.x,y:movement.y,z:movement.z},selectedObject:selectedTerrainHit?.object?.name||null,
          faceIndex:selectedTerrainHit?.faceIndex??null,normalWorld:terrainNormal?.toArray?.()??null,
          sourceFixedHitPosition:terrainHitSourceFixed,sourceTerrainFloorFixed:terrainSurfaceFloorAtClick,movementFloorFixed:terrainMovementFloorAtClick,
          surfaceStatus:terrainSurface.status,collisionWeakened:false,pathfinding:false}));
        return;
      }
      // Raycast supplies click X/Z only; Three is used only as the screen-face picker.  The authoritative
      // target is converted immediately to source fixed X/Z and must resolve
      // to a source floor before MoveAngle2-equivalent movement can start.
      const candidateRuntimeWorld = stageLocalToWorld({x: hit.point.x, y: 0, z: hit.point.z}, stageCenter, rootGroundOffsetWorld);
      const targetSource = terrainHitSourceFixed ?? worldToSourceFixed(candidateRuntimeWorld);
      // Source-space target (the earlier audit expressed this as
      // movementTarget={sourceX:targetSource.x,sourceZ:targetSource.z}).
      const sourceX=Math.trunc(targetSource.x), sourceZ=Math.trunc(targetSource.z);
      const targetY=sourceTerrain.getFloorHeight(sourceX,movement.y,sourceZ,sourceTerrain.constants.objHeight);
      lastAnyTerrainQueryValid=targetY!==null&&Number.isFinite(targetY);
      lastMoveTerrainQueryValid=lastAnyTerrainQueryValid;
      lastMoveAttemptTerrainValid=lastAnyTerrainQueryValid;
      if(targetY===null||!Number.isFinite(targetY)||![sourceX,sourceZ].every(Number.isFinite)) {
        lastAnyTerrainQueryValid=false;lastMoveTerrainQueryValid=false;lastMoveAttemptTerrainValid=false;lastMoveResult='MOVE_REJECTED';recordQaEvents({moveRejectedEvents:1});
        const rejection={timestamp:new Date().toISOString(),event:'click-target-rejected',mapId,entityId:playerEntity.id,acceptedSourceFixed:{...playerEntity.sourceFixedPosition},sourceXZ:[sourceX,sourceZ],
          clickedSurfaceFloorFixed:terrainSurfaceFloorAtClick,playerHeightMoveFloorFixed:targetY,lastAnyTerrainQueryValid,lastMoveTerrainQueryValid,lastMoveAttemptTerrainValid,lastMoveResult,
          reason:terrainSurface.walkable?'source floor is valid at the clicked surface but outside the player step query':'source floor lookup returned no finite height'};
        traceBinding('terrain-click-target-query', 'FAIL', rejection);
        console.info('[terrain-telemetry]',JSON.stringify(rejection));
        lastPointerInteraction.terrainMoveResult='MOVE_REJECTED';
        return;
      }
      cancelEnemyApproach('TERRAIN',true);
      lastMoveResult='MOVING';
      traceBinding('terrain-click-target-query', 'PASS', {sourceXZ:[sourceX,sourceZ],terrainY:targetY,lastAnyTerrainQueryValid,lastMoveTerrainQueryValid,lastMoveAttemptTerrainValid,lastMoveResult});
      const destinationSourceFixed = {x: sourceX, y: Math.trunc(targetY), z: sourceZ};
      console.info('[terrain-click-resolver-v1] destination',JSON.stringify({pointer:lastPointerInteraction.pointer,
        selectedObject:selectedTerrainHit?.object?.name||null,faceIndex:selectedTerrainHit?.faceIndex??null,
        normalWorld:terrainNormal?.toArray?.()??null,sourceFixedHitPosition:terrainHitSourceFixed,
        sourceFixedDestination:destinationSourceFixed,surfaceStatus:terrainSurface.status,
        collisionWeakened:false,pathfinding:false}));
      const previousDestination = playerEntity.destinationSourceFixed;
      if (previousDestination && activeClick) { clickRecords.push({...activeClick, finalSourceFixed: {...playerEntity.sourceFixedPosition}, arrival: 'REPLACED', result: 'REPLACED', reclickOccurred: true, finalError: null}); }
      if (playerEntity.movementState === 'MOVING' && !previousDestination) console.info('[player-input-v1] manual movement replaced by click',JSON.stringify({sourceFixedPosition:playerEntity.sourceFixedPosition}));
      keys.w=keys.a=keys.s=keys.d=keys.shift=false;
      actionKeys.up=actionKeys.left=actionKeys.down=actionKeys.right=false;
      cameraKeys.up=cameraKeys.left=cameraKeys.down=cameraKeys.right=false;
      releaseKeyboardMovement(false);
      playerEntity=stopPlayerMovement(playerEntity,'TERRAIN_CLICK');
      movement={...movement,x:playerEntity.sourceFixedPosition.x,y:playerEntity.sourceFixedPosition.y,z:playerEntity.sourceFixedPosition.z,heading:playerEntity.facing,motion:playerEntity.animationState};
      const acceptedSourceFixed={...playerEntity.sourceFixedPosition};
      const moveMode = e.shiftKey || (targetingOnly && qaPointerMoveModeRef.current === 'RUN') ? 'RUN' : 'WALK';
      const movementIntentGeneration=claimAutomaticMovement('CLICK_MOVE',keyboardMovementHeld());
      if(movementIntentGeneration===null){lastMoveResult='MOVE_REJECTED';lastPointerInteraction.terrainMoveResult='MANUAL_MOVEMENT_PRIORITY';return;}
      const issued = runPlayerGameplayCommand('issuePlayerMove',playerEntity, destinationSourceFixed, moveMode);
      if (!issued.accepted) {releaseMovementOwner('CLICK_MOVE',movementIntentGeneration);lastMoveResult='MOVE_REJECTED';lastMoveAttemptTerrainValid=false;recordQaEvents({moveRejectedEvents:1});traceBinding('player-move-command-rejected', 'FAIL', {reason:'movement command rejected',sourceFixedDestination:destinationSourceFixed,lastAnyTerrainQueryValid,lastMoveTerrainQueryValid,lastMoveAttemptTerrainValid,lastMoveResult});lastPointerInteraction.terrainMoveResult='MOVE_REJECTED';return;}
      playerEntity = issued.player;
      clearMonsterRef.current();
      activeClick = {id: ++clickSequence, movementIntentGeneration, screenX:e.clientX-rect.left, screenY:e.clientY-rect.top, raycastStageLocal:{x:hit.point.x,y:hit.point.y,z:hit.point.z}, runtimeWorldCandidate:candidateRuntimeWorld, sourceFixedDestination:destinationSourceFixed, raycastY:hit.point.y, terrainY:Math.trunc(targetY), movementMode:moveMode, startSourceFixed:{...acceptedSourceFixed}, finalSourceFixed:null, ticks:0, terrainSamples:0, arrival:null, finalError:null, reclickOccurred:Boolean(previousDestination), result:'MOVING'};
      movementTarget = null;
      const markerLocal=showDestinationMarker(destinationSourceFixed,0xffd23f);
      console.info('[click-move-qa] command', JSON.stringify({...activeClick, raycastTerrainDifference: hit.point.y - markerLocal.y}));
      clickAuditBefore={source:{x:movement.x,y:movement.y,z:movement.z,heading:movement.heading},stageLocal:sourcePositionToStageLocal(movement.x,movement.y,movement.z,stageCenter,rootGroundOffsetWorld),target:{sourceX,sourceY:targetY,sourceZ},camera:{position:camera.position.toArray(),target:sourceCameraTarget.toArray(),pitch:sourceCameraPoseState.pitch,yaw:sourceCameraPoseState.yaw}};
      const mouseHeading = sourceHeadingForMouse(e.clientX-rect.left,e.clientY-rect.top,rect.width,rect.height,sourceCameraPoseState.yaw);
      movementTarget={sourceX,sourceY:targetY,sourceZ,moveMode,heading:sourceHeadingForVector(sourceX-movement.x,sourceZ-movement.z),mouseHeading,movementIntentGeneration};
      lastPointerInteraction.terrainMoveRequestCreated=true;lastPointerInteraction.terrainMoveResult='MOVE_REQUESTED';
      clickAuditFrame=0; clickAuditSnapshot('immediate');
    };
    const onPointerMove = (e: PointerEvent) => {
      if(rightDragPointer?.id===e.pointerId&&cameraModeRef.current==='ORIGINAL'){
        groundLootHoverLabel.style.display='none';hoveredGroundItemAuthorityId='';
        e.preventDefault();e.stopPropagation();
        const deltaX=e.clientX-rightDragPointer.x,deltaY=e.clientY-rightDragPointer.y;
        Object.assign(sourceCameraPoseState,applySourceCameraDrag(sourceCameraPoseState,deltaX,deltaY));
        rightDragPointer={id:e.pointerId,x:e.clientX,y:e.clientY};
        return;
      }
      if(e.buttons){groundLootHoverLabel.style.display='none';hoveredGroundItemAuthorityId='';if(cameraModeRef.current==='ORIGINAL'){e.preventDefault();e.stopPropagation();}return;}
      const rect=renderer.domElement.getBoundingClientRect();
      if(!rect.width||!rect.height){groundLootHoverLabel.style.display='none';return;}
      groundHoverNdc.set(((e.clientX-rect.left)/rect.width)*2-1,-((e.clientY-rect.top)/rect.height)*2+1);
      camera.updateMatrixWorld(true);groundHoverRaycaster.setFromCamera(groundHoverNdc,camera);
      const monsterIntersections=groundHoverRaycaster.intersectObjects(monsterRoots,true);
      const resolvedMonsterHit=resolveHoverEntityFromRaycastHits(monsterIntersections,(entityId:string)=>authorityStore?.getMonsterForEntity(entityId));
      const rawMonsterHit=monsterIntersections.find(hit=>!isSourceOutlinePassObject(hit.object)&&monsterEntityIdFromRaycastObject(hit.object));
      const rawMonsterId=rawMonsterHit?monsterEntityIdFromRaycastObject(rawMonsterHit.object):null;
      const monsterIdentity=resolvedMonsterHit?.entityId??null;
      const hoveredMonster=resolvedMonsterHit?.authority??null;
      const hoveredRecord=monsterIdentity?monsterById.get(monsterIdentity):null;
      hoveredMonsterEntityIdRef.current=resolveSingleHoverEntityId(monsterIdentity,{alive:hoveredMonster?.state==='ALIVE',visualAvailable:Boolean(hoveredRecord?.root?.visible&&!hoveredRecord.deathVisualRemoved)});
      if(hoverQaActive){
        const rawAuthority=rawMonsterId?authorityStore?.getMonsterForEntity(rawMonsterId):null;
        hoverQaPointerState={clientX:e.clientX,clientY:e.clientY,ndcX:groundHoverNdc.x,ndcY:groundHoverNdc.y,
          raycast:rawMonsterHit?{object:rawMonsterHit.object.name||rawMonsterHit.object.type,entityId:rawMonsterId,
            entityType:rawAuthority?.spawnClassification??'MONSTER',monsterName:rawAuthority?.displayName??null}:{object:null,entityId:null,entityType:null,monsterName:null}};
      }
      const intersections=groundHoverRaycaster.intersectObjects([...groundDropVisuals.values(),...groundMoneyVisuals.values()].map(visual=>visual.root),true);
      let identity:any=null;
      for(const intersection of intersections){
        for(let current:THREE.Object3D|null=intersection.object;current;current=current.parent){
          if(current.userData?.groundLootInstance||current.userData?.groundMoneyInstance){identity=current.userData.groundLootInstance??current.userData.groundMoneyInstance;break;}
        }
        if(identity)break;
      }
      renderer.domElement.style.cursor=hoveredMonster?.state==='ALIVE'?'pointer':identity?'copy':'move';
      if(!identity){groundLootHoverLabel.style.display='none';hoveredGroundItemAuthorityId='';return;}
      groundLootHoverLabel.classList.toggle('ground-loot-hover-label--money',Boolean(identity.groundMoneyAuthorityId));
      if(identity.groundMoneyAuthorityId){
        const id=`MONEY:${identity.groundMoneyAuthorityId}`;
        if(hoveredGroundItemAuthorityId!==id){groundLootHoverLabel.textContent=`${identity.amount} ${SOURCE_GOLD_CURRENCY_NAME}`;hoveredGroundItemAuthorityId=id;}
      }else{
      const code=String(identity.itemCode??'');
      const definition=canonicalGroundItemByCode.get(code.toUpperCase());
      const displayName=definition?.displayName??definition?.name??code;
      if(hoveredGroundItemAuthorityId!==identity.groundItemAuthorityId){groundLootHoverLabel.textContent=`${displayName} · ${code}`;hoveredGroundItemAuthorityId=identity.groundItemAuthorityId;}
      }
      const hostRect=element.getBoundingClientRect();
      groundLootHoverLabel.style.left=`${Math.min(Math.max(8,e.clientX-hostRect.left+14),Math.max(8,hostRect.width-groundLootHoverLabel.offsetWidth-8))}px`;
      groundLootHoverLabel.style.top=`${Math.min(Math.max(8,e.clientY-hostRect.top+14),Math.max(8,hostRect.height-groundLootHoverLabel.offsetHeight-8))}px`;
      groundLootHoverLabel.style.display='block';
    };
    const onPointerLeave=()=>{groundLootHoverLabel.style.display='none';hoveredGroundItemAuthorityId='';hoveredMonsterEntityIdRef.current=null;if(hoverQaActive)hoverQaPointerState={clientX:null,clientY:null,ndcX:null,ndcY:null,raycast:null};renderer.domElement.style.cursor='move';};
    const onRepeatPointerRelease=(e:PointerEvent)=>{
      if(e.type!=='pointercancel'&&e.button!==0)return;
      if(!repeatAttackSelectionShifted)repeatAttackTargetId=null;
      repeatAttackSelectionShifted=false;
    };
    const onPointerUp = (e: PointerEvent) => {
      onRepeatPointerRelease(e);
      if(rightDragPointer?.id===e.pointerId){
        rightDragPointer=null;
        renderer.domElement.style.cursor='grab';
        if(renderer.domElement.hasPointerCapture(e.pointerId))renderer.domElement.releasePointerCapture(e.pointerId);
      }
      if (cameraModeRef.current === 'ORIGINAL') { e.preventDefault(); e.stopPropagation(); }
    };
    const onContextMenu = (e: MouseEvent) => { if (cameraModeRef.current === 'ORIGINAL') { e.preventDefault(); e.stopPropagation(); } };
    window.addEventListener('keydown', onKeyDown); window.addEventListener('keyup', onKeyUp); window.addEventListener('blur',onWindowBlur); document.addEventListener('visibilitychange',onVisibilityChange);
    window.addEventListener('pointerup',onRepeatPointerRelease);window.addEventListener('pointercancel',onRepeatPointerRelease);
    renderer.domElement.addEventListener('pointerdown', onPointer);
      renderer.domElement.addEventListener('pointermove', onPointerMove);
      renderer.domElement.addEventListener('pointerleave', onPointerLeave);
      renderer.domElement.addEventListener('pointerup', onPointerUp);
      renderer.domElement.addEventListener('pointercancel', onPointerUp);
    renderer.domElement.addEventListener('contextmenu', onContextMenu);
    renderer.domElement.addEventListener('wheel', onWheel, {passive: false});
    window.addEventListener('resize', resize);
    animation = requestAnimationFrame(draw);
    return () => {
      onCombatStateChange?.(false);
      traceRuntimeEvent('MAP_CLEANUP_STARTED',{stageRootAttached:Boolean(stageRoot?.parent===scene),stageRootVisible:stageRoot?.visible??false});
      traceBinding('viewer-effect-cleanup', 'CLEANUP', {disposedBeforeCleanup: disposed, stageReady: Boolean(stageRoot), terrainReady: Boolean(sourceTerrain), renderRootId: playerRoot?.id ?? null, playerPartsLoaded: playerRuntimes.map(runtime => runtime.part), wasBound: playerBindingBound});
      if(autoHuntController.getSnapshot().enabled)deactivateAutoHunt('RUNTIME_REBIND');
      if(autoHuntControlRef?.current===controlApi){
        autoHuntControlRef.current=null;
        autoHuntSnapshotCallbackRef.current?.({...autoHuntController.getSnapshot(),available:false});
      }
      if(process.env.NODE_ENV==='development'&&(window as any).__PRISONIDLE_AUTO_HUNT_QA__===autoHuntQaApi)delete (window as any).__PRISONIDLE_AUTO_HUNT_QA__;
      disposed = true;
      v2Controller.abort();
      if(playerRuntimeDevControl&&(window as any).__PRISTON_RUNTIME_V2_PLAYER__===playerRuntimeDevControl)delete (window as any).__PRISTON_RUNTIME_V2_PLAYER__;
      if(runtimeTraceTimer!==null)window.clearInterval(runtimeTraceTimer);
      if(runtimeTraceApi&&(window as any).__PRISONIDLE_RUNTIME_TRACE__===runtimeTraceApi)delete (window as any).__PRISONIDLE_RUNTIME_TRACE__;
      if(playtestDebugApi&&(window as any).__PRISONIDLE_PLAYTEST__===playtestDebugApi)delete (window as any).__PRISONIDLE_PLAYTEST__;
      for(const timer of starterRespawnTimers.values())window.clearTimeout(timer);
      starterRespawnTimers.clear();
      if(combatQaApi){
        const visualRootsBeforeCleanup=monsterRoots.filter(root=>Boolean(root.parent)).length;
        (window as any).__COMBAT_QA_LAST_DISPOSAL__={mapId,visualRootsDisposed:visualRootsBeforeCleanup,oldAuthorityIds:monsterRuntimeRecords.map((record:any)=>record.authorityInstanceId).filter(Boolean),at:performance.now()};
        monsterRuntimeRecords.forEach((record:any)=>disposeMonsterVisual(record));
      }
      monsterRuntimeRecords.forEach((record:any)=>{if(record.visualTemplate){markerGeometryDispose(record.visualTemplate);record.visualTemplate=null;}});
      cancelAnimationFrame(animation);
      window.removeEventListener('resize', resize);
      window.removeEventListener('keydown', onKeyDown); window.removeEventListener('keyup', onKeyUp); window.removeEventListener('blur',onWindowBlur); document.removeEventListener('visibilitychange',onVisibilityChange);
      window.removeEventListener('pointerup',onRepeatPointerRelease);window.removeEventListener('pointercancel',onRepeatPointerRelease);
      renderer.domElement.removeEventListener('pointerdown', onPointer);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerleave', onPointerLeave);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('pointercancel', onPointerUp);
      renderer.domElement.removeEventListener('contextmenu', onContextMenu);
      renderer.domElement.removeEventListener('wheel', onWheel);
      controls.dispose();
      for(const marker of [targetMarker,autoHuntRangeRing])if(marker){marker.removeFromParent();marker.geometry.dispose();
        for(const material of Array.isArray(marker.material)?marker.material:[marker.material])material.dispose();}
      v2VisualRuntime?.dispose();
      for(const model of v2Models)if(v2Pool)disposeModelV2(model,v2Pool);
      if(v2Armor&&v2Pool)disposeModelV2(v2Armor,v2Pool);
      if(v2Allocation&&v2Pool)v2Pool.release(v2Allocation);
      if(v2Pool)v2Pool.dispose();
      if(v2Weapon)v2Weapon.traverse(node=>{if(node instanceof THREE.Mesh){node.geometry.dispose();for(const material of Array.isArray(node.material)?node.material:[node.material]){(material as THREE.MeshStandardMaterial).map?.dispose();material.dispose();}}});
      for (const material of sourceStageMaterialCache.values()) material.dispose();
      sourceStageMaterialCache.clear();
      for (const texture of sourceStageTextureVariants) texture.dispose();
      sourceStageTextureVariants.clear();
      if(sceneAxes){sceneAxes.removeFromParent();sceneAxes.geometry.dispose();for(const material of Array.isArray(sceneAxes.material)?sceneAxes.material:[sceneAxes.material])material.dispose();sceneAxes=null;}
      groundMoneyCoinTexture.dispose();
      renderer.dispose();
      restoreQaSceneIsolation();
      if (qaCameraApi && (window as any).__WORLD_ACCEPTANCE_QA__ === qaCameraApi) delete (window as any).__WORLD_ACCEPTANCE_QA__;
      if (runtimeQaApi && (window as any).__PRISONIDLE_RUNTIME_QA__ === runtimeQaApi) delete (window as any).__PRISONIDLE_RUNTIME_QA__;
      if(runtimeQaActionsRef.current===runtimeQaApi)runtimeQaActionsRef.current=null;
      if (combatQaApi && (window as any).__COMBAT_QA__ === combatQaApi) delete (window as any).__COMBAT_QA__;
      moveMonsterRef.current=()=>{}; attackTargetRef.current=()=>{}; resetMonsterRef.current=()=>{};
      hoverQaApiRef.current=null;
      cameraCycleRef.current=()=>{};
      applyWorldQaCompositionRef.current=()=>{};
      unsubscribeGroundLoot?.();unsubscribeGroundLoot=null;
       for(const [id,visual] of [...groundDropVisuals]){visual.active=false;visual.root.parent?.remove(visual.root);markerGeometryDispose(visual.root);groundDropVisuals.delete(id);lootVisualDiagnostics.rootsRemoved+=1;}
       for(const [id,visual] of [...groundMoneyVisuals]){visual.active=false;visual.root.parent?.remove(visual.root);markerGeometryDispose(visual.root);groundMoneyVisuals.delete(id);}
      markerGeometryDispose(markerRoot);
      monsterRoots.forEach(root => markerGeometryDispose(root));
      qaGroundItemRoots.forEach(root => markerGeometryDispose(root));
      [...qaAttachmentRoots.values()].forEach(attachment=>markerGeometryDispose(attachment.root));
      if(activeArmorScene)markerGeometryDispose(activeArmorScene);
      markerGeometryDispose(monsterSelectionRing);
      groundLootHoverLabel.remove();altLootLabelLayer.remove();altLootLabelNodes.clear();
      if (element.contains(renderer.domElement)) element.removeChild(renderer.domElement);
    };
    }, [metadata.glb.sha256, points, monsters, player, playerEntry, initialFacing, mapId, stageAssetUrl, qaDestination, qaGroundItems, onGroundItemEvidence, onPickupSuccess, onMoneyPickupSuccess, onPlayerCombatFeedback, onCombatStateChange, qaHeldInputRef, combatQaEnabled, authorityStore, targetingOnly, playtestDebugEnabled,hoverQaActive]);

  const qaHandItems=(hand:'RHAND'|'LHAND')=>worldQaItemsForClass(player.className,hand).map((code:string)=>qaItemManifest.find(item=>item.canonicalCode===code)).filter((item:any)=>item?.generated?.equipped?.generated&&item.generated.equipped.validation?.valid);
  const qaArmorItems=qaItemManifest.filter(item=>QA_ARMOR_RUNTIME_CODES[player.className as keyof typeof QA_ARMOR_RUNTIME_CODES]?.includes(item.canonicalCode)&&item.generated?.armor?.[player.className]?.generated);
  const requestAuthorityEquipment=(slot:'RHAND'|'LHAND'|'ARMOR',code:string)=>{
    if(authorityEquipmentQaEnabled&&onAuthorityEquip){onAuthorityEquip(slot,code);return;}
    if(slot==='ARMOR')setArmorCode(code);
    else if(slot==='RHAND'){if(!worldQaCanEquipTogether(code,lhandCode))setLhandCode('NONE');setRhandCode(code);}
    else{if(!worldQaCanEquipTogether(rhandCode,code))setRhandCode('NONE');setLhandCode(code);}
  };
  const runPitchOcclusionQa=(action:'FIXTURE'|'INSPECT'|number)=>{
    const qa=runtimeQaActionsRef.current;
    if(!qa){setPitchOcclusionEvidence({status:'QA_API_NOT_READY'});return;}
    if(action==='FIXTURE'){
      const fixture=qa.teleportToMap19AcceptanceFixture?.();
      const pitch=qa.setSourceCameraPitchForTest?.(384);
      setPitchOcclusionEvidence({action,fixture,pitch,evidence:qa.inspectFighterOcclusion?.()??null});
      return;
    }
    if(typeof action==='number'){
      const pitch=qa.setSourceCameraPitchForTest?.(action);
      setPitchOcclusionEvidence({action:'PITCH',pitch,evidence:qa.inspectFighterOcclusion?.()??null});
      return;
    }
    setPitchOcclusionEvidence({action,evidence:qa.inspectFighterOcclusion?.()??null});
  };

  const currentMonsters=[...monsters.filter((entity:any)=>!respawnedMonsters.some(row=>row.gameplayEncounterRef&&row.gameplayEncounterRef===entity.gameplayEncounterRef)),...respawnedMonsters];
  const nameplateEntities=(selectedTarget?[selectedTarget,...currentMonsters.filter((entity:any)=>entity.id!==selectedTarget.id)]:currentMonsters.filter((entity:any)=>entity.spawnClassification==='PRISONIDLE_GAMEPLAY_ENCOUNTERS'||['slab','ancientw'].includes(entity.visualFixture?.mapSlug))).slice(0,6);
  return <>
    {mapId===19&&process.env.NODE_ENV==='development'&&<button type="button" data-testid="player-runtime-v2-toggle" style={{position:'fixed',right:12,top:12,zIndex:10000}} onClick={()=>{const control=(window as any).__PRISTON_RUNTIME_V2_PLAYER__;if(control)control.toggle();else console.warn('[player-visual-runtime] dev switch is not ready');}}>PLAYER RUNTIME: {playerRuntimeMode}</button>}
    {targetingOnly&&<details><summary>Live world runtime evidence</summary><pre style={{whiteSpace:'pre-wrap'}} data-testid="world-runtime-evidence">{JSON.stringify(runtimeEvidence)}</pre></details>}
    {!targetingOnly&&<div className="player-target-hud-shell"><MonsterTargetHud authorityStore={authorityStore} monsters={currentMonsters}/></div>}
    {!targetingOnly&&<PlayerMinimap snapshotRef={minimapSnapshotRef} mapName={mapDisplayName} expanded={minimapExpanded} visible={minimapVisible} onToggleExpanded={onToggleMinimapExpanded}/>}
    {targetingOnly&&authorityEquipmentQaEnabled&&<section className="panel" data-testid="world-qa-composition"><h3>World QA visual composition — canonical inventory equipment view</h3><label>QA RHAND item<select aria-label="World RHAND item" value={rhandCode} onChange={event=>requestAuthorityEquipment('RHAND',event.target.value)}><option value="NONE">NONE</option>{qaHandItems('RHAND').map((item:any)=><option key={item.canonicalCode} value={item.canonicalCode}>{item.canonicalCode} · {item.name} · source {player.className}/RHAND</option>)}</select></label><label>QA LHAND item<select aria-label="World LHAND item" value={lhandCode} onChange={event=>requestAuthorityEquipment('LHAND',event.target.value)}><option value="NONE">NONE</option>{qaHandItems('LHAND').map((item:any)=><option key={item.canonicalCode} value={item.canonicalCode}>{item.canonicalCode} · {item.name} · source {player.className}/LHAND</option>)}</select></label><label>QA armor body<select aria-label="World armor variant" value={armorCode} onChange={event=>requestAuthorityEquipment('ARMOR',event.target.value)}><option value="NONE">NONE</option>{qaArmorItems.map((item:any)=><option key={item.canonicalCode} value={item.canonicalCode}>{item.canonicalCode} · {item.name} · {player.className}</option>)}</select></label>{mapId===19&&qaGroundItems.length>=12&&<label>Ground-item set<select aria-label="Ground item QA set" value={groundItemSet} onChange={event=>setGroundItemSet(event.target.value as 'CORE_12'|'FULL_20')}><option value="CORE_12">12 visual sentinels</option><option value="FULL_20">all 20 (12 sentinels + 8 samples)</option></select></label>}<p>Accepted source class and slot contracts filter the catalog; canonical ownership and item requirements gate each equipment change.</p><p data-testid="world-composition-status">{JSON.stringify(compositionEvidence)}</p><details><summary>Composition position invariant and attachment</summary><pre style={{whiteSpace:'pre-wrap'}} data-testid="world-composition-evidence">{JSON.stringify(compositionEvidence)}</pre></details></section>}
    {targetingOnly&&<div className="viewer-controls" aria-label="Fighter and monster QA controls"><button type="button" onClick={() => cameraMode==='ORIGINAL' ? enterDebugCameraRef.current() : enterOriginalCameraRef.current()}>{`CAMERA: ${cameraMode}`}</button><button type="button" onClick={() => setFollowCamera(value => !value)}>Follow Camera: {cameraMode === 'ORIGINAL' ? 'SOURCE' : (followCamera ? 'ON' : 'OFF')}</button><button type="button" onClick={() => fitRef.current()}>FIT STAGE (DEBUG)</button>{monsters.length>0&&<><button type="button" onClick={()=>fitActorsRef.current()}>FIT ACTORS (DEBUG)</button><button type="button" disabled={!selectedTarget} onClick={()=>fitTargetRef.current()}>FIT TARGET (DEBUG)</button></>}{actorFitStatus&&<span role="status" data-testid="actor-fit-status">{actorFitStatus}</span>}<button type="button" onClick={()=>setQaPointerMoveMode(value=>value==='WALK'?'RUN':'WALK')}>{`QA CLICK MOVE: ${qaPointerMoveMode}`}</button><button type="button" onClick={() => enterOriginalCameraRef.current()}>RESET ORIGINAL CAMERA</button><button type="button" onClick={() => setLightingMode(value => value === 'BASE' ? 'NIGHT' : 'BASE')}>{`LIGHTING: ${lightingMode}`}</button>{['TEXTURED','VERTEX_COLOR_ONLY','UNLIT','WIREFRAME','NORMALS'].map(name=><button key={name} type="button" onClick={()=>setRenderMode(name)}>{name}</button>)}{['STAND','WALK','RUN'].map(name => <button key={name} type="button" onClick={() => setMotion(name)} aria-pressed={motion === name}>{name}</button>)}{mapId===19&&<><button type="button" onClick={()=>runPitchOcclusionQa('FIXTURE')}>QA FIXTURE / PITCH 384</button><button type="button" onClick={()=>runPitchOcclusionQa(40)}>PITCH MIN (40)</button><button type="button" onClick={()=>runPitchOcclusionQa(384)}>PITCH 384</button><button type="button" onClick={()=>runPitchOcclusionQa(976)}>PITCH MAX (976)</button><button type="button" onClick={()=>runPitchOcclusionQa('INSPECT')}>CAPTURE OCCLUSION</button></>}{monsters.map((entity,index)=><button key={entity.id} type="button" onClick={()=>selectMonsterRef.current(entity)}>TARGET {index+1}</button>)}<button type="button" onClick={() => clearMonsterRef.current()}>CLEAR TARGET</button>{mapId===19&&<><button type="button" onClick={() => moveMonsterRef.current('B')}>MONSTER A → B</button><button type="button" onClick={() => moveMonsterRef.current('C')}>MONSTER B → C</button><button type="button" onClick={() => resetMonsterRef.current()}>RESET MONSTER</button>{combatQaEnabled&&<><button type="button" onClick={()=>setCombatQa((window as any).__COMBAT_QA__?.prepareInRangeFixture?.()??{status:'COMBAT_QA_API_NOT_READY'})}>PREPARE COMBAT QA</button><button type="button" onClick={()=>attackTargetRef.current()}>ATTACK TARGET</button></>}</>}</div>}
    <div ref={host} className="stage-canvas" aria-label={`Real Map ${mapId} stage viewer`}>
      {floatingCombatTexts.map(event=><span key={event.id} ref={node=>{if(node)floatingCombatTextNodes.current.set(event.id,node);else floatingCombatTextNodes.current.delete(event.id);}}
        className={`combat-floating-text${event.kind==='MISS'?' combat-floating-text--miss':''}${event.kind==='PLAYER_DAMAGE'?' combat-floating-text--player-damage':''}`} data-testid="floating-combat-text" data-combat-kind={event.kind}>{event.text}</span>)}
      <div className="player-monster-nameplates" aria-hidden="true">{nameplateEntities.map((entity:any)=><div key={entity.id} ref={node=>{if(node)monsterNameplateNodes.current.set(entity.id,node);else monsterNameplateNodes.current.delete(entity.id);}} className="player-monster-nameplate" hidden>
        <div className="player-monster-nameplate__title"><span data-nameplate-aggro className="player-monster-nameplate__aggro"/><span data-nameplate-name>{entity.displayName??'Monsen'}</span><span data-nameplate-level className="player-monster-nameplate__level">Lv.{entity.level??7}</span></div>
        <div className="player-monster-nameplate__hp"><span data-nameplate-hp style={{width:'100%'}}/></div>
      </div>)}</div>
      {hoverQaActive&&<div className="hover-qa-markers" aria-hidden="true"><span className="hover-qa-marker" data-hover-qa-marker="A">A</span><span className="hover-qa-marker" data-hover-qa-marker="B">B</span></div>}
    </div>
    {hoverQaActive&&<aside className="hover-qa-panel" aria-label="Hover QA diagnostics">
      <header><strong>HOVER QA · DEV</strong><span>{hoverQaSnapshot.status??hoverQaStatus}</span><button type="button" onClick={()=>setHoverQaPanelExpanded(value=>!value)}>{hoverQaPanelExpanded?'MINIMIZAR':'ABRIR'}</button></header>
      {hoverQaPanelExpanded&&<div className="hover-qa-panel__body">
      <button type="button" className="hover-qa-prepare" disabled={!hoverQaApiRef.current?.ready?.()} onClick={()=>{
        const result=hoverQaApiRef.current?.prepare?.()??{status:'HOVER_QA_API_NOT_READY'};
        setHoverQaStatus(`${result.status}${result.reason?` · ${result.reason}`:''}`);
      }}>PREPARAR FIXTURE MAP19</button>
      <div className="hover-qa-distance"><strong>HOVER DISTANCE TEST · distância câmera→mob</strong>
        <div>{HOVER_QA_DISTANCE_PRESETS.map(distance=><button key={distance} type="button" disabled={!hoverQaSnapshot.mobs?.A} aria-pressed={hoverQaSnapshot.distancePreset===distance}
          onClick={()=>{const result=hoverQaApiRef.current?.setDistance?.(distance)??{status:'HOVER_QA_API_NOT_READY'};setHoverQaStatus(`${result.status}${result.cameraDistance?` · ${result.cameraDistance.toFixed(1)}`:''}`);}}>{distance}</button>)}</div>
      </div>
      <dl>
        <dt>Pointer</dt><dd>{hoverQaSnapshot.pointer?.clientX??'—'} / {hoverQaSnapshot.pointer?.clientY??'—'} · NDC {hoverQaSnapshot.pointer?.ndcX?.toFixed?.(3)??'—'} / {hoverQaSnapshot.pointer?.ndcY?.toFixed?.(3)??'—'}</dd>
        <dt>Raycast</dt><dd>{hoverQaSnapshot.raycast?.object??'none'} · {hoverQaSnapshot.raycast?.entityId??'null'} · {hoverQaSnapshot.raycast?.entityType??'—'} · {hoverQaSnapshot.raycast?.monsterName??'—'}</dd>
        <dt>Hover</dt><dd>{hoverQaSnapshot.hover?.entityId??'null'} · {hoverQaSnapshot.hover?.name??'—'} · distance {hoverQaSnapshot.hover?.distance?.toFixed?.(1)??'—'}</dd>
        <dt>Attack</dt><dd>{hoverQaSnapshot.attack?.entityId??'null'} · {hoverQaSnapshot.attack?.name??'—'}</dd>
        <dt>Outline</dt><dd>{hoverQaSnapshot.outline?.entityId??'null'} · visible {hoverQaSnapshot.outline?.visible?'yes':'no'} · intensity {hoverQaSnapshot.outline?.intensity?.toFixed?.(2)??'0.00'} / source {hoverQaSnapshot.outline?.sourceExpected?.toFixed?.(2)??'0.00'} · {hoverQaSnapshot.outline?.color??'rgba(255, 30, 0, 255)'} · active {hoverQaSnapshot.outline?.activeCount??0}</dd>
        <dt>Player</dt><dd>source {hoverQaSnapshot.player?.sourceXYZ?`${hoverQaSnapshot.player.sourceXYZ.x}, ${hoverQaSnapshot.player.sourceXYZ.y}, ${hoverQaSnapshot.player.sourceXYZ.z}`:'—'} · root {hoverQaSnapshot.player?.rootXYZ?.map?.((value:number)=>value.toFixed(2)).join(', ')??'—'}</dd>
        <dt>Camera</dt><dd>{hoverQaSnapshot.camera?.mode??cameraMode} · distance {hoverQaSnapshot.camera?.distance?.toFixed?.(1)??'—'} · pitch {hoverQaSnapshot.camera?.pitch??'—'}</dd>
        {(['A','B'] as const).map(label=>{const mob=hoverQaSnapshot.mobs?.[label];return <div className="hover-qa-mob" key={label}>
          <dt>MOB {label} SCREEN</dt><dd>{mob?.screenXY?`${mob.screenXY.x} / ${mob.screenXY.y}`:'—'} · {mob?.inFrustum?'VISIBLE / IN FRUSTUM':'NOT VISIBLE'} · {mob?.name??'—'}</dd>
          <small>{mob?.entityId??'entity —'} · canonical {mob?.canonicalId??'—'} · source {mob?.sourcePosition?`${mob.sourcePosition.x}, ${mob.sourcePosition.y}, ${mob.sourcePosition.z}`:'—'} · world {mob?.worldPosition?.x?.toFixed?.(2)??'—'}, {mob?.worldPosition?.y?.toFixed?.(2)??'—'}, {mob?.worldPosition?.z?.toFixed?.(2)??'—'}</small>
          <small>animation {mob?.animation??'—'} frame {mob?.animationFrame??'—'} · outline frame reference {mob?.outlineAnimationFrame??'—'} · visible {mob?.outlineVisible?'yes':'no'} · intensity {mob?.outlineIntensity?.toFixed?.(2)??'0.00'}</small>
          <small>camera distance {mob?.cameraDistance?.toFixed?.(1)??'—'} · source expected {mob?.sourceExpected?.toFixed?.(2)??'0.00'} · web actual {mob?.outlineIntensity?.toFixed?.(2)??'0.00'}</small>
        </div>;})}
        <dt>Alpha</dt><dd>{Array.isArray(hoverQaSnapshot.alphaCase)?`${hoverQaSnapshot.alphaCase.length} alpha-capable material(s): ${hoverQaSnapshot.alphaCase.map((material:any)=>material.name).join(', ')}`:hoverQaSnapshot.alphaCase??'AUDITING'}</dd>
        <dt>Rings</dt><dd>{hoverQaSnapshot.ringStatus??'disabled'}</dd>
      </dl>
      <section className="hover-qa-checklist"><strong>CHECKLIST MANUAL</strong>{HOVER_QA_CHECKLIST.map(item=><label key={item}><input type="checkbox" checked={Boolean(hoverQaChecklist[item])} onChange={event=>setHoverQaChecklist(current=>({...current,[item]:event.target.checked}))}/>{item}</label>)}</section>
      <p className="hover-qa-instructions">Mova o mouse fisicamente sobre A → terreno → B. Para atacar A, clique no modelo A normalmente quando estiver no alcance.</p>
      </div>}
    </aside>}
    {!targetingOnly?<div className="player-world-controls"><span>Clique em um monstro para selecioná-lo e atacar · clique no terreno para andar · clique no item no chão para pegá-lo</span><button type="button" data-testid="camera-cycle" onClick={()=>cameraCycleRef.current()}>Câmera · {sourceCameraModeName(cameraSourceMode)} (Z)</button></div>:<><p className="muted">{status} / stage load {metrics.loadMs ? `${metrics.loadMs.toFixed(0)} ms` : '…'} / first render {metrics.firstRenderMs ? `${metrics.firstRenderMs.toFixed(0)} ms` : '…'} / runtime triangles {metrics.triangles.toLocaleString()}</p><div className="object-debug"><strong>Real stage asset</strong><br/>bounds {metadata.bounds.min.map(value => value.toFixed(2)).join(', ')} → {metadata.bounds.max.map(value => value.toFixed(2)).join(', ')}<br/><strong>Selected target:</strong> {selectedTarget ? `SIM / ${targetState.targetEntityId} / ${selectedTarget.candidateId}` : 'NÃO'} / distance XZ: {targetDistanceDebug == null ? 'null' : targetDistanceDebug.toFixed(2)} / TARGETING_ONLY_NO_COMBAT<br/>Player pilot: {player.className} / {motion} / source X/Y/Z {debug.x.toFixed(1)}, {debug.y.toFixed(1)}, {debug.z.toFixed(1)} / heading {debug.heading.toFixed(0)} / current terrain: {debug.terrainValid?'SIM':'NÃO'} / runtime binding: {debug.initialized?'BOUND':'SPAWN-SEEDED; ASSETS LOADING'}<br/>Camera: {cameraMode} / source mode: {sourceCameraModeName(cameraSourceMode)} / ORIGINAL defaults: pitch 384, yaw 512, distance 400, near 20, dynamic far</div>{mapId===19&&<><div className="object-debug" data-testid="monster-movement-qa"><strong>Monsen movement QA</strong><br/>{JSON.stringify(monsterMovementQa)}<br/>logical cadence: {MONSTER_SOURCE_MAIN.characterMainHz} Hz / MoveAngle({MONSTER_SOURCE_MAIN.moveAngleStepWorld}) / source Main frame step {MONSTER_SOURCE_MAIN.frameStep}</div>{combatQaEnabled&&<div className="object-debug" data-testid="combat-qa"><strong>Combat QA (explicit QA route)</strong><br/>{JSON.stringify(combatQa)}<br/>accuracy, damage resolution, and canonical HP application run at accepted command time; animation events remain presentation-only.</div>}</> }<div className="object-debug"><strong>Camera diagnostics</strong><br/>position {cameraDiagnostics?.position?.map((value:number)=>value.toFixed(3)).join(', ') ?? '…'} / target {cameraDiagnostics?.target?.map((value:number)=>value.toFixed(3)).join(', ') ?? '…'} / distance {cameraDiagnostics?.distance?.toFixed?.(3) ?? '…'}<br/>forward {cameraDiagnostics?.forward?.map((value:number)=>value.toFixed(4)).join(', ') ?? '…'} / Player NDC {cameraDiagnostics?.playerNdc?.map((value:number)=>value.toFixed(4)).join(', ') ?? '…'} / dot {cameraDiagnostics?.dot?.toFixed?.(4) ?? '…'} / frustum {cameraDiagnostics?.visible == null ? '…' : cameraDiagnostics.visible ? 'SIM' : 'NÃO'} / nearest {cameraDiagnostics?.playerNearestDistance?.toFixed?.(3) ?? '…'} / near/far {cameraDiagnostics?.near ?? 20}/{cameraDiagnostics?.far ?? 4000}</div>{pitchOcclusionEvidence&&<div className="object-debug" data-testid="pitch-occlusion-evidence"><strong>Map 19 pitch and occlusion evidence</strong><br/>{JSON.stringify(pitchOcclusionEvidence)}</div>}<div className="object-debug"><strong>Spatial diagnostics</strong><br/>source model → world: `/256`; root offset: {spatialDiagnostics?.fighter?.rootGroundOffsetWorld ?? -2} world; model lift: {spatialDiagnostics?.fighter?.modelGroundLiftWorld?.toFixed?.(6) ?? '…'}<br/>spawn 0: {spatialDiagnostics?.fighter?.sourceSpawn0?.map((value:number)=>Number(value).toFixed(6)).join(', ') ?? '…'} / stationary frames: {spatialDiagnostics?.stationaryFrames ?? 0}/120<br/>rootY−terrain: {spatialDiagnostics?.fighter?.rootYMinusTerrain?.toFixed?.(6) ?? '…'} / worldBox minY−terrain: {spatialDiagnostics?.stationary?.[0]?.meshMinYMinusTerrain?.toFixed?.(6) ?? '…'} / meshMinY−rootY: {spatialDiagnostics?.stationary?.[0]?.meshMinYRelativeRoot?.toFixed?.(6) ?? '…'}</div></>}
    {!targetingOnly&&<p className="player-action-feedback" data-testid="player-action-feedback" role="status" aria-live="polite">{playerActionFeedback}</p>}
  </>;
}

export default memo(StageViewer);

function markerGeometryDispose(root?: THREE.Object3D) {
  root?.traverse(node => {
    if (node instanceof THREE.Mesh) {
      node.geometry.dispose();
      if (Array.isArray(node.material)) node.material.forEach(material => material.dispose());
      else node.material.dispose();
    }
  });
}

