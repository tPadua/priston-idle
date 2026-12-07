'use client';

import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {evaluateSmbAtFrame, worldFormPhysique, worldFormPhysiqueNormal} from '../lib/runtime-physique';
import {AnimationPlayerV2} from '../lib/runtime-v2/animation-player';
import {BonePool} from '../lib/runtime-v2/bone-pool';
import {FighterAttachmentsV2} from '../lib/runtime-v2/fighter-attachments';
import type {V2Clip, V2SkeletonAsset} from '../lib/runtime-v2/asset-types';
import {disposeModelV2, loadModelV2, type LoadedV2Model} from '../lib/runtime-v2/model-loader';
import {loadSkeletonV2, loadSkeletonV2Segment} from '../lib/runtime-v2/skeleton-loader';
import styles from './RuntimeV2FighterLab.module.css';

const ASSET_ROOT = '/api/generated-character/fighter';
const V2_ROOT = `${ASSET_ROOT}/runtime-v2`;
const DISPLAY_SCALE = 1 / 256;
const CORE_CHOICES = [
  ['stand-10', 'Stand'], ['walk-16', 'Walk'], ['run-24', 'Run'],
  ['attack-43', 'Attack'], ['damage-41', 'Damage'], ['dead-42', 'Dead'],
] as const;
type LabSide = 'v1' | 'v2';
type SourceRuntimeObject = {index: number; vertices: Array<{x: number; y: number; z: number; nx: number; ny: number; nz: number}>; physiqueReferences: string[]; expandedSourceIndices: number[]};
type SourceRuntime = {bones: any[]; objects: SourceRuntimeObject[]};
type Timeline = {clipId: string; sourceTick: number; lastNow: number};
type LabControl = {clipId: string; sourceTick: number; playing: boolean; speed: number; clip: V2Clip | undefined};
type VisualFlags = {showSkeleton:boolean;showAttachments:boolean;showBounds:boolean;showBoneIds:boolean};
type LabMetrics = {status: 'loading' | 'ready' | 'error'; error?: string; loadMs?: number; jsonFetchMs?: number; binFetchMs?: number; textureFetchMs?: number; parseMs?: number; geometryBytes?: number; characterGeometryBytes?:number; sharedGeometryBytes?:number; animationBytes?: number; initialBytes?: number; deferredBytes?: number; firstVisibleMs?: number; shaderCompileMs?: number; cpuMs?: number; gpuMs?: number; drawCalls?: number; boneCount?: number; boneBase?: number; usedSlots?: number; poolSize?: string; uploadBytes?: number; deferredJsonBytes?: number; deferredBinBytes?: number; deferredFetchMs?: number};
type BenchmarkValue = {cpuMs?:number;gpuMs?:number;drawCalls?:number;usedSlots?:number;gpuGeometryBytes?:number};
type BenchmarkRow = {count:number;v1:BenchmarkValue;v2:BenchmarkValue;pageHeapDeltaBytes?:number};
type TimerQuery = {ext: any; pending: WebGLQuery[]; samples: number[]; frame: number};
type EntityCountRef = React.MutableRefObject<number>;
type V1Rig = {group: THREE.Group; bodyMeshes: THREE.Mesh[]; headMeshes: THREE.Mesh[]; weaponMount:THREE.Group};
type V2Rig = {group: THREE.Group; allocation: any; player: AnimationPlayerV2; weaponMount:THREE.Group; attachments:FighterAttachmentsV2; models: Array<{id:string;mesh: THREE.Mesh; materials: THREE.ShaderMaterial[]}>};
type EquipmentControl = {loadArmor?:()=>Promise<void>;loaded:boolean;usingArmor:boolean};
type CameraPose = {position:[number,number,number];quaternion:[number,number,number,number];near:number;far:number;fov:number;zoom:number};

function formatMs(value?: number): string {return value === undefined || !Number.isFinite(value) ? '—' : `${value.toFixed(2)} ms`;}
function formatBytes(value?: number): string {return value === undefined || !Number.isFinite(value) ? '—' : value < 1024 ? `${value} B` : value < 1024 * 1024 ? `${(value / 1024).toFixed(1)} KB` : `${(value / (1024 * 1024)).toFixed(2)} MB`;}
function formatSignedBytes(value?:number):string {return value===undefined||!Number.isFinite(value)?'n/a':`${value<0?'−':'+'}${formatBytes(Math.abs(value))}`;}
function avg(values: number[]): number | undefined {return values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : undefined;}
function median(values:number[]):number|undefined {const sorted=values.filter(Number.isFinite).sort((a,b)=>a-b);if(!sorted.length)return undefined;const middle=Math.floor(sorted.length/2);return sorted.length%2?sorted[middle]:(sorted[middle-1]+sorted[middle])/2;}
function benchmarkMedian(samples:LabMetrics[],count:number,cloneCharacterGeometry:boolean):BenchmarkValue {
  const characterBytes=samples.find(sample=>sample.characterGeometryBytes!==undefined)?.characterGeometryBytes;
  const sharedBytes=samples.find(sample=>sample.sharedGeometryBytes!==undefined)?.sharedGeometryBytes;
  return {cpuMs:median(samples.map(sample=>sample.cpuMs??NaN)),gpuMs:median(samples.map(sample=>sample.gpuMs??NaN)),drawCalls:median(samples.map(sample=>sample.drawCalls??NaN)),usedSlots:count*64,
    gpuGeometryBytes:characterBytes===undefined||sharedBytes===undefined?undefined:sharedBytes+characterBytes*(cloneCharacterGeometry?count:1)};
}
function meshBufferBytes(meshes:THREE.Mesh[]):number {
  const seen=new Set<THREE.BufferGeometry>();let bytes=0;
  for(const mesh of meshes){const geometry=mesh.geometry;if(seen.has(geometry))continue;seen.add(geometry);
    for(const attribute of Object.values(geometry.attributes))bytes+=(attribute as THREE.BufferAttribute).array.byteLength;
    if(geometry.index)bytes+=geometry.index.array.byteLength;
  }
  return bytes;
}
function currentHeapBytes():number|undefined {
  const memory=(performance as Performance&{memory?:{usedJSHeapSize?:number}}).memory;
  return typeof memory?.usedJSHeapSize==='number'?memory.usedJSHeapSize:undefined;
}

async function getBytes(url: string, signal: AbortSignal): Promise<{buffer: ArrayBuffer; bytes: number; fetchMs: number}> {
  const started = performance.now(), response = await fetch(url, {signal, cache: 'force-cache'});
  if (!response.ok) throw new Error(`HTTP ${response.status} ${url}`);
  const buffer = await response.arrayBuffer();
  return {buffer, bytes: buffer.byteLength, fetchMs: performance.now() - started};
}

function parseJson<T>(buffer: ArrayBuffer): {value: T; parseMs: number} {
  const started = performance.now();
  return {value: JSON.parse(new TextDecoder().decode(buffer)) as T, parseMs: performance.now() - started};
}

function parseGltf(buffer: ArrayBuffer, baseUrl: string): Promise<THREE.Group> {
  return new Promise((resolve, reject) => new GLTFLoader().parse(buffer, baseUrl, result => resolve(result.scene), reject));
}

