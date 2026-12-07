import type {PlayableStageEntry} from '../stage-session/playable-stage-manager';

export type NpcTeleportDestination=Readonly<{sourceStage:string;destinationStage:string;label:string;entry:PlayableStageEntry;source:string}>;

// Milter's Original .zhoon says this gate leads to Endless Tower Floor 1.
// The entry is the PWeb field.start [14255, -39099], converted to the runtime's inverted Z axis.
const NPC_TELEPORTS:Readonly<Record<string,NpcTeleportDestination>>=Object.freeze({
  'pweb-21155':Object.freeze({
    sourceStage:'fore-2',destinationStage:'castle',label:'Castelo Sagrado',
    entry:Object.freeze({x:33920,z:23479}),
    source:'PWeb public map-npcs service=teleport; destination documented by Priston Tale Wiki; entry from PWeb public/data/pweb/stages/castle.json field.start[0] with runtime Z inversion. The PWeb API does not publish the destination.',
  }),
  'pweb-21152':Object.freeze({
    sourceStage:'lost_temple',destinationStage:'dun-7',label:'Torre Sem Fim 1º Andar',
    entry:Object.freeze({x:14255,z:39099}),
    source:'Original bin/Server/GameServer/NPC/name/milter.zhoon + PWeb public/data/pweb/stages/dun-7.json field.start',
  }),
});

export function getNpcTeleportDestination(npcId:string):NpcTeleportDestination|null{
  return NPC_TELEPORTS[npcId]??null;
}
