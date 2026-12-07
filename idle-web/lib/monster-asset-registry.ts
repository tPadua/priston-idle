export type ProductionIndexEntry = { candidateId:string; assetRoot?:string; runtimeMode?:string; valid:boolean; status:string };
export type MonsterAsset = ProductionIndexEntry & { model:string; runtimeData:string|null; motionCatalog:unknown[] };
export type MonsterSpawn = { id:string; candidateId:string; position:{x:number|null;y:number|null;z:number|null}; rotation:number|null; runtimeMode:string; currentMotion:string|null; model:string };

/** Runtime-only registry: resolves canonical global assets and caches each candidate once. */
export class MonsterAssetRegistry {
  private readonly assets = new Map<string, MonsterAsset>();
  private readonly loads = new Map<string, Promise<MonsterAsset>>();
  constructor(entries: ProductionIndexEntry[], private readonly assetLoader:(entry:ProductionIndexEntry)=>Promise<MonsterAsset>) { for (const entry of entries) if (entry.valid) this.assets.set(entry.candidateId, entry as MonsterAsset); }
  lookup(candidateId:string) { return this.assets.get(candidateId) ?? null; }
  async load(candidateId:string) { const existing=this.loads.get(candidateId); if(existing) return existing; const entry=this.lookup(candidateId); if(!entry) throw new Error(`Unknown production asset: ${candidateId}`); const pending=this.assetLoader(entry).catch(error=>{this.loads.delete(candidateId); throw error}); this.loads.set(candidateId,pending); return pending; }
  get loadCount() { return this.loads.size; }
  createInstance(spawn: {id:string;candidateId:string;position:{x:number|null;y:number|null;z:number|null};rotation?:number|null}) { const asset=this.lookup(spawn.candidateId); if(!asset) throw new Error(`Unknown production asset: ${spawn.candidateId}`); const motion=(asset as MonsterAsset).motionCatalog?.find((m:any)=>m.state==='CHRMOTION_STATE_STAND') as any; return { id:spawn.id, candidateId:spawn.candidateId, position:spawn.position, rotation:spawn.rotation??null, runtimeMode:asset.runtimeMode??'UNKNOWN', currentMotion:motion?.name??null, model:asset.model } satisfies MonsterSpawn; }
}

export const worldToThree = (position:{x:number|null;y:number|null;z:number|null}) => position.x===null||position.y===null||position.z===null ? null : {x:position.x,y:position.z,z:position.y};
