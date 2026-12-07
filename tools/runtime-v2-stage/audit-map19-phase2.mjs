import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {parseStageSmd} from '../priston-data/stage-height.mjs';
import {inspectTextureBuffer} from '../asset-research/texture-image-inspector.mjs';

const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const OUT=path.join(ROOT,'tools/asset-research/output/runtime-v2-stage/map19');
const INPUT=path.join(ROOT,'bin/Client/Field/forever-fall/forever-fall-02.smd');
const PWEB=path.resolve(ROOT,'../PWEB_MAP19');
const stage=parseStageSmd(INPUT), usage=new Map();
for(const face of stage.faces)usage.set(face.materialIndex,(usage.get(face.materialIndex)||0)+1);
const missing=JSON.parse(fs.readFileSync(path.join(OUT,'MAP19_MISSING_TEXTURE_RESOLUTION.json'),'utf8'));
const fold=s=>String(s??'').replaceAll('\\','/').toLowerCase();
const sourceRef=(material,entryIndex)=>material.textureNames[entryIndex]?.name??null;
const textureUseAudit=missing.entries.map(row=>{
  const materialRows=row.sourceMaterials.map(id=>{
    const m=stage.materials[id],faceCount=usage.get(id)||0;
    const refs=m.textureNames.map((t,index)=>({index,reference:t.name,animated:!!t.animated,role:t.animated?'ANIMATION_FRAME':index===0?'BASE':'LAYER',activeMaterial:faceCount>0,activeReference:faceCount>0}));
    const matching=refs.filter(t=>fold(t.reference)===fold(row.sourceReference));
    return {sourceMaterialIndex:id,faceCount,triangleCount:faceCount,groupActive:faceCount>0,objectAssociation:null,objectAssociationEvidence:'SMD stage face records serialize material index but no object/node/group identity',rendererReferenced:faceCount>0,matchingReferences:matching,layersActive:faceCount>0&&matching.some(t=>t.role==='LAYER'),animationFrameActive:faceCount>0&&matching.some(t=>t.animated),allTextureReferences:refs,materialState:{textureCounter:m.sourceFields.TextureCounter,animationTextureCount:m.sourceFields.AnimTexCounter,meshState:m.sourceFields.MeshState,useState:m.sourceFields.UseState}};
  });
  const totalFaces=materialRows.reduce((n,m)=>n+m.faceCount,0),unused=totalFaces===0&&!materialRows.some(m=>m.layersActive||m.animationFrameActive);
  return {...row,materialUsage:materialRows,totalFaceCount:totalFaces,totalTriangleCount:totalFaces,activeLayer:false,activeAnimationFrame:false,classification:unused?'UNUSED_SOURCE_REFERENCE':'ACTIVE_OR_REFERENCED'};
});
fs.writeFileSync(path.join(OUT,'MAP19_MISSING_TEXTURE_USAGE_AUDIT.json'),JSON.stringify({schemaVersion:1,source:'bin/Client/Field/forever-fall/forever-fall-02.smd',definition:'Source render activity is face ownership by material slot. This SMD format does not retain object/node identity.',count:textureUseAudit.length,unused:textureUseAudit.filter(x=>x.classification==='UNUSED_SOURCE_REFERENCE').length,active:textureUseAudit.filter(x=>x.classification!=='UNUSED_SOURCE_REFERENCE').length,entries:textureUseAudit},null,2));

