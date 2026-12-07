import {readFile} from 'node:fs/promises';
import path from 'node:path';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const ARTIFACTS = {
  'stage-paired-contact-sheets': {path: 'MAPS/REPORTS/PWEB_STAGE_PAIRED_CONTACT_SHEETS_V1.html', type: 'text/html; charset=utf-8'},
  'armor-contact-sheet': {path: 'ITEMS/REPORTS/PWEB_ARMOR_CONTACT_SHEET_V1.html', type: 'text/html; charset=utf-8'},
  'monster-contact-sheet': {path: 'MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png', type: 'image/png'},
} as const;

function isLocalSameOriginRequest(request: Request): boolean {
  const host = (request.headers.get('x-forwarded-host') ?? request.headers.get('host') ?? '').toLowerCase();
  if (!/^(localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/.test(host)) return false;
  const origin = request.headers.get('origin');
  if (origin) {
    try { return new URL(origin).host.toLowerCase() === host; } catch { return false; }
  }
  return request.headers.get('sec-fetch-site') === 'same-origin';
}

export async function GET(request: Request, context: {params: Promise<{name: string}>}) {
  if (process.env.NODE_ENV !== 'development' || !isLocalSameOriginRequest(request)) return new Response('Not found', {status: 404});
  const {name} = await context.params;
  const artifact = ARTIFACTS[name as keyof typeof ARTIFACTS];
  if (!artifact) return new Response('Not found', {status: 404});
  try {
    const file = path.resolve(process.cwd(), '..', ...artifact.path.split('/'));
    const bytes = await readFile(file);
    return new Response(bytes, {headers: {
      'content-type': artifact.type,
      'cache-control': 'no-store',
      'x-content-type-options': 'nosniff',
      'cross-origin-resource-policy': 'same-origin',
      ...(artifact.type.startsWith('text/html') ? {'content-security-policy': "default-src 'none'; img-src 'self' data: blob:; style-src 'unsafe-inline'; script-src 'unsafe-inline'; frame-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'self'"} : {}),
    }});
  } catch { return new Response('Review artifact unavailable', {status: 503}); }
}
