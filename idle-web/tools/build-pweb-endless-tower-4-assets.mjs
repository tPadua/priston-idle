import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {register} from 'node:module';

register(new URL('../tests/pweb-typescript-extension-loader.mjs',import.meta.url),import.meta.url);
const {parsePWebMonsterPackage}=await import('../lib/runtime-v2/pweb-monster-asset.ts');
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const project=path.resolve(root,'..');
const stage=JSON.parse(fs.readFileSync(path.join(root,'public/data/pweb/stages/endless_4.json'),'utf8'));
const stageManifest=JSON.parse(fs.readFileSync(path.join(root,'lib/pweb-stage/pweb-stage-asset-manifest.json'),'utf8'));
const apiResponse=await fetch('https://pweb.world/api/wiki',{signal:AbortSignal.timeout(30000)});
if(!apiResponse.ok)throw new Error(`PWeb wiki HTTP ${apiResponse.status}`);
const api=await apiResponse.json();
if(api.ok!==true||!Array.isArray(api.wiki?.monsters))throw new Error('Formato inesperado do PWeb wiki.');
const digest=bytes=>crypto.createHash('sha256').update(bytes).digest('hex');
const writeJson=(file,value)=>fs.writeFileSync(file,JSON.stringify(value,null,2)+'\n');
async function download(url){const response=await fetch(url,{signal:AbortSignal.timeout(30000)});if(!response.ok)throw new Error(`Download PWeb falhou: ${url} HTTP ${response.status}`);const bytes=Buffer.from(await response.arrayBuffer());if(!bytes.length)throw new Error(`Arquivo vazio: ${url}`);return bytes;}

if(stage.schema!=='PWEB_PUBLIC_STAGE_V1'||stage.field.id!==48||stage.field.stage!=='endless_4')throw new Error('Snapshot não é Torre Sem Fim 4º Andar.');
const active=stage.population.monsters.filter(row=>row.pct>0);
const capacity=stage.population.zones.reduce((sum,zone)=>sum+zone.n,0);
const pctTotal=active.reduce((sum,mob)=>sum+mob.pct,0);
const stageAssetsAvailable=stageManifest.stages.some(row=>row.slug==='endless_4');
if(active.length!==8||stage.population.zones.length!==19||capacity!==153||pctTotal!==99)throw new Error(`Snapshot divergente: ${active.length} espécies, ${stage.population.zones.length} zonas, ${capacity} posições, ${pctTotal}%.`);

const additionsPath=path.join(root,'game-data/pweb-monster-additions.json');
const additions=JSON.parse(fs.readFileSync(additionsPath,'utf8').replace(/^\uFEFF/,''));
const masterPath=path.join(project,'MOBS/MANIFESTS/PWEB_MOBS_MASTER_CATALOG.json');
const master=JSON.parse(fs.readFileSync(masterPath,'utf8').replace(/^\uFEFF/,''));
const slugMapPath=path.join(project,'MOBS/MANIFESTS/PWEB_MOBS_SLUG_PACKAGE_MAP.csv');
const mappingText=fs.readFileSync(slugMapPath,'utf8').replace(/^\uFEFF/,'');
const mappingLines=new Set(mappingText.split(/\r?\n/));
const imported=[];

