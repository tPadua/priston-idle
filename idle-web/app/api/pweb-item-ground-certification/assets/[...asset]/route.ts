import {readFile} from 'node:fs/promises';
import path from 'node:path';

export const runtime='nodejs';

function safeSlug(value:string):boolean{return /^[a-z0-9_-]+$/i.test(value);}
function safeTexture(value:string):boolean{return /^image\/sinimage\/items\/dropitem\/[a-z0-9_. -]+\.png$/i.test(value)&&!value.split('/').some(part=>part==='.'||part==='..');}

export async function GET(_request:Request,context:{params:Promise<{asset:string[]}>}){
  const {asset}=await context.params;
  try{
    const catalog=JSON.parse(await readFile(path.join(process.cwd(),'game-data/item-review-catalog.json'),'utf8')) as {packages:{slug:string}[];textureRefs:string[]};
    const audit={models:catalog.packages,textures:catalog.textureRefs.map(assetPath=>({assetPath}))};
    const [kind,...tail]=asset;
    let remotePath:string,contentType:string;
    if(kind==='models'&&tail.length===2&&tail[0]==='drop'){
      const filename=tail[1];const match=/^([a-z0-9_-]+)\.model\.(json|bin)$/i.exec(filename);
      if(!match||!safeSlug(match[1])||!audit.models.some(row=>row.slug===match[1]))return new Response('Not found',{status:404});
      remotePath=`models/drop/${match[1]}.model.${match[2]}`;contentType=match[2]==='json'?'application/json':'application/octet-stream';
    }else if(kind==='textures'){
      const texture=tail.join('/');if(!safeTexture(texture)||!audit.textures.some(row=>row.assetPath===texture))return new Response('Not found',{status:404});
      remotePath=texture;contentType='image/png';
    }else return new Response('Not found',{status:404});
    const body=await readFile(path.join(process.cwd(),'public/pweb-assets',remotePath));
    return new Response(body,{headers:{'content-type':contentType,'content-length':String(body.byteLength),'cache-control':'public,max-age=300'}});
  }catch(error){return Response.json({error:error instanceof Error?error.message:String(error)},{status:502});}
}
