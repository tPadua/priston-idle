import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {register} from 'node:module';

register(new URL('../tests/pweb-typescript-extension-loader.mjs',import.meta.url),import.meta.url);
const {parsePWebMonsterPackage}=await import('../lib/runtime-v2/pweb-monster-asset.ts');
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const project=path.resolve(root,'..');
const stage=JSON.parse(fs.readFileSync(path.join(root,'public/data/pweb/stages/dun-8.json'),'utf8'));
const original=JSON.parse(fs.readFileSync(path.join(root,'game-data/monsters.json'),'utf8').replace(/^\uFEFF/,''));
const combatRows=JSON.parse(fs.readFileSync(path.join(root,'game-data/monster-combat.json'),'utf8').replace(/^\uFEFF/,'' )).monsters;
const additionsPath=path.join(root,'game-data/pweb-monster-additions.json');
const additions=JSON.parse(fs.readFileSync(additionsPath,'utf8'));
const masterPath=path.join(project,'MOBS/MANIFESTS/PWEB_MOBS_MASTER_CATALOG.json');
const master=JSON.parse(fs.readFileSync(masterPath,'utf8').replace(/^\uFEFF/,''));
const slugMapPath=path.join(project,'MOBS/MANIFESTS/PWEB_MOBS_SLUG_PACKAGE_MAP.csv');
const mapping=new Map([
  ['Cavaleiro das Cinzas',{id:'bin/Server/GameServer/Monster/107_d_kn.inf',slug:'d_kn',package:'dkn'}],
  ['Gorgon',{id:'bin/Server/GameServer/Monster/112_gorgon.inf',slug:'gorgon',package:'gorgon'}],
  ['Atalanta das Cinzas',{id:'bin/Server/GameServer/Monster/107_d_atal.inf',slug:'d_atal',package:'datal'}],
  ['Mago das Cinzas',{id:'bin/Server/GameServer/Monster/107_d_magi.inf',slug:'d_magi',package:'dmagi'}],
  ['Sacerdotisa das Cinzas',{id:'bin/Server/GameServer/Monster/107_d_pr.inf',slug:'d_pr',package:'dpr'}],
]);
const digest=bytes=>crypto.createHash('sha256').update(bytes).digest('hex');
function writeJson(file,value){fs.writeFileSync(file,JSON.stringify(value,null,2)+'\n');}

async function download(url){
 const response=await fetch(url,{signal:AbortSignal.timeout(30000)});
 if(!response.ok)throw new Error(`Download PWeb falhou: ${url} HTTP ${response.status}`);
 const bytes=Buffer.from(await response.arrayBuffer());if(!bytes.length)throw new Error(`Arquivo PWeb vazio: ${url}`);
 return bytes;
}

