// Portable subset of STG_AREA::Main / SetStartPosChar / SetStartPosNearChar.
// Source rules, not a snapshot of a running Reloaded server. Bosses/events remain separate.
export const SOURCE_FIELD_TICK_MS = Math.trunc(1000 / 70);
export const SOURCE_NEAR_DISTANCE_SQUARED = 0x120000;
const OFFSETS = [[0,-96],[96,-96],[96,0],[96,96],[0,96],[-96,96],[-96,0],[-96,-96]];

/** @param {any} definition @param {{random?:()=>number}} options */
export class SourceFieldPopulation {
  constructor(definition, {random = Math.random} = {}) {
    const rules=definition.rules;
    if (!rules || !Number.isInteger(rules.limitMax) || rules.limitMax<1 || rules.limitMax>128 ||
      !Number.isInteger(rules.openLimit) || rules.openLimit<1 || !Number.isInteger(rules.openMask) || rules.openMask<0 ||
      !Number.isFinite(rules.pointCooldownMs) || rules.pointCooldownMs<0 || !definition.actors?.length) throw new Error('Invalid source field population');
    this.definition=definition;this.random=random;this.counter=0;this.remainder=0;this.elapsed=0;
    this.cursor=0;this.offsetCursor=0;this.nextId=1;this.live=new Map();this.blockedModels=0;
    this.points=definition.points.map(point=>({...point,near:false,count:0,openAt:0}));
    if(this.points.some(point=>![point.x,point.z].every(Number.isFinite)))throw new Error('Invalid SPP coordinates');
    this.totalWeight=definition.actors.reduce((sum,actor)=>sum+actor.weight,0);
    if(!(this.totalWeight>0)||definition.actors.some(actor=>!Number.isInteger(actor.weight)||actor.weight<0||!Array.isArray(actor.group)||actor.group.length!==2||actor.group.some(n=>!Number.isInteger(n)||n<0)||actor.group[1]<actor.group[0]))throw new Error('Invalid source actor weights/groups');
  }
  get snapshot(){return {counter:this.counter,alive:this.live.size,points:this.points.length,near:this.points.filter(point=>point.near).length,blockedModels:this.blockedModels};}
  roll(max){const value=this.random();if(!Number.isFinite(value)||value<0||value>=1)throw new Error('Invalid random source');return Math.floor(value*max);}
  refreshNear(player){
    // SendStartPos uses source >>8 coordinates. World Z is mirrored, including group offsets.
    const px=Math.floor(player.x),pz=-Math.ceil(player.z);
    for(const point of this.points){const dx=point.x-px,dz=-point.z-pz;point.near=dx*dx+dz*dz<SOURCE_NEAR_DISTANCE_SQUARED&&Math.abs(dx)<4096&&Math.abs(dz)<4096;}
  }
  release(id){const index=this.live.get(id);if(index===undefined)return;this.points[index].count--;this.live.delete(id);}
  /** @param {number} deltaSeconds @param {{x:number,z:number}} player @param {(x:number,z:number)=>number|null} ground */
  advance(deltaSeconds,player,ground){
    if(!Number.isFinite(deltaSeconds)||deltaSeconds<0)throw new Error('Invalid source field delta');
    this.remainder+=deltaSeconds*1000;const births=[];
    // The native server also bounds frame catch-up to 140 iterations.
    const ticks=Math.min(140,Math.floor((this.remainder+1e-7)/SOURCE_FIELD_TICK_MS));
    this.remainder-=ticks*SOURCE_FIELD_TICK_MS;if(ticks===140)this.remainder=0;
    for(let tick=0;tick<ticks;tick++){
      this.counter++;this.elapsed+=SOURCE_FIELD_TICK_MS;
      try {
      if(this.live.size<this.definition.rules.limitMax&&(this.counter&this.definition.rules.openMask)===0){
        let roll=this.roll(this.totalWeight);
        const actor=this.definition.actors.find(entry=>{if(roll<entry.weight)return true;roll-=entry.weight;return false;});
        const group=Math.max(1,actor.group[0]+this.roll(actor.group[1]-actor.group[0]+1));
        let index=-1;
        for(let scan=0;scan<this.points.length;scan++){
          const candidate=(this.cursor+scan)%this.points.length,point=this.points[candidate];
          if(point.near&&point.count<this.definition.rules.openLimit&&point.openAt<this.elapsed){index=candidate;break;}
        }
        if(index>=0){
          const point=this.points[index];this.cursor=(index+1)%this.points.length;
          if(!actor.runtimeAvailable){this.blockedModels++;continue;}
          const y=ground(point.x,point.z);if(y===null||!Number.isFinite(y))continue;
          point.openAt=this.elapsed+this.definition.rules.pointCooldownMs;
          for(let member=0;member<group;member++){
            let x=point.x,z=point.z,height=y;
            if(member){
              let found=false;
              for(let attempt=0;attempt<8;attempt++){
                this.offsetCursor=(this.offsetCursor+1)&7;
                const offset=OFFSETS[this.offsetCursor];x=point.x+offset[0];z=point.z-offset[1];
                const probe=ground(x,z);if(probe!==null&&Number.isFinite(probe)&&Math.abs(probe-y)<64){height=probe;found=true;break;}
              }
              if(!found)continue;
            }
            const id=this.nextId++;this.live.set(id,index);point.count++;
            births.push({id,pointIndex:point.index,x,y:height,z,actor});
          }
        }
      }
      } finally {if((this.counter&0x1ff)===0x80)this.refreshNear(player);}
    }
    return births;
  }
}
