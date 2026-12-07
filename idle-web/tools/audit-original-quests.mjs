import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const client=process.argv[2]??path.resolve(root,'../Priston Tale Brasil Reloaded (Beta)');
const hash=bytes=>crypto.createHash('sha256').update(bytes).digest('hex');
function fileEvidence(file) {
  const bytes=fs.readFileSync(file);
  return {sha256:hash(bytes),bytes:bytes.length};
}
function decode(bytes) {
  try{return {encoding:'utf-8',text:new TextDecoder('utf-8',{fatal:true}).decode(bytes)};}
  catch{return {encoding:'windows-1252',text:new TextDecoder('windows-1252').decode(bytes)};}
}
const sources=['src/sinbaram/HaQuest.cpp','src/Server/svrHaQuest.h','src/sinbaram/sinQuest.cpp','src/sinbaram/sinHelp.cpp','src/record.cpp','src/Language/language.h','src/Language/Brazil/b_QuestMsg.h'];
const messages=[
  'HaQuest/Quest_goblin_1start_T.msg','HaQuest/Quest_goblin_1start_M.msg','HaQuest/Quest_goblin_1end.msg',
  'HaQuest/Quest_terrified_1end.msg','HaQuest/Quest_undead_1end.msg','HaQuest/Quest_cyclops_1end.msg',
  'LevelQuest/Quest_10State_1.msg','LevelQuest/Quest_10State_2_1.msg','LevelQuest/Quest_10State_2_2.msg','LevelQuest/Quest_10State_2_3.msg','LevelQuest/Quest_10State_end.msg',
].map(name=>{
  const relative=`image/party/party_DATA/${name}`,bytes=fs.readFileSync(path.join(client,relative));
  const old=path.join(root,'bin/Client',relative);
  const legacy=fs.existsSync(old)?fileEvidence(old):null;
  return {path:relative,...fileEvidence(path.join(client,relative)),...decode(bytes),legacySha256:legacy?.sha256??null,matchesLegacy:legacy?.sha256===hash(bytes)};
});
const pwebFile=path.join(root,'docs/gameplay/pweb-live-20261106/wiki-quests.json');
let pweb=null;
if(fs.existsSync(pwebFile)) {
  const bytes=fs.readFileSync(pwebFile),quests=JSON.parse(bytes).quests;
  pweb={path:path.relative(root,pwebFile).replaceAll('\\','/'),sha256:hash(bytes),questCount:quests.length,
    selected:quests.filter(q=>['tutorial.01-bem-vindo','level.90_2','level.90_2b'].includes(q.id))};
}
const output={schema:'PRISTON_QUEST_EVIDENCE_V1',profiles:{historical:'LOCAL_CPP_HAQUEST_BASE_AND_LEVEL90_2',referenceClient:client,pweb:'PUBLIC_WIKI_SNAPSHOT_SEPARATE_PROFILE'},
  sources:sources.map(file=>({path:file,...fileEvidence(path.join(root,file))})),messages,pweb,
  limitations:['Source local e cliente Reloaded não comprovam identidade do servidor Reloaded.','Textos do cliente não determinam sozinhos códigos/quantidades do servidor.','PWeb é perfil separado e a wiki não comprova execução local de todas as quests.','A/C/G da cadeia histórica de HaQuest são entregas não implementadas; não foram omitidas para liberar as demais.']};
const destination=path.join(root,'docs/gameplay/original-quest-evidence.json');
fs.writeFileSync(destination,JSON.stringify(output,null,2)+'\n');
console.log(JSON.stringify({destination,messages:messages.length,matchingLegacy:messages.filter(x=>x.matchesLegacy).length,pwebQuests:pweb?.questCount}));