const monsters=[];
for(const roster of active){
 const record=api.wiki.monsters.find(row=>row.name===roster.name);
 if(!record||record.level!==roster.level||!record.maps?.includes(stage.field.id))throw new Error(`Roster PWeb/wiki não confere para ${roster.name}.`);
 const modelParts=record.model.replaceAll('\\','/').split('/');
 if(modelParts.length!==4||modelParts[0]!=='char'||modelParts[1]!=='monster'||!modelParts[3].toLowerCase().endsWith('.ini'))throw new Error(`Modelo PWeb inesperado: ${record.model}`);
 const slug=modelParts[2].toLowerCase(),pkg=modelParts[3].slice(0,-4).toLowerCase();
 const packageRoot=path.join(project,'MOBS/RAW',pkg),textureRoot=path.join(packageRoot,'textures');
 const base=`https://cdn.pweb.world/assets/models/char/monster/${slug}/${pkg}`;
 const jsonPath=path.join(packageRoot,`${pkg}.model.json`),binPath=path.join(packageRoot,`${pkg}.model.bin`);
 const json=fs.existsSync(jsonPath)?fs.readFileSync(jsonPath):await download(`${base}.model.json`);
 const bin=fs.existsSync(binPath)?fs.readFileSync(binPath):await download(`${base}.model.bin`);
 const asset=parsePWebMonsterPackage({slug,package:pkg},json,bin);
 if(!asset.textureRefs.length)throw new Error(`Texturas ausentes em ${slug}/${pkg}.`);
 fs.mkdirSync(textureRoot,{recursive:true});
 const dependencies=[];
 for(const ref of asset.textureRefs){
  if(!ref.toLowerCase().startsWith(`char/monster/${slug}/`)||!ref.toLowerCase().endsWith('.png'))throw new Error(`Textura fora do pacote esperado: ${ref}`);
  const filename=path.posix.basename(ref),file=path.join(textureRoot,filename);
  const bytes=fs.existsSync(file)?fs.readFileSync(file):await download(`https://cdn.pweb.world/assets/${ref}`);
  if(bytes.subarray(0,8).toString('hex')!=='89504e470d0a1a0a')throw new Error(`PNG inválido: ${ref}`);
  if(!fs.existsSync(file))fs.writeFileSync(file,bytes);
  dependencies.push({asset:ref,url:`https://cdn.pweb.world/assets/${ref}`,path:`MOBS/RAW/${pkg}/textures/${filename}`,status:'EXISTS',bytes:bytes.length,sha256:digest(bytes)});
 }
 fs.mkdirSync(packageRoot,{recursive:true});
 if(!fs.existsSync(jsonPath))fs.writeFileSync(jsonPath,json);
 if(!fs.existsSync(binPath))fs.writeFileSync(binPath,bin);
 const source={slug,package:pkg,jsonUrl:`${base}.model.json`,binUrl:`${base}.model.bin`,capturedAt:new Date().toISOString(),localBaseName:pkg,textureReferences:asset.textureRefs.length,texturesMissing:0,complete:true};
 writeJson(path.join(packageRoot,'_pweb_source.json'),source);
 writeJson(path.join(packageRoot,'manifest.json'),{slug,package:pkg,source:'Public PWeb CDN package referenced by the Torre Sem Fim 4 public wiki roster; no Original server join is available.',modelJson:{url:source.jsonUrl,path:`MOBS/RAW/${pkg}/${pkg}.model.json`,bytes:json.length,sha256:digest(json)},modelBin:{url:source.binUrl,path:`MOBS/RAW/${pkg}/${pkg}.model.bin`,bytes:bin.length,sha256:digest(bin)},dependencies,complete:true});

 const catalogEntry={slug,package:pkg,bones:asset.metadata.bones,vertices:asset.metadata.vertexCount,materials:asset.metadata.materials.length,textures:asset.textureRefs.length,clips:Object.keys(asset.metadata.clips??{}).length,runtimeStatus:'RUNTIME_PASS',duplicateGroup:null,sourceManifest:`MOBS/RAW/${pkg}/manifest.json`,source:source.jsonUrl};
 const additionIndex=additions.entries.findIndex(row=>row.slug===slug&&row.package===pkg);
 if(additionIndex<0)additions.entries.push(catalogEntry);else additions.entries[additionIndex]={...additions.entries[additionIndex],...catalogEntry};
 const aliases=additions.aliases??(additions.aliases=[]);
 if(!aliases.some(row=>row.slug===slug&&row.package===pkg))aliases.push({slug,package:pkg,targetSlug:slug,targetPackage:pkg});
 const catalogRecord={package:pkg,slugs:[slug],jsonExists:true,binExists:true,jsonBytes:json.length,binBytes:bin.length,jsonSha256:digest(json),binSha256:digest(bin),textureRefs:asset.textureRefs.length,textureFiles:dependencies.length,missingTextures:[],complete:true};
 const masterIndex=master.findIndex(row=>row.package===pkg);
 if(masterIndex<0)master.push(catalogRecord);else master[masterIndex]={...master[masterIndex],...catalogRecord};
 const mappingLine=`"${slug}","${pkg}"`;
 if(!mappingLines.has(mappingLine)){mappingLines.add(mappingLine);}
 imported.push({name:roster.name,level:roster.level,pct:roster.pct,model:record.model,id:record.id,maps:record.maps,slug,package:pkg,originalMonsterId:null,originalExp:null,hp:record.hp,attack:record.attack,defense:record.defense,absorb:record.absorb,block:record.block,undead:record.undead,resist:record.resist,identityEvidence:'PWeb /api/wiki model + map ID; Original map source has no matching actors/EXP',assets:{bones:asset.metadata.bones,vertices:asset.metadata.vertexCount,clips:Object.keys(asset.metadata.clips??{}),textures:dependencies.map(({asset})=>asset)},combatGap:'PWeb snapshot does not expose EXP, attack timing, range or sight; do not enable progression until these values have an authoritative source.'});
}

fs.writeFileSync(slugMapPath,[...mappingLines].filter(Boolean).join('\n')+'\n');
writeJson(additionsPath,additions);
writeJson(masterPath,master);
const output={schema:'PWEB_STAGE_MONSTERS_ASSETS_V1',stage:'endless_4',fieldId:48,source:'PWeb public stage snapshot + live https://pweb.world/api/wiki + public CDN model packages',capturedAt:stage.capturedAt,zoneCount:19,capacity:153,percentageTotal:pctTotal,populationAvailableInSnapshot:true,stageAssetsAvailableInLocalCorpus:stageAssetsAvailable,npcs:stage.npcs.map(npc=>({id:npc.id,name:npc.name,model:npc.model,services:npc.services,source:'PWeb snapshot',runtime:stageAssetsAvailable?'NOT_ENABLED_DATA_SOURCE_GAPS':'NOT_ENABLED_STAGE_ASSET_MISSING'})),monsters:imported,notes:['PWeb supplies roster, levels, percentuais, combate publicado and model packages.','The Original client/server corpus currently has no stage 48 terrain/collision or matching SPP actor records.','EXP and attack timing/range/sight are not present in the public wiki response; the source record keeps these unknown and the map is not wired into gameplay.']};
writeJson(path.join(root,'game-data/pweb-endless-4-monsters.json'),output);
console.log(JSON.stringify({file:'game-data/pweb-endless-4-monsters.json',stageAssetsAvailable,monsters:imported.map(({name,slug,package:pkg,assets})=>({name,identity:`${slug}/${pkg}`,bones:assets.bones,clips:assets.clips.length,textures:assets.textures.length})),bytesImported:imported.reduce((n,row)=>n+fs.statSync(path.join(project,'MOBS/RAW',row.package,`${row.package}.model.bin`)).size+fs.statSync(path.join(project,'MOBS/RAW',row.package,`${row.package}.model.json`)).size,0)},null,2));
