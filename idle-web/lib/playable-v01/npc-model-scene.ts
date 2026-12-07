import * as THREE from 'three';
import catalog from '../../game-data/npc-model-assets.json';
import {parsePWebMonsterPackage, type PWebMonsterAsset} from '../runtime-v2/pweb-monster-asset';
import {decodePWebMonsterPose, selectPWebMonsterSample, loadPWebMonsterTexture,pwebMonsterClipDurationSeconds} from '../runtime-v2/pweb-monster-runtime';
import {PWebBonePool} from '../runtime-v2/pweb-bone-pool';
import {PWebMonsterVisualEntity} from '../runtime-v2/pweb-monster-entity';

type Package = {key: string; jsonUrl: string; binUrl: string; textures: Record<string,string>; status: string};
const packages: Readonly<Record<string,Package>> = catalog.packages;
const normalize = (model: string) => model.replaceAll('\\','/').toLowerCase();
export function getNpcModelPackage(model: string): Package | null {
  const value=packages[normalize(model)];return value?.status==='READY'?value:null;
}

/** Bounds of the first real idle pose, not the unskinned vertices used by Three's default bounds. */
export function npcIdleBounds(asset: PWebMonsterAsset): THREE.Box3 {
  const clip=asset.metadata.clips?.stand;
  if(!clip)throw new Error('NPC package has no declared stand clip');
  const pose=decodePWebMonsterPose(asset,clip,selectPWebMonsterSample(clip,0));
  const bytes=new DataView(asset.bytes),box=new THREE.Box3(),point=new THREE.Vector3();
  for(let i=0;i<asset.metadata.vertexCount;i++) {
    const at=i*24,x=bytes.getFloat32(at,true),y=bytes.getFloat32(at+4,true),z=bytes.getFloat32(at+8,true),b=bytes.getUint8(at+23)*12;
    point.set(pose[b]*x+pose[b+1]*y+pose[b+2]*z+pose[b+3],pose[b+4]*x+pose[b+5]*y+pose[b+6]*z+pose[b+7],pose[b+8]*x+pose[b+9]*y+pose[b+10]*z+pose[b+11]);
    if(![point.x,point.y,point.z].every(Number.isFinite))throw new Error('NPC idle pose is non-finite');
    box.expandByPoint(point);
  }
  return box;
}

type Loaded = {root: THREE.Group; entity: PWebMonsterVisualEntity;homeYaw:number;faceSeconds:number;oneShotSeconds:number};
type TextureLoader = (url: string, fetcher: typeof fetch) => Promise<{texture: THREE.Texture;bytes:number}>;
type StageResources = {disposed:boolean;assets:Map<string,Promise<PWebMonsterAsset>>;textures:Map<string,Promise<THREE.Texture>>;owned:Set<THREE.Texture>};
function disposeTexture(texture: THREE.Texture): void {
  texture.dispose();
  const image=texture.image as {close?: () => void} | undefined;
  image?.close?.();
}

/** NPC-only world visuals. Reuses the package byte decoder, never the monster/combat registry. */
export class NpcModelScene {
  private owner: object | null = null;
  private controller: AbortController | null = null;
  private revision=0;
  private readonly pool=new PWebBonePool();
  private loaded: Loaded[]=[];
  private resources:StageResources|null=null;
  private errors: string[]=[];
  private pending=0;
  private disposed=false;
  private loadTask: Promise<void> = Promise.resolve();
  private readonly scene: THREE.Scene;
  private readonly fetcher: typeof fetch;
  private readonly textureLoader: TextureLoader;
  constructor(scene: THREE.Scene,fetcher: typeof fetch=fetch,textureLoader: TextureLoader=loadPWebMonsterTexture) {this.scene=scene;this.fetcher=fetcher;this.textureLoader=textureLoader;}
  get snapshot() {return {loaded:this.loaded.length,pending:this.pending,errors:[...this.errors],boneSlots:this.pool.usedBoneSlots,sharedModels:this.resources?.assets.size??0,sharedTextures:this.resources?.owned.size??0};}
  get ready(): Promise<void> {return this.loadTask;}
  getObject(npcId:string):THREE.Group|null{return this.loaded.find(row=>row.root.userData.npcId===npcId)?.root??null;}

