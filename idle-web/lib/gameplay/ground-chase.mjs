import {canWalkGroundSegment,findNpcGroundRoute} from './npc-ground-route.mjs';

/** Bounded detours; every proposed segment is checked by the same terrain step contract. */
export class GroundChase {
  route=null; retryAt=0;
  constructor(options={}){this.options=options;}
  next(position,target,budget,now,getGroundHeight){
    if(!Number.isFinite(budget)||budget<=0)return null;
    const toward=p=>{const d=Math.hypot(p.x-position.x,p.z-position.z),s=Math.min(1,budget/Math.max(d,.001));const x=position.x+(p.x-position.x)*s,z=position.z+(p.z-position.z)*s,y=getGroundHeight(x,z);return Number.isFinite(y)?{x,y,z}:null;};
    const direct=toward(target);
    if(direct&&canWalkGroundSegment(position,direct,getGroundHeight,'RUN',this.options.maxDrop??Infinity)){this.route=null;return direct;}
    if(this.route&&Math.hypot(target.x-this.route.target.x,target.z-this.route.target.z)>48)this.route=null;
    if(!this.route&&now>=this.retryAt){
      this.retryAt=now+1000;
      const found=findNpcGroundRoute({start:position,target,getGroundHeight,arrivalRadius:16,maxExpanded:1200,maxGroundQueries:70000,...this.options});
      if(found.status==='FOUND'&&found.waypoints.length)this.route={target:{...target},points:found.waypoints};
    }
    if(!this.route)return null;
    while(this.route.points.length&&Math.hypot(position.x-this.route.points[0].x,position.z-this.route.points[0].z)<2)this.route.points.shift();
    const next=this.route.points[0]&&toward(this.route.points[0]);
    if(next&&canWalkGroundSegment(position,next,getGroundHeight,'RUN',this.options.maxDrop??Infinity))return next;
    this.route=null;return null;
  }
}
