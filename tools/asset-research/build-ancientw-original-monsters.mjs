import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {convertMonster} from './convert-first-asset.mjs';
import {parseSmdV062} from './smd-v062.mjs';
import {resolveSourceTexture} from './texture-resolver.mjs';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const web=path.join(root,'idle-web');
const rosterSource=JSON.parse(fs.readFileSync(path.join(web,'game-data/pweb-ancientw-monsters.json'),'utf8'));
const stage=JSON.parse(fs.readFileSync(path.join(web,'public/data/pweb/stages/ancientw.json'),'utf8'));
const sourceRoot=path.join(root,'original-source/char/monster');
const specs=new Map([
  ['tsoldier',{folder:'TSoldier',stem:'TSoldier'}],
  ['chalybs',{folder:'Chalybs',stem:'Chalybs'}],
  ['nihil',{folder:'Nihil',stem:'Nihil'}],
  ['tbomber',{folder:'TBomber',stem:'TBomber'}],
  ['acero',{folder:'Acero',stem:'Acero'}],
  ['telite',{folder:'TElite',stem:'TElite'}],
]);
const sha=file=>crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const slash=value=>value.split(path.sep).join('/');
const rows=[];

if(rosterSource.stage!=='ancientw'||rosterSource.fieldId!==81||stage.field.id!==81)throw new Error('AncientW public source identity mismatch');
for(const monster of rosterSource.monsters){
  const spec=specs.get(monster.package);
  if(!spec)throw new Error(`No Original source crosswalk for ${monster.package}`);
  const sourceDir=`original-source/char/monster/${spec.folder}`;
  const smdPath=`${sourceDir}/${spec.stem}.smd`,smbPath=`${sourceDir}/${spec.stem}.smb`,inxPath=`${sourceDir}/${spec.stem}.inx`;
  for(const file of [smdPath,smbPath,inxPath])if(!fs.existsSync(path.join(root,file)))throw new Error(`Original source companion missing: ${file}`);
  const normalizedReference=`char\\monster\\${spec.folder}\\${spec.stem}.ini`.toLowerCase();
  if(monster.model.toLowerCase()!==normalizedReference)throw new Error(`${monster.name} PWeb model path differs from Original crosswalk: ${monster.model}`);
  const parsed=parseSmdV062(path.join(root,smdPath));
  const texturePaths=[...new Set(parsed.textures.map(texture=>texture.name).filter(Boolean))].map(reference=>resolveSourceTexture(root,sourceDir,reference)).filter(Boolean).map(texture=>slash(path.relative(root,texture.path)));
  if(texturePaths.length===0)throw new Error(`${monster.name} has no resolvable Original textures`);
  const outputDirectory=path.join(web,`generated-assets/game/monsters/${monster.id}`);
  const asset=convertMonster({id:monster.id,name:monster.name,sourceDir,smdPath,smbPath,inxPath,texturePaths,outputSlug:monster.id},
    {generatedDir:outputDirectory,researchOutputDir:path.join(outputDirectory,'research'),writeBaselineManifest:false,writeAllStandVariants:false,writeBindReference:false,writeDebugGeometry:false});
  if(!asset.glb.validation.valid||!asset.motionCatalog?.length||asset.motionCatalog.length<4)throw new Error(`${monster.name} conversion is incomplete`);
  const sourceHashes={smd:sha(path.join(root,smdPath)),smb:sha(path.join(root,smbPath)),inx:sha(path.join(root,inxPath)),textures:Object.fromEntries(texturePaths.map(file=>[path.basename(file),sha(path.join(root,file))]))};
  const runtimeAsset={...asset,sourceHashes,pwebModel:monster.model,pwebMonsterId:monster.id,combatEvidence:monster.combatEvidence,
    pwebCombat:{level:monster.level,hp:monster.hp,attack:monster.attack,defense:monster.defense,absorb:monster.absorb,block:monster.block}};
  fs.writeFileSync(path.join(outputDirectory,'asset.json'),JSON.stringify({asset:runtimeAsset,generatedModel:asset.generatedModel,motionCatalog:asset.motionCatalog,
    runtimeMode:'ORIGINAL_SOURCE_ANIMATED',combatMode:'PWEB_PUBLIC_STATS_PARTIAL',combat:runtimeAsset.pwebCombat},null,2)+'\n');
  rows.push({...monster,sourceDirectory:sourceDir,sourceModel:smdPath,sourceSkeleton:smbPath,sourceMotionIndex:inxPath,sourceTextures:texturePaths,
    assetPath:`generated-assets/game/monsters/${monster.id}`,assetModel:asset.generatedModel,runtimeData:asset.runtimeData,
    geometry:{vertices:asset.geometry.vertices,triangles:asset.geometry.triangles},animations:asset.motionCatalog.map(motion=>({name:motion.name,startFrame:motion.startFrame,endFrame:motion.endFrame,
      eventFrames:motion.eventFrames??[],repeat:motion.repeat})),sourceHashes});
}

const roster={schema:'PRISTON_ORIGINAL_ANCIENTW_ROSTER_V1',generatedAt:new Date().toISOString(),map:{slug:'ancientw',pwebPublicId:81,name:'Arma Antiga',spawnStart:stage.field.start[0]},
  pwebStageSnapshot:stage.capturedAt,pwebCombatSnapshot:rosterSource.capturedAt,zones:stage.population.zones,monsters:rows,
  notes:['PWeb publishes global species percentages and zone circles, but not species-to-zone assignments; visual placements are explicitly test-only.',
    'Models, skeletons, motion indices and textures are converted from the local Original client. PWeb public stats remain authoritative for the published values.',
    'The client archive does not supply this map’s server AI, EXP, drop or respawn rules. Combat remains disabled until authoritative server data is available.']};
fs.writeFileSync(path.join(web,'game-data/ancientw-original-monster-roster.json'),JSON.stringify(roster,null,2)+'\n');
console.log(JSON.stringify({roster:'idle-web/game-data/ancientw-original-monster-roster.json',monsters:rows.map(row=>({id:row.id,name:row.name,vertices:row.geometry.vertices,triangles:row.geometry.triangles,motions:row.animations.length,valid:true}))},null,2));
