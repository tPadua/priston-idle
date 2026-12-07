// Posições reais dos NPCs por stage, geradas de bin/Server/GameServer/Field/<campo>.spc
// (tools/priston-data/build-npc-placements.mjs). Cada NPC liga-se ao seu script .NPC (game-data/npcs.json).
// Conversão de coordenadas: mundo X = x/256 ; mundo Z = -(z/256) (mesma convenção dos spawns do fore-3).
import placementFile from '../../game-data/npc-placements.json';
import pwebPlacements from '../../game-data/pweb-npc-placements.json' with {type: 'json'};
import pwebOverrides from '../../game-data/pweb-npc-overrides.json' with {type: 'json'};
import pilaiSnapshot from '../../public/data/pweb/stages/pilai.json' with {type: 'json'};
import naviskoSnapshot from '../../public/data/pweb/stages/village-1.json' with {type: 'json'};
import acaciasSnapshot from '../../public/data/pweb/stages/fore-3.json' with {type: 'json'};
import bambooSnapshot from '../../public/data/pweb/stages/fore-2.json' with {type: 'json'};
import quietValeSnapshot from '../../public/data/pweb/stages/forever-fall-02.json' with {type: 'json'};
import illusionForestSnapshot from '../../public/data/pweb/stages/forever-fall-03.json' with {type: 'json'};
import ruin1Snapshot from '../../public/data/pweb/stages/ruin-1.json' with {type: 'json'};
import ruin2Snapshot from '../../public/data/pweb/stages/ruin-2.json' with {type: 'json'};
import ruin3Snapshot from '../../public/data/pweb/stages/ruin-3.json' with {type: 'json'};
import castleSnapshot from '../../public/data/pweb/stages/castle.json' with {type: 'json'};
import cbaSnapshot from '../../public/data/pweb/stages/de-3.json' with {type: 'json'};
import dun3Snapshot from '../../public/data/pweb/stages/dun-3.json' with {type: 'json'};
import dun5Snapshot from '../../public/data/pweb/stages/dun-5.json' with {type: 'json'};
import dcaveSnapshot from '../../public/data/pweb/stages/dcave.json' with {type: 'json'};
import greedySnapshot from '../../public/data/pweb/stages/greedy.json' with {type: 'json'};
import iron1Snapshot from '../../public/data/pweb/stages/iron-1.json' with {type: 'json'};
import iron2Snapshot from '../../public/data/pweb/stages/iron-2.json' with {type: 'json'};
import euraSnapshot from '../../public/data/pweb/stages/ice_ura.json' with {type: 'json'};
import lostTempleSnapshot from '../../public/data/pweb/stages/lost_temple.json' with {type: 'json'};

const overrides=new Map(pwebOverrides.rows.map(row=>[row.originalSource,row]));
const stages=Object.fromEntries(Object.entries(placementFile.stages).map(([stage,data])=>[stage,{
  ...data,
  placed:data.placed.map(row=>({...row,...overrides.get(row.source),npcId:row.npcId})),
  unmatched:data.unmatched.map(row=>({...row,...overrides.get(row.source),npcId:row.npcId})),
}]));

export type NpcPlacement = Readonly<{npcId: string; name: string; x: number; z: number}>;

