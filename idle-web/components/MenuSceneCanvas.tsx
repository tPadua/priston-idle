'use client';

import {useEffect,useRef} from 'react';
import * as THREE from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {MENU_BRANDING} from '../lib/menu/menu-branding.mjs';
import {adjustMenuResource,getMenuTelemetry,recordMenuEvent,setMenuTelemetryState} from '../lib/menu/menu-telemetry.mjs';

type OpeningCamera={lastFrame:number;fovRadians:number;near:number;far:number;sourceFrameStep:number;positions:{frame:number;position:number[]}[]};

function disposeObject(root:THREE.Object3D){root.traverse(object=>{if(!(object instanceof THREE.Mesh))return;object.geometry.dispose();const materials=Array.isArray(object.material)?object.material:[object.material];for(const material of materials){for(const value of Object.values(material))if(value instanceof THREE.Texture)value.dispose();material.dispose();}});}

export default function MenuSceneCanvas({kind}:{kind:'opening'|'character-select'}){
  const host=useRef<HTMLDivElement>(null);
  useEffect(()=>{
    const element=host.current;if(!element)return;let stopped=false,raf=0,stage:THREE.Object3D|null=null,cameraData:OpeningCamera|null=null,start=performance.now();
    const scene=new THREE.Scene();scene.background=new THREE.Color(0x000000);
    const camera=new THREE.PerspectiveCamera(kind==='opening'?65.49:45,800/600,.01,5000);
    const renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:'high-performance'});renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.setSize(800,600,false);renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.domElement.dataset.menuSceneKind=kind;element.appendChild(renderer.domElement);adjustMenuResource('canvases',1);adjustMenuResource('webglContexts',1);
    scene.add(new THREE.AmbientLight(0xffffff,1));
    const url=kind==='opening'?MENU_BRANDING.openingStage:MENU_BRANDING.characterSelectStage;setMenuTelemetryState({lastAssetState:`${kind}:LOADING`});
    new GLTFLoader().load(url,gltf=>{if(stopped){disposeObject(gltf.scene);return;}stage=gltf.scene;stage.name=`MenuSourceStage_${kind}`;scene.add(stage);element.dataset.sceneLoaded='true';if(getMenuTelemetry().resources.sceneRoots>0)recordMenuEvent('duplicateSceneRoots');adjustMenuResource('sceneRoots',1);setMenuTelemetryState({lastAssetState:`${kind}:READY`});},undefined,error=>{element.dataset.sceneError=String(error);recordMenuEvent('consoleErrors');adjustMenuResource('runtimeAssetFailures',1);setMenuTelemetryState({lastAssetState:`${kind}:FAILED`});});
    if(kind==='opening')fetch(MENU_BRANDING.openingCamera).then(response=>{if(!response.ok)throw new Error(`Opening camera HTTP ${response.status}`);return response.json();}).then(data=>{cameraData=data;camera.fov=THREE.MathUtils.radToDeg(data.fovRadians);camera.near=Math.max(.01,data.near||.01);camera.far=Math.max(5000,data.far||1000);camera.updateProjectionMatrix();}).catch(error=>{element.dataset.cameraError=String(error);recordMenuEvent('consoleErrors');adjustMenuResource('runtimeAssetFailures',1);setMenuTelemetryState({lastAssetState:'opening-camera:FAILED'});});
    else{camera.position.set(0,57.98,294.35);camera.lookAt(0,16,0);camera.far=5000;camera.updateProjectionMatrix();}
    const draw=(now:number)=>{if(stopped)return;if(kind==='opening'&&cameraData?.positions.length){const frame=Math.min(cameraData.lastFrame-1,(now-start)*3);let lo=0,hi=cameraData.positions.length-1;while(lo<hi){const mid=Math.ceil((lo+hi)/2);if(cameraData.positions[mid].frame<=frame)lo=mid;else hi=mid-1;}const a=cameraData.positions[lo],b=cameraData.positions[Math.min(lo+1,cameraData.positions.length-1)],unit=b.frame===a.frame?0:(frame-a.frame)/(b.frame-a.frame);camera.position.fromArray(a.position).lerp(new THREE.Vector3().fromArray(b.position),unit);const look=cameraData.positions[Math.min(lo+8,cameraData.positions.length-1)].position;camera.lookAt(look[0],look[1],look[2]);element.dataset.cameraFrame=String(Math.floor(frame));}renderer.render(scene,camera);raf=requestAnimationFrame(draw);};adjustMenuResource('activeRafLoops',1);raf=requestAnimationFrame(draw);
    return()=>{stopped=true;cancelAnimationFrame(raf);adjustMenuResource('activeRafLoops',-1);if(stage){disposeObject(stage);adjustMenuResource('sceneRoots',-1);}renderer.dispose();renderer.forceContextLoss();renderer.domElement.remove();adjustMenuResource('webglContexts',-1);adjustMenuResource('canvases',-1);};
  },[kind]);
  return <div ref={host} className="menu-scene-canvas" data-testid="menu-scene-canvas" data-scene={kind}/>;
}
