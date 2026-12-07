import {randomUUID} from 'node:crypto';
import {loginAccount,resurrectLocalAlly} from './local-accounts';
import {computePlayerStats} from './gameplay/skilled-player-stats.mjs';
import {findClassSkill,skillPlan,applySkillModifiers,aggregateSkillModifiers,replaceSkillEffect} from './gameplay/class-skills.mjs';

type Vitals={hp:number;maxHp:number;mp:number;maxMp:number;sp:number;maxSp:number;alive:boolean};
type Presence={id:string;username:string;name:string;classId:string;face:number;level:number;stage:string;position:{x:number;y:number;z:number};vitals:Vitals;seen:number;readyAt:number;group?:string;buffs?:ReturnType<typeof replaceSkillEffect>;invitations:string[];events:{id:string;kind:string;amount?:number;plan?:unknown}[]};
const players=new Map<string,Presence>(),groups=new Map<string,Set<string>>();
let queue=Promise.resolve();
const fail=(error:string)=>({ok:false as const,error});
const distance=(a:Presence,b:Presence)=>Math.hypot(a.position.x-b.position.x,a.position.z-b.position.z);
function leave(p:Presence){if(p.group){const group=groups.get(p.group);group?.delete(p.id);if(!group?.size)groups.delete(p.group);p.group=undefined;}}
function publicPlayer(p:Presence){return {id:p.id,name:p.name,classId:p.classId,face:p.face,level:p.level,stage:p.stage,position:p.position,vitals:p.vitals};}
export function localPartyRequest(body:Record<string,unknown>){
  const task=queue.then(()=>handle(body));queue=task.then(()=>{},()=>{});return task;
}
async function handle(body:Record<string,unknown>){
  const username=String(body.username??''),password=String(body.password??''),id=String(body.characterId??''),now=Date.now();
  const auth=await loginAccount(username,password);if(!auth.ok)return fail(auth.error);
  const character=auth.account.characters.find(c=>c.id===id);if(!character)return fail('Personagem não encontrado.');
  for(const [key,p]of players)if(now-p.seen>15000){leave(p);players.delete(key);}
  let self=players.get(id);
  if(body.action==='presence'){
    const input=body.presence as {stage?:unknown;position?:Record<string,unknown>;vitals?:Partial<Vitals>}|undefined;
    if(!input||typeof input.stage!=='string'||!/^[a-z0-9-]{1,30}$/.test(input.stage))return fail('Mapa inválido.');
    const position={x:Number(input.position?.x),y:Number(input.position?.y),z:Number(input.position?.z)};
    if(!Object.values(position).every(n=>Number.isFinite(n)&&Math.abs(n)<100000))return fail('Posição inválida.');
    const buffs=(self?.buffs??[]).filter((b:{expiresAt:number})=>b.expiresAt>now);
    const stats=applySkillModifiers(computePlayerStats({...character,equipment:character.equipment}),aggregateSkillModifiers(buffs.map((b:{plan:unknown})=>b.plan))),clamp=(v:unknown,max:number)=>Math.max(0,Math.min(max,Number.isFinite(Number(v))?Number(v):max));
    const alive=!character.dead&&input.vitals?.alive!==false;
    const vitals={alive,maxHp:stats.maxLife,maxMp:stats.maxMana,maxSp:stats.maxStamina,hp:alive?clamp(input.vitals?.hp,stats.maxLife):0,mp:clamp(input.vitals?.mp,stats.maxMana),sp:clamp(input.vitals?.sp,stats.maxStamina)};
    if(!self){self={id,username:auth.account.username,name:character.name,classId:character.classId,face:character.face,level:character.level,stage:input.stage,position,vitals,seen:now,readyAt:0,invitations:[],events:[]};players.set(id,self);}
    else{self.position=position;self.stage=input.stage;self.seen=now;
      // An unapplied incoming heal/revive is acknowledged by event id, never overwritten before delivery.
      const ack=Array.isArray(body.ack)?new Set(body.ack.map(String)):new Set<string>();self.events=self.events.filter(e=>!ack.has(e.id));self.vitals=vitals;
    }
  }
  if(!self)return fail('Entre no mundo antes de usar o grupo.');
  if(body.action==='leave')leave(self);
  if(body.action==='invite'){
    const name=String(body.target??'').toLowerCase(),target=[...players.values()].find(p=>p.name.toLowerCase()===name);
    if(!target||target.id===self.id)return fail('Personagem não está conectado.');
    if(target.group)return fail('Esse personagem já está em um grupo.');
    if(!target.invitations.includes(self.id))target.invitations.push(self.id);
  }
  if(body.action==='accept'){
    const inviter=players.get(String(body.target??''));if(!inviter||!self.invitations.includes(inviter.id))return fail('Convite expirado.');
    if(self.group)return fail('Saia do grupo atual primeiro.');
    const groupId=inviter.group??randomUUID(),group=groups.get(groupId)??new Set([inviter.id]);
    if(group.size>=6)return fail('Grupo completo (6 membros).');
    group.add(self.id);groups.set(groupId,group);self.group=inviter.group=groupId;self.invitations=[];
  }
  let cast: {revived?:boolean;manaCost:number;staminaCost:number}|undefined;
  if(body.action==='cast'){
    const code=String(body.skillCode??''),definition=findClassSkill(character.classId,code),point=character.skillLevels?.[code]??0;
    if(!definition||!point||!self.vitals.alive||character.dead||now<self.readyAt)return fail('Habilidade indisponível ou em recarga.');
    if(character.level<definition.reqLevel+(point-1)*2)return fail('Nível insuficiente para esta habilidade.');
    if(definition.weapons.length&&!character.items.some(item=>item.equipped&&definition.weapons.some((prefix:string)=>item.code.startsWith(prefix))))return fail('Equipe a arma exigida pela habilidade.');
    const plan=skillPlan(definition,point);
    if(!['heal','resurrection'].includes(plan.kind)&&!['SKILL_VIRTUAL_LIFE','SKILL_REGENERATION_FIELD'].includes(code))return fail('Habilidade sem efeito de grupo disponível.');
    const target=players.get(String(body.target??'')),ids=self.group?groups.get(self.group):undefined;
    if(!target||!ids?.has(target.id)||target.id===self.id||target.stage!==self.stage||distance(self,target)>240)return fail('Selecione um aliado do grupo neste mapa, a até 240 unidades.');
    if(self.vitals.mp<plan.manaCost||self.vitals.sp<plan.staminaCost)return fail('MP ou SP insuficiente.');
    if(plan.kind==='resurrection'&&target.vitals.alive)return fail('O aliado está vivo.');
    if(plan.kind!=='resurrection'&&!target.vitals.alive)return fail('O aliado está morto.');
    let revived:boolean|undefined;
    if(plan.kind==='resurrection'){
      const result=await resurrectLocalAlly(username,password,id,target.username,target.id);if(!result.ok)return fail(result.error);revived=result.revived;
      if(revived)target.events.push({id:randomUUID(),kind:'revive'});
    }else if(plan.kind==='heal'){
      const recipients=code==='SKILL_GRAND_HEALING'?[...ids!].map(i=>players.get(i)).filter((p):p is Presence=>!!p&&p.stage===self!.stage&&p.vitals.alive&&distance(self!,p)<=240):[target];
      for(const member of recipients)member.events.push({id:randomUUID(),kind:'heal',amount:Math.round(plan.baseValue)});
    }else {target.buffs=replaceSkillEffect(target.buffs??[],plan,now);target.events.push({id:randomUUID(),kind:'buff',plan:{code,point}});}
    self.vitals.mp-=plan.manaCost;self.vitals.sp-=plan.staminaCost;self.readyAt=now+plan.cooldownMs;cast={revived,manaCost:plan.manaCost,staminaCost:plan.staminaCost};
  }
  const members=self.group?[...(groups.get(self.group)??[])].flatMap(key=>players.get(key)?[publicPlayer(players.get(key)!)]:[]):[];
  return {ok:true as const,members,invitations:self.invitations.flatMap(key=>players.get(key)?[{id:key,name:players.get(key)!.name}]:[]),events:self.events,cast};
}
