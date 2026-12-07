import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {evaluateSmbAtFrame,worldFormPhysiqueWeb} from '../../../tools/asset-research/physique-transform.mjs';

const here=path.dirname(fileURLToPath(import.meta.url));
const web=path.resolve(here,'../..');
const roster=JSON.parse(fs.readFileSync(path.join(web,'game-data/slab-original-monster-roster.json'),'utf8'));

const bounds=()=>({min:[Infinity,Infinity,Infinity],max:[-Infinity,-Infinity,-Infinity]});
const include=(box,point)=>{for(let axis=0;axis<3;axis++){box.min[axis]=Math.min(box.min[axis],point[axis]);box.max[axis]=Math.max(box.max[axis],point[axis]);}};
const finiteBounds=box=>[...box.min,...box.max].every(Number.isFinite);
const extent=box=>box.max.map((value,axis)=>value-box.min[axis]);

export function auditSlabMonsterPoses(){
  const monsters=[];
  for(const entry of roster.monsters){
    const root=path.join(web,entry.assetPath),manifest=JSON.parse(fs.readFileSync(path.join(root,'asset.json'),'utf8')).asset;
    const rig=JSON.parse(fs.readFileSync(path.join(root,entry.runtimeData),'utf8'));
    const clips=[];
    for(const clip of manifest.motionCatalog){
      const frames=[],totalBounds=bounds();let invalidVertexFrames=0,vertexSamples=0;
      let firstPose=null,lastPose=null,maxPoseDeltaFromStart=0,maxPoseDeltaFrame=null,rootMin=[Infinity,Infinity,Infinity],rootMax=[-Infinity,-Infinity,-Infinity];
      for(let frame=clip.start;frame<=clip.end;frame++){
        const sourceFrame=frame*clip.frameUnit;
        const pose=evaluateSmbAtFrame(rig.bones,sourceFrame),worlds=new Map(pose.map(bone=>[bone.name,bone.worldMatrix]));
        const rootBone=pose.find(bone=>!bone.parentTmResult);
        if(rootBone){for(let axis=0;axis<3;axis++){const value=rootBone.worldMatrix[12+axis];rootMin[axis]=Math.min(rootMin[axis],value);rootMax[axis]=Math.max(rootMax[axis],value);}}
        const positions=[],frameBounds=bounds();let finite=true;
        for(const object of rig.objects){
          for(let index=0;index<object.vertices.length;index++){
            const vertex=object.vertices[index],matrix=worlds.get(object.physiqueReferences[index]);
            if(!matrix){finite=false;continue;}
            const point=worldFormPhysiqueWeb(vertex,matrix);
            if(!point.every(Number.isFinite)){finite=false;continue;}
            positions.push(...point);include(frameBounds,point);include(totalBounds,point);
          }
        }
        vertexSamples+=positions.length/3;
        if(!finite||!finiteBounds(frameBounds))invalidVertexFrames++;
        if(frame===clip.start)firstPose=positions;
        else if(firstPose&&positions.length===firstPose.length){let delta=0;for(let index=0;index<firstPose.length;index++)delta=Math.max(delta,Math.abs(positions[index]-firstPose[index]));if(delta>maxPoseDeltaFromStart){maxPoseDeltaFromStart=delta;maxPoseDeltaFrame=frame;}}
        if(frame===clip.end)lastPose=positions;
        frames.push({frame,absoluteFrame:sourceFrame,bounds:frameBounds,finite});
      }
      let maxStartEndDelta=0;
      if(firstPose&&lastPose&&firstPose.length===lastPose.length){for(let index=0;index<firstPose.length;index++)maxStartEndDelta=Math.max(maxStartEndDelta,Math.abs(firstPose[index]-lastPose[index]));}
      clips.push({name:clip.name,start:clip.start,end:clip.end,frameUnit:clip.frameUnit,repeat:clip.repeat,
        frames:frames.length,vertexSamples,invalidVertexFrames,overallBounds:totalBounds,size:extent(totalBounds),
        maxStartEndVertexDelta:maxStartEndDelta,maxPoseDeltaFromStart,maxPoseDeltaFrame,
        rootTranslation:{min:rootMin,max:rootMax,range:rootMax.map((value,axis)=>value-rootMin[axis])},
        eventFrames:clip.eventFrames??[]});
    }
    monsters.push({pwebId:entry.pwebId,name:entry.name,model:entry.model,clips});
  }
  const issues=[];
  for(const monster of monsters)for(const clip of monster.clips){
    if(clip.invalidVertexFrames)issues.push({pwebId:monster.pwebId,motion:clip.name,issue:'NON_FINITE_OR_UNBOUND_FRAME',count:clip.invalidVertexFrames});
    if(!(clip.maxStartEndVertexDelta>1e-5))issues.push({pwebId:monster.pwebId,motion:clip.name,issue:'NO_START_END_POSE_CHANGE'});
    if(!finiteBounds(clip.overallBounds))issues.push({pwebId:monster.pwebId,motion:clip.name,issue:'INVALID_OVERALL_BOUNDS'});
  }
  return {schema:'PRISTON_SLAB_MONSTER_POSE_AUDIT_V1',source:'Original SMB rigs evaluated at every integer frame using evaluateSmbAtFrame/worldFormPhysiqueWeb',monsterCount:monsters.length,clipCount:monsters.reduce((sum,monster)=>sum+monster.clips.length,0),issues,monsters};
}

if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const args=process.argv.slice(2);
  if(args.includes('--help')){
    console.log('Usage: npm run monster:slab-pose-audit [-- --json <output-path>]');
    process.exit(0);
  }
  const report=auditSlabMonsterPoses();
  const jsonIndex=args.indexOf('--json');
  const output=jsonIndex>=0?args[jsonIndex+1]:null;
  if(jsonIndex>=0&&!output)throw new Error('--json requires an output path');
  if(output){fs.mkdirSync(path.dirname(output),{recursive:true});fs.writeFileSync(output,`${JSON.stringify(report,null,2)}\n`);}
  for(const monster of report.monsters){
    const lines=monster.clips.map(clip=>`  ${clip.name.padEnd(7)} ${String(clip.frames).padStart(3)} frames · nonfinite ${clip.invalidVertexFrames} · max Δ ${clip.maxPoseDeltaFromStart.toFixed(3)} @${clip.maxPoseDeltaFrame??clip.start} · root Δ ${clip.rootTranslation.range.map(value=>value.toFixed(3)).join('/')}`);
    console.log(`${monster.pwebId} ${monster.name}\n${lines.join('\n')}`);
  }
  console.log(`RESULT ${report.monsterCount} mobs / ${report.clipCount} clipes / ${report.issues.length} problemas`);
  if(report.issues.length)process.exitCode=1;
}
