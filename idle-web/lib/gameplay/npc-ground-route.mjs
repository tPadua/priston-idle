import {beginPlayerMovement,updatePlayerEntityMovement,SOURCE_FIXED_ONE,SOURCE_MOVE_STEP} from './player-movement-core.mjs';

const fixed=point=>({x:Math.trunc(point.x*SOURCE_FIXED_ONE),y:Math.trunc(point.y*SOURCE_FIXED_ONE),z:Math.trunc(point.z*SOURCE_FIXED_ONE)});
const point=source=>({x:source.x/SOURCE_FIXED_ONE,y:source.y/SOURCE_FIXED_ONE,z:source.z/SOURCE_FIXED_ONE});

/** Validates the actual quantized movement trajectory, including its final partial step. */
function walkGroundSegment(start,end,getGroundHeight,mode='RUN',maxDrop=Infinity){
  const initial=fixed(start),destination=fixed(end),distance=Math.hypot(destination.x-initial.x,destination.z-initial.z);
  const ticks=Math.min(30000,Math.ceil(distance/(SOURCE_MOVE_STEP[mode]??SOURCE_MOVE_STEP.RUN)*2)+8);
  const controller=beginPlayerMovement({sourceFixedPosition:initial,facing:0},destination,mode);
  const result=updatePlayerEntityMovement(controller,ticks,(x,z,current)=>{
    const y=getGroundHeight(x/SOURCE_FIXED_ONE,z/SOURCE_FIXED_ONE,current.y/SOURCE_FIXED_ONE+9.999);
    return Number.isFinite(y)&&y*SOURCE_FIXED_ONE-current.y<10*SOURCE_FIXED_ONE&&current.y-y*SOURCE_FIXED_ONE<=maxDrop*SOURCE_FIXED_ONE?Math.trunc(y*SOURCE_FIXED_ONE):NaN;
  });
  return result.lastMoveResult==='ARRIVED'?point(result.sourceFixedPosition):null;
}
export function canWalkGroundSegment(start,end,getGroundHeight,mode='RUN',maxDrop=Infinity){return walkGroundSegment(start,end,getGroundHeight,mode,maxDrop)!==null;}


class MinHeap{
  values=[];
  push(value){let at=this.values.length;this.values.push(value);while(at){const p=(at-1)>>1;if(this.values[p].score<=value.score)break;this.values[at]=this.values[p];at=p;}this.values[at]=value;}
  pop(){if(!this.values.length)return null;const first=this.values[0],last=this.values.pop();if(this.values.length){let at=0;while(at*2+1<this.values.length){let child=at*2+1;if(child+1<this.values.length&&this.values[child+1].score<this.values[child].score)child++;if(this.values[child].score>=last.score)break;this.values[at]=this.values[child];at=child;}this.values[at]=last;}return first;}
}

/**
 * Local, bounded ground routing for NPC approach. It selects waypoints only;
 * the existing controller still walks each step and enforces floor/height rules.
 * No global navmesh, persistent cache, teleport or invented floor is introduced.
 * @param {{start:{x:number,y:number,z:number},target:{x:number,z:number},getGroundHeight:(x:number,z:number)=>number|null,mode?:string,cellSize?:number,arrivalRadius?:number,maxExpanded?:number,maxGroundQueries?:number,margin?:number}} options
 */