const pwebPilaiNpcs=Object.freeze(pilaiSnapshot.npcs.map(npc=>Object.freeze({npcId:`pweb-${npc.id}`,name:npc.name,model:npc.model,x:npc.x,z:-npc.z})));
const pwebNaviskoNpcs=Object.freeze(naviskoSnapshot.npcs.map(npc=>Object.freeze({npcId:`pweb-${npc.id}`,name:npc.name,model:npc.model,x:npc.x,z:-npc.z})));
const pwebAcaciasNpcs=Object.freeze(acaciasSnapshot.npcs.map(npc=>Object.freeze({npcId:`pweb-${npc.id}`,name:npc.name,model:npc.model,x:npc.x,z:-npc.z})));
const pwebBambooNpcs=Object.freeze(bambooSnapshot.npcs.map(npc=>Object.freeze({npcId:`pweb-${npc.id}`,name:npc.name,model:npc.model,x:npc.x,z:-npc.z})));
const pwebCastleNpcs=Object.freeze(castleSnapshot.npcs.map(npc=>Object.freeze({npcId:`pweb-${npc.id}`,name:npc.name,model:npc.model,x:npc.x,z:-npc.z})));
const pwebQuietValeNpcs=Object.freeze(quietValeSnapshot.npcs.map(npc=>Object.freeze({npcId:`pweb-${npc.id}`,name:npc.name,model:npc.model,x:npc.x,z:-npc.z})));
const pwebIllusionForestNpcs=Object.freeze(illusionForestSnapshot.npcs.map(npc=>Object.freeze({npcId:`pweb-${npc.id}`,name:npc.name,model:npc.model,x:npc.x,z:-npc.z})));
const pwebRuin1Npcs=Object.freeze(ruin1Snapshot.npcs.map(npc=>Object.freeze({npcId:`pweb-${npc.id}`,name:npc.name,model:npc.model,x:npc.x,z:-npc.z})));
const pwebRuin2Npcs=Object.freeze(ruin2Snapshot.npcs.map(npc=>Object.freeze({npcId:`pweb-${npc.id}`,name:npc.name,model:npc.model,x:npc.x,z:-npc.z})));
const pwebRuin3Npcs=Object.freeze(ruin3Snapshot.npcs.map(npc=>Object.freeze({npcId:`pweb-${npc.id}`,name:npc.name,model:npc.model,x:npc.x,z:-npc.z})));
const pwebCbaNpcs=Object.freeze(cbaSnapshot.npcs.map(npc=>Object.freeze({npcId:`pweb-${npc.id}`,name:npc.name,model:npc.model,x:npc.x,z:-npc.z})));const pwebDun3Npcs=Object.freeze(dun3Snapshot.npcs.map(npc=>Object.freeze({npcId:`pweb-${npc.id}`,name:npc.name,model:npc.model,x:npc.x,z:-npc.z})));const pwebDun5Npcs=Object.freeze(dun5Snapshot.npcs.map(npc=>Object.freeze({npcId:`pweb-${npc.id}`,name:npc.name,model:npc.model,x:npc.x,z:-npc.z})));const pwebDcaveNpcs=Object.freeze(dcaveSnapshot.npcs.map(npc=>Object.freeze({npcId:`pweb-${npc.id}`,name:npc.name,model:npc.model,x:npc.x,z:-npc.z})));const pwebGreedyNpcs=Object.freeze(greedySnapshot.npcs.map(npc=>Object.freeze({npcId:`pweb-${npc.id}`,name:npc.name,model:npc.model,x:npc.x,z:-npc.z})));const pwebIron1Npcs=Object.freeze(iron1Snapshot.npcs.map(npc=>Object.freeze({npcId:`pweb-${npc.id}`,name:npc.name,model:npc.model,x:npc.x,z:-npc.z})));const pwebIron2Npcs=Object.freeze(iron2Snapshot.npcs.map(npc=>Object.freeze({npcId:`pweb-${npc.id}`,name:npc.name,model:npc.model,x:npc.x,z:-npc.z})));const pwebEuraNpcs=Object.freeze(euraSnapshot.npcs.map(npc=>Object.freeze({npcId:`pweb-${npc.id}`,name:npc.name,model:npc.model,x:npc.x,z:-npc.z})));const pwebLostTempleNpcs=Object.freeze(lostTempleSnapshot.npcs.map(npc=>Object.freeze({npcId:`pweb-${npc.id}`,name:npc.name,model:npc.model,x:npc.x,z:-npc.z})));

type PlacementFile = {stages: Record<string, {placed: readonly {npcId: string | null; name: string; x: number; z: number}[]}>};

