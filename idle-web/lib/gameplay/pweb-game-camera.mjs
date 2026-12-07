// Current public PWeb bundle, 2026-11-06: Qje/placeCamera, mouseCamera and frameStep.
// Angles here are renderer radians; the movement controller retains source headings.
const U=Math.PI*2/4096,clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
export const PWEB_CAMERA_MODES=Object.freeze(['Livre','Automática','Fixa']);
export const PWEB_GAME_CAMERA=Object.freeze({fov:180/4.4,near:20,far:4000,distance:400,minDistance:34,maxDistance:690,pitch:384*U,minPitch:48*U,maxPitch:976*U,targetY:32,groundProbeAbove:150,groundMargin:12});
export function createPWebCameraState({mode=0,heading=0}={}){
  return {mode:[0,1,2].includes(mode)?mode:0,yaw:mode===2?-512*U:Math.PI-heading*U,pitch:PWEB_GAME_CAMERA.pitch,distance:400,currentDistance:400,pitchTarget:null,zoomTarget:0,rotatePending:0,automatic:true};
}
export function cyclePWebCameraMode(state){const mode=(state.mode+1)%3;return {...state,mode,automatic:true,...(mode===2?{yaw:-512*U}:{})};}
const toward=(from,to,step)=>Math.abs(to-from)<=step?to:from+Math.sign(to-from)*step;
export function stepPWebCamera(state,input={},ticks=1,player={}){
  const next={...state};
  for(let tick=0;tick<Math.max(0,Math.trunc(ticks));tick++){
    const rotate=(Number(!!input.right)-Number(!!input.left))*16*U;
    if(rotate){next.yaw+=rotate;next.automatic=false;}
    const tilt=(Number(!!input.pageUp||!!input.down&&!!input.ctrl)-Number(!!input.pageDown||!!input.up&&!!input.ctrl))*16*U;
    if(tilt){next.pitch=clamp(next.pitch+tilt,48*U,976*U);next.pitchTarget=null;}
    if(!input.ctrl)next.distance=clamp(next.distance+(Number(!!input.down)-Number(!!input.up))*8,34,690);
    if(next.zoomTarget){next.distance=toward(next.distance,next.zoomTarget,12);if(next.distance===next.zoomTarget)next.zoomTarget=0;}
    if(next.rotatePending){const move=clamp(Math.floor(next.rotatePending/16),-32,32);next.yaw-=move*U;next.rotatePending-=move;if(move===0||Math.sign(move)!==Math.sign(next.rotatePending))next.rotatePending=0;next.automatic=next.rotatePending===0;}
    if(next.pitchTarget!==null){next.pitch=toward(next.pitch,next.pitchTarget,8*U);if(next.pitch===next.pitchTarget){next.pitchTarget=null;next.automatic=true;}}
    if(next.mode===2){next.distance=next.currentDistance=400;next.pitch=384*U;next.pitchTarget=null;next.zoomTarget=0;}
    next.currentDistance=toward(next.currentDistance,next.distance,next.zoomTarget?100:8);
    if(next.mode===1&&next.automatic&&player.moving&&Number.isFinite(player.heading)){
      const current=-next.yaw/U,desired=2048+player.heading;
      let delta=((current-desired)%4096+4096)%4096;if(delta>=2048)delta-=4096;
      if(Math.abs(delta)>256&&Math.abs(delta)<1204)next.yaw=-(current-Math.sign(delta)*Math.max(4,Math.abs(delta)/64))*U;
    }
  }
  return next;
}
export function wheelPWebCamera(state,event){
  const {deltaY=0,deltaX=0,deltaMode=0,ctrlKey=false}=typeof event==='number'?{deltaY:event}:event;
  if(![deltaY,deltaX].every(Number.isFinite)||!deltaY&&!deltaX)return state;
  const next={...state};
  if(ctrlKey)next.distance=clamp(next.distance+deltaY*4,34,690);
  else if(deltaMode===0&&(deltaX!==0||Math.abs(deltaY)<40||!Number.isInteger(deltaY))){next.yaw+=deltaX*.006;next.pitch=clamp(next.pitch-deltaY*.004,48*U,976*U);next.pitchTarget=null;}
  else if(deltaY){next.pitchTarget=clamp((next.pitchTarget??next.pitch)-Math.sign(deltaY)*120*U,48*U,976*U);next.automatic=false;}
  return next;
}
export function dragPWebCamera(state,dx,dy){
  if(![dx,dy].every(Number.isFinite))return state;
  return {...state,zoomTarget:dy?clamp((state.zoomTarget||state.distance)-dy*4,100,440):state.zoomTarget,rotatePending:state.rotatePending+clamp(dx*8,-256,256),automatic:false};
}
export function pwebCameraPose(position,state,aspect=16/9,getGroundHeight){
  if(![position.x,position.y,position.z].every(Number.isFinite))throw new TypeError('Camera position must be finite');
  const target={x:position.x,y:position.y+32,z:position.z},horizontal=Math.cos(state.pitch)*state.currentDistance;
  const camera={x:target.x+Math.sin(state.yaw)*horizontal,y:target.y+Math.sin(state.pitch)*state.currentDistance,z:target.z+Math.cos(state.yaw)*horizontal};
  const floor=getGroundHeight?.(camera.x,camera.z,target.y+150);if(Number.isFinite(floor)&&camera.y<floor+12)camera.y=floor+12;
  return {camera,target,fovDegrees:180/4.4,near:20,far:4000};
}

