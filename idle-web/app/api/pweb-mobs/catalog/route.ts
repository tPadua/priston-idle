import {readFile} from 'node:fs/promises';
import path from 'node:path';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type CatalogPackage = {package: string; jsonExists: boolean; binExists: boolean};

export async function GET() {
  const projectRoot = path.resolve(process.cwd(), '..');
  try {
    const [catalogText, mappingText] = await Promise.all([
      readFile(path.join(projectRoot, 'MOBS', 'MANIFESTS', 'PWEB_MOBS_MASTER_CATALOG.json'), 'utf8'),
      readFile(path.join(projectRoot, 'MOBS', 'MANIFESTS', 'PWEB_MOBS_SLUG_PACKAGE_MAP.csv'), 'utf8'),
    ]);
    const catalog = JSON.parse(catalogText.replace(/^\uFEFF/, '')) as CatalogPackage[];
    const completePackages = new Set(catalog.filter(record => record.jsonExists && record.binExists).map(record => record.package));
    const pairs = mappingText.replace(/^\uFEFF/, '').split(/\r?\n/).slice(1).flatMap(line => {
      const match = /^"([a-z0-9_-]+)","([a-z0-9_-]+)"$/.exec(line);
      return match && completePackages.has(match[2]) ? [{slug: match[1], package: match[2]}] : [];
    });
    return Response.json(pairs, {headers: {'Cache-Control': 'no-store'}});
  } catch {
    return new Response('PWeb monster catalog unavailable', {status: 503, headers: {'Cache-Control': 'no-store'}});
  }
}
