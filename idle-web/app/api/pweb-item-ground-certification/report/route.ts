import {mkdir,readFile,writeFile} from 'node:fs/promises';
import path from 'node:path';

export const runtime='nodejs';
export const dynamic='force-dynamic';
type Row=Record<string,unknown>&{slug?:unknown;gpuRenderStatus?:unknown};
function isSameOrigin(request:Request):boolean{const origin=request.headers.get('origin'),host=request.headers.get('x-forwarded-host')??request.headers.get('host');if(!origin||!host)return false;try{return new URL(origin).host.toLowerCase()===host.toLowerCase();}catch{return false;}}

export async function POST(request:Request){
  if(!isSameOrigin(request))return new Response('same-origin request required',{status:403});
  let body:{runId?:string;summary?:Record<string,unknown>;rows?:Row[]};try{body=await request.json();}catch{return new Response('invalid JSON',{status:400});}
  if(!body.runId||!Array.isArray(body.rows))return new Response('runId and ground model rows are required',{status:400});
  const root=path.resolve(process.cwd(),'..');
  const catalog=JSON.parse(await readFile(path.join(process.cwd(),'game-data/item-review-catalog.json'),'utf8')) as {packages:{slug:string}[]};
  const allowed=new Set(catalog.packages.map(row=>row.slug)),seen=new Set<string>();
  for(const row of body.rows){if(typeof row.slug!=='string'||!allowed.has(row.slug)||seen.has(row.slug))return new Response('Invalid review package',{status:400});seen.add(row.slug);}
  const dir=path.join(root,'docs','gameplay');await mkdir(dir,{recursive:true});
  const reportPath=path.join(dir,body.rows.length===catalog.packages.length?'item-visual-review-gpu.json':'item-visual-review-subset.json');
  const rows=body.rows;
  const summary={requested:catalog.packages.length,completed:rows.length,gpuPass:rows.filter(row=>row.gpuRenderStatus==='GPU_PASS').length,gpuZeroPixel:rows.filter(row=>row.gpuRenderStatus==='GPU_ZERO_PIXEL').length,gpuFail:rows.filter(row=>row.gpuRenderStatus==='GPU_FAIL').length,disposePass:rows.filter(row=>row.disposeStatus==='PASS').length,textureDecodePass:rows.filter(row=>Number(row.loadedTextures)===Number(row.textureCount)).length,materialSignatures:[...new Set(rows.flatMap(row=>Array.isArray((row as {materialBranches?:unknown}).materialBranches)?(row as {materialBranches:string[]}).materialBranches:[]))]};
  const report={schema:'PWEB_CURRENT_ITEM_VISUAL_REVIEW_V1',date:new Date().toISOString(),runId:body.runId,catalogCount:catalog.packages.length,summary,rows};
  await writeFile(reportPath,`${JSON.stringify(report,null,2)}\n`,'utf8');
  return Response.json({ok:true,path:reportPath,rows:rows.length,updatedRows:seen.size,summary});
}
