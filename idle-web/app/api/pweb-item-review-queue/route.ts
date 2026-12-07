import {readFile,writeFile} from 'node:fs/promises';
import path from 'node:path';

export const runtime='nodejs';
export const dynamic='force-dynamic';
const allowed=new Set(['PASS','PARTIAL','FAIL','UNKNOWN']);
const queuePath=()=>path.resolve(process.cwd(),'..','ITEMS','REPORTS','PWEB_ITEM_MANUAL_REVIEW_QUEUE_V1.json');
function sameOrigin(request:Request){const origin=request.headers.get('origin'),host=request.headers.get('x-forwarded-host')??request.headers.get('host');if(!origin||!host)return false;try{return new URL(origin).host.toLowerCase()===host.toLowerCase();}catch{return false;}}
async function loadQueue(){return JSON.parse(await readFile(queuePath(),'utf8')) as {armor:Array<Record<string,any>>;equipmentGoldens:Array<Record<string,any>>;summary:Record<string,number>};}
function summarize(queue:Awaited<ReturnType<typeof loadQueue>>){const reviewed=(row:Record<string,any>)=>row.reviewSource==='HUMAN_VISUAL_REVIEW';queue.summary={armorTotal:queue.armor.length,armorReviewed:queue.armor.filter(reviewed).length,armorPending:queue.armor.filter(row=>!reviewed(row)).length,equipmentGoldenTotal:queue.equipmentGoldens.length,equipmentGoldenReviewed:queue.equipmentGoldens.filter(reviewed).length,equipmentGoldenPending:queue.equipmentGoldens.filter(row=>!reviewed(row)).length};}
export async function GET(){try{return Response.json(await loadQueue(),{headers:{'cache-control':'no-store'}});}catch{return new Response('manual review queue is not initialized',{status:503});}}
export async function POST(request:Request){
  if(!sameOrigin(request))return new Response('same-origin request required',{status:403});
  let value:unknown;try{value=await request.json();}catch{return new Response('invalid JSON',{status:400});}
  if(!value||typeof value!=='object')return new Response('review object required',{status:400});
  const body=value as {kind?:unknown;itemCode?:unknown;status?:unknown;notes?:unknown;reviewedBodyAssets?:unknown;sequenceCompleted?:unknown;checklist?:unknown};
  if((body.kind!=='ARMOR'&&body.kind!=='GOLDEN'&&body.kind!=='ARMOR_PROGRESS')||typeof body.itemCode!=='string'||(body.kind!=='ARMOR_PROGRESS'&&(typeof body.status!=='string'||!allowed.has(body.status as string)||typeof body.notes!=='string'||body.notes.length>1200)))return new Response('invalid review fields',{status:400});
  let queue:Awaited<ReturnType<typeof loadQueue>>;try{queue=await loadQueue();}catch{return new Response('manual review queue is not initialized',{status:503});}
  const rows=body.kind==='GOLDEN'?queue.equipmentGoldens:queue.armor,index=rows.findIndex(row=>row.itemCode===body.itemCode);if(index<0)return new Response('review case not found',{status:404});
  const row=rows[index];
  if(body.kind==='ARMOR'||body.kind==='ARMOR_PROGRESS'){
    const variants=(row.technicalResolution as {visualVariants:Array<{bodyAsset:string}>}).visualVariants;
    if(!Array.isArray(body.reviewedBodyAssets)||body.reviewedBodyAssets.some(asset=>typeof asset!=='string'||!variants.some(variant=>variant.bodyAsset===asset)))return new Response('reviewed body asset list is invalid',{status:400});
    const reviewed=[...new Set(body.reviewedBodyAssets as string[])];
    if(body.kind==='ARMOR'&&body.status==='PASS'&&variants.some(variant=>!reviewed.includes(variant.bodyAsset)))return new Response('inspect every distinct resolved body asset before recording PASS',{status:409});
    (row.technicalResolution as {visualVariants:Array<{bodyAsset:string;reviewed:boolean;reviewedAt:string|null}>}).visualVariants.forEach(variant=>{variant.reviewed=reviewed.includes(variant.bodyAsset);variant.reviewedAt=variant.reviewed?new Date().toISOString():null;});
    row.visualTemplateReview={status:body.kind==='ARMOR_PROGRESS'?'IN_PROGRESS':'REVIEWED',reviewedBodyAssets:reviewed};
    if(body.kind==='ARMOR_PROGRESS'){await writeFile(queuePath(),`${JSON.stringify(queue,null,2)}\n`,'utf8');return Response.json({ok:true,kind:body.kind,itemCode:body.itemCode,reviewedBodyAssets:reviewed});}
  }else{
    const required=row.required as string[],checklist=body.checklist;
    if(!checklist||typeof checklist!=='object'||Array.isArray(checklist)||required.some(item=>typeof (checklist as Record<string,unknown>)[item]!=='boolean')||Object.keys(checklist).some(item=>!required.includes(item)))return new Response('golden checklist is incomplete or invalid',{status:400});
    if(body.status==='PASS'&&required.some(item=>(checklist as Record<string,boolean>)[item]!==true))return new Response('check all golden visual criteria before recording PASS',{status:409});
    row.checklist=checklist;
  }
  rows[index]={...row,status:body.status,notes:body.notes,reviewedAt:new Date().toISOString(),reviewSource:'HUMAN_VISUAL_REVIEW',...(body.kind==='GOLDEN'?{sequenceCompleted:body.sequenceCompleted===true}:{})};
  summarize(queue);await writeFile(queuePath(),`${JSON.stringify(queue,null,2)}\n`,'utf8');return Response.json({ok:true,kind:body.kind,itemCode:body.itemCode,status:body.status,summary:queue.summary});
}
