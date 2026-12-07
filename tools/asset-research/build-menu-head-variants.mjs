import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {parseSmdV062} from './smd-v062.mjs';
import {decodeTextureA8} from './texture-a8.mjs';
import {evaluateSmbAtFrame, worldFormPhysiqueWeb, worldFormPhysiqueNormal} from './physique-transform.mjs';
import {writeStaticGlb, validateGlb} from './gltf-writer.mjs';
import {playableCharacterDescriptors} from './playable-character-descriptors.mjs';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const charRoot=path.join(root,'bin','Client','char','tmABCD');
const outputRoot=path.join(root,'idle-web','generated-assets','game','characters');
const manifestPath=path.join(root,'idle-web','generated-assets','game','menu-character-head-variants.json');
const exists=p=>Boolean(p&&fs.existsSync(p));
const caseInsensitive=source=>{
  if(!source)return null;
  const direct=path.isAbsolute(source)?source:path.join(root,source);
  if(exists(direct))return direct;
  const dir=path.dirname(direct),base=path.basename(direct).toLowerCase();
  if(!exists(dir))return null;
  const match=fs.readdirSync(dir).find(name=>name.toLowerCase()===base);
  return match?path.join(dir,match):null;
};
const uniqueTextureRefs=parsed=>[...new Set(parsed.textures.map(texture=>texture.name).filter(Boolean))];
const resolveTexture=names=>{
  for(const name of names){
    const file=caseInsensitive(path.join(charRoot,path.basename(name)));
    if(file)return file;
  }
  return null;
};
const textureForFace=(descriptor,face,parsed,modelPath)=>{
  if(face===1)return resolveTexture([descriptor.headTexture,...uniqueTextureRefs(parsed)]);
  const modelToken=path.basename(modelPath).match(/([A-Z]0[1-3])\.smd$/i)?.[1];
  const textureToken=descriptor.id==='knight'&&face===2?'A01':modelToken;
  const refs=uniqueTextureRefs(parsed);
  const matching=refs.filter(name=>path.basename(name).toUpperCase().includes(String(textureToken??'').toUpperCase()));
  const preferredName=path.basename(descriptor.headTexture);
  const suffix=preferredName.match(/0[1-3](.*?)(?:\.[^.]+)$/i)?.[1]?.toUpperCase()??'';
  const suffixMatch=suffix?matching.filter(name=>path.basename(name).toUpperCase().includes(suffix)):[];
  return resolveTexture([...suffixMatch,...matching,...refs]);
};
const runtimeObjects=parsed=>parsed.objects.map(object=>({
  index:object.index,
  vertices:object.vertices,
  physiqueReferences:object.physique.perVertexReferences,
  expandedSourceIndices:object.faces.flatMap(face=>[0,2,1].map(index=>face.indices[index]))
}));

const classes={};
for(const descriptor of playableCharacterDescriptors){
  if(!descriptor.headModel){
    classes[descriptor.id]={status:'SOURCE_REFERENCE_UNRECOVERABLE',sourceInfPath:descriptor.headSource,faces:[]};
    continue;
  }
  const classOutput=path.join(outputRoot,descriptor.id),modelDir=path.join(classOutput,'models'),textureDir=path.join(classOutput,'textures');
  const baseRuntimePath=path.join(classOutput,'head-runtime.json');
  const skeletonPath=caseInsensitive(descriptor.skeleton);
  if(!exists(baseRuntimePath)||!skeletonPath)throw new Error(`Canonical runtime or skeleton is missing for ${descriptor.id}`);
  const skeleton=parseSmdV062(skeletonPath),worlds=new Map(evaluateSmbAtFrame(skeleton.objects,0).map(bone=>[bone.name,bone.worldMatrix]));
  const faces=[];
  for(let face=1;face<=3;face++){
    const sourceModel=descriptor.headModel.replace('01.smd',`0${face}.smd`),modelPath=caseInsensitive(sourceModel);
    if(!modelPath)throw new Error(`Source-backed face ${face} model is missing for ${descriptor.id}: ${sourceModel}`);
    const head=parseSmdV062(modelPath);
    for(const object of head.objects){
      object.physiquePositions=object.vertices.map((vertex,index)=>worldFormPhysiqueWeb(vertex,worlds.get(object.physique.perVertexReferences[index])));
      object.physiqueNormals=object.vertices.map((vertex,index)=>worldFormPhysiqueNormal({x:vertex.nx,y:vertex.ny,z:vertex.nz},worlds.get(object.physique.perVertexReferences[index])));
    }
    const texturePath=textureForFace(descriptor,face,head,modelPath);
    if(!texturePath)throw new Error(`Source texture for ${descriptor.id} face ${face} could not be resolved`);
    fs.mkdirSync(modelDir,{recursive:true});fs.mkdirSync(textureDir,{recursive:true});
    const texture=decodeTextureA8(texturePath,path.join(textureDir,`head-face-${face}.png`));
    const glbPath=path.join(modelDir,`head-face-${face}.glb`),generated=writeStaticGlb(head,texture.outputPath,glbPath);
    if(!validateGlb(glbPath).valid)throw new Error(`Invalid menu head GLB for ${descriptor.id} face ${face}`);
    const runtime=JSON.parse(fs.readFileSync(baseRuntimePath,'utf8'));
    const variantRuntime={bones:runtime.bones,objects:runtimeObjects(head)};
    const runtimeData=`head-face-${face}-runtime.json`;
    fs.writeFileSync(path.join(classOutput,runtimeData),JSON.stringify(variantRuntime)+'\n');
    const sourceInf=descriptor.headSource?.replace('01.inf',`0${face}.inf`)??null;
    const sourceHash=crypto.createHash('sha256').update(fs.readFileSync(modelPath)).digest('hex');
    faces.push({face,sourceInfPath:sourceInf?path.relative(root,caseInsensitive(sourceInf)??'').replaceAll('\\','/'):null,sourceModelPath:path.relative(root,modelPath).replaceAll('\\','/'),sourceHash,model:`models/head-face-${face}.glb`,runtimeData,hash:generated.outputSHA256,textureSourcePath:path.relative(root,texturePath).replaceAll('\\','/'),meshCount:validateGlb(glbPath).primitiveCount,status:'SOURCE_EXACT'});
  }
  classes[descriptor.id]={status:'SOURCE_EXACT',faces};
}

const manifest={schemaVersion:1,generatedAt:new Date().toISOString(),sourceFiles:['src/HoBaram/HoLogin.cpp','tools/asset-research/playable-character-descriptors.mjs'],coordinateContract:'same existing SMD parser, frame-0 Physique evaluation, WorldForm and GLB writer as canonical character assets',classes};
fs.writeFileSync(manifestPath,JSON.stringify(manifest,null,2)+'\n');
console.log(JSON.stringify({manifestPath,classes:Object.keys(classes).length,sourceExact:Object.values(classes).filter(entry=>entry.status==='SOURCE_EXACT').length,unrecoverable:Object.values(classes).filter(entry=>entry.status==='SOURCE_REFERENCE_UNRECOVERABLE').length,faceVariants:Object.values(classes).reduce((total,entry)=>total+entry.faces.length,0)}));
