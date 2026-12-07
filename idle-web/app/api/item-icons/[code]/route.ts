import {readFile} from 'node:fs/promises';
import path from 'node:path';
import itemCatalog from '../../../../game-data/items.json';
import publishedCatalog from '../../../../public/data/pweb-items-v1.json';

export const runtime = 'nodejs';

type ItemDefinition = {
  code: string;
  visual?: {iconFiles?: {status?: string; resolvedPath?: string}[]};
};

export async function GET(_: Request, context: {params: Promise<{code: string}>}) {
  const {code} = await context.params;
  if (!/^[A-Za-z0-9_-]+$/.test(code)) return new Response('Not found', {status: 404});
  const published=publishedCatalog.find(item=>item.code===code);
  if(published?.image&&!published.image.includes('..')){
    try{const icon=await readFile(path.join(process.cwd(),'public/pweb-assets',published.image));return new Response(new Uint8Array(icon),{headers:{'Content-Type':'image/png','Cache-Control':'public, max-age=3600'}});}catch{/* original source fallback below */}
  }
  const matches = (itemCatalog as (ItemDefinition&{name:string})[]).filter(item => item.code === code&&(!published||item.name.trim().toLowerCase()===published.name.trim().toLowerCase()));
  const definition=matches.length===1?matches[0]:null;
  if (!definition&&!published) return new Response('Not found', {status: 404});

  const repositoryRoot = path.resolve(process.cwd(), '..');
  const sourceIcon = definition?.visual?.iconFiles?.find(icon => icon.status === 'FOUND')?.resolvedPath;
  const sourcePath = sourceIcon ? path.resolve(/*turbopackIgnore: true*/ repositoryRoot, sourceIcon) : null;
  const allowedSourcePath = sourcePath?.toLowerCase().startsWith(`${repositoryRoot}${path.sep}`.toLowerCase()) ? sourcePath : null;
  const generatedRoot = path.resolve(process.cwd(), 'generated-assets', 'items');
  const generatedPath = path.resolve(generatedRoot, code, 'icon.bmp');
  let content: Buffer | null = null;

  if (allowedSourcePath) {
    try { content = await readFile(/*turbopackIgnore: true*/ allowedSourcePath); } catch { /* use the source-derived generated copy when available */ }
  }
  if (!content && generatedPath.startsWith(`${generatedRoot}${path.sep}`)) {
    try { content = await readFile(/*turbopackIgnore: true*/ generatedPath); } catch { /* the client uses a canonical 3D preview fallback */ }
  }
  if (!content) return new Response('Item icon unavailable', {status: 404});

  const image = new ArrayBuffer(content.byteLength);
  new Uint8Array(image).set(content);
  return new Response(image, {
    headers: {'Content-Type': 'image/bmp', 'Cache-Control': 'public, max-age=3600'}
  });
}
