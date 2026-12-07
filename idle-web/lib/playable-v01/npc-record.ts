export type NpcRecord={id:string;name:string|null;level:number|null;sourceFile?:string;dialogue:string[];sells:{weapons:string[];armors:string[];potions:string[]};pweb?:{publicId:number;stage:string;kind:string|null;services:string[];dialogueSource?:string;shop?:{code:string;name:string;basePrice:number|null}[];quests:{id:string;title:string;offer:string|null;file:string}[]}};
const cache=new Map<string,NpcRecord>();
/** Fetch only the opened NPC; no complete script/translation corpus in the entry bundle. */
export async function loadNpcRecord(id:string,signal?:AbortSignal,fetcher:typeof fetch=fetch):Promise<NpcRecord>{
  if(!/^[a-z0-9_-]+$/.test(id))throw new Error('NPC inválido.');
  const cached=cache.get(id);if(cached)return cached;
  const response=await fetcher(`/data/npcs/${id}.json`,{cache:'force-cache',signal});
  if(!response.ok)throw new Error('Não foi possível carregar os dados deste NPC.');
  const payload=await response.json(),npc=payload.npc;
  if(payload.schema!=='PRISTON_NPC_PRESENTATION_V1'||npc?.id!==id||!Array.isArray(npc.dialogue)||!npc.sells||!['potions','weapons','armors'].every(k=>Array.isArray(npc.sells[k])))throw new Error('Dados de NPC inválidos.');
  cache.set(id,npc);return npc;
}
