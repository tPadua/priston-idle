import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {parseStageSmd} from '../priston-data/stage-height.mjs';
import {exportStage} from '../priston-data/export-stage19.mjs';
import {parseSmdV062} from './smd-v062.mjs';
import {writeStaticGlb} from './gltf-writer.mjs';
import {decodeTextureA8} from './texture-a8.mjs';

const root=path.resolve(import.meta.dirname,'../..');
const publicRoot=path.join(root,'idle-web/public/menu-scenes');
const reportPath=path.join(root,'tools/asset-research/output/menu-3d-scene-contract.json');
const sha256=file=>crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const rel=file=>path.relative(root,file).replaceAll('\\','/');
const clientRoot=path.join(root,'bin/Client');
const clientFiles=[];
const walk=directory=>{for(const entry of fs.readdirSync(directory,{withFileTypes:true})){const file=path.join(directory,entry.name);if(entry.isDirectory())walk(file);else clientFiles.push(file);}};
walk(clientRoot);
const clientIndex=new Map(clientFiles.map(file=>[path.relative(clientRoot,file).replaceAll('\\','/').toLowerCase().replace(/\/+?/g,'/'),file]));
const resolveClientReference=reference=>clientIndex.get(reference.replaceAll('\\','/').toLowerCase().replace(/\/+?/g,'/'))??null;

const sceneSources=[
  {id:'opening',source:'bin/Client/StartImage/Opening/Map/stage.smd',sourceCall:'smSTAGE3D_ReadASE("StartImage\\\\Opening\\\\map\\\\stage.ASE")'},
  {id:'character-select',source:'bin/Client/cSelect/Login.smd',sourceCall:'smSTAGE3D_ReadASE("cSelect\\\\Login.ASE")'}
];

const scenes=[];
for(const descriptor of sceneSources){
  const sourceFile=path.join(root,descriptor.source),outputDir=path.join(publicRoot,descriptor.id);
  const stage=parseStageSmd(sourceFile);
  const metadata=exportStage({stage,sourceFile,outputDir,mapId:null,mapName:descriptor.id});
  scenes.push({...descriptor,status:'SOURCE_EXACT_STAGE_EXPORTED',browserPath:`/menu-scenes/${descriptor.id}/stage.glb`,counts:stage.counts,bounds:metadata.bounds,materials:metadata.usedMaterialCount,textures:{references:metadata.textureReferenceCount,resolved:metadata.textureCount,missing:metadata.missingTextures},sha256:metadata.glb.sha256,bytes:metadata.glb.size});
}

const cameraFile=path.join(root,'bin/Client/StartImage/Opening/opening_camera.ASE');
const cameraText=fs.readFileSync(cameraFile,'utf8');
const scalar=name=>Number(cameraText.match(new RegExp(`\\*${name}\\s+([-.\\d]+)`))?.[1]);
const positions=[...cameraText.matchAll(/\*CONTROL_POS_SAMPLE\s+(\d+)\s+([-.\d]+)\s+([-.\d]+)\s+([-.\d]+)/g)].map(match=>({frame:Number(match[1]),position:[Number(match[2]),Number(match[4]),Number(match[3])]}));
const rotations=[...cameraText.matchAll(/\*CONTROL_ROT_SAMPLE\s+(\d+)\s+([-.\d]+)\s+([-.\d]+)\s+([-.\d]+)\s+([-.\d]+)/g)].map(match=>({frame:Number(match[1]),axis:[Number(match[2]),Number(match[3]),Number(match[4])],angle:Number(match[5])}));
const tmRows=[0,1,2].map(index=>cameraText.match(new RegExp(`\\*TM_ROW${index}\\s+([-.\\d]+)\\s+([-.\\d]+)\\s+([-.\\d]+)`))?.slice(1).map(Number));
const camera={source:rel(cameraFile),sourceParser:'src/CAutoCamera.cpp::ReadASE_AutoCamera / FrameMain / DXtoEMatrixFromFMatrix',axisMapping:'ASE position x,y,z -> Priston x,z,y; CAutoCamera converts TM rows and quaternion samples through DXtoEMatrixFromFMatrix',firstFrame:scalar('SCENE_FIRSTFRAME'),lastFrame:scalar('SCENE_LASTFRAME')*160,ticksPerFrame:scalar('SCENE_TICKSPERFRAME'),framesPerSecond:scalar('SCENE_FRAMESPEED'),fovRadians:scalar('CAMERA_FOV'),near:scalar('CAMERA_NEAR'),far:scalar('CAMERA_FAR'),sourceFrameStep:50,warpFrames:[472*160,473*160],initialRows:tmRows,positions,rotations};
fs.writeFileSync(path.join(publicRoot,'opening','camera.json'),JSON.stringify(camera));