  setStage(owner: object | null, proxies: readonly THREE.Object3D[]): void {
    if(this.disposed||owner===this.owner)return;
    this.clear();this.owner=owner;
    if(!owner)return;
    const revision=this.revision,controller=new AbortController();this.controller=controller;
    // Native window.fetch must be called without the NpcModelScene instance as its receiver.
    const request=this.fetcher;
    const fetcher: typeof fetch=(input,init)=>request(input,{...init,signal:controller.signal});
    const resources:StageResources={disposed:false,assets:new Map(),textures:new Map(),owned:new Set()};this.resources=resources;
    const assetFor=(pkg:Package)=>{
      let task=resources.assets.get(pkg.key);
      if(!task){task=(async()=>{
        const responses=await Promise.all([fetcher(pkg.jsonUrl,{cache:'force-cache'}),fetcher(pkg.binUrl,{cache:'force-cache'})]);
        if(responses.some(response=>!response.ok))throw new Error(`Falha ao carregar modelo: ${pkg.key}`);
        const [json,bin]=await Promise.all(responses.map(response=>response.arrayBuffer()));
        return parsePWebMonsterPackage({slug:'npc',package:pkg.key},json,bin);
      })();resources.assets.set(pkg.key,task);}
      return task;
    };
    const textureFor=(url:string)=>{
      let task=resources.textures.get(url);
      if(!task){task=this.textureLoader(url,fetcher).then(({texture})=>{
        if(resources.disposed)disposeTexture(texture);else resources.owned.add(texture);return texture;
      });resources.textures.set(url,task);}
      return task;
    };
    this.pending=proxies.length;
    this.loadTask=Promise.all(proxies.map(async proxy=>{
      const model=String(proxy.userData.sourceModel??''),pkg=getNpcModelPackage(model);
      let entity: PWebMonsterVisualEntity | null=null;
      try {
        if(!pkg)throw new Error(`Modelo original indisponível: ${model}`);
        const asset=await assetFor(pkg);
        if(this.disposed||revision!==this.revision)return;
        const refs=[...new Set(asset.textureRefs.map(normalize))];
        const results=await Promise.allSettled(refs.map(async ref=>{
          const url=pkg.textures[ref];if(!url)throw new Error(`Textura original indisponível: ${ref}`);
          return [ref,await textureFor(url)] as const;
        }));
        if(results.some(result=>result.status==='rejected'))throw new Error(`Falha nas texturas de ${model}`);
        if(this.disposed||revision!==this.revision)return;
        const bounds=npcIdleBounds(asset);
        entity=new PWebMonsterVisualEntity(asset,this.pool,new Map(results.flatMap(result=>result.status==='fulfilled'?[result.value]:[])));
        entity.selectClip('stand');
        entity.mesh.name=`NPC original ${proxy.userData.npcName??model}`;
        entity.mesh.userData.npcModel=model;
        entity.mesh.position.y=-bounds.min.y;
        entity.geometry.boundingBox=bounds.clone().expandByScalar(8);
        entity.geometry.boundingSphere=entity.geometry.boundingBox.getBoundingSphere(new THREE.Sphere());
        const root=new THREE.Group();root.name=entity.mesh.name;root.add(entity.mesh);
        root.position.set(proxy.position.x,Number(proxy.userData.npcGroundY),proxy.position.z);
        root.rotation.y=proxy.rotation.y;
        root.userData.npcId=proxy.userData.npcId;root.userData.sourceModel=model;
        this.scene.add(root);this.loaded.push({root,entity,homeYaw:root.rotation.y,faceSeconds:0,oneShotSeconds:0});entity=null;
        // Stage cache owns shared immutable assets/textures; each instance owns its pose/materials.
        return;
      } catch(error) {
        if(!this.disposed&&revision===this.revision)this.errors.push(error instanceof Error?error.message:String(error));
      } finally {
        entity?.dispose();
        if(revision===this.revision)this.pending--;
      }
    })).then(()=>{});
  }

  /** PWeb wtt=6: face the speaker briefly; only play an explicitly supplied talk clip. */
  talkTo(npcId:string,player:{x:number;z:number}):boolean{
    if(this.disposed||![player.x,player.z].every(Number.isFinite))return false;
    const row=this.loaded.find(row=>row.root.userData.npcId===npcId);if(!row)return false;
    const dx=player.x-row.root.position.x,dz=player.z-row.root.position.z;
    if(dx*dx+dz*dz>0)row.root.rotation.y=-Math.atan2(dx,-dz); // Z and heading mirrored from the public world.
    row.faceSeconds=6;
    const talk=row.entity.asset.metadata.clips?.talk;
    if(talk){row.entity.selectClip('talk');row.oneShotSeconds=pwebMonsterClipDurationSeconds(talk);}
    return true;
  }
  update(deltaSeconds: number): void {
    if(this.disposed)return;
    if(!Number.isFinite(deltaSeconds)||deltaSeconds<0)return;
    for(const row of this.loaded){
      if(row.faceSeconds>0){row.faceSeconds=Math.max(0,row.faceSeconds-deltaSeconds);if(row.faceSeconds===0)row.root.rotation.y=row.homeYaw;}
      if(row.oneShotSeconds>0){row.oneShotSeconds=Math.max(0,row.oneShotSeconds-deltaSeconds);if(row.oneShotSeconds===0)row.entity.selectClip('stand');}
      row.entity.update(deltaSeconds);
    }
  }
  private clear(): void {
    this.revision++;this.controller?.abort();this.controller=null;
    for(const row of this.loaded){row.root.removeFromParent();row.entity.dispose();}
    if(this.resources){this.resources.disposed=true;for(const texture of this.resources.owned)disposeTexture(texture);this.resources.owned.clear();this.resources=null;}
    this.loaded=[];this.errors=[];this.pending=0;
  }
  dispose(): void {if(this.disposed)return;this.disposed=true;this.clear();this.pool.dispose();this.owner=null;}
}
