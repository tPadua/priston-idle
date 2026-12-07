import {readFile,writeFile} from 'node:fs/promises';
import path from 'node:path';

export const runtime='nodejs';
export const dynamic='force-dynamic';
const statuses=new Set(['PASS','PARTIAL','FAIL','UNKNOWN']);
const supportedCode=/^DA[12]\d\d$/;
function sameOrigin(request:Request):boolean{const origin=request.headers.get('origin'),host=request.headers.get('x-forwarded-host')??request.headers.get('host');if(!origin||!host)return false;try{return new URL(origin).host.toLowerCase()===host.toLowerCase();}catch{return false;}}

export async function GET(request:Request){
  if(process.env.NODE_ENV!=='development')return new Response('Not found',{status:404});
  const host=(request.headers.get('x-forwarded-host')??request.headers.get('host')??'').toLowerCase();
  let allowed=sameOrigin(request);
  if(!allowed&&/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host)&&request.headers.get('sec-fetch-site')==='same-origin')allowed=true;
  if(!allowed)return new Response('same-origin request required',{status:403});
  const root=path.resolve(process.cwd(),'..','ITEMS','REPORTS'),file=path.join(root,'PWEB_ARMOR_VISUAL_CERTIFICATION_V1.json');
  try{
    const report=JSON.parse(await readFile(file,'utf8')) as {rows?:Array<{itemCode?:unknown}>};
    if(!Array.isArray(report.rows))return Response.json({error:'armor certification rows are invalid'},{status:500});
    const itemCodes=[...new Set(report.rows.map(row=>row?.itemCode).filter((code):code is string=>typeof code==='string'&&supportedCode.test(code)))].sort();
    return Response.json({schema:'PWEB_ARMOR_REVIEW_QUEUE_CATALOG_V1',totalTemplates:itemCodes.length,itemCodes},{headers:{'cache-control':'no-store'}});
  }catch(error){return Response.json({error:error instanceof Error?error.message:String(error)},{status:503});}
}

export async function POST(request:Request){
  if(!sameOrigin(request))return new Response('same-origin request required',{status:403});
  let value:unknown;try{value=await request.json();}catch{return new Response('invalid JSON',{status:400});}
  if(!value||typeof value!=='object')return new Response('review object required',{status:400});
  const body=value as {itemCode?:unknown;jobCode?:unknown;status?:unknown;notes?:unknown;sequenceCompleted?:unknown};
  if(typeof body.itemCode!=='string'||!supportedCode.test(body.itemCode)||!Number.isInteger(body.jobCode)||Number(body.jobCode)<1||Number(body.jobCode)>11||typeof body.status!=='string'||!statuses.has(body.status)||typeof body.notes!=='string'||body.notes.length>1200||typeof body.sequenceCompleted!=='boolean')return new Response('invalid review fields',{status:400});
  if(body.status==='PASS'&&!body.sequenceCompleted)return new Response('complete the 10 visual phases before recording PASS',{status:409});
  const root=path.resolve(process.cwd(),'..','ITEMS','REPORTS'),file=path.join(root,'PWEB_ARMOR_VISUAL_CERTIFICATION_V1.json');
  let report:{schema:string;summary?:Record<string,unknown>;rows:Array<Record<string,unknown>>};
  try{report=JSON.parse(await readFile(file,'utf8'));}catch{return new Response('armor certification matrix is not initialized',{status:503});}
  const index=report.rows.findIndex(row=>row.itemCode===body.itemCode&&row.jobCode===Number(body.jobCode));
  if(index<0)return new Response('item/job pair is not in the supported armor crosswalk',{status:404});
  const previous=report.rows[index];report.rows[index]={...previous,status:body.status,notes:body.notes,sequenceCompleted:body.sequenceCompleted,updatedAt:new Date().toISOString(),reviewSource:'HUMAN_VISUAL_REVIEW'};
  report.summary={total:report.rows.length,...Object.fromEntries(['PASS','PARTIAL','FAIL','UNKNOWN'].map(status=>[status,report.rows.filter(row=>row.status===status).length])),humanReviewed:report.rows.filter(row=>row.reviewSource==='HUMAN_VISUAL_REVIEW').length,sequenceComplete:report.rows.filter(row=>row.sequenceCompleted===true).length};
  await writeFile(file,`${JSON.stringify(report,null,2)}\n`,'utf8');
  return Response.json({ok:true,itemCode:body.itemCode,jobCode:Number(body.jobCode),status:body.status});
}