export const NPC_PLACEMENTS: Readonly<Record<string, readonly NpcPlacement[]>> = Object.freeze({
  ...Object.fromEntries(
    Object.entries(({stages} as PlacementFile).stages).map(([stage, data]) => [
      stage,
      Object.freeze(data.placed.flatMap(item => item.npcId ? [Object.freeze({npcId: item.npcId, name: item.name, x: item.x, z: item.z})] : [])),
    ]),
  ),
  pilai:Object.freeze(pwebPilaiNpcs.map(({npcId,name,x,z})=>Object.freeze({npcId,name,x,z}))),
  'village-1':Object.freeze(pwebNaviskoNpcs.map(({npcId,name,x,z})=>Object.freeze({npcId,name,x,z}))),
  'fore-3':Object.freeze(pwebAcaciasNpcs.map(({npcId,name,x,z})=>Object.freeze({npcId,name,x,z}))),
  'fore-2':Object.freeze(pwebBambooNpcs.map(({npcId,name,x,z})=>Object.freeze({npcId,name,x,z}))),
  'forever-fall-03':Object.freeze(pwebIllusionForestNpcs.map(({npcId,name,x,z})=>Object.freeze({npcId,name,x,z}))),
  'ruin-1':Object.freeze(pwebRuin1Npcs.map(({npcId,name,x,z})=>Object.freeze({npcId,name,x,z}))),
  'ruin-2':Object.freeze(pwebRuin2Npcs.map(({npcId,name,x,z})=>Object.freeze({npcId,name,x,z}))),
  'ruin-3':Object.freeze(pwebRuin3Npcs.map(({npcId,name,x,z})=>Object.freeze({npcId,name,x,z}))),
  'castle':Object.freeze(pwebCastleNpcs.map(({npcId,name,x,z})=>Object.freeze({npcId,name,x,z}))),
  'de-3':Object.freeze(pwebCbaNpcs.map(({npcId,name,x,z})=>Object.freeze({npcId,name,x,z}))),
  'dun-3':Object.freeze(pwebDun3Npcs.map(({npcId,name,x,z})=>Object.freeze({npcId,name,x,z}))),
  'dun-5':Object.freeze(pwebDun5Npcs.map(({npcId,name,x,z})=>Object.freeze({npcId,name,x,z}))),
  'dcave':Object.freeze(pwebDcaveNpcs.map(({npcId,name,x,z})=>Object.freeze({npcId,name,x,z}))),
  'greedy':Object.freeze(pwebGreedyNpcs.map(({npcId,name,x,z})=>Object.freeze({npcId,name,x,z}))),
  'iron-1':Object.freeze(pwebIron1Npcs.map(({npcId,name,x,z})=>Object.freeze({npcId,name,x,z}))),
  'iron-2':Object.freeze(pwebIron2Npcs.map(({npcId,name,x,z})=>Object.freeze({npcId,name,x,z}))),
  ice_ura:Object.freeze(pwebEuraNpcs.map(({npcId,name,x,z})=>Object.freeze({npcId,name,x,z}))),
  lost_temple:Object.freeze(pwebLostTempleNpcs.map(({npcId,name,x,z})=>Object.freeze({npcId,name,x,z}))),
});

/** Inclui guardas com vínculo ambíguo para que não desapareçam do mapa. Sem script único, sem ação. */
export const ORIGINAL_NPC_WORLD_PLACEMENTS = Object.freeze(Object.fromEntries(
  Object.entries(stages).map(([stage, data]) => [stage,
    [...data.placed, ...data.unmatched].filter(row => 'x' in row && 'z' in row && Number.isFinite(row.x) && Number.isFinite(row.z)),
  ]),
)) as Readonly<Record<string, readonly {npcId: string | null; name: string; model: string; x: number; z: number; yaw?: number}[]>>;

/** Published PWeb identity/model/position. Headings absent from the API remain unknown in the source table. */
export const NPC_WORLD_PLACEMENTS = Object.freeze({...ORIGINAL_NPC_WORLD_PLACEMENTS,
  ricarten:Object.freeze(pwebPlacements.rows.map(row=>({npcId:row.legacyNpcId??`pweb-${row.publicId}`,name:row.name,model:row.model,x:row.x,z:row.z,...(row.yaw===null?{}:{yaw:row.yaw})}))),
  pilai:pwebPilaiNpcs,
  'village-1':pwebNaviskoNpcs,
  'fore-3':pwebAcaciasNpcs,
  'fore-2':pwebBambooNpcs,
  'castle':pwebCastleNpcs,
  'forever-fall-02':pwebQuietValeNpcs,
  'forever-fall-03':pwebIllusionForestNpcs,
  'ruin-1':pwebRuin1Npcs,
  'ruin-2':pwebRuin2Npcs,
  'ruin-3':pwebRuin3Npcs,
  'de-3':pwebCbaNpcs,
  'dun-3':pwebDun3Npcs,
  'dun-5':pwebDun5Npcs,
  'dcave':pwebDcaveNpcs,
  'greedy':pwebGreedyNpcs,
  'iron-1':pwebIron1Npcs,
  'iron-2':pwebIron2Npcs,
  ice_ura:pwebEuraNpcs,
  lost_temple:pwebLostTempleNpcs,
}) as Readonly<Record<string,readonly {npcId:string|null;name:string;model:string;x:number;z:number;yaw?:number}[]>>;
