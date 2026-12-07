// Reproduces the B (Brazil) smCharDecode directive profile, retaining other
// locale variants separately as evidence. Does not claim parity with a live server.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {parseNpcScript} from './npc-script.mjs';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const dir=path.join(root,'bin/Server/GameServer/NPC');
const sha=bytes=>crypto.createHash('sha256').update(bytes).digest('hex');
const relative=file=>path.relative(root,file).replaceAll('\\','/');
function readChain(file){
  const seen=new Set(),chain=[];let result=null;
  while(file){
    const resolved=path.resolve(file);
    if(!resolved.toLowerCase().startsWith(dir.toLowerCase()+path.sep))throw new Error('NPC linked path leaves corpus');
    if(seen.has(resolved.toLowerCase())||seen.size>=32)throw new Error(`NPC linked cycle: ${file}`);
    seen.add(resolved.toLowerCase());
    if(!fs.existsSync(resolved)){chain.push({file:relative(resolved),status:'MISSING'});break;}
    const bytes=fs.readFileSync(resolved),text=new TextDecoder('euc-kr').decode(bytes);
    const parsed=parseNpcScript(text,'B');
    // B_* payloads use Windows-1252; generic Korean keys/values remain EUC-KR.
    const brazil=parseNpcScript(new TextDecoder('windows-1252').decode(bytes),'B').variants.B;
    if(brazil){parsed.variants.B=brazil;if(brazil.name)parsed.name=brazil.name;
      parsed.dialogue=[...parseNpcScript(text,'').dialogue,...brazil.dialogue];}
    if(!result)result=parsed;
    else {
      for(const field of ['kind','name','model','level'])if(parsed[field]!==null)result[field]=parsed[field];
      result.dialogue.push(...parsed.dialogue);
      for(const [locale,variant]of Object.entries(parsed.variants)){
        const prev=result.variants[locale]??={dialogue:[],lines:[]};if(variant.name)prev.name=variant.name;
        prev.dialogue.push(...variant.dialogue);prev.lines.push(...variant.lines);
      }
      for(const category of ['weapons','armors','potions'])if(parsed.sells[category].length)result.sells[category]=parsed.sells[category];
    }
    chain.push({file:relative(resolved),sha256:sha(bytes),encoding:brazil?'euc-kr keys / windows-1252 B_* payloads':'euc-kr',status:'READ'});
    file=parsed.linkedFile?path.resolve(path.dirname(resolved),parsed.linkedFile.replaceAll('\\',path.sep)):null;
  }
  result.dialogue=result.dialogue.slice(0,20); // NPC_MESSAGE_MAX in smPacket.h
  return {...result,provenance:{profile:'B',classification:'LOCAL_SERVER_CORPUS',chain}};
}
const files=fs.readdirSync(dir).filter(file=>/\.npc$/i.test(file)).sort(),npcs={},index={};
const publicDir=path.join(root,'idle-web/public/data/npcs');fs.mkdirSync(publicDir,{recursive:true});
for(const file of files){const id=path.basename(file,path.extname(file)).toLowerCase();
  const npc={id,sourceFile:`bin/Server/GameServer/NPC/${file}`,...readChain(path.join(dir,file))};npcs[id]=npc;
  index[id]={hasShop:Object.values(npc.sells).some(list=>list.length>0),hasDialogue:npc.dialogue.length>0};
  const {variants,...presentation}=npc;
  fs.writeFileSync(path.join(publicDir,`${id}.json`),JSON.stringify({schema:'PRISTON_NPC_PRESENTATION_V1',npc:presentation}));
}
fs.writeFileSync(path.join(root,'idle-web/game-data/npcs.json'),JSON.stringify({schema:'PRISTON_NPC_V1',source:'Local server scripts via smCharDecode B profile, linked files preserved; not PWeb dialogue',count:files.length,npcs},null,1));
fs.writeFileSync(path.join(root,'idle-web/game-data/npc-index.json'),JSON.stringify({schema:'PRISTON_NPC_INDEX_V1',npcs:index}));
console.log(JSON.stringify({npcs:files.length,shops:Object.values(index).filter(n=>n.hasShop).length,brazilDialogue:Object.values(index).filter(n=>n.hasDialogue).length}));