function makeView(host: HTMLDivElement): {renderer: THREE.WebGLRenderer; scene: THREE.Scene; camera: THREE.PerspectiveCamera; timer: TimerQuery | null; dispose: () => void} {
  const renderer = new THREE.WebGLRenderer({antialias: true, alpha: false, powerPreference: 'high-performance'});
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setClearColor(0x111a20, 1);
  host.replaceChildren(renderer.domElement);
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x111a20);
  scene.add(new THREE.HemisphereLight(0xe6f0ff, 0x26323a, 1.55));
  const key = new THREE.DirectionalLight(0xfff4dc, 1.7); key.position.set(-3, 6, 7); scene.add(key);
  const floor = new THREE.GridHelper(6, 24, 0x50616d, 0x293640); floor.position.y = -0.02; scene.add(floor);
  const camera = new THREE.PerspectiveCamera(34, 1, 0.01, 1000);
  const resize = () => {const width = Math.max(1, host.clientWidth), height = Math.max(1, host.clientHeight);renderer.setSize(width, height, false);camera.aspect = width / height;camera.updateProjectionMatrix();};
  resize(); window.addEventListener('resize', resize);
  const gl = renderer.getContext() as WebGL2RenderingContext;
  const ext = gl.getExtension('EXT_disjoint_timer_query_webgl2');
  const timer = ext ? {ext, pending: [] as WebGLQuery[], samples: [] as number[], frame: 0} : null;
  return {renderer, scene, camera, timer, dispose: () => {window.removeEventListener('resize', resize);renderer.dispose();renderer.forceContextLoss();host.replaceChildren();}};
}

function renderTimed(view: ReturnType<typeof makeView>): void {
  const {renderer, scene, camera, timer} = view;
  if (timer) {
    const gl = renderer.getContext() as WebGL2RenderingContext;
    for (let index = timer.pending.length - 1; index >= 0; index--) {
      const query = timer.pending[index];
      if (!gl.getQueryParameter(query, gl.QUERY_RESULT_AVAILABLE)) continue;
      if (!gl.getParameter(timer.ext.GPU_DISJOINT_EXT)) {timer.samples.push(gl.getQueryParameter(query, gl.QUERY_RESULT) / 1e6);if(timer.samples.length>60)timer.samples.shift();}
      gl.deleteQuery(query);timer.pending.splice(index, 1);
    }
    const query = timer.frame++ % 12 === 0 ? gl.createQuery() : null;
    if (query) {gl.beginQuery(timer.ext.TIME_ELAPSED_EXT, query);renderer.render(scene, camera);gl.endQuery(timer.ext.TIME_ELAPSED_EXT);timer.pending.push(query);}
    else renderer.render(scene, camera);
  } else renderer.render(scene, camera);
}

function fitCamera(camera: THREE.PerspectiveCamera, box: THREE.Box3): void {
  if (box.isEmpty()) return;
  const size = box.getSize(new THREE.Vector3()), center = box.getCenter(new THREE.Vector3());
  const height = Math.max(size.y, size.x * 0.65, 1);
  camera.position.set(center.x + height * 0.04, center.y + height * 0.1, center.z + height * 2.55);
  camera.lookAt(center.x, center.y, center.z);
  camera.near = Math.max(0.005, height / 1000); camera.far = height * 20; camera.updateProjectionMatrix();
}

function readCameraPose(camera:THREE.PerspectiveCamera):CameraPose {
  return {position:camera.position.toArray() as [number,number,number],quaternion:camera.quaternion.toArray() as [number,number,number,number],near:camera.near,far:camera.far,fov:camera.fov,zoom:camera.zoom};
}

function applyCameraPose(camera:THREE.PerspectiveCamera,pose:CameraPose):void {
  camera.position.fromArray(pose.position);camera.quaternion.set(...pose.quaternion);camera.near=pose.near;camera.far=pose.far;camera.fov=pose.fov;camera.zoom=pose.zoom;camera.updateProjectionMatrix();
}

function sourceWorldBox(meshes: THREE.Mesh[]): THREE.Box3 {
  const box = new THREE.Box3();
  for (const mesh of meshes) {
    const object = mesh.userData.runtimeObject as SourceRuntimeObject;
    const sourceIndices = mesh.userData.sourceIndices as number[];
    for (let expanded = 0; expanded < sourceIndices.length; expanded++) {
      const vertex = object.vertices[sourceIndices[expanded]], world = (mesh.userData.worlds as Map<string, number[]>).get(object.physiqueReferences[sourceIndices[expanded]]);
      if (!world) continue;
      const point = worldFormPhysique(vertex, world);
      box.expandByPoint(new THREE.Vector3(point[0] * DISPLAY_SCALE, point[1] * DISPLAY_SCALE, point[2] * DISPLAY_SCALE));
    }
  }
  return box;
}

function gridPosition(index:number,count:number):THREE.Vector3 {
  const columns=Math.ceil(Math.sqrt(count)),rows=Math.ceil(count/columns),column=index%columns,row=Math.floor(index/columns);
  return new THREE.Vector3((column-(columns-1)/2)*2.7,0,(row-(rows-1)/2)*2.7);
}

function fitEntityGrid(camera:THREE.PerspectiveCamera,baseBox:THREE.Box3,groups:THREE.Group[]):void {
  const box=new THREE.Box3();
  groups.forEach(group=>box.union(baseBox.clone().translate(new THREE.Vector3(group.position.x,group.position.y,group.position.z))));
  fitCamera(camera,box);
}

