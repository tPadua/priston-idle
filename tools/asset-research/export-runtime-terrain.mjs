import fs from 'node:fs';
import {parseStageSmd,getHeight} from '../priston-data/stage-height.mjs';

// Uses the existing parser unchanged. No rendered stage assets are rewritten.
const source='bin/Client/Field/forest/fore-1.smd';
const stage=parseStageSmd(source);
const selected=stage.faces.filter(face=>(stage.materials[face.materialIndex].meshState&1)!==0);
const faceIds=new Map(selected.map((face,index)=>[face.index,index]));
const data={source,fONE:256,cellShift:14,cellSizeFixed:16384,
  vertices:stage.vertices.map(v=>[v.x,v.y,v.z]),
  faces:selected.map(f=>f.indices),normals:selected.map(f=>f.normal),
  cells:Object.fromEntries([...stage.cells].map(([key,faces])=>[key,faces.filter(id=>faceIds.has(id)).map(id=>faceIds.get(id))]))};
fs.writeFileSync('idle-web/game-data/map2-terrain.json',JSON.stringify(data));
console.log(JSON.stringify({source,faces:data.faces.length,entry:getHeight(stage,1350*256,-13672*256)}));
