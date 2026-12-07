import * as THREE from 'three';

export type StageV2Meta = {
  coordinateAuthority: {center: number[]};
  binary: {headerBytes: number; vertexStride: number; faceStride: number; linkStride: number; sections: {vertices:{offset:number};faces:{offset:number};textureLinks:{offset:number}}};
  materials: Array<{id:number;faceCount:number;sourceFields:Record<string,unknown>;textures:Array<{index:number;name:string;role:string;animated:boolean}>}>;
};

export type StageV2Parsed = {
  positions: Float32Array;
  normals: Float32Array;
  colors: Float32Array;
  uvs: Float32Array[];
  sourceMaterialIds: Uint16Array;
  groundFlags: Uint8Array;
  faceVertexIds: Uint32Array;
  counts: {vertices:number;faces:number;links:number};
};

export function parseStageV2(buffer:ArrayBuffer,meta:StageV2Meta):StageV2Parsed {
  const bytes=new DataView(buffer),vertexCount=bytes.getUint32(24,true),faceCount=bytes.getUint32(28,true),linkCount=bytes.getUint32(32,true);
  const vo=meta.binary.sections.vertices.offset,fo=meta.binary.sections.faces.offset,lo=meta.binary.sections.textureLinks.offset;
  const vs=meta.binary.vertexStride,fs=meta.binary.faceStride,ls=meta.binary.linkStride;
  const positions=new Float32Array(faceCount*9),normals=new Float32Array(faceCount*9),colors=new Float32Array(faceCount*12),sourceMaterialIds=new Uint16Array(faceCount),groundFlags=new Uint8Array(faceCount),faceVertexIds=new Uint32Array(faceCount*3);
  const materialStages=new Map(meta.materials.map(m=>[m.id,Math.max(1,m.textures.filter(t=>!t.animated).length)]));
  const maxUvCount=Math.max(1,...materialStages.values()),uvs=Array.from({length:maxUvCount},()=>new Float32Array(faceCount*6));
  const vertices=Array.from({length:vertexCount},(_,i)=>{const p=vo+i*vs;return {xyz:[bytes.getInt32(p,true)/256,bytes.getInt32(p+4,true)/256,bytes.getInt32(p+8,true)/256],rgba:[0,1,2,3].map(c=>Math.max(0,Math.min(255,bytes.getInt16(p+12+c*2,true)))/255)}});
  const links=Array.from({length:linkCount},(_,i)=>{const p=lo+i*ls;return {uv:[0,1,2].map(c=>[bytes.getFloat32(p+c*4,true),bytes.getFloat32(p+12+c*4,true)]),next:bytes.getInt32(p+24,true)}});
  for(let fi=0;fi<faceCount;fi++){
    const fp=fo+fi*fs,ids=[0,1,2].map(c=>bytes.getUint32(fp+c*4,true)),material=bytes.getUint16(fp+12,true);
    sourceMaterialIds[fi]=material;groundFlags[fi]=bytes.getUint16(fp+14,true)&1;const head=bytes.getUint32(fp+16,true);let cursor=head===0xffffffff?-1:head,stage=0,guard=0;
    ids.forEach((vi,c)=>{const v=vertices[vi],d=fi*9+c*3,dc=fi*12+c*4;positions[d]=v.xyz[0];positions[d+1]=v.xyz[1];positions[d+2]=v.xyz[2];normals[d]=bytes.getInt16(fp+20,true)/32767;normals[d+1]=bytes.getInt16(fp+22,true)/32767;normals[d+2]=bytes.getInt16(fp+24,true)/32767;for(let k=0;k<4;k++)colors[dc+k]=v.rgba[k];faceVertexIds[fi*3+c]=vi;});
    while(cursor>=0&&stage<maxUvCount&&guard++<=linkCount){const record=links[cursor];if(!record)break;for(let c=0;c<3;c++){uvs[stage][fi*6+c*2]=record.uv[c][0];uvs[stage][fi*6+c*2+1]=record.uv[c][1]}cursor=record.next;stage++;}
  }
  return {positions,normals,colors,uvs,sourceMaterialIds,groundFlags,faceVertexIds,counts:{vertices:vertexCount,faces:faceCount,links:linkCount}};
}

export function geometryForSourceMaterial(parsed:StageV2Parsed,materialId:number):THREE.BufferGeometry {
  const selected:number[]=[];for(let i=0;i<parsed.sourceMaterialIds.length;i++)if(parsed.sourceMaterialIds[i]===materialId)selected.push(i);
  const positions=new Float32Array(selected.length*9),normals=new Float32Array(selected.length*9),colors=new Float32Array(selected.length*9),uvs=parsed.uvs.map(()=>new Float32Array(selected.length*6));
  selected.forEach((face,out)=>{positions.set(parsed.positions.subarray(face*9,face*9+9),out*9);normals.set(parsed.normals.subarray(face*9,face*9+9),out*9);for(let c=0;c<3;c++)colors.set(parsed.colors.subarray(face*12+c*4,face*12+c*4+3),out*9+c*3);for(let s=0;s<uvs.length;s++)uvs[s].set(parsed.uvs[s].subarray(face*6,face*6+6),out*6)});
  const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.BufferAttribute(positions,3));geometry.setAttribute('normal',new THREE.BufferAttribute(normals,3));geometry.setAttribute('color',new THREE.BufferAttribute(colors,3));geometry.setAttribute('uv',new THREE.BufferAttribute(uvs[0]??new Float32Array(selected.length*6),2));
  if(uvs[1])geometry.setAttribute('uv1',new THREE.BufferAttribute(uvs[1],2));if(uvs[2])geometry.setAttribute('uv2',new THREE.BufferAttribute(uvs[2],2));
  return geometry;
}

export function stageV2Bounds(parsed:StageV2Parsed):THREE.Box3 {
  const box=new THREE.Box3();for(let i=0;i<parsed.positions.length;i+=3)box.expandByPoint(new THREE.Vector3(parsed.positions[i],parsed.positions[i+1],parsed.positions[i+2]));return box;
}