export function findNpcGroundRoute({start,target,getGroundHeight,mode='RUN',cellSize=32,arrivalRadius=42,maxExpanded=3500,maxGroundQueries=180000,margin=640,maxDrop=Infinity}){
  const failure=(reason,expanded=0)=>({status:reason,waypoints:[],expanded,groundQueries});let groundQueries=0;
  if(![start?.x,start?.y,start?.z,target?.x,target?.z,cellSize,arrivalRadius].every(Number.isFinite)||cellSize<8||arrivalRadius<=0)return failure('INVALID_INPUT');
  if(Math.hypot(target.x-start.x,target.z-start.z)<arrivalRadius)return {status:'FOUND',waypoints:[],expanded:0,groundQueries};
  const readHeight=(x,z,maximumHeight=Infinity)=>{if(groundQueries>=maxGroundQueries)return null;groundQueries++;const y=getGroundHeight(x,z,maximumHeight);return Number.isFinite(y)?y:null;};
  const distance=node=>Math.hypot(node.x-target.x,node.z-target.z);
  const approach=node=>{const d=distance(node),scale=arrivalRadius/Math.max(d,1),x=target.x+(node.x-target.x)*scale,z=target.z+(node.z-target.z)*scale,y=readHeight(x,z);return y===null?null:{x,y,z};};
  const startPoint=point(fixed(start)),direct=approach(startPoint);
  if(readHeight(startPoint.x,startPoint.z)===null)return failure('NO_GROUND');
  if(direct&&canWalkGroundSegment(startPoint,direct,readHeight,mode,maxDrop))return {status:'FOUND',waypoints:[direct],expanded:0,groundQueries};
  const minX=Math.min(start.x,target.x)-margin,maxX=Math.max(start.x,target.x)+margin,minZ=Math.min(start.z,target.z)-margin,maxZ=Math.max(start.z,target.z)+margin;
  const nodes=new Map(),open=new MinHeap(),first={...startPoint,key:'0,0',ix:0,iz:0,cost:0,parent:null,closed:false};nodes.set(first.key,first);open.push({node:first,score:distance(first),cost:0});
  let expanded=0,goal=null,endPoint=null;
  while(open.values.length&&expanded<maxExpanded&&groundQueries<maxGroundQueries){
    const entry=open.pop(),current=entry.node;if(current.closed||entry.cost!==current.cost)continue;current.closed=true;expanded++;
    if(distance(current)<arrivalRadius){goal=current;break;}
    if(distance(current)<=cellSize*2+arrivalRadius){const end=approach(current);if(end&&canWalkGroundSegment(current,end,readHeight,mode,maxDrop)){goal=current;endPoint=end;break;}}
    for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]]){
      const ix=current.ix+dx,iz=current.iz+dz,key=`${ix},${iz}`,x=startPoint.x+ix*cellSize,z=startPoint.z+iz*cellSize;
      if(x<minX||x>maxX||z<minZ||z>maxZ)continue;
      const known=nodes.get(key);if(known?.closed)continue;
      const cost=current.cost+cellSize*Math.hypot(dx,dz);if(known&&known.cost<=cost)continue;
      const y=known?.y??readHeight(x,z);if(y===null)continue;
      const next=known??{x,y,z,ix,iz,key,cost:Infinity,parent:null,closed:false};
      const walked=walkGroundSegment(current,next,readHeight,mode,maxDrop);if(!walked)continue;
      next.y=walked.y;
      next.cost=cost;next.parent=current;nodes.set(key,next);open.push({node:next,cost,score:cost+Math.max(0,distance(next)-arrivalRadius)});
    }
  }
  if(!goal)return failure(expanded>=maxExpanded||groundQueries>=maxGroundQueries?'SEARCH_LIMIT':'NO_ROUTE',expanded);
  const raw=[];for(let current=goal;current?.parent;current=current.parent)raw.push({x:current.x,y:current.y,z:current.z});raw.reverse();if(endPoint)raw.push(endPoint);
  // Keep A* corners unless a shortcut passes the very same source-fixed step checks.
  const waypoints=[];let previous=startPoint;
  for(let at=0;at<raw.length;){let last=at;for(let candidate=at+1;candidate<Math.min(raw.length,at+12);candidate++){if(!canWalkGroundSegment(previous,raw[candidate],readHeight,mode,maxDrop))break;last=candidate;}const next=raw[last];waypoints.push(next);previous=next;at=last+1;}
  return {status:'FOUND',waypoints,expanded,groundQueries};
}
