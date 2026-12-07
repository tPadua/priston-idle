export const PRISONIDLE_RUNTIME_TRACE_CAPACITY = 200;
export const PRISONIDLE_PLAYTEST_COUNTER_KEYS = Object.freeze([
  'monsterChaseCount','monsterAttackCount','monsterImpactCount','monsterHitCount','monsterMissCount','playerDamageTaken',
  'starterKills','starterGoldEvents','starterGuaranteedGoldEvents','naturalMoneyEvents','groundMoneyPicked','groundItemsPicked','autoHuntTargetsAcquired',
  'autoHuntReturnCount','movementOwnerChanges','runMotionStarts','runtimeAnomalyCount'
]);

const copyRecord=value=>value&&typeof value==='object'?Array.isArray(value)?value.map(copyRecord):Object.fromEntries(Object.entries(value).map(([key,entry])=>[key,copyRecord(entry)])):value;
const finiteVector=value=>Array.isArray(value)&&value.length>=3&&value.slice(0,3).every(Number.isFinite);
const vectorDistance=(left,right)=>Math.hypot(left[0]-right[0],left[1]-right[1],left[2]-right[2]);
const emptyCounters=()=>Object.fromEntries(PRISONIDLE_PLAYTEST_COUNTER_KEYS.map(key=>[key,0]));
const ANOMALY_TYPES=new Set(['NON_FINITE_VALUE_DETECTED','EXTREME_POSITION_JUMP','EXTREME_CAMERA_JUMP','STAGE_ATTACHMENT_INVARIANT_FAILED',
  'CANVAS_PRESENTATION_INVARIANT_FAILED','CAMERA_SANITY_FAILED','UNEXPECTED_MAP_INSTANCE_TRANSITION','WORLD_PRESENTATION_ANOMALY']);

/** Bounded DEV observer. It records transitions and never mutates gameplay state.
 * @param {{capacity?:number,clock?:()=>number,context?:()=>any}} [options]
 */