async function ensureDmagiPackage(){
 const slug='d_magi',pkg='dmagi',packageRoot=path.join(project,'MOBS/RAW',pkg),base=`https://cdn.pweb.world/assets/models/char/monster/${slug}/${pkg}`;
 const jsonPath=path.join(packageRoot,`${pkg}.model.json`),binPath=path.join(packageRoot,`${pkg}.model.bin`);
 let json=fs.existsSync(jsonPath)?fs.readFileSync(jsonPath):await download(`${base}.model.json`);
 let bin=fs.existsSync(binPath)?fs.readFileSync(binPath):await download(`${base}.model.bin`);
 const asset=parsePWebMonsterPackage({slug,package:pkg},json,bin),refs=asset.textureRefs;
 if(!refs.length)throw new Error('Pacote dmagi não referencia texturas.');
 const textureRoot=path.join(packageRoot,'textures');fs.mkdirSync(textureRoot,{recursive:true});
 const dependencies=[];
 for(const ref of refs){
  if(!/^char\/monster\/d_magi\/[a-z0-9_. -]+\.png$/i.test(ref))throw new Error(`Textura fora do pacote esperado: ${ref}`);
  const filename=path.posix.basename(ref),file=path.join(textureRoot,filename),bytes=fs.existsSync(file)?fs.readFileSync(file):await download(`https://cdn.pweb.world/assets/${ref}`);
  if(bytes.subarray(0,8).toString('hex')!=='89504e470d0a1a0a')throw new Error(`Textura não é PNG válido: ${ref}`);
  if(!fs.existsSync(file))fs.writeFileSync(file,bytes);
  dependencies.push({asset:ref,url:`https://cdn.pweb.world/assets/${ref}`,path:`MOBS/RAW/${pkg}/textures/${filename}`,status:'EXISTS',bytes:bytes.length,sha256:digest(bytes)});
 }
 fs.mkdirSync(packageRoot,{recursive:true});
 if(!fs.existsSync(jsonPath))fs.writeFileSync(jsonPath,json);
 if(!fs.existsSync(binPath))fs.writeFileSync(binPath,bin);
 const source={slug,package:pkg,jsonUrl:`${base}.model.json`,binUrl:`${base}.model.bin`,localFolder:slug,localBaseName:pkg,localPath:null,jsonDownloaded:true,binDownloaded:true,textureReferences:refs.length,texturesDownloaded:dependencies.length,texturesMissing:0,complete:true};
 writeJson(path.join(packageRoot,'_pweb_source.json'),source);
 writeJson(path.join(packageRoot,'manifest.json'),{slug,package:pkg,source:'Public PWeb CDN package joined to the exact Original INF modelReference',modelJson:{url:`${base}.model.json`,path:`MOBS/RAW/${pkg}/${pkg}.model.json`,bytes:json.length,sha256:digest(json)},modelBin:{url:`${base}.model.bin`,path:`MOBS/RAW/${pkg}/${pkg}.model.bin`,bytes:bin.length,sha256:digest(bin)},dependencies,complete:true});

 const entry={slug,package:pkg,bones:asset.metadata.bones,vertices:asset.metadata.vertexCount,materials:asset.metadata.materials.length,textures:refs.length,clips:Object.keys(asset.metadata.clips??{}).length,runtimeStatus:'RUNTIME_PASS',duplicateGroup:null,sourceManifest:`MOBS/RAW/${pkg}/manifest.json`,source:`${base}.model.json`};
 const index=additions.entries.findIndex(row=>row.slug===slug&&row.package===pkg);if(index<0)additions.entries.push(entry);else additions.entries[index]={...additions.entries[index],...entry};
 const aliases=additions.aliases??(additions.aliases=[]);if(!aliases.some(row=>row.slug===slug&&row.package===pkg))aliases.push({slug,package:pkg,targetSlug:slug,targetPackage:pkg});
 const record={package:pkg,slugs:[slug],jsonExists:true,binExists:true,jsonBytes:json.length,binBytes:bin.length,jsonSha256:digest(json),binSha256:digest(bin),textureRefs:refs.length,textureFiles:dependencies.length,missingTextures:[],complete:true};
 const masterIndex=master.findIndex(row=>row.package===pkg);if(masterIndex<0)master.push(record);else master[masterIndex]={...master[masterIndex],...record};
 let csv=fs.readFileSync(slugMapPath,'utf8');if(!csv.split(/\r?\n/).includes(`"${slug}","${pkg}"`)){if(!csv.endsWith('\n'))csv+='\n';csv+=`"${slug}","${pkg}"\n`;fs.writeFileSync(slugMapPath,csv);}
 writeJson(additionsPath,additions);writeJson(masterPath,master);
 return {slug,package:pkg,bytes:{json:json.length,bin:bin.length,textures:dependencies.length},sha256:{json:digest(json),bin:digest(bin)}};
}

