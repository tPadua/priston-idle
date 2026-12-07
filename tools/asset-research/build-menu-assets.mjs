import fs from 'node:fs/promises';
import path from 'node:path';
import {decodeTextureA8} from './texture-a8.mjs';
import {toBrowserWaveContainer} from './menu-audio-format.mjs';

const root=path.resolve(import.meta.dirname,'../..');
const client=path.join(root,'bin','Client');
const output=path.join(root,'tools','asset-research','output','menu-master-catalog.json');
const publicRoot=path.join(root,'idle-web','public','menu-assets');
const roots=['StartImage/Opening','StartImage/Login','cSelect','wav'];
const runtimeAssets=[
  'StartImage/Opening/GameLogo1.tga','StartImage/Opening/GameLogo2.tga','StartImage/Opening/GameLogo3.tga',
  'StartImage/Opening/GameLogo4.tga','StartImage/Opening/GameLogo5.tga','StartImage/Opening/GameLogo6.tga',
  'StartImage/Opening/priston_txt.tga','StartImage/Opening/S_login_.tga','StartImage/Opening/S_login.tga',
  'StartImage/Opening/S_New_.tga','StartImage/Opening/S_New.tga','StartImage/Opening/S_Exit_.tga','StartImage/Opening/S_Exit.tga',
  'StartImage/Opening/Intro.wav','StartImage/Login/CharacterSelect.wav','StartImage/Login/BlackBox.tga',
  'wav/Button.wav','wav/New.wav','wav/CharacterDelete.WAV','wav/ButtonBack.wav','wav/CharacterSelect.wav',
  'wav/NewChar.wav','wav/Fire.wav','wav/Thunder.wav','wav/GameStart.wav','wav/Login.wav',
  'StartImage/Login/CharacterInfo.tga','StartImage/Login/UserCharacterInfo.tga','StartImage/Login/CharStatus.bmp',
  'StartImage/Login/Loading/map-all-all.bmp','cSelect/bg_CHECK.BMP',
  'StartImage/Login/CharSelect/Bt_select.tga','StartImage/Login/CharSelect/Bt_back.tga',
  'StartImage/Login/CharSelect/bt-Newchar.tga','StartImage/Login/CharSelect/Bt_exit.tga',
  'StartImage/Login/CharSelect/Bt_delet.tga','StartImage/Login/CharSelect/Bt_ok.tga',
  'StartImage/Login/CharSelect/Bt_cancel.tga','StartImage/Login/CharSelect/mark_T.tga',
  'StartImage/Login/CharSelect/mark_M.tga','StartImage/Login/CharSelect/T-tempscron.tga',
  'StartImage/Login/CharSelect/T-Morion.tga','StartImage/Login/CharSelect/New_char.tga',
  ...['meca','ft','pkm','ac','atlt','prts','mgc'].flatMap(id=>[
    `StartImage/Login/CharSelect/T_cls-${id}.tga`,`StartImage/Login/CharSelect/T_cls-${id}_.tga`,
    `StartImage/Login/CharSelect/T_chr-${id}.tga`
  ]),'StartImage/Login/CharSelect/T-cls-knt.tga','StartImage/Login/CharSelect/T-cls-knt_.tga','StartImage/Login/CharSelect/T_chr-knt.tga',
  ...['TmA','TmB','TmC','TfD'].flatMap(prefix=>[1,2,3].map(face=>`StartImage/Login/${prefix}0${face}-01.tga`)),
];

