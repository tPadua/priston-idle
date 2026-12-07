import * as THREE from 'three';
import manifest from '../../public/skill-models/manifest.json';
import {PWebBonePool} from '../runtime-v2/pweb-bone-pool';
import {PWebMonsterVisualEntity} from '../runtime-v2/pweb-monster-entity';
import {parsePWebMonsterPackage,normalizePWebMonsterTextureRef} from '../runtime-v2/pweb-monster-asset';
import {loadPWebMonsterTexture,decodePWebMonsterPose,selectPWebMonsterSample} from '../runtime-v2/pweb-monster-runtime';
import {pwebMonsterClipDurationSeconds} from '../runtime-v2/pweb-monster-runtime';

type Actor={id:string;name?:string;hp?:number|null;maxHp?:number|null;lookAt?:{x:number;y:number;z:number};kind:string;position:{x:number;y:number;z:number};state:string;targetId:string|null;plan?:{intervalMs?:number}};
type Visual={root:THREE.Group;entity:PWebMonsterVisualEntity;pool:PWebBonePool;textures:THREE.Texture[];clip:string;attackUntil:number;attackDurationMs:number;lastState:string};
const desiredHeight:Record<string,number>={golem:78,wolverine:48,elemental:60,hawk:30,falcon:30,golden_falcon:32,muspell:90,sword:40,hopy:40,hobgoblin:56};
const crystalPackages:Record<string,{slug:string;package:string}>={hopy:{slug:'hopy',package:'hopy'},hobgoblin:{slug:'monhobgoblin',package:'monhobgoblin-a'}};
export class CompanionVisuals{
  private records=new Map<string,Visual>();private pending=new Map<string,object>();private disposed=false;
  readonly errors=new Map<string,string>();
  constructor(private scene:THREE.Scene){}
  private release(v:Visual){v.entity.dispose();v.root.removeFromParent();v.pool.dispose();for(const t of v.textures){t.dispose();(t.image as {close?:()=>void})?.close?.();}}
  private async load(actor:Actor){
    const token={};this.pending.set(actor.id,token);const key=actor.kind;
    const info=(manifest as Record<string,{textures:Record<string,string>}>)[key],crystal=crystalPackages[key];if(!info&&!crystal){this.pending.delete(actor.id);this.errors.set(actor.id,'Modelo de invocação indisponível.');return;}
    const identity=crystal??{slug:key,package:key},base=crystal?`/api/pweb-mobs/${identity.slug}/${identity.package}`:'/skill-models/'+key;let visual:Visual|undefined;const textures:THREE.Texture[]=[];let pool:PWebBonePool|undefined;
    try{
      const responses=await Promise.all([fetch(base+'/model.json'),fetch(base+'/model.bin')]);if(responses.some(r=>!r.ok))throw Error('Arquivo da invocação indisponível.');
      const [json,bin]=await Promise.all(responses.map(r=>r.arrayBuffer()));const asset=parsePWebMonsterPackage(identity,json,bin);
      const textureMap=new Map<string,THREE.Texture>();
      // Sequential acquisition keeps partial failures disposable.
      const textureRefs=info?Object.entries(info.textures):asset.textureRefs.map(ref=>[ref,ref] as [string,string]);
      for(const [ref,file]of textureRefs){const loaded=await loadPWebMonsterTexture(base+'/'+file);textures.push(loaded.texture);textureMap.set(normalizePWebMonsterTextureRef(ref),loaded.texture);}
      pool=new PWebBonePool();const entity=new PWebMonsterVisualEntity(asset,pool,textureMap);
      const attackClip=asset.metadata.clips?.attack;const attackDurationMs=attackClip?Math.max(600,Math.ceil(pwebMonsterClipDurationSeconds(attackClip)*1000)):600;if(crystal&&attackClip&&actor.plan)actor.plan.intervalMs=attackDurationMs;
      const clip=['stand','idle','timeline','dance','spawn'].find(c=>asset.metadata.clips?.[c])??Object.keys(asset.metadata.clips??{})[0];entity.selectClip(clip);entity.update(0);
      const sourceClip=asset.metadata.clips![clip],pose=decodePWebMonsterPose(asset,sourceClip,selectPWebMonsterSample(sourceClip,0)),bytes=new DataView(asset.bytes);let low=Infinity,high=-Infinity;
      for(let i=0;i<asset.metadata.vertexCount;i++){const at=i*24,bone=bytes.getUint8(at+23)*12,y=pose[bone+4]*bytes.getFloat32(at,true)+pose[bone+5]*bytes.getFloat32(at+4,true)+pose[bone+6]*bytes.getFloat32(at+8,true)+pose[bone+7];low=Math.min(low,y);high=Math.max(high,y);}
      const scale=(desiredHeight[actor.kind]??45)/Math.max(1,high-low);entity.mesh.scale.setScalar(scale);entity.mesh.position.y=-low*scale;entity.mesh.frustumCulled=false;
      const root=new THREE.Group();root.name='skill-companion-'+actor.kind;root.add(entity.mesh);visual={root,entity,pool,textures,clip,attackUntil:0,attackDurationMs,lastState:''};
      if(this.disposed||this.pending.get(actor.id)!==token){this.release(visual);return;}
      this.records.set(actor.id,visual);this.scene.add(root);
    }catch(error){if(visual)this.release(visual);else{pool?.dispose();for(const t of textures)t.dispose();}this.errors.set(actor.id,error instanceof Error?error.message:String(error));}
    finally{if(this.pending.get(actor.id)===token)this.pending.delete(actor.id);}
  }
  update(actors:Iterable<Actor>,dt:number,now:number,owner:{x:number;y:number;z:number}){
    const live=new Set<string>();for(const a of actors){live.add(a.id);const v=this.records.get(a.id);if(!v){if(!this.pending.has(a.id)&&!this.errors.has(a.id))void this.load(a);continue;}
      const lift=['hawk','falcon','golden_falcon'].includes(a.kind)?85:a.kind==='sword'?55:a.kind==='muspell'?12:0;
      v.root.position.set(a.position.x,a.position.y+lift,a.position.z);
      if(a.state==='attack'&&v.lastState!=='attack')v.attackUntil=now+v.attackDurationMs;v.lastState=a.state;
      const candidates=now<v.attackUntil?['attack','attack2']:a.state==='walk'?['walk','run','timeline','idle','dance']:['stand','idle','timeline','dance'];
      const clip=candidates.find(c=>v.entity.asset.metadata.clips?.[c]);if(clip&&clip!==v.clip){v.entity.selectClip(clip);v.clip=clip;}
      const facing=a.lookAt??owner;v.root.rotation.y=Math.atan2(facing.x-a.position.x,facing.z-a.position.z);v.entity.update(dt,a.kind==='muspell'?30:35);
    }
    for(const [id,v]of this.records)if(!live.has(id)){this.release(v);this.records.delete(id);}
    for(const id of this.pending.keys())if(!live.has(id))this.pending.delete(id);
  }
  views(actors:Iterable<Actor>){return [...actors].flatMap(a=>{const v=this.records.get(a.id);return v?[{id:a.id,kind:'companion' as const,name:a.name??a.kind,hp:a.hp??undefined,maxHp:a.maxHp??undefined,object:v.root,position:v.root.position,height:desiredHeight[a.kind]??44}]:[];});}
  dispose(){this.disposed=true;this.pending.clear();for(const v of this.records.values())this.release(v);this.records.clear();}
}
