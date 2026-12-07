import {readFile, readdir} from 'node:fs/promises';
import path from 'node:path';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type CatalogPackage = {package: string; jsonExists: boolean; binExists: boolean};
type PackageManifest = {dependencies?: Array<{asset: string; path: string; status?: string}>};

function normalizedRef(value: string): string {
  return value.replace(/\\/g, '/').replace(/^\.\//, '').replace(/\/{2,}/g, '/').toLowerCase();
}

function safeId(value: string): boolean {return /^[a-z0-9_-]+$/.test(value);}
function safeAssetSegments(segments: string[]): boolean {
  return segments.length > 0 && segments.every(segment => segment.length > 0 && segment !== '.' && segment !== '..' && !/[\\/\0]/.test(segment));
}

async function jsonFrom<T>(file: string): Promise<T> {
  const text = new TextDecoder().decode(await readFile(/*turbopackIgnore: true*/ file));
  return JSON.parse(text.replace(/^\uFEFF/, '')) as T;
}

function contentType(fileName: string): string | null {
  switch (path.extname(fileName).toLowerCase()) {
    case '.json': return 'application/json; charset=utf-8';
    case '.bin': return 'application/octet-stream';
    case '.png': return 'image/png';
    default: return null;
  }
}

function notFound(): Response {return new Response('PWeb monster package asset unavailable', {status: 404, headers: {'Cache-Control': 'no-store'}});}

export async function GET(_: Request, context: {params: Promise<{slug: string; package: string; asset: string[]} >}) {
  const {slug, package: packageId, asset} = await context.params;
  if (!safeId(slug) || !safeId(packageId) || !safeAssetSegments(asset)) return notFound();

  const projectRoot = path.resolve(process.cwd(), '..');
  const corpusRoot = path.join(projectRoot, 'MOBS', 'RAW');
  const packageRoot = path.resolve(/*turbopackIgnore: true*/ corpusRoot, packageId);
  if (!packageRoot.startsWith(`${path.resolve(corpusRoot)}${path.sep}`)) return notFound();

  try {
    const [catalog, mappingText] = await Promise.all([
      jsonFrom<CatalogPackage[]>(path.join(projectRoot, 'MOBS', 'MANIFESTS', 'PWEB_MOBS_MASTER_CATALOG.json')),
      readFile(path.join(projectRoot, 'MOBS', 'MANIFESTS', 'PWEB_MOBS_SLUG_PACKAGE_MAP.csv'), 'utf8'),
    ]);
    const mappedPair = mappingText.replace(/^\uFEFF/, '').split(/\r?\n/).some(line => {
      const match = /^"([a-z0-9_-]+)","([a-z0-9_-]+)"$/.exec(line);
      return !!match && match[1] === slug && match[2] === packageId;
    });
    const record = catalog.find(entry => entry.package === packageId);
    if (!mappedPair || !record || !record.jsonExists || !record.binExists) return notFound();

    let file: string;
    let logicalName: string;
    if (asset.length === 1 && (asset[0] === 'model.json' || asset[0] === 'model.bin')) {
      logicalName = asset[0];
      file = path.join(packageRoot, `${packageId}.${logicalName}`);
    } else {
      const requestedRef = normalizedRef(asset.join('/'));
      const jsonPath = path.join(packageRoot, `${packageId}.model.json`);
      const model = await jsonFrom<{materials?: Array<{texture?: string}>}>(jsonPath);
      const references = new Set((model.materials ?? []).flatMap(material => typeof material.texture === 'string' ? [normalizedRef(material.texture)] : []));
      if (!references.has(requestedRef)) return notFound();
      let manifest: PackageManifest | undefined;
      try {
        manifest = await jsonFrom<PackageManifest>(path.join(packageRoot, 'manifest.json'));
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
      }
      const dependency = manifest?.dependencies?.find(item => normalizedRef(item.asset) === requestedRef && item.status === 'EXISTS');
      // Some reconciled RAW packages have no per-dependency manifest. For those,
      // resolve only the exact model.json reference's basename inside this package.
      if (manifest && !dependency) return notFound();
      let textureName: string;
      if (dependency) {
        textureName = path.win32.basename(dependency.path);
      } else {
        const referencedName = path.posix.basename(requestedRef).toLowerCase();
        const textureRoot = path.resolve(packageRoot, 'textures');
        const matches = (await readdir(textureRoot, {withFileTypes: true}))
          .filter(entry => entry.isFile() && entry.name.toLowerCase() === referencedName);
        if (matches.length !== 1) return notFound();
        textureName = matches[0].name;
      }
      if (!textureName || textureName === '.' || textureName === '..') return notFound();
      const textureRoot = path.resolve(packageRoot, 'textures');
        file = path.resolve(/*turbopackIgnore: true*/ textureRoot, textureName);
      if (!file.startsWith(`${textureRoot}${path.sep}`)) return notFound();
      logicalName = textureName;
    }

    const type = contentType(logicalName);
    if (!type) return notFound();
    const payload = await readFile(/*turbopackIgnore: true*/ file);
    return new Response(payload, {headers: {'Content-Type': type, 'Content-Length': String(payload.byteLength), 'Cache-Control': 'no-store'}});
  } catch {
    return notFound();
  }
}