const pwebJson=JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(PWEB,'forever-fall-02.mesh.json'))));
const pwebBin=fs.readFileSync(path.join(PWEB,'forever-fall-02.mesh.bin'));
const missingPwebTextures=[];
for(const [materialIndex,m] of pwebJson.materials.entries()){
  const refs=[{kind:'BASE',texture:m.texture},...(m.layers||[]).map((x,i)=>({kind:`LAYER_${i}`,texture:x.texture})),...(m.anim?.frames||[]).map((texture,i)=>({kind:`ANIMATION_${i}`,texture}))];
  for(const ref of refs){const resolved=missing.entries.find(x=>fold(x.sourceReference)===fold(ref.texture));void resolved;}
  for(const ref of refs){const resolution=JSON.parse(fs.readFileSync(path.join(OUT,'pweb-map19-forensics.json'),'utf8')).textures.pwebResolution.find(x=>fold(x.reference)===fold(ref.texture));if(!resolution?.file){const group=pwebJson.groups.find(g=>g.material===materialIndex);missingPwebTextures.push({texture:ref.texture,materialIndex,groupActive:!!group,groupTriangleCount:group?.count/3??0,kind:ref.kind,blend:m.blend,opacity:m.opacity,twoSide:m.twoSide,selfIllum:m.selfIllum,scroll:m.scroll,wind:m.wind??0,layers:m.layers??[],animation:m.anim??null,classification:group?'BLOCKER_VISUAL':'INACTIVE_REFERENCE'});}}
}
const pwebDistinct=[...new Map(missingPwebTextures.map(x=>[`${x.texture}|${x.materialIndex}|${x.kind}`,x])).values()];
fs.writeFileSync(path.join(OUT,'MAP19_PWEB_MISSING_TEXTURE_AUDIT.json'),JSON.stringify({schemaVersion:1,source:'PWEB_MAP19/forever-fall-02.mesh.json',count:pwebDistinct.length,entries:pwebDistinct},null,2));

const alt=textureUseAudit.flatMap(row=>row.localClassification==='LOCAL_ALTERNATIVE_PATH'?[{sourceReference:row.sourceReference,localCandidate:row.localCandidate,pwebCandidates:row.pwebReferenceCandidates,classification:'UNPROVEN',reason:'Source original image is unavailable at the source reference; matching basename/path does not establish pixel identity.'}]:[]);
for(const row of alt){const bytes=fs.readFileSync(row.localCandidate),inspection=inspectTextureBuffer(bytes,path.extname(row.localCandidate));row.localCandidateBytes=bytes.length;row.localCandidateSha256=crypto.createHash('sha256').update(bytes).digest('hex');row.localImage={format:inspection.format,width:inspection.width,height:inspection.height,hasAlpha:inspection.hasAlpha,decodeStatus:inspection.decodeStatus};row.pixelComparison='NOT_POSSIBLE_WITHOUT_SOURCE_IMAGE';row.perceptualComparison='NOT_POSSIBLE_WITHOUT_SOURCE_IMAGE';}
fs.writeFileSync(path.join(OUT,'MAP19_ALTERNATE_TEXTURE_CANDIDATES.json'),JSON.stringify({schemaVersion:1,classifications:['PIXEL_IDENTICAL','FORMAT_EQUIVALENT','DIFFERENT','UNPROVEN'],count:alt.length,entries:alt},null,2));