export function createPrisonIdleRuntimeEventTrace({
  capacity=PRISONIDLE_RUNTIME_TRACE_CAPACITY,
  clock=()=>typeof performance!=='undefined'?performance.now():Date.now(),
  context=()=>({})
}={}){
  if(!Number.isInteger(capacity)||capacity<1)throw new RangeError('trace capacity must be a positive integer');
  const buffer=new Array(capacity);
  let nextSequence=1,size=0,previous=null,lastAnomaly=null,activeAnomalies=new Set();
  let counters=emptyCounters();
  const record=(type,details={})=>{
    if(typeof type!=='string'||!type)throw new TypeError('trace event type is required');
    const event=Object.freeze({sequence:nextSequence++,atMs:clock(),...copyRecord(context()),type,...copyRecord(details)});
    buffer[(event.sequence-1)%capacity]=event;size=Math.min(capacity,size+1);
    if(type==='MONSTER_CHASE_STARTED')counters.monsterChaseCount+=1;
    if(type==='MONSTER_ATTACK_STARTED')counters.monsterAttackCount+=1;
    if(type==='MONSTER_ATTACK_IMPACT'){
      counters.monsterImpactCount+=1;
      if(details.hit===true||details.status==='PLAYER_DAMAGED'||details.status==='PLAYER_DIED')counters.monsterHitCount+=1;
      if(details.hit===false||details.status==='MONSTER_ATTACK_MISSED')counters.monsterMissCount+=1;
      if(Number.isFinite(details.damage)&&details.damage>0)counters.playerDamageTaken+=1;
    }
    if(type==='STARTER_MONSTER_KILLED')counters.starterKills+=1;
    if(type==='STARTER_GOLD_GUARANTEED'){counters.starterGoldEvents+=1;counters.starterGuaranteedGoldEvents+=1;}
    if(type==='GROUND_MONEY_DROPPED')counters.naturalMoneyEvents+=1;
    if(type==='GROUND_MONEY_PICKED_UP')counters.groundMoneyPicked+=1;
    if(type==='GROUND_ITEM_PICKED_UP')counters.groundItemsPicked+=1;
    if(type==='AUTO_HUNT_TARGET_ACQUIRED')counters.autoHuntTargetsAcquired+=1;
    if(type==='AUTO_HUNT_RETURN_STARTED')counters.autoHuntReturnCount+=1;
    if(type==='MOVEMENT_OWNER_CHANGED')counters.movementOwnerChanges+=1;
    if(type==='RUN_MOTION_STARTED')counters.runMotionStarts+=1;
    if(ANOMALY_TYPES.has(type))counters.runtimeAnomalyCount+=1;
    return event;
  };
  const events=({limit=capacity,afterSequence=0}={})=>{
    const count=Math.max(0,Math.min(size,Math.trunc(limit))),firstSequence=nextSequence-size;
    const startSequence=Math.max(firstSequence,nextSequence-count,Math.trunc(afterSequence)+1),result=[];
    for(let sequence=startSequence;sequence<nextSequence;sequence++){
      const event=buffer[(sequence-1)%capacity];if(event?.sequence===sequence)result.push(event);
    }
    return result;
  };
  const observe=(snapshot,{playerJumpWorld=400,cameraJumpWorld=1600}={})=>{
    if(!snapshot||typeof snapshot!=='object')return [];
    const before=previous,preAnomalyEvents=events({limit:30}),emitted=[];
    const push=(type,details)=>emitted.push(record(type,details));
    const checkFinite=(key,value)=>{
      const bad=value!==null&&value!==undefined&&(Array.isArray(value)?value.some(entry=>!Number.isFinite(entry)):
        typeof value==='number'&&!Number.isFinite(value));
      const anomalyKey=`NON_FINITE:${key}`;
      if(bad&&!activeAnomalies.has(anomalyKey)){activeAnomalies.add(anomalyKey);push('NON_FINITE_VALUE_DETECTED',{field:key,value:copyRecord(value)});}
      else if(!bad)activeAnomalies.delete(anomalyKey);
      return !bad;
    };
    const checkJump=(key,current,prior,threshold,type='EXTREME_POSITION_JUMP')=>{
      if(!finiteVector(current)||!finiteVector(prior))return;
      const distance=vectorDistance(current,prior),anomalyKey=`${type}:${key}`;
      if(distance>threshold&&!activeAnomalies.has(anomalyKey)){
        activeAnomalies.add(anomalyKey);push(type,{field:key,distance,threshold,from:prior,to:current});
      }else if(distance<=threshold)activeAnomalies.delete(anomalyKey);
    };
    for(const [key,value] of Object.entries({
      'player.canonicalFixed':snapshot.player?.canonicalFixed,'player.world':snapshot.player?.world,'player.render':snapshot.player?.render,
      'camera.position':snapshot.camera?.position,'camera.target':snapshot.camera?.target,'camera.near':snapshot.camera?.near,
      'camera.far':snapshot.camera?.far,'camera.fov':snapshot.camera?.fov,'camera.zoom':snapshot.camera?.zoom,
      'canvas.width':snapshot.canvas?.width,'canvas.height':snapshot.canvas?.height
    }))checkFinite(key,value);
    const cameraValues=[snapshot.camera?.near,snapshot.camera?.far,snapshot.camera?.fov,snapshot.camera?.zoom];
    const cameraValid=finiteVector(snapshot.camera?.position)&&finiteVector(snapshot.camera?.target)&&cameraValues.every(Number.isFinite)&&
      snapshot.camera.near>0&&snapshot.camera.far>snapshot.camera.near&&snapshot.camera.fov>0&&snapshot.camera.fov<180&&snapshot.camera.zoom>0;
    const cameraInvalidKey='CAMERA_SANITY_FAILED';
    if(!cameraValid&&!activeAnomalies.has(cameraInvalidKey)){
      activeAnomalies.add(cameraInvalidKey);push('CAMERA_SANITY_FAILED',{near:snapshot.camera?.near??null,far:snapshot.camera?.far??null,
        fov:snapshot.camera?.fov??null,zoom:snapshot.camera?.zoom??null,position:snapshot.camera?.position??null,target:snapshot.camera?.target??null});
    }else if(cameraValid)activeAnomalies.delete(cameraInvalidKey);
    if(before){
      checkJump('player.world',snapshot.player?.world,before.player?.world,playerJumpWorld);
      checkJump('camera.position',snapshot.camera?.position,before.camera?.position,cameraJumpWorld,'EXTREME_CAMERA_JUMP');
      checkJump('camera.target',snapshot.camera?.target,before.camera?.target,cameraJumpWorld,'EXTREME_CAMERA_JUMP');
      if(snapshot.mapInstanceId!==before.mapInstanceId){
        push('MAP_INSTANCE_CHANGED',{from:before.mapInstanceId??null,to:snapshot.mapInstanceId??null});
        const key='UNEXPECTED_MAP_INSTANCE_TRANSITION';
        const expectedMapChange=snapshot.mapTransitionExpected===true||snapshot.mapId!==before.mapId;
        if(!expectedMapChange&&!activeAnomalies.has(key)){activeAnomalies.add(key);push(key,{from:before.mapInstanceId??null,to:snapshot.mapInstanceId??null});}
        else if(expectedMapChange)activeAnomalies.delete(key);
      }else activeAnomalies.delete('UNEXPECTED_MAP_INSTANCE_TRANSITION');
      if(snapshot.player?.owner!==before.player?.owner)push('MOVEMENT_OWNER_CHANGED',{from:before.player?.owner??'NONE',to:snapshot.player?.owner??'NONE',generation:snapshot.player?.movementIntentGeneration??null});
      if(snapshot.player?.lastMoveResult==='MOVE_REJECTED'&&before.player?.lastMoveResult!=='MOVE_REJECTED')push('MOVE_REJECTED',{source:'PLAYER_MOVEMENT_TICK'});
      if(snapshot.autoHunt?.state!==before.autoHunt?.state)push('AUTO_HUNT_STATE_CHANGED',{from:before.autoHunt?.state??'OFF',to:snapshot.autoHunt?.state??'OFF'});
      if(snapshot.world?.stageRootAttached!==before.world?.stageRootAttached)push(snapshot.world?.stageRootAttached?'STAGE_ROOT_ATTACHED':'STAGE_ROOT_DETACHED',{});
      if(snapshot.world?.stageRootVisible!==before.world?.stageRootVisible)push('STAGE_VISIBILITY_CHANGED',{visible:snapshot.world?.stageRootVisible??false});
      if(snapshot.canvas?.visible!==before.canvas?.visible)push('CANVAS_PRESENTATION_CHANGED',{visible:snapshot.canvas?.visible??false,
        width:snapshot.canvas?.width??0,height:snapshot.canvas?.height??0,hiddenAncestor:snapshot.canvas?.hiddenAncestor??null});
      if(snapshot.player?.hp!==before.player?.hp)push('PLAYER_HP_CHANGED',{from:before.player?.hp??null,to:snapshot.player?.hp??null});
      if(snapshot.camera?.mode!==before.camera?.mode)push('CAMERA_MODE_CHANGED',{from:before.camera?.mode??null,to:snapshot.camera?.mode??null});
      if(['near','far','fov','zoom'].some(key=>snapshot.camera?.[key]!==before.camera?.[key]))
        push('CAMERA_PROJECTION_CHANGED',{before:{near:before.camera?.near??null,far:before.camera?.far??null,fov:before.camera?.fov??null,zoom:before.camera?.zoom??null},
          after:{near:snapshot.camera?.near??null,far:snapshot.camera?.far??null,fov:snapshot.camera?.fov??null,zoom:snapshot.camera?.zoom??null}});
      const previousMonsters=new Map((before.monsters??[]).map(monster=>[monster.id,monster]));
      for(const monster of snapshot.monsters??[]){
        const prior=previousMonsters.get(monster.id);if(!prior)continue;
        if(monster.state!==prior.state){
          push('MONSTER_STATE_CHANGED',{entityId:monster.id,from:prior.state,to:monster.state});
          if(monster.state==='CHASE')push('MONSTER_CHASE_STARTED',{entityId:monster.id});
          if(monster.state==='ATTACK')push('MONSTER_ATTACK_STARTED',{entityId:monster.id,attackCycleId:monster.attackCycleId??null});
        }
        if(monster.hp!==prior.hp)push('MONSTER_HP_CHANGED',{entityId:monster.id,from:prior.hp??null,to:monster.hp??null});
      }
    }
    const stageReady=snapshot.world?.stageReady===true;
    const stageUnavailable=stageReady&&(snapshot.world?.stageRootAttached!==true||snapshot.world?.stageRootVisible!==true);
    const stageKey='STAGE_NOT_VISIBLE_OR_ATTACHED';
    if(stageUnavailable&&!activeAnomalies.has(stageKey)){
      activeAnomalies.add(stageKey);push('STAGE_ATTACHMENT_INVARIANT_FAILED',{attached:snapshot.world?.stageRootAttached??false,visible:snapshot.world?.stageRootVisible??false});
    }else if(!stageUnavailable)activeAnomalies.delete(stageKey);
    const canvasUnavailable=stageReady&&(snapshot.canvas?.connected!==true||snapshot.canvas?.visible!==true||
      !Number.isFinite(snapshot.canvas?.width)||!Number.isFinite(snapshot.canvas?.height)||snapshot.canvas.width<=0||snapshot.canvas.height<=0||
      snapshot.canvas?.cssHidden===true);
    const canvasKey='CANVAS_NOT_PRESENTED';
    if(canvasUnavailable&&!activeAnomalies.has(canvasKey)){
      activeAnomalies.add(canvasKey);push('CANVAS_PRESENTATION_INVARIANT_FAILED',{connected:snapshot.canvas?.connected??false,visible:snapshot.canvas?.visible??false,
        width:snapshot.canvas?.width??null,height:snapshot.canvas?.height??null,hiddenAncestor:snapshot.canvas?.hiddenAncestor??null,cssHidden:snapshot.canvas?.cssHidden??false});
    }else if(!canvasUnavailable)activeAnomalies.delete(canvasKey);
    const presentationAnomaly=stageReady&&(stageUnavailable||canvasUnavailable||!cameraValid);
    const presentationKey='WORLD_PRESENTATION_ANOMALY';
    if(presentationAnomaly&&!activeAnomalies.has(presentationKey)){
      activeAnomalies.add(presentationKey);push(presentationKey,{stageUnavailable,canvasUnavailable,cameraInvalid:!cameraValid,
        note:'Presentation invariant diagnostic only; it does not detect every black-screen cause.'});
    }else if(!presentationAnomaly)activeAnomalies.delete(presentationKey);
    previous=copyRecord(snapshot);
    const anomalyEvents=emitted.filter(event=>ANOMALY_TYPES.has(event.type));
    if(anomalyEvents.length){
      const trigger=anomalyEvents.at(-1);
      lastAnomaly=Object.freeze({capturedAtMs:trigger.atMs,type:trigger.type,event:trigger,previousEvents:preAnomalyEvents,
        snapshot:Object.freeze({mapId:snapshot.mapId??null,mapInstanceId:snapshot.mapInstanceId??null,player:copyRecord(snapshot.player??null),
          autoHunt:copyRecord(snapshot.autoHunt??null),camera:copyRecord(snapshot.camera??null),world:copyRecord(snapshot.world??null),
          canvas:copyRecord(snapshot.canvas??null),nearestMonster:copyRecord(snapshot.nearestMonster??snapshot.monsters?.[0]??null)})});
    }
    return emitted;
  };
  const getAnomalies=()=>[...activeAnomalies];
  return Object.freeze({
    capacity,record,observe,events,last:(count=1)=>events({limit:count}),
    summary:()=>Object.freeze({capacity,size,nextSequence,lastSequence:nextSequence-1,activeAnomalies:getAnomalies(),counters:Object.freeze({...counters})}),
    counters:()=>Object.freeze({...counters}),
    lastAnomaly:()=>lastAnomaly?copyRecord(lastAnomaly):null,
    clear:()=>{buffer.fill(undefined);size=0;previous=null;lastAnomaly=null;activeAnomalies.clear();counters=emptyCounters();return {status:'RUNTIME_TRACE_CLEARED'};},
    resetCounters:()=>{counters=emptyCounters();return Object.freeze({...counters});}
  });
}