function applySourcePose(meshes: THREE.Mesh[], runtime: SourceRuntime, sourceTick: number, sharedWorlds?:Map<string,number[]>): Map<string, number[]> {
  // Legacy runtime bone keys are stored in the same 160-tick source timeline as INX motions.
  const posed = sharedWorlds?undefined:evaluateSmbAtFrame(runtime.bones, sourceTick) as Array<{name: string; worldMatrix: number[]}>, worlds = sharedWorlds??new Map(posed!.map(entry => [entry.name, entry.worldMatrix]));
  for (const mesh of meshes) {
    const object = mesh.userData.runtimeObject as SourceRuntimeObject, sourceIndices = mesh.userData.sourceIndices as number[];
    const positions = (mesh.geometry.getAttribute('position') as THREE.BufferAttribute).array as Float32Array;
    const normals = (mesh.geometry.getAttribute('normal') as THREE.BufferAttribute | undefined)?.array as Float32Array | undefined;
    for (let expanded = 0; expanded < sourceIndices.length; expanded++) {
      const sourceIndex = sourceIndices[expanded], vertex = object.vertices[sourceIndex], reference = object.physiqueReferences[sourceIndex], matrix = worlds.get(reference);
      if (!matrix) continue;
      const point = worldFormPhysique(vertex, matrix), normal = worldFormPhysiqueNormal({x: vertex.nx, y: vertex.ny, z: vertex.nz}, matrix), at = expanded * 3;
      positions[at] = point[0]; positions[at + 1] = point[1]; positions[at + 2] = point[2];
      if (normals) {const length = Math.hypot(normal[0], normal[1], normal[2]) || 1;normals[at] = normal[0] / length;normals[at + 1] = normal[1] / length;normals[at + 2] = normal[2] / length;}
    }
    (mesh.geometry.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
    const normal = mesh.geometry.getAttribute('normal') as THREE.BufferAttribute | undefined;if(normal)normal.needsUpdate=true;
    mesh.userData.worlds = worlds;
  }
  return worlds;
}

function sourceWorldMatrix4(matrix:number[]):number[] {
  const rows=[[matrix[0],matrix[4],matrix[8],matrix[12]*256],[matrix[2],matrix[6],matrix[10],matrix[14]*256],[matrix[1],matrix[5],matrix[9],matrix[13]*256]];
  const [x,y,z]=rows;return [x[0],y[0],z[0],0,x[1],y[1],z[1],0,x[2],y[2],z[2],0,x[3],y[3],z[3],1];
}

function loadV1Model(signal: AbortSignal) {
  const start = performance.now();
  return Promise.all([
    getBytes(`${ASSET_ROOT}/models/body-stand.glb`, signal), getBytes(`${ASSET_ROOT}/models/head-stand.glb`, signal),
    getBytes(`${V2_ROOT}/v1-visual-parity/body-runtime.json`, signal), getBytes(`${V2_ROOT}/v1-visual-parity/head-runtime.json`, signal),getBytes('/api/generated-assets/item-wa108-equipped.glb',signal),
  ]).then(async ([bodyGlb, headGlb, bodyRuntimeResponse, headRuntimeResponse,weaponGlb]) => {
    const parsedBodyRuntime = parseJson<SourceRuntime>(bodyRuntimeResponse.buffer), parsedHeadRuntime = parseJson<SourceRuntime>(headRuntimeResponse.buffer);
    const parseStarted = performance.now();
    const [bodyGltf, headGltf,weaponGltf] = await Promise.all([parseGltf(bodyGlb.buffer, `${window.location.origin}/`), parseGltf(headGlb.buffer, `${window.location.origin}/`),parseGltf(weaponGlb.buffer,`${window.location.origin}/`)]);
    const parseMs = parsedBodyRuntime.parseMs + parsedHeadRuntime.parseMs + performance.now() - parseStarted;
    const bodyMeshes: THREE.Mesh[] = [], headMeshes: THREE.Mesh[] = [];
    const attachMeshes = (root: THREE.Group, runtime: SourceRuntime, output: THREE.Mesh[]) => root.traverse(node => {
      if (!(node instanceof THREE.Mesh)) return;
      const objectIndex = Number(node.userData.sourceObjectIndex), sourceObject = runtime.objects.find(object => object.index === objectIndex);
      if (!sourceObject || sourceObject.expandedSourceIndices.length !== node.geometry.getAttribute('position').count) throw new Error(`V1 source-corner map missing for object ${objectIndex}`);
      node.userData.runtimeObject = sourceObject;node.userData.sourceIndices = sourceObject.expandedSourceIndices;node.frustumCulled = false;output.push(node);
    });
    attachMeshes(bodyGltf, parsedBodyRuntime.value, bodyMeshes); attachMeshes(headGltf, parsedHeadRuntime.value, headMeshes);
    const group = new THREE.Group();group.scale.setScalar(DISPLAY_SCALE);group.add(bodyGltf, headGltf);const weaponMount=new THREE.Group();weaponMount.name='right-weapon-mount';weaponMount.matrixAutoUpdate=false;weaponMount.add(weaponGltf);group.add(weaponMount);
    const weaponMeshes:THREE.Mesh[]=[];weaponGltf.traverse(node=>{if(node instanceof THREE.Mesh)weaponMeshes.push(node);});
    const characterGeometryBytes=meshBufferBytes([...bodyMeshes,...headMeshes]),sharedGeometryBytes=meshBufferBytes(weaponMeshes);
    return {started:start,loadMs:performance.now()-start,parseMs,bytes:bodyGlb.bytes+headGlb.bytes+bodyRuntimeResponse.bytes+headRuntimeResponse.bytes+weaponGlb.bytes,
      jsonFetchMs:bodyRuntimeResponse.fetchMs+headRuntimeResponse.fetchMs,binFetchMs:bodyGlb.fetchMs+headGlb.fetchMs+weaponGlb.fetchMs,textureFetchMs:0,
      geometryBytes:characterGeometryBytes+sharedGeometryBytes,characterGeometryBytes,sharedGeometryBytes,
      group,bodyMeshes,headMeshes,bodyRuntime:parsedBodyRuntime.value,headRuntime:parsedHeadRuntime.value,weaponMount,weaponMeshes};
  });
}

function v2Bounds(models: LoadedV2Model[], player: AnimationPlayerV2): THREE.Box3 {
  const box = new THREE.Box3(), rows = player.getCurrentRows();
  for (const model of models) {
    const positions = model.geometry.getAttribute('position') as THREE.BufferAttribute, bones = model.geometry.getAttribute('bone') as THREE.BufferAttribute;
    const p = positions.array as Float32Array, b = bones.array as Uint8Array;
    for (let vertex=0;vertex<b.length;vertex++) {const base=b[vertex]*12,at=vertex*3,x=p[at],y=p[at+1],z=p[at+2];const wx=rows[base]*x+rows[base+1]*y+rows[base+2]*z+rows[base+3],wy=rows[base+4]*x+rows[base+5]*y+rows[base+6]*z+rows[base+7],wz=rows[base+8]*x+rows[base+9]*y+rows[base+10]*z+rows[base+11];box.expandByPoint(new THREE.Vector3(wx*DISPLAY_SCALE,wy*DISPLAY_SCALE,wz*DISPLAY_SCALE));}
  }
  return box;
}

function makeBoneLabels(skeleton: V2SkeletonAsset): THREE.Sprite[] {
  return skeleton.bones.map(bone => {
    const canvas=document.createElement('canvas');canvas.width=192;canvas.height=48;const ctx=canvas.getContext('2d')!;ctx.font='bold 24px sans-serif';ctx.fillStyle='#ecf6ff';ctx.strokeStyle='#10202a';ctx.lineWidth=5;ctx.strokeText(String(bone.index),8,34);ctx.fillText(String(bone.index),8,34);
    const texture=new THREE.CanvasTexture(canvas),material=new THREE.SpriteMaterial({map:texture,depthTest:false,transparent:true});const sprite=new THREE.Sprite(material);sprite.scale.set(0.12,0.04,1);return sprite;
  });
}

function cloneV1Rig(value:Awaited<ReturnType<typeof loadV1Model>>):V1Rig {
  const group=value.group.clone(true) as THREE.Group, original=[...value.bodyMeshes,...value.headMeshes], copies:THREE.Mesh[]=[];
  group.traverse(node=>{if(node instanceof THREE.Mesh)copies.push(node);});
  if(copies.length<original.length)throw new Error(`V1 clone mesh mismatch ${copies.length}/${original.length}`);
  copies.forEach((mesh,index)=>{mesh.frustumCulled=false;if(index<original.length){mesh.geometry=mesh.geometry.clone();mesh.userData.runtimeObject=original[index].userData.runtimeObject;mesh.userData.sourceIndices=original[index].userData.sourceIndices;}});
  const weaponMount=group.getObjectByName('right-weapon-mount');if(!(weaponMount instanceof THREE.Group))throw new Error('V1 weapon mount was not cloned');
  return {group,bodyMeshes:copies.slice(0,value.bodyMeshes.length),headMeshes:copies.slice(value.bodyMeshes.length,original.length),weaponMount};
}

function startV1(host: HTMLDivElement, controls: React.MutableRefObject<LabControl>, update: (value: Partial<LabMetrics>)=>void, entityCount:EntityCountRef, visual:React.MutableRefObject<VisualFlags>,cameraPose:React.MutableRefObject<CameraPose|null>):()=>void {
  const controller=new AbortController(), view=makeView(host), started=performance.now();let disposed=false,raf=0,renderCount=0,lastReport=started,loaded:Awaited<ReturnType<typeof loadV1Model>>|null=null;
  const rigs:V1Rig[]=[];let baseBox=new THREE.Box3();
  update({status:'loading'});
  void loadV1Model(controller.signal).then(async value=>{
    if(disposed)return;loaded=value;
    const base=controls.current.clip;if(!base)throw new Error('source CORE motion catalog was not provided');const initialWorlds=applySourcePose(value.bodyMeshes,value.bodyRuntime,base.startTick);applySourcePose(value.headMeshes,value.headRuntime,base.startTick,initialWorlds);view.scene.add(value.group);rigs.push({group:value.group,bodyMeshes:value.bodyMeshes,headMeshes:value.headMeshes,weaponMount:value.weaponMount});
    baseBox=sourceWorldBox(value.bodyMeshes.concat(value.headMeshes));fitCamera(view.camera,baseBox);cameraPose.current=readCameraPose(view.camera);
    const shaderStart=performance.now();await view.renderer.compileAsync(view.scene,view.camera);const shaderCompileMs=performance.now()-shaderStart;
    update({status:'ready',loadMs:value.loadMs,parseMs:value.parseMs,jsonFetchMs:value.jsonFetchMs,binFetchMs:value.binFetchMs,textureFetchMs:value.textureFetchMs,geometryBytes:value.geometryBytes,characterGeometryBytes:value.characterGeometryBytes,sharedGeometryBytes:value.sharedGeometryBytes,animationBytes:value.bytes,initialBytes:value.bytes,shaderCompileMs});
    const cpuSamples:number[]=[];let activeCount=1;
    const syncRigCount=()=>{const requested=Math.max(1,Math.min(50,entityCount.current));if(!loaded||requested===activeCount)return;while(rigs.length<requested){const rig=cloneV1Rig(loaded);view.scene.add(rig.group);rigs.push(rig);}while(rigs.length>requested){const rig=rigs.pop()!;view.scene.remove(rig.group);rig.group.traverse(node=>{if(node instanceof THREE.Mesh)node.geometry.dispose();});}activeCount=requested;rigs.forEach((rig,index)=>rig.group.position.copy(gridPosition(index,activeCount)));fitEntityGrid(view.camera,baseBox,rigs.map(rig=>rig.group));};
    const draw=(now:number)=>{if(disposed||!loaded)return;raf=requestAnimationFrame(draw);syncRigCount();const control=controls.current,clip=control.clip;if(!clip)return;const tick=Math.max(clip.startTick,Math.min(clip.endTick,control.sourceTick));const cpuStart=performance.now();for(const rig of rigs){const worlds=applySourcePose(rig.bodyMeshes,loaded.bodyRuntime,tick);applySourcePose(rig.headMeshes,loaded.headRuntime,tick,worlds);const weapon=worlds.get('Bip weapon01');if(weapon){rig.weaponMount.matrix.fromArray(sourceWorldMatrix4(weapon));rig.weaponMount.matrixWorldNeedsUpdate=true;}rig.weaponMount.visible=visual.current.showAttachments;}cpuSamples.push(performance.now()-cpuStart);if(cpuSamples.length>80)cpuSamples.shift();if(cameraPose.current)applyCameraPose(view.camera,cameraPose.current);renderTimed(view);renderCount++;if(renderCount===1)update({firstVisibleMs:now-started,drawCalls:view.renderer.info.render.calls});if(now-lastReport>700){update({cpuMs:avg(cpuSamples),gpuMs:view.timer?.samples.length?avg(view.timer.samples):undefined,drawCalls:view.renderer.info.render.calls,boneCount:64});lastReport=now;}};
    raf=requestAnimationFrame(draw);
  }).catch(error=>{if(!disposed)update({status:'error',error:String(error)});});
  return()=>{disposed=true;controller.abort();cancelAnimationFrame(raf);view.dispose();};
}

function startV2(host: HTMLDivElement, controls: React.MutableRefObject<LabControl>, update: (value: Partial<LabMetrics>)=>void, visual:React.MutableRefObject<VisualFlags>, onSkeleton:(skeleton:any)=>void, entityCount:EntityCountRef,equipment:React.MutableRefObject<EquipmentControl>,onArmorLoaded:()=>void,cameraPose:React.MutableRefObject<CameraPose|null>):()=>void {
  const controller=new AbortController(),view=makeView(host),pool=new BonePool(4096,{batchUploads:true}),started=performance.now();let disposed=false,raf=0,renderCount=0,lastReport=started,models:LoadedV2Model[]=[],armorModel:LoadedV2Model|null=null,armorLoadPromise:Promise<void>|null=null,skeleton:any=null,allocation:any=null,player:AnimationPlayerV2|null=null,root:THREE.Group|null=null,attachmentHelpers:THREE.AxesHelper[]=[],boneLines:THREE.LineSegments|null=null,boundsHelper:THREE.Box3Helper|null=null,labels:THREE.Sprite[]=[];
  const rigs:V2Rig[]=[];let baseBox=new THREE.Box3(),activeCount=1;
  update({status:'loading'});
  void (async()=>{
    skeleton=await loadSkeletonV2(`${V2_ROOT}/fighter-m1.skel.json`,`${V2_ROOT}/fighter-m1.core.bin`,controller.signal);
    onSkeleton(skeleton);
    allocation=pool.allocate(skeleton.metadata.boneCount);
    const sharedPalette={skeleton,allocation};
    const [loaded,weaponBytes]=await Promise.all([Promise.all([
      loadModelV2(`${V2_ROOT}/fighter-body.model.json`,`${V2_ROOT}/fighter-body.model.bin`,`${V2_ROOT}/fighter-m1.skel.json`,`${V2_ROOT}/fighter-m1.core.bin`,pool,controller.signal,sharedPalette),
      loadModelV2(`${V2_ROOT}/fighter-head.model.json`,`${V2_ROOT}/fighter-head.model.bin`,`${V2_ROOT}/fighter-m1.skel.json`,`${V2_ROOT}/fighter-m1.core.bin`,pool,controller.signal,sharedPalette),
    ]),getBytes('/api/generated-assets/item-wa108-equipped.glb',controller.signal)]);
    const weaponScene=await parseGltf(weaponBytes.buffer,`${window.location.origin}/`);
    models=loaded;if(disposed){for(const model of models)disposeModelV2(model,pool);pool.release(allocation);return;}
    player=new AnimationPlayerV2(skeleton,pool,allocation);root=new THREE.Group();root.scale.setScalar(DISPLAY_SCALE);for(const model of models)root.add(model.mesh);const weaponMount=new THREE.Group();weaponMount.name='right-weapon-mount';weaponMount.matrixAutoUpdate=false;weaponMount.add(weaponScene);root.add(weaponMount);view.scene.add(root);
    player.update('stand-10',skeleton.metadata.clips['stand-10'].startTick);pool.flushUploads();baseBox=v2Bounds(models,player);fitCamera(view.camera,baseBox);cameraPose.current??=readCameraPose(view.camera);
    const attachment=new FighterAttachmentsV2(player);rigs.push({group:root,allocation,player,weaponMount,attachments:attachment,models:models.map(model=>({id:model.metadata.id,mesh:model.mesh,materials:[]}))});
    const shaderStart=performance.now();await view.renderer.compileAsync(view.scene,view.camera);const shaderCompileMs=performance.now()-shaderStart;
    const body=models.find(model=>model.metadata.id==='fighter-body')!,head=models.find(model=>model.metadata.id==='fighter-head')!;
    const initialBytes=body.measured.modelJsonBytes+body.measured.modelBytes+head.measured.modelJsonBytes+head.measured.modelBytes+skeleton.measured.jsonBytes+skeleton.measured.binaryBytes+body.measured.textureTransferBytes+head.measured.textureTransferBytes+weaponBytes.bytes;
    const animationBytes=skeleton.measured.jsonBytes+skeleton.measured.binaryBytes;
    const metadata=skeleton.metadata.segments?.secondary;
    const weaponMeshes:THREE.Mesh[]=[];weaponScene.traverse(node=>{if(node instanceof THREE.Mesh)weaponMeshes.push(node);});
    const characterGeometryBytes=meshBufferBytes(models.map(model=>model.mesh)),sharedGeometryBytes=meshBufferBytes(weaponMeshes);
    update({status:'ready',loadMs:performance.now()-started,jsonFetchMs:body.measured.modelJsonFetchMs+head.measured.modelJsonFetchMs+skeleton.measured.jsonFetchMs,binFetchMs:body.measured.modelBinFetchMs+head.measured.modelBinFetchMs+skeleton.measured.binaryFetchMs+weaponBytes.fetchMs,textureFetchMs:body.measured.textureFetchMs+head.measured.textureFetchMs,parseMs:body.measured.parseMs+head.measured.parseMs+skeleton.measured.parseMs,geometryBytes:characterGeometryBytes+sharedGeometryBytes,characterGeometryBytes,sharedGeometryBytes,animationBytes,initialBytes,deferredBytes:(metadata?.byteLength??0)+(metadata?.metadataByteLength??0),boneCount:skeleton.metadata.boneCount,boneBase:allocation.base,usedSlots:pool.usedBoneSlots,poolSize:`3 × ${pool.capacity} RGBA32F texels`,uploadBytes:pool.lastUploadBytes,shaderCompileMs});
    const poseSamples:number[]=[];
    const cloneModelForAllocation=(source:LoadedV2Model,nextAllocation:any,group:THREE.Group)=>{
      const materials=source.mesh.material.map(material=>{const clone=material.clone();clone.uniforms.uBoneBase.value=nextAllocation.base;return clone;});
      const mesh=new THREE.Mesh(source.geometry,materials);mesh.name=source.mesh.name;mesh.frustumCulled=false;group.add(mesh);return {id:source.metadata.id,mesh,materials};
    };
    const createRig=():V2Rig=>{
      const nextAllocation=pool.allocate(skeleton.metadata.boneCount),group=new THREE.Group();group.scale.setScalar(DISPLAY_SCALE);
      const clonedModels=[...models,...(armorModel?[armorModel]:[])].map(source=>cloneModelForAllocation(source,nextAllocation,group));
      const mount=new THREE.Group();mount.name='right-weapon-mount';mount.matrixAutoUpdate=false;mount.add(weaponScene.clone(true));group.add(mount);
      const nextPlayer=new AnimationPlayerV2(skeleton,pool,nextAllocation);view.scene.add(group);return {group,allocation:nextAllocation,player:nextPlayer,weaponMount:mount,attachments:new FighterAttachmentsV2(nextPlayer),models:clonedModels};
    };
    equipment.current.loadArmor=()=>{
      if(armorModel)return Promise.resolve();if(armorLoadPromise)return armorLoadPromise;
      armorLoadPromise=(async()=>{
        const loadedArmor=await loadModelV2(`${V2_ROOT}/fighter-armor-da118.model.json`,`${V2_ROOT}/fighter-armor-da118.model.bin`,`${V2_ROOT}/fighter-m1.skel.json`,`${V2_ROOT}/fighter-m1.core.bin`,pool,controller.signal,sharedPalette);
        if(disposed){disposeModelV2(loadedArmor,pool);return;}
        armorModel=loadedArmor;loadedArmor.mesh.visible=equipment.current.usingArmor;root!.add(loadedArmor.mesh);
        const nextCharacterGeometryBytes=characterGeometryBytes+meshBufferBytes([loadedArmor.mesh]);
        update({geometryBytes:nextCharacterGeometryBytes+sharedGeometryBytes,characterGeometryBytes:nextCharacterGeometryBytes});
        rigs[0].models.push({id:loadedArmor.metadata.id,mesh:loadedArmor.mesh,materials:[]});
        for(const rig of rigs.slice(1))rig.models.push(cloneModelForAllocation(loadedArmor,rig.allocation,rig.group));
        equipment.current.loaded=true;onArmorLoaded();
      })();return armorLoadPromise;
    };
    const syncRigCount=()=>{
      const requested=Math.max(1,Math.min(50,entityCount.current));if(requested===activeCount)return;
      while(rigs.length<requested)rigs.push(createRig());
      while(rigs.length>requested){const removed=rigs.pop()!;view.scene.remove(removed.group);for(const model of removed.models)for(const material of model.materials)material.dispose();pool.release(removed.allocation);}
      activeCount=requested;rigs.forEach((rig,index)=>rig.group.position.copy(gridPosition(index,activeCount)));fitEntityGrid(view.camera,baseBox,rigs.map(rig=>rig.group));
    };
    const ensureVisuals=()=>{
      if(visual.current.showSkeleton&&!boneLines){const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.BufferAttribute(new Float32Array(skeleton.metadata.boneCount*2*3),3));boneLines=new THREE.LineSegments(geometry,new THREE.LineBasicMaterial({color:0x53d6d0}));root!.add(boneLines);}else if(!visual.current.showSkeleton&&boneLines){root!.remove(boneLines);boneLines.geometry.dispose();(boneLines.material as THREE.Material).dispose();boneLines=null;}
      if(visual.current.showAttachments&&!attachmentHelpers.length){for(const name of ['weapon-right','left-hand','shield','bow-back','crossbow-back'] as const){const marker=new THREE.AxesHelper(0.28);marker.name=`attachment:${name}`;root!.add(marker);attachmentHelpers.push(marker);}}else if(!visual.current.showAttachments&&attachmentHelpers.length){for(const marker of attachmentHelpers){root!.remove(marker);marker.geometry.dispose();(marker.material as THREE.Material).dispose();}attachmentHelpers=[];}
      if(visual.current.showBounds&&!boundsHelper){boundsHelper=new THREE.Box3Helper(v2Bounds(models,player!),0xffbd59);view.scene.add(boundsHelper);}else if(!visual.current.showBounds&&boundsHelper){view.scene.remove(boundsHelper);(boundsHelper.material as THREE.Material).dispose();boundsHelper=null;}
      if(visual.current.showBoneIds&&!labels.length){labels=makeBoneLabels(skeleton.metadata);labels.forEach(label=>root!.add(label));}else if(!visual.current.showBoneIds&&labels.length){for(const label of labels){root!.remove(label);(label.material as THREE.SpriteMaterial).map?.dispose();(label.material as THREE.Material).dispose();}labels=[];}
    };
    const draw=(now:number)=>{if(disposed||!player||!skeleton)return;raf=requestAnimationFrame(draw);syncRigCount();const control=controls.current,clip=control.clip??skeleton.metadata.clips['stand-10'],tick=Math.max(clip.startTick,Math.min(clip.endTick,control.sourceTick));const cpuStart=performance.now();for(const rig of rigs){rig.player.update(clip.id,tick);rig.weaponMount.matrix.fromArray(rig.attachments.attachment('weapon-right').matrix4);rig.weaponMount.matrixWorldNeedsUpdate=true;rig.weaponMount.visible=visual.current.showAttachments;for(const model of rig.models){if(model.id==='fighter-body')model.mesh.visible=!equipment.current.usingArmor;if(model.id==='fighter-armor-da118')model.mesh.visible=equipment.current.usingArmor;}}poseSamples.push(performance.now()-cpuStart);if(poseSamples.length>80)poseSamples.shift();pool.flushUploads();ensureVisuals();
      if(boneLines){const attr=boneLines.geometry.getAttribute('position') as THREE.BufferAttribute,values=attr.array as Float32Array;for(let index=0;index<skeleton.metadata.boneCount;index++){const rows=player.getBoneMatrix(index),bone=skeleton.metadata.bones[index],parentIndex=bone.parent?skeleton.metadata.bones.findIndex((item:any)=>item.name===bone.parent):-1;const parent=parentIndex>=0?player.getBoneMatrix(parentIndex):rows;values.set([parent[3],parent[7],parent[11],rows[3],rows[7],rows[11]],index*6);}attr.needsUpdate=true;}
      if(attachmentHelpers.length){const names=['weapon-right','left-hand','shield','bow-back','crossbow-back'] as const;attachmentHelpers.forEach((marker,index)=>{const pose=attachment.attachment(names[index]);marker.position.set(pose.rows[0][3],pose.rows[1][3],pose.rows[2][3]);marker.quaternion.setFromRotationMatrix(new THREE.Matrix4().fromArray(pose.matrix4));});}
      if(boundsHelper&&now-lastReport>400){boundsHelper.box.copy(v2Bounds(models,player));}
      if(labels.length){for(let index=0;index<labels.length;index++){const rows=player.getBoneMatrix(index);labels[index].position.set(rows[3],rows[7],rows[11]);}}
      if(cameraPose.current)applyCameraPose(view.camera,cameraPose.current);renderTimed(view);renderCount++;if(renderCount===1)update({firstVisibleMs:now-started,drawCalls:view.renderer.info.render.calls});if(now-lastReport>700){update({cpuMs:avg(poseSamples),gpuMs:view.timer?.samples.length?avg(view.timer.samples):undefined,drawCalls:view.renderer.info.render.calls,boneBase:allocation.base,boneCount:skeleton.metadata.boneCount,usedSlots:pool.usedBoneSlots,uploadBytes:pool.lastUploadBytes});lastReport=now;}};
    raf=requestAnimationFrame(draw);
  })().catch(error=>{if(!disposed)update({status:'error',error:String(error)});});
  return()=>{disposed=true;controller.abort();cancelAnimationFrame(raf);for(const model of models)disposeModelV2(model,pool);if(armorModel)disposeModelV2(armorModel,pool);if(allocation)pool.release(allocation);pool.dispose();view.dispose();};
}