const sourceDegenerate=[],noUV=[],noMaterial=[];
for(const f of stage.faces){const p=f.indices.map(i=>stage.vertices[i]),a=p[0],b=p[1],c=p[2],ux=b.x-a.x,uy=b.y-a.y,uz=b.z-a.z,vx=c.x-a.x,vy=c.y-a.y,vz=c.z-a.z,n=[uy*vz-uz*vy,uz*vx-ux*vz,ux*vy-uy*vx];if(n.every(v=>v===0))sourceDegenerate.push(f.index);if(!f.uv||!f.uv.every(uv=>uv.every(Number.isFinite)))noUV.push(f.index);if(!stage.materials[f.materialIndex]?.inUse)noMaterial.push(f.index);}
const pwebGroups=pwebJson.groups.map(g=>({material:g.material,texture:pwebJson.materials[g.material]?.texture,triangles:g.count/3}));
const sourceTextureTotals=new Map();for(const m of stage.materials){const tris=usage.get(m.index)||0;for(const t of m.textureNames){if(!t.name)continue;const key=fold(t.name).replace(/\.[^./]+$/,'');sourceTextureTotals.set(key,(sourceTextureTotals.get(key)||0)+tris)}}
const pwebTextureTotals=new Map();for(const g of pwebGroups){const key=fold(g.texture).replace(/\.[^./]+$/,'');pwebTextureTotals.set(key,(pwebTextureTotals.get(key)||0)+g.triangles)}
const textureDelta=[...new Set([...sourceTextureTotals.keys(),...pwebTextureTotals.keys()])].map(key=>({textureStem:key,sourceTriangleAssociations:sourceTextureTotals.get(key)||0,pwebTriangleCount:pwebTextureTotals.get(key)||0,delta:(sourceTextureTotals.get(key)||0)-(pwebTextureTotals.get(key)||0)})).filter(x=>x.delta!==0).sort((a,b)=>Math.abs(b.delta)-Math.abs(a.delta));
const triangleDifference=stage.faces.length-pwebGroups.reduce((n,g)=>n+g.triangles,0),triangleAudit={schemaVersion:1,sourceTriangles:stage.faces.length,pwebTriangles:pwebGroups.reduce((n,g)=>n+g.triangles,0),triangleDifference,sourceChecks:{degenerateCount:sourceDegenerate.length,degenerateFaceIndices:sourceDegenerate,noUvCount:noUV.length,noUvFaceIndices:noUV,unusedMaterialFaceCount:noMaterial.length,unusedMaterialFaceIndices:noMaterial},pwebChecks:{groupCount:pwebGroups.length,groups:pwebGroups},textureStemDistributionDifferences:textureDelta,correlation:{sourceNoUvFaceCount:noUV.length,triangleCountDifference:triangleDifference,countsEqual:noUV.length===triangleDifference,interpretation:'Strong count correlation only. Current exports do not provide an exact per-face PWeb correspondence proving that these are the omitted faces.'},unresolvedClasses:['hidden/object filtered','collision-only','duplicate','export omission','unknown'],classification:'UNKNOWN: 186 fewer PWeb triangles matches the source no-UV face count (186), but no exact source-to-PWeb triangle correspondence proves causality. Degenerate source faces (49) and unused-material faces (0) do not explain the full delta; do not treat PWeb as authority.'};
fs.writeFileSync(path.join(OUT,'MAP19_TRIANGLE_DIFFERENCE_AUDIT.json'),JSON.stringify(triangleAudit,null,2));

