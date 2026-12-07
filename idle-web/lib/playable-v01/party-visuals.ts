import {createPlayablePlayer,type PlayablePlayer} from './player-adapter';
import {getPWebClassProfile} from './pweb-class-profiles.mjs';
import type {ActorView} from './actor-presentation';
import type * as THREE from 'three';
export type PartyMember={id:string;name:string;classId:string;face:number;level:number;stage:string;position:{x:number;y:number;z:number};vitals:{hp:number;maxHp:number;alive:boolean}};
export class PartyVisuals{
  private actors=new Map<string,{player:PlayablePlayer;position:{x:number;z:number};alive:boolean}>();private pending=new Map<string,object>();private disposed=false;
  constructor(private scene:THREE.Scene){}
  update(members:PartyMember[],stage:string,selfId:string,dt:number):ActorView[]{
    const live=new Set<string>(),views:ActorView[]=[];
    for(const member of members){if(member.id===selfId||member.stage!==stage)continue;live.add(member.id);const entry=this.actors.get(member.id);
      if(!entry){if(!this.pending.has(member.id)){const token={};this.pending.set(member.id,token);const profile=getPWebClassProfile(member.classId,member.face);if(profile)void createPlayablePlayer({packageCode:profile.bodyPackage,classId:member.classId,face:member.face,presentationProfile:'V02'}).then(player=>{
        if(this.disposed||this.pending.get(member.id)!==token){player.dispose();return;}this.pending.delete(member.id);this.actors.set(member.id,{player,position:{...member.position},alive:member.vitals.alive});this.scene.add(player.object);
      }).catch(()=>this.pending.delete(member.id));}continue;}
      const {player}=entry,moving=Math.hypot(member.position.x-entry.position.x,member.position.z-entry.position.z)>1;
      player.setPosition(member.position.x,member.position.y,member.position.z);
      if(!member.vitals.alive){if(entry.alive)player.playPWebPlayerAction?.('DEAD');}else player.setLocomotionState?.(moving?'RUN':'IDLE');
      player.update(dt);entry.position={...member.position};entry.alive=member.vitals.alive;
      views.push({id:member.id,name:member.name,kind:'player',level:member.level,hp:member.vitals.hp,maxHp:member.vitals.maxHp,position:member.position,object:player.object,height:44});
    }
    for(const [id,actor]of this.actors)if(!live.has(id)){actor.player.dispose();this.actors.delete(id);}
    for(const id of this.pending.keys())if(!live.has(id))this.pending.delete(id);
    return views;
  }
  dispose(){this.disposed=true;this.pending.clear();for(const a of this.actors.values())a.player.dispose();this.actors.clear();}
}