function Metric({label,value}:{label:string;value:string}) {return <div className={styles.metric}><dt>{label}</dt><dd>{value}</dd></div>;}
function Panel({side,hostRef,metrics}:{side:LabSide;hostRef:React.RefObject<HTMLDivElement|null>;metrics:LabMetrics}) {
  return <section className={styles.panel} data-side={side}><header><div><span>{side==='v1'?'CPU SOURCE RUNTIME':'GPU BONE PALETTE'}</span><h2>Runtime {side.toUpperCase()}</h2></div><strong data-status={metrics.status}>{metrics.status.toUpperCase()}</strong></header><div className={styles.canvas} ref={hostRef}/>{metrics.error&&<p className={styles.error}>{metrics.error}</p>}<dl>
    <Metric label="Load complete" value={formatMs(metrics.loadMs)}/><Metric label="JSON fetch" value={formatMs(metrics.jsonFetchMs)}/><Metric label="BIN fetch" value={formatMs(metrics.binFetchMs)}/><Metric label="Texture fetch" value={formatMs(metrics.textureFetchMs)}/><Metric label="Parse / geometry" value={formatMs(metrics.parseMs)}/><Metric label="Shader compile" value={formatMs(metrics.shaderCompileMs)}/><Metric label="First visible" value={formatMs(metrics.firstVisibleMs)}/><Metric label="Initial bytes" value={formatBytes(metrics.initialBytes)}/><Metric label="Animation bytes" value={formatBytes(metrics.animationBytes)}/><Metric label="GPU geometry estimate" value={formatBytes(metrics.geometryBytes)}/><Metric label="Draw calls / frame" value={metrics.drawCalls===undefined?'—':String(metrics.drawCalls)}/><Metric label="CPU pose" value={formatMs(metrics.cpuMs)}/><Metric label="GPU frame query" value={formatMs(metrics.gpuMs)}/><Metric label="M1 bones" value={metrics.boneCount===undefined?'—':String(metrics.boneCount)}/>
    {side==='v2'&&<><Metric label="Bone base" value={metrics.boneBase===undefined?'—':String(metrics.boneBase)}/><Metric label="Pool slots in use" value={metrics.usedSlots===undefined?'—':String(metrics.usedSlots)}/><Metric label="Palette texture" value={metrics.poolSize??'—'}/><Metric label="Upload bytes / update" value={formatBytes(metrics.uploadBytes)}/><Metric label="Deferred bytes" value={formatBytes(metrics.deferredBytes)}/><Metric label="Deferred JSON / BIN" value={`${formatBytes(metrics.deferredJsonBytes)} / ${formatBytes(metrics.deferredBinBytes)}`}/></>}
  </dl></section>;
}