const openingSkySource='bin/Client/Effect/Sky/test32.txt',skyConfig=fs.readFileSync(path.join(root,openingSkySource),'utf8'),openingSkyBlock=skyConfig.slice(skyConfig.indexOf('Opneing'),skyConfig.indexOf('\n}',skyConfig.indexOf('Opneing'))),skyRefs=[...openingSkyBlock.matchAll(/FileName:\s*Effect\\\\Sky\\\\boss\\\\([^\s]+?\.ase)\s+FadeDelay:\s*(\d+)/gi)].map(match=>({reference:`Effect/Sky/boss/${match[1].replace(/\.ase$/i,'.smd')}`,fadeDelay:Number(match[2])}));
const skyModels=[];
for(const [index,entry] of skyRefs.entries()){
  const sourceFile=resolveClientReference(entry.reference);
  if(!sourceFile){skyModels.push({...entry,status:'SOURCE_MODEL_MISSING'});continue;}
  const parsed=parseSmdV062(sourceFile),used=new Set(parsed.objects.flatMap(object=>object.faces.map(face=>face.materialIndex))),textureMap=new Map(),texturePaths=[],textureRecords=[],materialTextureIndices={};
  for(const texture of parsed.textures.filter(item=>used.has(item.materialIndex))){let textureFile=resolveClientReference(texture.name);if(!textureFile){const basename=path.basename(texture.name.replaceAll('\\','/')).toLowerCase(),hits=clientFiles.filter(file=>path.basename(file).toLowerCase()===basename);if(hits.length===1)textureFile=hits[0];}if(!textureFile){textureRecords.push({reference:texture.name,status:'SOURCE_TEXTURE_MISSING'});continue;}const key=textureFile.toLowerCase();let textureIndex=textureMap.get(key);if(textureIndex===undefined){const pngFile=path.join(publicRoot,'opening','sky','textures',`${index}-${textureMap.size}-${path.basename(textureFile).replace(/[^a-z0-9._-]/gi,'_')}.png`);decodeTextureA8(textureFile,pngFile);textureIndex=texturePaths.length;texturePaths.push(pngFile);textureMap.set(key,textureIndex);}materialTextureIndices[texture.materialIndex]=textureIndex;textureRecords.push({reference:texture.name,source:rel(textureFile),status:'RESOLVED'});}
  if(!texturePaths.length||[...used].some(material=>material!==0&&materialTextureIndices[material]===undefined)){skyModels.push({...entry,source:rel(sourceFile),status:'SOURCE_TEXTURE_ISSUE',textures:textureRecords});continue;}
  for(const material of used)if(materialTextureIndices[material]===undefined)materialTextureIndices[material]=0;
  const slug=path.basename(sourceFile,'.smd').toLowerCase(),output=path.join(publicRoot,'opening','sky',`${slug}.glb`),result=writeStaticGlb(parsed,texturePaths[0],output,{texturePaths,materialTextureIndices});
  skyModels.push({...entry,source:rel(sourceFile),browserPath:`/menu-scenes/opening/sky/${slug}.glb`,objects:result.objectCount,vertices:result.vertexCount,faces:result.faceCount,bytes:result.outputSize,sha256:result.outputSHA256,textures:textureRecords,status:'SOURCE_EXACT_STATIC_GLTF'});
}

const objects=['map/st-ani02.smd','map/st-ani03.smd','babel/st-ani04.smd',...['A','B','C','D','E','F'].map(id=>`npc/opening_NPC_${id}.smd`)].map(source=>{const file=path.join(root,'bin/Client/StartImage/Opening',source);return{source:rel(file),exists:fs.existsSync(file),sha256:fs.existsSync(file)?sha256(file):null,classification:source.includes('/npc/')?'CHARACTER':'OBJECT'};});
const document={schemaVersion:2,generatedAt:new Date().toISOString(),status:'SOURCE_BACKED_LOCAL_3D_RUNTIME',sources:['src/HoBaram/HoOpening.cpp','src/HoBaram/HoLogin.cpp','src/HoBaram/HoSky.cpp','src/CAutoCamera.cpp'],scenes,opening:{camera:{...camera,positions:{count:positions.length,first:positions[0],last:positions.at(-1)},rotations:{count:rotations.length,first:rotations[0],last:rotations.at(-1)}},sky:{source:openingSkySource,sourceCall:'HoOpening::Open -> ChangeSky(0x80) -> HoSky::SetDrawIndex(22,0x80)',index:22,light:{rgb:[30,0,-20],dark:70},fog:{start:1000,end:3000,rgba:[50,0,30,255]},models:skyModels},objects,environment:{background:[0,0,0],stageHead:true,animatedStageFrame:true,particles:'SOURCE_REFERENCED_NOT_CONVERTED',skyStatus:skyModels.every(model=>model.status==='SOURCE_EXACT_STATIC_GLTF')?'SOURCE_EXACT_STATIC_MODELS':'PARTIAL_SOURCE_MODELS'}}},characterSelect:{allFiveSimultaneously:true,positions:[[0,-110],[-35,-90],[35,-90],[-70,-60],[70,-60]],jobPositions:[[-90,-320],[-45,-330],[0,-330],[45,-330],[90,-320]],cameraDistanceByState:[300,370,550,720,700],cameraTarget:[0,16,0],cameraAngles:[90,0,0],characterHeading:2048,selectedIndication:'source Color_R/G/B = 120; browser brightness only',idleMotion:10,cameraBob:{delta:4,ticksUp:80,ticksDown:80}}};
fs.mkdirSync(path.dirname(reportPath),{recursive:true});
fs.writeFileSync(reportPath,JSON.stringify(document,null,2)+'\n');
console.log(JSON.stringify({scenes:scenes.map(scene=>({id:scene.id,bytes:scene.bytes,textures:scene.textures})),openingSky:skyModels.map(model=>({source:model.source,status:model.status,bytes:model.bytes})),cameraPositions:positions.length,cameraRotations:rotations.length,report:rel(reportPath)},null,2));
