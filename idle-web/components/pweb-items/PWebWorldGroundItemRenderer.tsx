'use client';

import * as THREE from 'three';
import {useEffect,useRef,useState} from 'react';
import {PWebBonePool} from '@/lib/runtime-v2/pweb-bone-pool';
import {createPWebFighterMaterial,loadPWebTexture} from '@/lib/runtime-v2/pweb-material';
import {decodePWebRigidItemPose} from '@/lib/runtime-v2/pweb-attachments';
import {createPWebRigidItemGeometry,loadPWebRigidItemAsset,resolvePWebRigidItemTextureUrl,type PWebRigidItemCode} from '@/lib/runtime-v2/pweb-rigid-item-loader';
import type {PWebGroundItemState} from '@/lib/pweb-items/item-system';

/** Isolated world presenter. The host owns item authority and supplies resolved terrain height. */
export function PWebWorldGroundItemRenderer({item,groundHeight,selected=false,hovered=false,onSelect,onHoverChange}:{item:PWebGroundItemState;groundHeight:number;selected?:boolean;hovered?:boolean;onSelect?:(instanceId:string)=>void;onHoverChange?:(instanceId:string|null)=>void}){
  const host=useRef<HTMLDivElement>(null),onSelectRef=useRef(onSelect),onHoverRef=useRef(onHoverChange),selectedRef=useRef(selected),hoveredRef=useRef(hovered);
  const [status,setStatus]=useState('loading public item model');
  useEffect(()=>{onSelectRef.current=onSelect;},[onSelect]);
  useEffect(()=>{onHoverRef.current=onHoverChange;},[onHoverChange]);
  useEffect(()=>{selectedRef.current=selected;},[selected]);
  useEffect(()=>{hoveredRef.current=hovered;},[hovered]);
  useEffect(()=>{
    const element=host.current;if(!element)return;
    const controller=new AbortController();let disposed=false,renderer:THREE.WebGLRenderer|undefined,geometry:THREE.BufferGeometry|undefined,pool:PWebBonePool|undefined,allocation:ReturnType<PWebBonePool['allocate']>|undefined,materials:THREE.ShaderMaterial[]=[],textures:THREE.Texture[]=[],group:THREE.Group|undefined,selectionBox:THREE.BoxHelper|undefined;
    const scene=new THREE.Scene();scene.background=new THREE.Color(0x10181d);scene.add(new THREE.HemisphereLight(0xe0ebf2,0x343a34,1.6));const light=new THREE.DirectionalLight(0xfff1d1,1.4);light.position.set(3,8,5);scene.add(light);
    const width=Math.max(1,element.clientWidth),height=Math.max(1,element.clientHeight);const camera=new THREE.PerspectiveCamera(38,width/height,.05,10000);
    try{renderer=new THREE.WebGLRenderer({antialias:true,alpha:false,powerPreference:'low-power'});renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1));renderer.setSize(width,height,false);renderer.setClearColor(0x10181d,1);renderer.domElement.style.cssText='width:100%;height:100%;display:block';element.replaceChildren(renderer.domElement);}
    catch(error){setStatus(`WebGL unavailable: ${error instanceof Error?error.message:String(error)}`);return;}
    const resize=()=>{if(!renderer)return;const w=Math.max(1,element.clientWidth),h=Math.max(1,element.clientHeight);renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();};const observer=new ResizeObserver(resize);observer.observe(element);
    let mesh:THREE.Mesh|undefined;
    const hit=(event:PointerEvent)=>{if(!renderer||!mesh)return false;const rect=renderer.domElement.getBoundingClientRect(),pointer=new THREE.Vector2((event.clientX-rect.left)/rect.width*2-1,-((event.clientY-rect.top)/rect.height)*2+1),raycaster=new THREE.Raycaster();raycaster.setFromCamera(pointer,camera);return raycaster.intersectObject(mesh,false).length>0;};
    let wasHovered=false;
    const move=(event:PointerEvent)=>{const next=hit(event);renderer!.domElement.style.cursor=next?'pointer':'default';if(next!==wasHovered){wasHovered=next;onHoverRef.current?.(next?item.instanceId:null);}};
    const leave=()=>{renderer!.domElement.style.cursor='default';if(wasHovered){wasHovered=false;onHoverRef.current?.(null);}};
    const click=(event:PointerEvent)=>{if(hit(event))onSelectRef.current?.(item.instanceId);};
    renderer.domElement.addEventListener('pointermove',move);renderer.domElement.addEventListener('pointerleave',leave);
    renderer.domElement.addEventListener('pointerup',click);
    renderer.setAnimationLoop(()=>{if(selectionBox&&group){selectionBox.visible=selectedRef.current||hoveredRef.current;selectionBox.update();}renderer?.render(scene,camera);});
    void (async()=>{
      try{
        if(item.definitionCode!=='WA108'&&item.definitionCode!=='DS101'){setStatus(`model unavailable · PWeb rigid item asset is not established for ${item.definitionCode}`);return;}
        const code=item.definitionCode as PWebRigidItemCode;
        const asset=await loadPWebRigidItemAsset(code,{signal:controller.signal});if(disposed)return;
        geometry=createPWebRigidItemGeometry(asset.metadata,asset.bytes);pool=new PWebBonePool();allocation=pool.allocate(1,`world-item:${item.instanceId}`);pool.write(allocation,decodePWebRigidItemPose(asset.metadata,asset.bytes));pool.flushUploads();
        textures=await Promise.all(asset.metadata.materials.map(async material=>{const loaded=await loadPWebTexture(resolvePWebRigidItemTextureUrl(material.texture),controller.signal);loaded.texture.name=material.texture;return loaded.texture;}));if(disposed)return;
        materials=asset.metadata.materials.map((_material,index)=>createPWebFighterMaterial(textures[index],pool!.texture,allocation!));mesh=new THREE.Mesh(geometry,materials);mesh.name=`ground-item-${item.definitionCode}`;mesh.frustumCulled=false;group=new THREE.Group();group.name=`ground-record-${item.instanceId}`;group.position.set(item.position.x,groundHeight,item.position.z);group.add(mesh);scene.add(group);
        geometry.computeBoundingSphere();const sphere=geometry.boundingSphere!,radius=Math.max(.1,sphere.radius);const target=new THREE.Vector3(item.position.x+ sphere.center.x,groundHeight+sphere.center.y,item.position.z+sphere.center.z);camera.position.copy(target).add(new THREE.Vector3(radius*2.6,radius*1.8,radius*2.6));camera.lookAt(target);camera.near=Math.max(.01,radius/100);camera.far=Math.max(200,radius*20);camera.updateProjectionMatrix();selectionBox=new THREE.BoxHelper(group,0xffd27a);selectionBox.visible=selectedRef.current;scene.add(selectionBox);setStatus(`loaded · ${asset.metadata.vertexCount} vertices · world (${item.position.x}, ${groundHeight}, ${item.position.z}) · selected ${selectedRef.current?'yes':'no'}`);
      }catch(error){if(!disposed&&(error as Error)?.name!=='AbortError')setStatus(`model unavailable · ${error instanceof Error?error.message:String(error)}`);}
    })();
    return()=>{disposed=true;controller.abort();observer.disconnect();renderer?.domElement.removeEventListener('pointermove',move);renderer?.domElement.removeEventListener('pointerleave',leave);renderer?.domElement.removeEventListener('pointerup',click);renderer?.setAnimationLoop(null);group?.removeFromParent();selectionBox?.geometry.dispose();(selectionBox?.material as THREE.Material|undefined)?.dispose();geometry?.dispose();materials.forEach(material=>material.dispose());textures.forEach(texture=>{const image=texture.image as ImageBitmap|undefined;texture.dispose();if(typeof image?.close==='function')image.close();});if(pool&&allocation){pool.release(allocation);pool.dispose();}renderer?.dispose();renderer?.forceContextLoss();element.replaceChildren();};
  },[item.instanceId,item.definitionCode,item.position.x,item.position.z,groundHeight]);
  return <div data-testid="pweb-world-ground-item-renderer" aria-label={`3D world item ${item.definitionCode}`} style={{height:230,width:'min(100%, 420px)',flex:'0 1 420px',minWidth:280,border:'1px solid #35444c',borderRadius:6,overflow:'hidden',position:'relative'}}><div ref={host} style={{position:'absolute',inset:0}}/><span role="status" style={{position:'absolute',left:8,bottom:7,padding:'3px 6px',background:'#091014d9',color:'#d9e3e7',font:'11px/1.4 system-ui',pointerEvents:'none'}}>{status}</span></div>;
}
