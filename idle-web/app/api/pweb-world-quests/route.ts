import {readFileSync} from 'node:fs';
import path from 'node:path';
import {NextResponse} from 'next/server';
import {listPwebWorldQuestsAtNpc,listPwebWorldQuestsInJournal} from '../../../lib/gameplay/pweb-world-quests.mjs';

export const dynamic='force-dynamic';
export const runtime='nodejs';

export async function GET(request:Request){
  const url=new URL(request.url),npcId=Number(url.searchParams.get('npcId')),stage=url.searchParams.get('stage')??'',race=url.searchParams.get('race')??'',classId=url.searchParams.get('classId')??'',characterName=url.searchParams.get('characterName')??'';
  const completedQuestIds=(url.searchParams.get('completedQuestIds')??'').split(',').filter(id=>/^[a-z][a-z0-9_-]*\.[a-z0-9._-]+$/.test(id)).slice(0,305);
  if(url.searchParams.get('scope')==='journal'){
    const level=Number(url.searchParams.get('level'));
    if(!Number.isSafeInteger(level)||level<1||!['tempskron','morion'].includes(race))return NextResponse.json({ok:false,error:'Identidade do personagem inválida.'},{status:400});
    const quests=listPwebWorldQuestsInJournal({level,race:race as 'tempskron'|'morion',classId,characterName,completedQuestIds});
    return NextResponse.json({ok:true,quests},{headers:{'Cache-Control':'private, no-store'}});
  }
  if(!Number.isSafeInteger(npcId)||npcId<1||!['tempskron','morion'].includes(race)||!/^[a-z0-9_-]+$/.test(stage))return NextResponse.json({ok:false,error:'Identidade de NPC ou mapa inválida.'},{status:400});
  let mapId:number;
  try{const snapshot=JSON.parse(readFileSync(path.join(process.cwd(),'public','data','pweb','stages',`${stage}.json`),'utf8'));mapId=snapshot.field.id;}catch{return NextResponse.json({ok:false,error:'Mapa PWeb indisponível.'},{status:404});}
  const quests=listPwebWorldQuestsAtNpc({npcId,mapId,race,classId,characterName,completedQuestIds});
  return NextResponse.json({ok:true,quests},{headers:{'Cache-Control':'private, no-store'}});
}