export default function RuntimeV2FighterLab({sourceRecords}:{sourceRecords:any[]}) {
  const v1Host=useRef<HTMLDivElement>(null),v2Host=useRef<HTMLDivElement>(null),skeletonRef=useRef<any>(null),skeletonRevisionRef=useRef(0),cameraPose=useRef<CameraPose|null>(null);
  const entityCountRef=useRef(1),metricSnapshot=useRef<Record<LabSide,LabMetrics>>({v1:{status:'loading'},v2:{status:'loading'}});
  const timeline=useRef<Timeline>({clipId:'',sourceTick:160,lastNow:0});
  const [clipId,setClipId]=useState('stand-10'),[playing,setPlaying]=useState(true),[speed,setSpeed]=useState(1),[sourceTick,setSourceTick]=useState(160),[loadedSecondary,setLoadedSecondary]=useState(false),[skeletonRevision,setSkeletonRevision]=useState(0),[deferredMetrics,setDeferredMetrics]=useState<{json?:number;bin?:number;fetch?:number}>({});
  const [entityCount,setEntityCount]=useState(1),[benchmarkBusy,setBenchmarkBusy]=useState(false),[benchmarkRows,setBenchmarkRows]=useState<BenchmarkRow[]>([]),[armorLoaded,setArmorLoaded]=useState(false),[usingArmor,setUsingArmor]=useState(false),[armorError,setArmorError]=useState<string|undefined>();
  const [captureBusy,setCaptureBusy]=useState(false),[captureStatus,setCaptureStatus]=useState(''),[captureUrl,setCaptureUrl]=useState<string|undefined>();
  const equipmentRef=useRef<EquipmentControl>({loaded:false,usingArmor:false});
  const [showSkeleton,setShowSkeleton]=useState(false),[showAttachments,setShowAttachments]=useState(true),[showBounds,setShowBounds]=useState(false),[showBoneIds,setShowBoneIds]=useState(false);
  const [metrics,setMetrics]=useState<Record<LabSide,LabMetrics>>({v1:{status:'loading'},v2:{status:'loading'}});
  const coreCatalog=useMemo<Record<string,V2Clip>>(()=>{
    const entries:Array<[string,V2Clip]>=[];
    for(const [id,label] of CORE_CHOICES){
      const sourceIndex=Number(id.slice(id.lastIndexOf('-')+1));
      const source=sourceRecords.find(record=>record.tableIndex===sourceIndex);
      if(!source)continue;
      entries.push([id,{id,name:label,state:source.state,sourceIndex:source.tableIndex,offsetBytes:0,samples:source.endFrame-source.startFrame+1,step:160,startTick:source.mergedStartFrame*160,endTick:source.mergedEndFrame*160,loop:source.loop,sourceMotionFrame:source.motionFrame,keyCode:source.keyCode,events:source.eventFrames.map((event:any)=>({slot:event.slot,sourceFrame:event.sourceTick,keyCode:source.keyCode}))}]);
    }
    return Object.fromEntries(entries);
  },[sourceRecords]);
  const clip=(skeletonRef.current?.metadata.clips[clipId] as V2Clip|undefined) ?? coreCatalog[clipId];
  const controls=useRef<LabControl>({clipId,sourceTick,playing,speed,clip});controls.current={clipId,sourceTick:timeline.current.sourceTick,playing,speed,clip};
  const visualRef=useRef<VisualFlags>({showSkeleton,showAttachments,showBounds,showBoneIds});visualRef.current={showSkeleton,showAttachments,showBounds,showBoneIds};
  const setSide=useCallback((side:LabSide,value:Partial<LabMetrics>)=>{metricSnapshot.current[side]={...metricSnapshot.current[side],...value};setMetrics(previous=>({...previous,[side]:{...previous[side],...value}}));},[]);
  const receiveSkeleton=useCallback((loaded:any)=>{skeletonRef.current=loaded;skeletonRevisionRef.current++;setSkeletonRevision(skeletonRevisionRef.current);},[]);

  useEffect(()=>{if(!v1Host.current)return;return startV1(v1Host.current,controls,value=>setSide('v1',value),entityCountRef,visualRef,cameraPose);},[setSide]);
  useEffect(()=>{if(!v2Host.current)return;return startV2(v2Host.current,controls,value=>setSide('v2',value),visualRef,receiveSkeleton,entityCountRef,equipmentRef,()=>setArmorLoaded(true),cameraPose);},[setSide,receiveSkeleton]);

  useEffect(()=>{if(!clip)return;timeline.current={clipId,sourceTick:clip.startTick,lastNow:performance.now()};setSourceTick(clip.startTick);},[clipId,skeletonRevision,loadedSecondary]);
  useEffect(()=>{
    let raf=0,lastUi=0;
    const update=(now:number)=>{raf=requestAnimationFrame(update);const current=controls.current.clip;if(!current)return;const state=timeline.current;if(state.clipId!==controls.current.clipId){state.clipId=controls.current.clipId;state.sourceTick=current.startTick;state.lastNow=now;}const delta=Math.min(100,Math.max(0,now-state.lastNow));if(controls.current.playing)state.sourceTick+=delta*2.4*controls.current.speed;state.lastNow=now;const period=Math.max(current.step,current.endTick-current.startTick);if(current.loop)state.sourceTick=current.startTick+((state.sourceTick-current.startTick)%period);else if(state.sourceTick>=current.endTick){state.sourceTick=current.endTick;setPlaying(false);}if(now-lastUi>80){setSourceTick(state.sourceTick);lastUi=now;}};
    raf=requestAnimationFrame(update);return()=>cancelAnimationFrame(raf);
  },[clipId,playing,speed,skeletonRevision,loadedSecondary]);

  const chooseClip=(id:string)=>{const selected=(skeletonRef.current?.metadata.clips[id] as V2Clip|undefined) ?? coreCatalog[id];setClipId(id);setPlaying(true);if(selected){timeline.current={clipId:id,sourceTick:selected.startTick,lastNow:performance.now()};setSourceTick(selected.startTick);}};
  const loadSecondary=async()=>{try{const loaded=skeletonRef.current;if(!loaded)throw new Error('V2 core skeleton is not ready');const measure=await loadSkeletonV2Segment(loaded,'secondary');setDeferredMetrics({json:loaded.measured.deferredJsonBytes,bin:measure.bytes,fetch:loaded.measured.deferredFetchMs});setLoadedSecondary(true);const secondaryId=Object.keys(loaded.metadata.clips).find(id=>loaded.metadata.clips[id].segment==='secondary');if(secondaryId)chooseClip(secondaryId);}catch(error){setSide('v2',{error:`SECONDARY: ${String(error)}`});}};
  const runBenchmark=async()=>{
    if(benchmarkBusy||metricSnapshot.current.v1.status!=='ready'||metricSnapshot.current.v2.status!=='ready')return;
    setBenchmarkBusy(true);setBenchmarkRows([]);setPlaying(false);
    const wait=(ms:number)=>new Promise(resolve=>setTimeout(resolve,ms)),rows:BenchmarkRow[]=[];
    const heapSamplesByCount:number[][]=[];
    try{
      for(const count of [1,10,25,50]){
        entityCountRef.current=count;setEntityCount(count);await wait(1300);
        const v1:LabMetrics[]=[],v2:LabMetrics[]=[],heapSamples:number[]=[];
        for(let run=0;run<5;run++){await wait(850);v1.push({...metricSnapshot.current.v1});v2.push({...metricSnapshot.current.v2});const heapNow=currentHeapBytes();if(heapNow!==undefined)heapSamples.push(heapNow);}
        heapSamplesByCount.push(heapSamples);const baseHeap=median(heapSamplesByCount[0]),currentHeap=median(heapSamples);
        rows.push({count,v1:benchmarkMedian(v1,count,true),v2:benchmarkMedian(v2,count,false),pageHeapDeltaBytes:baseHeap===undefined||currentHeap===undefined?undefined:currentHeap-baseHeap});setBenchmarkRows([...rows]);
      }
    }finally{entityCountRef.current=1;setEntityCount(1);setBenchmarkBusy(false);}
  };
  const toggleArmor=async()=>{try{setArmorError(undefined);await equipmentRef.current.loadArmor?.();if(!equipmentRef.current.loaded)throw new Error('DA118 model did not finish loading');const active=!equipmentRef.current.usingArmor;equipmentRef.current.usingArmor=active;setUsingArmor(active);}catch(error){setArmorError(String(error));}};

  const captureVisualMatrix=async()=>{
    if(captureBusy||metrics.v1.status!=='ready'||metrics.v2.status!=='ready')return;
    const canvasV1=v1Host.current?.querySelector('canvas'),canvasV2=v2Host.current?.querySelector('canvas');
    if(!canvasV1||!canvasV2){setCaptureStatus('Both renderer canvases must be ready.');return;}
    setCaptureBusy(true);setCaptureStatus('Capturing 30 synchronized source-tick views…');setPlaying(false);controls.current={...controls.current,playing:false};
    entityCountRef.current=1;setEntityCount(1);equipmentRef.current.usingArmor=false;setUsingArmor(false);
    setShowSkeleton(false);setShowBounds(false);setShowBoneIds(false);setShowAttachments(true);
    visualRef.current={showSkeleton:false,showAttachments:true,showBounds:false,showBoneIds:false};
    const waitFrames=(count=3)=>new Promise<void>(resolve=>{const step=()=>{if(--count<=0)resolve();else requestAnimationFrame(step);};requestAnimationFrame(step);});
    const rows=CORE_CHOICES.map(([id,label])=>({id,label,clip:coreCatalog[id]})).filter(row=>row.clip);
    const cellWidth=300,cellHeight=210,pairGap=10,columnGap=12,top=46,rowHeader=25,rowGap=18,margin=16;
    const pairWidth=cellWidth*2+pairGap,rowHeight=rowHeader+cellHeight+rowGap;
    const sheet=document.createElement('canvas');sheet.width=margin*2+rows.length*0+5*pairWidth+4*columnGap;sheet.height=top+rows.length*rowHeight+margin;
    const context=sheet.getContext('2d');if(!context){setCaptureBusy(false);setCaptureStatus('Could not create an evidence canvas.');return;}
    context.fillStyle='#101820';context.fillRect(0,0,sheet.width,sheet.height);context.fillStyle='#f4f7fa';context.font='bold 20px sans-serif';
    context.fillText('PadaviumPT Fighter M1 · Runtime V1 | V2 · shared source ticks · shared camera and lighting',margin,28);
    context.font='12px sans-serif';context.fillStyle='#9fb2bf';context.fillText('Each tick shows V1 at left and V2 at right. Includes start, 25%, 50%, 75%, and inclusive final source tick.',margin,42);
    try{
      for(let rowIndex=0;rowIndex<rows.length;rowIndex++){
        const row=rows[rowIndex],current=row.clip!;
        setClipId(row.id);setSourceTick(current.startTick);timeline.current={clipId:row.id,sourceTick:current.startTick,lastNow:performance.now()};
        controls.current={...controls.current,clipId:row.id,clip:current,sourceTick:current.startTick,playing:false};
        await waitFrames(4);
        const y=top+rowIndex*rowHeight;context.fillStyle='#e7eff5';context.font='bold 14px sans-serif';context.fillText(`${row.label} · M1 #${current.sourceIndex} · ${current.startTick}–${current.endTick}${current.loop?' · LOOP':''}`,margin,y+15);
        for(const [column,percent] of [0,25,50,75,100].entries()){
          const tick=current.startTick+Math.round((current.endTick-current.startTick)*percent/100);
          timeline.current.sourceTick=tick;timeline.current.lastNow=performance.now();
          controls.current={...controls.current,clipId:row.id,clip:current,sourceTick:tick,playing:false};setSourceTick(tick);
          await waitFrames(3);
          const [imageV1,imageV2]=await Promise.all([createImageBitmap(canvasV1),createImageBitmap(canvasV2)]);
          const x=margin+column* (pairWidth+columnGap),imageY=y+rowHeader;
          context.fillStyle='#adc0cc';context.font='11px sans-serif';context.fillText(`${percent}% · tick ${tick}`,x,imageY-7);
          context.fillStyle='#d4e1e9';context.fillText('V1',x,imageY+10);context.fillText('V2',x+cellWidth+pairGap,imageY+10);
          context.drawImage(imageV1,x,imageY+15,cellWidth,cellHeight);context.drawImage(imageV2,x+cellWidth+pairGap,imageY+15,cellWidth,cellHeight);
          imageV1.close();imageV2.close();
        }
      }
      const blob=await new Promise<Blob>((resolve,reject)=>sheet.toBlob(value=>value?resolve(value):reject(new Error('PNG encoding returned no data')),'image/png'));
      const url=URL.createObjectURL(blob);setCaptureUrl(previous=>{if(previous)URL.revokeObjectURL(previous);return url;});
      setCaptureStatus(`Matrix captured (${Math.round(blob.size/1024)} KB). Review all six rows; the PNG link is below.`);
    }catch(error){setCaptureStatus(`Capture failed: ${String(error)}`);}
    finally{setCaptureBusy(false);setPlaying(false);}
  };

  const events=clip?.events??[],samplePosition=clip?Math.max(0,(sourceTick-clip.startTick)/clip.step):0;
  const secondaryClipId=Object.keys(skeletonRef.current?.metadata.clips??{}).find(id=>id.includes('skill-'));
  return <main className={styles.page}>
    <header className={styles.hero}><div><span>ISOLATED SOURCE ASSET LAB · M1 FIGHTER</span><h1>Fighter Runtime V1 ↔ V2</h1><p>Real M1 motions, INX source ticks, shared body/head palette. Gameplay is not switched by this lab.</p></div><strong>V2 ISOLATED<br/>VISUAL GATE REQUIRED</strong></header>
    <section className={styles.toolbar}><div className={styles.clipButtons}>{CORE_CHOICES.map(([id,label])=><button key={id} data-selected={clipId===id} onClick={()=>chooseClip(id)}>{label}</button>)}{loadedSecondary&&secondaryClipId&&<button data-selected={clipId===secondaryClipId} onClick={()=>chooseClip(secondaryClipId)}>Skill source motion</button>}</div><button onClick={()=>setPlaying(value=>!value)}>{playing?'Pause':'Play'}</button><label>Speed <select value={speed} onChange={event=>setSpeed(Number(event.target.value))}><option value="0.5">0.5×</option><option value="1">1×</option><option value="1.5">1.5×</option></select></label><label>Fighters <select value={entityCount} disabled={benchmarkBusy} onChange={event=>{const value=Number(event.target.value);entityCountRef.current=value;setEntityCount(value);}}>{[1,10,25,50].map(value=><option key={value} value={value}>{value}</option>)}</select></label><button onClick={()=>void toggleArmor()} disabled={metrics.v2.status!=='ready'}>{usingArmor?'Switch V2 to base body':armorLoaded?'Use DA118 on V2':'Load & equip DA118 on V2'}</button><button onClick={()=>void loadSecondary()} disabled={loadedSecondary||metrics.v2.status!=='ready'}>Load SECONDARY · 113 motions</button><button onClick={()=>void runBenchmark()} disabled={benchmarkBusy||metrics.v1.status!=='ready'||metrics.v2.status!=='ready'}>{benchmarkBusy?'Benchmark running…':'Run 5-run benchmark'}</button></section>
    <section className={styles.timeline}><label>Source tick <input type="range" min={clip?.startTick??0} max={clip?.endTick??1} value={Math.min(sourceTick,clip?.endTick??1)} onChange={event=>{setPlaying(false);timeline.current.sourceTick=Number(event.target.value);setSourceTick(Number(event.target.value));}}/><output>{Math.round(sourceTick)} · frame {Math.floor(sourceTick/160)} · sample {samplePosition.toFixed(2)}</output></label><span>Events: {events.length?events.map(event=>`slot ${event.slot} +${event.sourceFrame} ticks`).join(' · '):'none'}</span></section>
    <section className={styles.visualToggles}><label><input type="checkbox" checked={showSkeleton} onChange={event=>setShowSkeleton(event.target.checked)}/>Show Skeleton</label><label><input type="checkbox" checked={showAttachments} onChange={event=>setShowAttachments(event.target.checked)}/>Show Attachments</label><label><input type="checkbox" checked={showBounds} onChange={event=>setShowBounds(event.target.checked)}/>Show Bounds</label><label><input type="checkbox" checked={showBoneIds} onChange={event=>setShowBoneIds(event.target.checked)}/>Show Bone IDs</label><span>V2 clip: {clip?.name??'Stand'} · bone count 64 · {metrics.v2.boneBase===undefined?'boneBase —':`boneBase ${metrics.v2.boneBase}`}</span></section>
    {armorError&&<p className={styles.error}>{armorError}</p>}{armorLoaded&&<p className={styles.equipmentNote}>DA118 uses the existing Fighter M1 skeleton. Mesh swap at tick {Math.round(sourceTick)} keeps the current V2 animation player and source time.</p>}
    <div className={styles.panels}><Panel side="v1" hostRef={v1Host} metrics={metrics.v1}/><Panel side="v2" hostRef={v2Host} metrics={{...metrics.v2,deferredJsonBytes:deferredMetrics.json,deferredBinBytes:deferredMetrics.bin,deferredFetchMs:deferredMetrics.fetch}}/></div>
    <section className={styles.benchmark}><header><h2>Source-tick visual parity evidence</h2><span>Exact V1/V2 M1 ticks, one Fighter, base body/head, visible WA108, shared camera and lighting.</span></header><button onClick={()=>void captureVisualMatrix()} disabled={captureBusy||benchmarkBusy||metrics.v1.status!=='ready'||metrics.v2.status!=='ready'}>{captureBusy?'Capturing synchronized matrix…':'Capture 6-state V1 | V2 matrix'}</button>{captureStatus&&<p>{captureStatus}</p>}{captureUrl&&<p><a href={captureUrl} download="fighter-runtime-v1-v2-visual-matrix.png">Download synchronized 6-state PNG evidence</a></p>}</section>
    <section className={styles.benchmark}><header><h2>Entity scaling benchmark</h2><span>5 measurements per entity count; median CPU pose, GPU timer, draws, geometry buffers, page heap delta, and V2 pool slots.</span></header>{benchmarkBusy&&<p>Sampling the current count sequence: 1 → 10 → 25 → 50 Fighters.</p>}{benchmarkRows.length>0&&<table><thead><tr><th>Fighters</th><th>V1 CPU / frame</th><th>V2 CPU / frame</th><th>V1 GPU / frame</th><th>V2 GPU / frame</th><th>V1 / V2 draws</th><th>V1 / V2 GPU geometry est.</th><th>Page JS heap Δ vs 1</th><th>V2 slots</th></tr></thead><tbody>{benchmarkRows.map(row=><tr key={row.count}><td>{row.count} · 5 runs</td><td>{formatMs(row.v1.cpuMs)}</td><td>{formatMs(row.v2.cpuMs)}</td><td>{formatMs(row.v1.gpuMs)}</td><td>{formatMs(row.v2.gpuMs)}</td><td>{row.v1.drawCalls??'—'} / {row.v2.drawCalls??'—'}</td><td>{formatBytes(row.v1.gpuGeometryBytes)} / {formatBytes(row.v2.gpuGeometryBytes)}</td><td>{formatSignedBytes(row.pageHeapDeltaBytes)}</td><td>{row.v2.usedSlots??'—'}</td></tr>)}</tbody></table>}{!benchmarkRows.length&&!benchmarkBusy&&<p>Start the benchmark after both renders are ready.</p>}</section>
    <footer className={styles.footer}>Source motion events remain relative INX ticks. WA108 uses its source item mesh and the Fighter's Bip weapon01 M1 matrix; left hand, shield, bow and crossbow mount names also resolve to M1 bones. Geometry estimates use attribute/index byteLength; WebGL does not expose driver VRAM allocation. Page heap delta uses Chrome performance.memory when available and includes both lab renderers.</footer>
  </main>;
}