const stageMeta=JSON.parse(fs.readFileSync(path.join(OUT,'forever-fall-02.stage.json'),'utf8'));
const stageBin=fs.readFileSync(path.join(OUT,'forever-fall-02.stage.bin'));
const readHeader=(offset)=>stageBin.readUInt32LE(offset);
const header={vertexCount:readHeader(24),faceCount:readHeader(28),linkCount:readHeader(32),materialSlots:readHeader(36),vertexOffset:readHeader(40),faceOffset:readHeader(44),linkOffset:readHeader(48),byteLength:readHeader(52)};
const vertexStride=readHeader(12),faceStride=readHeader(16),linkStride=readHeader(20),badVertices=[],badFaces=[],badLinks=[];
for(let i=0;i<stage.vertices.length;i++){
  const v=stage.vertices[i],p=header.vertexOffset+i*vertexStride,got=[stageBin.readInt32LE(p),stageBin.readInt32LE(p+4),stageBin.readInt32LE(p+8),...Array.from({length:4},(_,j)=>stageBin.readInt16LE(p+12+j*2))],want=[v.x,v.y,v.z,...v.sourceColor];
  if(got.some((x,j)=>x!==want[j]))badVertices.push({index:i,want,got});
}
const linkBase=[...stage.faces.map(f=>f.textureLinkPointer),...stage.textureLinks.map(l=>l.nextPointer)].filter(Boolean).reduce((a,b)=>Math.min(a,b),Infinity);
for(let i=0;i<stage.faces.length;i++){
  const f=stage.faces[i],p=header.faceOffset+i*faceStride,gotIds=[0,1,2].map(j=>stageBin.readUInt32LE(p+j*4)),gotMat=stageBin.readUInt16LE(p+12),gotGround=stageBin.readUInt16LE(p+14),gotLink=stageBin.readUInt32LE(p+16),gotNormal=[0,1,2].map(j=>stageBin.readInt16LE(p+20+j*2)),wantLink=f.texLinkChain[0]??0xffffffff,wantGround=(stage.materials[f.materialIndex]?.sourceFields.MeshState&1)?1:0;
  if(gotIds.some((x,j)=>x!==f.indices[j])||gotMat!==f.materialIndex||gotGround!==wantGround||gotLink!==wantLink||gotNormal.some((x,j)=>x!==f.normal[j]))badFaces.push({index:i,gotIds,wantIds:f.indices,gotMat,wantMat:f.materialIndex,gotGround,wantGround,gotLink,wantLink,gotNormal,wantNormal:f.normal});
}
for(let i=0;i<stage.textureLinks.length;i++){
  const l=stage.textureLinks[i],p=header.linkOffset+i*linkStride,gotUv=[0,1,2].map(c=>[stageBin.readFloatLE(p+c*4),stageBin.readFloatLE(p+12+c*4)]),gotNext=stageBin.readInt32LE(p+24),wantNext=l.nextPointer?(l.nextPointer-linkBase)/32:-1;
  if(JSON.stringify(gotUv)!==JSON.stringify(l.uv)||gotNext!==wantNext)badLinks.push({index:i,gotUv,wantUv:l.uv,gotNext,wantNext});
}
const usedMaterials=stage.materials.filter(m=>usage.has(m.index)),v2Materials=new Map(stageMeta.materials.map(m=>[m.id,m])),materialRows=usedMaterials.map(m=>{const got=v2Materials.get(m.index),wantFields=Object.fromEntries(Object.entries(m.sourceFields).filter(([key])=>!['smTexture','smAnimTexture'].includes(key))),wantTextures=m.textureNames.map((t,index)=>({index,name:t.name,alias:t.alias||null,role:t.animated?'ANIMATION_FRAME':index===0?'BASE':'LAYER',animated:!!t.animated}));const fieldsExact=JSON.stringify(got?.sourceFields)===JSON.stringify(wantFields),texturesExact=JSON.stringify(got?.textures)===JSON.stringify(wantTextures),countExact=got?.faceCount===usage.get(m.index);return {sourceMaterialIndex:m.index,faceCount:usage.get(m.index),v2MaterialPresent:!!got,fieldsExact,texturesExact,countExact,status:got&&fieldsExact&&texturesExact&&countExact?'EXACT':'BLOCKED'};});
const geometryParity={schemaVersion:1,source:{vertices:stage.vertices.length,triangles:stage.faces.length,textureLinks:stage.textureLinks.length,usedMaterials:usedMaterials.length},v2:{binaryBytes:stageBin.length,header,vertexStride,faceStride,linkStride,counts:{vertices:header.vertexCount,triangles:header.faceCount,textureLinks:header.linkCount,materialSlots:header.materialSlots},invalid:{vertices:badVertices.length,faces:badFaces.length,links:badLinks.length}},checks:{allSourceVerticesColorAndPositionExact:badVertices.length===0,allSourceFacesMaterialNormalAndGroundFlagExact:badFaces.length===0,allSourceTextureLinksUvAndChainExact:badLinks.length===0,allSourceUsedMaterialsExact:materialRows.filter(x=>x.status==='EXACT').length===usedMaterials.length},classification:badVertices.length===0&&badFaces.length===0&&badLinks.length===0?'SOURCE_EXACT':'MISMATCH',examples:{vertices:badVertices.slice(0,8),faces:badFaces.slice(0,8),links:badLinks.slice(0,8)}};
fs.writeFileSync(path.join(OUT,'MAP19_STAGE_V2_GEOMETRY_PARITY.json'),JSON.stringify(geometryParity,null,2));
fs.writeFileSync(path.join(OUT,'MAP19_MATERIAL_PARITY.json'),JSON.stringify({schemaVersion:1,sourceMaterials:usedMaterials.length,exact:materialRows.filter(x=>x.status==='EXACT').length,blocked:materialRows.filter(x=>x.status!=='EXACT').length,rows:materialRows},null,2));

console.log(JSON.stringify({missing:{entries:textureUseAudit.length,unused:textureAuditCount(textureUseAudit),active:textureUseAudit.filter(x=>x.classification!=='UNUSED_SOURCE_REFERENCE').length},pwebMissing:pwebDistinct,alternate:alt.length,triangles:{source:triangleAudit.sourceTriangles,pweb:triangleAudit.pwebTriangles,difference:triangleAudit.triangleDifference,degenerate:sourceDegenerate.length,noUV:noUV.length,noMaterial:noMaterial.length},stageV2:geometryParity,materials:{exact:materialRows.filter(x=>x.status==='EXACT').length,total:materialRows.length}},null,2));
function textureAuditCount(entries){return entries.filter(x=>x.classification==='UNUSED_SOURCE_REFERENCE').length}