async function walk(dir,base=dir){
  const values=[];
  for(const entry of await fs.readdir(dir,{withFileTypes:true})){
    const absolute=path.join(dir,entry.name);
    if(entry.isDirectory())values.push(...await walk(absolute,base));
    else values.push(path.relative(client,absolute).replaceAll('\\','/'));
  }
  return values;
}
function role(p){const s=p.toLowerCase();if(/^wav\//.test(s))return'menu-sfx';if(/\.wav$/.test(s))return s.includes('characterselect')?'character-select-bgm':'opening-bgm';if(s.includes('/loading/'))return'loading-background';if(s.includes('cursor'))return'cursor';if(/bt_|s_login|s_new|s_exit/.test(s))return'button-state';if(/game?logo|priston_txt/.test(s))return'logo';if(/mark_|tempscron|moryon/.test(s))return'faction-selection';if(/t_cls-|t_chr-/.test(s))return'class-selection';if(/face|tm[abcde]|mf[abcd]|mm[ad]/.test(s))return'face-selection';if(/\.smd$|\.smb$|\.ase$|\.cam$/.test(s))return'3d-scene';if(/opening/.test(s))return'opening-scene-asset';return'character-select-scene-asset';}
function stateFor(r){if(r==='opening-bgm'||r==='logo'||r==='opening-scene-asset')return['BOOT','LOGIN','SERVER_SELECT'];if(r==='loading-background')return['LOADING'];if(r.includes('character')||r.includes('class')||r.includes('face')||r.includes('faction'))return['CHARACTER_SELECT','RACE_SELECT','JOB_SELECT','FACE_SELECT'];return['LOGIN','SERVER_SELECT','CHARACTER_SELECT'];}
const all=(await Promise.all(roots.map(async r=>walk(path.join(client,...r.split('/')))))).flat().sort((a,b)=>a.localeCompare(b));
const lowerMap=new Map(all.map(v=>[v.toLowerCase(),v]));
const selected=new Set(runtimeAssets.map(v=>v.toLowerCase()));
await fs.mkdir(publicRoot,{recursive:true});
const entries=[];
for(const sourcePath of all){
  const absolute=path.join(client,...sourcePath.split('/'));
  const ext=path.extname(sourcePath).toLowerCase();
  const stats=await fs.stat(absolute);
  let dimensions=null,alpha=null,format=ext.slice(1).toUpperCase()||'UNKNOWN';
  if(['.tga','.bmp'].includes(ext)){
    try{const bytes=await fs.readFile(absolute);if(ext==='.tga'){dimensions={width:bytes.readUInt16LE(12),height:bytes.readUInt16LE(14)};alpha=bytes[16]===32;}else{dimensions={width:bytes.readInt32LE(18),height:Math.abs(bytes.readInt32LE(22))};alpha=bytes.readUInt16LE(28)===32;}}catch{}
  }
  let browserPath=null;
  if(selected.has(sourcePath.toLowerCase())){
    const rel=ext==='.wav'?sourcePath:sourcePath.replace(/\.[^.]+$/,'.png');
    const dest=path.join(publicRoot,...rel.split('/'));
    await fs.mkdir(path.dirname(dest),{recursive:true});
    if(ext==='.wav')await fs.writeFile(dest,toBrowserWaveContainer(await fs.readFile(absolute)));else decodeTextureA8(absolute,dest);
    browserPath=`/menu-assets/${rel}`;
  }
  const logicalRole=role(sourcePath);
  entries.push({logicalRole,sourcePath:`bin/Client/${sourcePath}`,format,dimensions,alpha,bytes:stats.size,screenStates:stateFor(logicalRole),sourceProvenance:sourcePath.startsWith('StartImage/Opening')?'src/HoBaram/HoOpening.cpp':'src/HoBaram/HoLogin.cpp',browserPath,status:browserPath?'SOURCE_EXACT_BROWSER_READY':'CATALOGED_SOURCE'});
}
for(const requested of runtimeAssets){if(!lowerMap.has(requested.toLowerCase()))entries.push({logicalRole:role(requested),sourcePath:`bin/Client/${requested}`,format:path.extname(requested).slice(1).toUpperCase(),dimensions:null,alpha:null,bytes:null,screenStates:stateFor(role(requested)),sourceProvenance:'src/HoBaram/HoOpening.cpp or src/HoBaram/HoLogin.cpp',browserPath:null,status:'SOURCE_ASSET_MISSING'});}
const document={schemaVersion:1,auditDate:new Date().toISOString().slice(0,10),logicalResolution:{width:800,height:600,origin:'top-left',evidence:['src/HoBaram/HoOpening.cpp:200-201','src/HoBaram/HoLogin.cpp:2018','src/HoBaram/HoLogin.cpp:2682-2686']},sourceRoots:roots.map(r=>`bin/Client/${r}`),summary:{cataloged:entries.length,browserReady:entries.filter(e=>e.browserPath).length,missing:entries.filter(e=>e.status==='SOURCE_ASSET_MISSING').length},entries};
await fs.mkdir(path.dirname(output),{recursive:true});
await fs.writeFile(output,JSON.stringify(document,null,2)+'\n');
console.log(JSON.stringify(document.summary));
