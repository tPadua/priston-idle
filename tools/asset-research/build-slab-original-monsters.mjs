import crypto from 'node:crypto';
import fs from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {convertMonster} from './convert-first-asset.mjs';

const projectRoot=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const webRoot=path.join(projectRoot,'idle-web');
const originalRoot=path.join(projectRoot,'original-source');
const researchOutput=process.env.PRISTON_ASSET_RESEARCH_OUTPUT??path.join(tmpdir(),'PristonIdleSlabResearch');
const pwebStage=JSON.parse(fs.readFileSync(path.join(webRoot,'public/data/pweb/stages/slab.json'),'utf8'));
const pwebWiki=JSON.parse(fs.readFileSync(path.join(webRoot,'game-data/pweb-slab-combat.json'),'utf8'));
const combatById=new Map(pwebWiki.monsters.map(row=>[row.id,row]));
const specs=[
  ['dn-monster-191','LEngineer','LEngineer',['LEngineer.tga'],{}],
  ['dn-monster-192','LTechnician','LTechnician',['LTechnician.tga'],{}],
  ['dn-monster-193','ITechnician','ITechnician',['ITechnician.tga'],{}],
  ['dn-monster-190','ISoldier','ISoldier',['ISoldier.tga'],{}],
  ['dn-monster-189','IBomber','IBomber',['IBomber.TGA'],{}],
  ['dn-monster-187','IElite','IElite',['IElite.tga','IElite weapon.tga'],{1:1}],
];
const sha=file=>crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const rosterRows=[];
for(const[id,sourceFolder,stem,textures,materialTextureIndices]of specs){
  const publicMob=combatById.get(id);
  if(!publicMob)throw new Error(`Public combat snapshot is missing ${id}`);
  const sourceDir=path.posix.join('original-source','char','monster',sourceFolder);
  const modelReference=`char\\monster\\${sourceFolder.toLowerCase()}\\${stem.toLowerCase()}.ini`;
  if(publicMob.model.toLowerCase()!==modelReference.toLowerCase())throw new Error(`${id} PWeb model path ${publicMob.model} does not match source crosswalk ${modelReference}`);
  const relativeFiles=[`${stem}.smd`,`${stem}.smb`,`${stem}.inx`,...textures];
  for(const file of relativeFiles)if(!fs.existsSync(path.join(originalRoot,'char','monster',sourceFolder,file)))throw new Error(`Original source file missing: ${sourceFolder}/${file}`);
  const descriptor={id,name:publicMob.name,sourceDir,smdPath:path.posix.join(sourceDir,`${stem}.smd`),smbPath:path.posix.join(sourceDir,`${stem}.smb`),
    inxPath:path.posix.join(sourceDir,`${stem}.inx`),texturePaths:textures.map(file=>path.posix.join(sourceDir,file)),materialTextureIndices,outputSlug:id};
  const outputDirectory=path.join(webRoot,'generated-assets/game/monsters',id);
  const asset=convertMonster(descriptor,{generatedDir:outputDirectory,researchOutputDir:researchOutput,
    writeBaselineManifest:false,writeAllStandVariants:false,writeBindReference:false,writeDebugGeometry:false});
  if(!asset.glb.validation.valid)throw new Error(`${id} generated an invalid GLB`);
  const sourceHashes={smd:sha(path.join(originalRoot,'char','monster',sourceFolder,`${stem}.smd`)),smb:sha(path.join(originalRoot,'char','monster',sourceFolder,`${stem}.smb`)),
    inx:sha(path.join(originalRoot,'char','monster',sourceFolder,`${stem}.inx`)),textures:Object.fromEntries(textures.map(file=>[file,sha(path.join(originalRoot,'char','monster',sourceFolder,file))]))};
  const packagedAsset={...asset,sourceHashes,pwebModel:publicMob.model,pwebCombatSource:pwebWiki.sourceUrl,pwebCombatCapturedAt:pwebWiki.capturedAt,
    pwebCombatSourceHash:pwebWiki.sourceHash,combat:{level:publicMob.level,hp:publicMob.hp,attack:publicMob.attack,defense:publicMob.defense,absorb:publicMob.absorb,block:publicMob.block,undead:publicMob.undead,resist:publicMob.resist}};
  fs.writeFileSync(path.join(outputDirectory,'asset.json'),JSON.stringify({asset:packagedAsset,generatedModel:asset.generatedModel,motionCatalog:asset.motionCatalog,
    runtimeMode:'ORIGINAL_SOURCE_ANIMATED',combatMode:'PWEB_PUBLIC_STATS_PARTIAL',combat:packagedAsset.combat},null,2)+'\n');
  const population=pwebStage.population.monsters.find(row=>row.name===publicMob.name);
  if(!population||population.level!==publicMob.level)throw new Error(`${id} stage/wiki level mismatch`);
  rosterRows.push({pwebId:id,name:publicMob.name,level:publicMob.level,weightPercent:population.pct,pwebModel:publicMob.model,
    sourceDirectory:sourceDir,model:descriptor.smdPath,skeleton:descriptor.smbPath,motionIndex:descriptor.inxPath,textures:descriptor.texturePaths,
    materialTextureIndices,assetPath:`generated-assets/game/monsters/${id}`,assetModel:asset.generatedModel,runtimeData:asset.runtimeData,
    vertices:asset.geometry.vertices,triangles:asset.geometry.triangles,animations:asset.motionCatalog.map(motion=>({name:motion.name,startFrame:motion.startFrame,endFrame:motion.endFrame,
      eventFrames:motion.eventFrames??[],repeat:motion.repeat})),sourceHashes,pwebCombat:packagedAsset.combat});
}
const roster={schema:'PRISTON_ORIGINAL_SLAB_ROSTER_V2',generatedAt:new Date().toISOString(),map:{slug:'slab',pwebPublicId:pwebStage.field.id,name:pwebStage.field.name,spawnStart:pwebStage.field.start[0]},
  pwebStageSnapshot:pwebStage.capturedAt,pwebCombatSnapshot:pwebWiki.capturedAt,pwebCombatSourceHash:pwebWiki.sourceHash,zones:pwebStage.population.zones,monsters:rosterRows,
  notes:['PWeb exposes global map weights and zones but not a species-to-zone assignment; the visual fixture labels that ordering as test-only.',
    'PWeb wiki supplies level, HP, attack range, defense, absorption, block, undead and resistance, but no experience reward, aggro range, attack rating/speed, loot table, or respawn timer.',
    'Player attacks can use the published combat fields; enemy aggro/attacks, XP, drops and respawn remain disabled until their server rules are sourced.']};
fs.writeFileSync(path.join(webRoot,'game-data/slab-original-monster-roster.json'),JSON.stringify(roster,null,2)+'\n');
console.log(JSON.stringify({roster:path.join(webRoot,'game-data/slab-original-monster-roster.json'),monsters:rosterRows.map(row=>({id:row.pwebId,model:row.pwebModel,vertices:row.vertices,motions:row.animations.length,valid:true}))},null,2));