const active=stage.population.monsters.filter(row=>row.pct>0);
if(stage.schema!=='PWEB_PUBLIC_STAGE_V1'||stage.field.stage!=='dun-8')throw new Error('Snapshot não é Torre Sem Fim 2.');
const packageImport=await ensureDmagiPackage();
function enrich(row,rel){
 const monster=original.find(value=>value.id.toLowerCase()===rel.id.toLowerCase()),stats=combatRows[rel.id],packageRoot=path.join(project,'MOBS/RAW',rel.package);
 const sourcePath=path.join(packageRoot,'_pweb_source.json'),manifestPath=path.join(packageRoot,'manifest.json');
 if(!monster||!stats||(!fs.existsSync(sourcePath)&&!fs.existsSync(manifestPath))||!fs.existsSync(path.join(packageRoot,`${rel.package}.model.json`))||!fs.existsSync(path.join(packageRoot,`${rel.package}.model.bin`)))throw new Error(`Fonte ou pacote PWeb/Original ausente para ${row.name}`);
 const source=JSON.parse(fs.readFileSync(fs.existsSync(sourcePath)?sourcePath:manifestPath,'utf8').replace(/^\uFEFF/,''));
 const model=(monster.modelReference??'').replaceAll('\\','/').toLowerCase();if(model!==`char/monster/${rel.slug}/${rel.package}.ini`.toLowerCase())throw new Error(`Modelo não casa com INF Original ${monster.id}: ${monster.modelReference}`);
 const levelNote=monster.level!==row.level?`PWeb nível ${row.level}; INF Original nível ${monster.level}.` : undefined;
 const pwebModelUrl=source.jsonUrl??source.modelJson?.url;
 if(typeof pwebModelUrl!=='string')throw new Error(`Sem origem PWeb registrada para ${row.name}`);
 return {name:row.name,level:row.level,pct:row.pct??0,model:`char\\monster\\${rel.slug}\\${rel.package}.ini`,slug:rel.slug,package:rel.package,originalMonsterId:rel.id,originalName:monster.name,originalLevel:monster.level,originalExp:monster.exp,originalRuntime:{attackRating:stats.attackRating,attackRange:stats.attackRange,attackSpeed:stats.attackSpeed,sight:stats.sight,movePower:stats.movePower??null,moveSpeed:stats.moveSpeed??null},hp:stats.life,attack:stats.damage,defense:stats.defence,absorb:stats.absorption,block:stats.block,combatEvidence:'INF Original local + monster-combat.json; combate do servidor PWeb não publicado neste snapshot',modelEvidence:`${pwebModelUrl}; modelReference do INF Original confere${levelNote?`; ${levelNote}`:''}`,...(levelNote?{dataNote:levelNote}:{})};
}
if(active.length!==mapping.size)throw new Error(`Roster ativo ${active.length} != vínculos ${mapping.size}`);
const monsters=active.map(row=>{const rel=mapping.get(row.name);if(!rel)throw new Error(`Sem relação de modelo para ${row.name}`);return enrich(row,rel);});
const zones=stage.population.zones,capacity=zones.reduce((sum,zone)=>sum+zone.n,0),percentageTotal=active.reduce((sum,row)=>sum+row.pct,0);
if(zones.length!==14||capacity!==123||percentageTotal!==101)throw new Error(`Snapshot incoerente: ${zones.length} zonas, ${capacity} posições, ${percentageTotal}%`);
const originalSpawns=JSON.parse(fs.readFileSync(path.join(root,'game-data/spawns.json'),'utf8')).filter(row=>String(row.id??'').toLowerCase().includes('dun-8.ase.spm'));
const originalSppMonsterIds=[...new Set(originalSpawns.map(row=>row.monsterId))].sort();
if(!originalSppMonsterIds.includes('bin/Server/GameServer/Monster/80_Deadhopy.inf'))throw new Error('Divergência esperada de Deadhopy ausente do SPP local.');
const output={schema:'PWEB_STAGE_MONSTERS_V1',stage:'dun-8',source:'PWeb public stage snapshot + PWeb CDN model packages + Original .inf/.spp joins',capturedAt:stage.capturedAt,zoneCount:zones.length,capacity,percentageTotal,originalSppMonsterIds,note:'O snapshot PWeb define cinco espécies, 14 zonas e 123 posições; percentuais somam 101% e o runtime normaliza o arredondamento. PWeb não publica espécies por zona nem posições individuais. O SPP Original também tem Deadhopy nível 80, mas ele não está no roster PWeb e foi excluído. O roster PWeb tem Cavaleiro das Cinzas nível 69 e Gorgon nível 98; os INFs ligados são 107 e 112, respectivamente. Níveis/percentuais do runtime seguem o snapshot PWeb; atributos de combate não publicados usam dados dos INFs Originais.',packageImport,monsters,bosses:[]};
writeJson(path.join(root,'game-data/pweb-dun-8-monsters.json'),output);
console.log(JSON.stringify({file:'game-data/pweb-dun-8-monsters.json',active:monsters.length,zones:zones.length,capacity,percentageTotal,packageImported:packageImport,originalSppMonsterIds},null,2));
