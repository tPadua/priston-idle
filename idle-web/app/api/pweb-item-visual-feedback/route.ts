import {mkdir,readFile,writeFile} from 'node:fs/promises';
import path from 'node:path';

export const runtime='nodejs';
export const dynamic='force-dynamic';
const choices=new Set(['CORRECT','WRONG_POSITION','WRONG_ROTATION','MISSING','OTHER']);
const cases=new Set(['DA118','WA108','DS101','ARMOR_SEQUENCE','GROUND_ITEMS','INVENTORY','EQUIPMENT','TOOLTIP','PICKUP_DROP']);
function sameOrigin(request:Request):boolean{const origin=request.headers.get('origin'),host=request.headers.get('x-forwarded-host')??request.headers.get('host');if(!origin||!host)return false;try{return new URL(origin).host.toLowerCase()===host.toLowerCase();}catch{return false;}}

export async function POST(request:Request){
  if(!sameOrigin(request))return new Response('same-origin request required',{status:403});
  let value:unknown;try{value=await request.json();}catch{return new Response('invalid JSON',{status:400});}
  if(!value||typeof value!=='object')return new Response('feedback object required',{status:400});
  const body=value as {caseId?:unknown;judgement?:unknown;note?:unknown};
  if(typeof body.caseId!=='string'||!cases.has(body.caseId)||typeof body.judgement!=='string'||!choices.has(body.judgement)||body.note!==undefined&&(typeof body.note!=='string'||body.note.length>500))return new Response('invalid feedback fields',{status:400});
  const root=path.resolve(process.cwd(),'..','ITEMS','REPORTS'),file=path.join(root,'PWEB_ITEM_VISUAL_FEEDBACK_V1.json');
  await mkdir(root,{recursive:true});let report:{schema:string;rows:Array<Record<string,unknown>>}={schema:'PWEB_ITEM_VISUAL_FEEDBACK_V1',rows:[]};
  try{report=JSON.parse(await readFile(file,'utf8'));}catch(error){if((error as NodeJS.ErrnoException).code!=='ENOENT')return new Response('existing feedback report could not be read',{status:500});}
  const row={id:crypto.randomUUID(),caseId:body.caseId,judgement:body.judgement,note:body.note??'',createdAt:new Date().toISOString(),source:'PWEB_ITEM_CERTIFICATION_LAB'};
  report.rows.push(row);await writeFile(file,`${JSON.stringify(report,null,2)}\n`,'utf8');
  return Response.json({ok:true,path:'ITEMS/REPORTS/PWEB_ITEM_VISUAL_FEEDBACK_V1.json',saved:report.rows.length});
}
