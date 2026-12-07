export const MENU_STATES=Object.freeze({BOOT:'BOOT',LOGIN:'LOGIN',SERVER_SELECT:'SERVER_SELECT',CHARACTER_SELECT:'CHARACTER_SELECT',RACE_SELECT:'RACE_SELECT',JOB_SELECT:'JOB_SELECT',FACE_SELECT:'FACE_SELECT',CREATE_CONFIRM:'CREATE_CONFIRM',DELETE_CONFIRM:'DELETE_CONFIRM',LOADING:'LOADING',GAME_BOOT_REQUESTED:'GAME_BOOT_REQUESTED'});
export const ORIGINAL_LOGICAL_SIZE=Object.freeze({width:800,height:600});
const back={LOGIN:'BOOT',SERVER_SELECT:'LOGIN',CHARACTER_SELECT:'SERVER_SELECT',RACE_SELECT:'CHARACTER_SELECT',JOB_SELECT:'RACE_SELECT',FACE_SELECT:'JOB_SELECT',CREATE_CONFIRM:'FACE_SELECT',DELETE_CONFIRM:'CHARACTER_SELECT'};
export function transitionMenu(state,event,context={}){
  if(event==='BACK')return back[state]??state;
  const table={BOOT:{CONTINUE:'LOGIN'},LOGIN:{SUBMIT:'SERVER_SELECT'},SERVER_SELECT:{CONFIRM:'CHARACTER_SELECT'},CHARACTER_SELECT:{CREATE:'RACE_SELECT',DELETE:'DELETE_CONFIRM',START:'LOADING'},RACE_SELECT:{CONFIRM:'JOB_SELECT'},JOB_SELECT:{CONFIRM:'FACE_SELECT'},FACE_SELECT:{CONFIRM:'CREATE_CONFIRM'},CREATE_CONFIRM:{CONFIRM:'CHARACTER_SELECT',CANCEL:'FACE_SELECT'},DELETE_CONFIRM:{CONFIRM:'CHARACTER_SELECT',CANCEL:'CHARACTER_SELECT'},LOADING:{READY:'GAME_BOOT_REQUESTED'}};
  const next=table[state]?.[event];
  if(!next)return state;
  if(state==='CHARACTER_SELECT'&&event==='START'&&!context.selectedCharacterId)return state;
  return next;
}
export function computeMenuScale(viewportWidth,viewportHeight){const scale=Math.min(viewportWidth/800,viewportHeight/600);return{scale,offsetX:(viewportWidth-800*scale)/2,offsetY:(viewportHeight-600*scale)/2,width:800*scale,height:600*scale};}
export function clientToMenuPoint(clientX,clientY,rect){const fit=computeMenuScale(rect.width,rect.height);return{x:(clientX-rect.left-fit.offsetX)/fit.scale,y:(clientY-rect.top-fit.offsetY)/fit.scale};}
export function menuRectToClient(rect,viewportWidth,viewportHeight){const fit=computeMenuScale(viewportWidth,viewportHeight);return{x:fit.offsetX+rect.x*fit.scale,y:fit.offsetY+rect.y*fit.scale,width:rect.width*fit.scale,height:rect.height*fit.scale};}
