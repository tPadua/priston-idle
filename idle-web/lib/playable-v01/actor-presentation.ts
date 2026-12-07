import * as THREE from 'three';
import {decodePWebMonsterPose,selectPWebMonsterSample} from '../runtime-v2/pweb-monster-runtime';
import type {PWebMonsterAsset} from '../runtime-v2/pweb-monster-asset';

export type ActorSelection={id:string;kind:'npc'|'monster'|'player'|'companion';name:string;level?:number;hp?:number;maxHp?:number;questMarker?:'?'|'target'};
export type ActorView=ActorSelection&{object:THREE.Object3D;position:{x:number;y:number;z:number};height:number};
const heights=new WeakMap<PWebMonsterAsset,number>();
const groundOffsets=new WeakMap<PWebMonsterAsset,number>();
/** Measure the declared idle pose: bind-pose mesh bounds are wrong for these bone shaders. */
export function actorIdleHeight(asset:PWebMonsterAsset):number{
  const cached=heights.get(asset);if(cached!==undefined)return cached;
  const clip=asset.metadata.clips?.stand??Object.values(asset.metadata.clips??{})[0];if(!clip)return 44;
  const pose=decodePWebMonsterPose(asset,clip,selectPWebMonsterSample(clip,0)),bytes=new DataView(asset.bytes);
  let low=Infinity,high=-Infinity;
  for(let i=0;i<asset.metadata.vertexCount;i++){const at=i*24,bone=bytes.getUint8(at+23)*12,y=pose[bone+4]*bytes.getFloat32(at,true)+pose[bone+5]*bytes.getFloat32(at+4,true)+pose[bone+6]*bytes.getFloat32(at+8,true)+pose[bone+7];low=Math.min(low,y);high=Math.max(high,y);}
  const height=Number.isFinite(high-low)?Math.max(10,high-low):44;heights.set(asset,height);groundOffsets.set(asset,Number.isFinite(low)?-low:0);return height;
}
export function actorIdleGroundOffset(asset:PWebMonsterAsset):number{actorIdleHeight(asset);return groundOffsets.get(asset)??0;}

/** One extra view of the existing animated object: no second renderer or copied model/textures. */
export class ActorPortraitRenderer{
  private camera=new THREE.PerspectiveCamera(28,1,1,400);
  private viewport=new THREE.Vector4();private scissor=new THREE.Vector4();private clearColor=new THREE.Color();
  private background=new THREE.Color(30/255,30/255,30/255);
  private look=new THREE.Vector3();private forward=new THREE.Vector3();private quaternion=new THREE.Quaternion();
  render(renderer:THREE.WebGLRenderer,view:ActorView,frame:HTMLElement):void{
    const canvasRect=renderer.domElement.getBoundingClientRect(),rect=frame.getBoundingClientRect();
    const size=Math.min(rect.width,rect.height);if(size<4||!view.object.visible)return;
    const x=rect.left-canvasRect.left,y=canvasRect.height-(rect.bottom-canvasRect.top);
    renderer.getViewport(this.viewport);renderer.getScissor(this.scissor);renderer.getClearColor(this.clearColor);
    const scissorTest=renderer.getScissorTest(),autoClear=renderer.autoClear,alpha=renderer.getClearAlpha();
    try{
      renderer.autoClear=false;renderer.setScissorTest(true);renderer.setViewport(x,y,size,size);renderer.setScissor(x,y,size,size);
      renderer.setClearColor(this.background,199/255);renderer.clear(true,true,false);
      const height=Math.max(26,Number.isFinite(view.height)?view.height:44);
      const halfFov=THREE.MathUtils.degToRad(this.camera.fov)/2;
      const distance=height/(2*Math.tan(halfFov))*1.18;
      this.look.set(view.position.x,view.position.y+height/2,view.position.z);
      view.object.getWorldQuaternion(this.quaternion);this.forward.set(0,0,1).applyQuaternion(this.quaternion);
      this.camera.position.set(this.look.x+this.forward.x*distance,this.look.y+height*.06,this.look.z+this.forward.z*distance);
      this.camera.near=Math.max(.1,distance-height*2);this.camera.far=Math.max(400,distance+height*4);this.camera.updateProjectionMatrix();this.camera.lookAt(this.look);this.camera.updateMatrixWorld();
      renderer.render(view.object,this.camera);
    }finally{
      renderer.setClearColor(this.clearColor,alpha);renderer.setViewport(this.viewport);renderer.setScissor(this.scissor);renderer.setScissorTest(scissorTest);renderer.autoClear=autoClear;
    }
  }
}

/** Cheap DOM labels projected from real world actors, with stable nodes and no React frame updates. */
export class ActorNameplates{
  private entries=new Map<string,HTMLButtonElement>();private projected=new THREE.Vector3();
  private host:HTMLElement;
  private select:(actor:ActorSelection)=>void;
  constructor(host:HTMLElement,select:(actor:ActorSelection)=>void){this.host=host;this.select=select;}
  update(views:readonly ActorView[],camera:THREE.Camera,width:number,height:number,player:{x:number;z:number},selectedId?:string,portraitBounds?:{left:number;right:number;top:number;bottom:number}):void{
    const live=new Set<string>();
    for(const view of views){
      live.add(view.id);let label=this.entries.get(view.id);
      if(!label){label=document.createElement('button');label.type='button';label.className='pv-world-name';label.dataset.kind=view.kind;label.addEventListener('pointerdown',event=>event.stopPropagation());label.addEventListener('click',event=>{event.stopPropagation();this.select({id:view.id,kind:view.kind,name:view.name,level:view.level});});this.host.append(label);this.entries.set(view.id,label);}
      let name=label.querySelector<HTMLSpanElement>('.pv-actor-name');
      if(!name){name=document.createElement('span');name.className='pv-actor-name';label.append(name);}
      if(name.textContent!==view.name)name.textContent=view.name;
      let marker=label.querySelector<HTMLSpanElement>('.pv-quest-marker');
      if(view.questMarker){if(!marker){marker=document.createElement('span');marker.className='pv-quest-marker';marker.setAttribute('aria-hidden','true');label.prepend(marker);}marker.dataset.type=view.questMarker;marker.textContent=view.questMarker==='target'?'◆':'?';}
      else marker?.remove();
      label.setAttribute('aria-label',`Selecionar ${view.name}${view.questMarker?' · objetivo de missão':''}`);label.dataset.selected=String(view.id===selectedId);
      this.projected.set(view.position.x,view.position.y+view.height+8,view.position.z).project(camera);
      const distance=Math.hypot(view.position.x-player.x,view.position.z-player.z);
      const x=(this.projected.x+1)*width/2,y=(1-this.projected.y)*height/2;
      const overlapsPortrait=portraitBounds&&x+100>portraitBounds.left&&x-100<portraitBounds.right&&y>portraitBounds.top&&y-24<portraitBounds.bottom;
      const shown=!overlapsPortrait&&this.projected.z>=-1&&this.projected.z<=1&&Math.abs(this.projected.x)<1.1&&Math.abs(this.projected.y)<1.1&&(distance<700||view.id===selectedId);
      label.hidden=!shown;if(shown)label.style.transform=`translate(${x}px,${y}px) translate(-50%,-100%)`;
    }
    for(const [id,label]of this.entries)if(!live.has(id)){label.remove();this.entries.delete(id);}
  }
  dispose(){for(const label of this.entries.values())label.remove();this.entries.clear();}
}
