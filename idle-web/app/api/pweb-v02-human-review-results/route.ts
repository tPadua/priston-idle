import {readFile, writeFile} from 'node:fs/promises';
import path from 'node:path';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const STATUSES = new Set(['PASS', 'PARTIAL', 'FAIL', 'UNKNOWN']);
const PREFERENCES = new Set(['NEUTRAL', 'VIVID', 'CRISP', 'CUSTOM', 'NO_PREFERENCE']);
const CATEGORIES = new Set(['STAGE', 'CHARACTER', 'ARMOR', 'MONSTER', 'GOLDEN_EQUIPMENT', 'FACING', 'HUD', 'CAMERA', 'FINAL_JOURNEY']);
const ISSUE_CATEGORIES = new Set(['ORIENTATION', 'SCALE', 'POSITION', 'TEXTURE', 'COLOR', 'ANIMATION', 'MATERIAL', 'EQUIPMENT', 'HUD', 'CAMERA', 'OTHER']);
const RESULTS_PATH = path.resolve(process.cwd(), '..', 'docs/runtime-v2/PWEB_V02_HUMAN_REVIEW_RESULTS_V1.json');

type ReviewResult = Readonly<{
  category: string;
  id: string;
  strictStatus: string | null;
  enhancedPreference: string | null;
  notes: string;
  issueCategory: string | null;
  timestamp: string;
}>;

function sameOrigin(request: Request): boolean {
  const origin = request.headers.get('origin'), host = request.headers.get('x-forwarded-host') ?? request.headers.get('host');
  if (!origin || !host || !/^(localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/i.test(host)) return false;
  try { return new URL(origin).host.toLowerCase() === host.toLowerCase(); } catch { return false; }
}

function validResult(value: unknown): value is ReviewResult {
  if (!value || typeof value !== 'object') return false;
  const row = value as Record<string, unknown>;
  const strictStatus = row.strictStatus === null || (typeof row.strictStatus === 'string' && STATUSES.has(row.strictStatus));
  const enhancedPreference = row.enhancedPreference === null || (typeof row.enhancedPreference === 'string' && PREFERENCES.has(row.enhancedPreference));
  const issueCategory = row.issueCategory === null || (typeof row.issueCategory === 'string' && ISSUE_CATEGORIES.has(row.issueCategory));
  return typeof row.category === 'string' && CATEGORIES.has(row.category) && typeof row.id === 'string' && row.id.length > 0 &&
    strictStatus && enhancedPreference && (row.strictStatus !== null || row.enhancedPreference !== null) &&
    typeof row.notes === 'string' && row.notes.length <= 1200 && issueCategory &&
    ((row.strictStatus !== 'PARTIAL' && row.strictStatus !== 'FAIL') || row.issueCategory !== null) &&
    typeof row.timestamp === 'string' && Number.isFinite(Date.parse(row.timestamp));
}

export async function POST(request: Request) {
  if (process.env.NODE_ENV !== 'development' || !sameOrigin(request)) return new Response('Not found', {status: 404});
  let body: unknown;
  try { body = await request.json(); } catch { return new Response('invalid JSON', {status: 400}); }
  if (!body || typeof body !== 'object' || !Array.isArray((body as {results?: unknown}).results)) return new Response('results array required', {status: 400});
  const incoming = (body as {results: unknown[]}).results;
  if (incoming.length > 577 || incoming.some(row => !validResult(row)) || new Set(incoming.map(row => (row as ReviewResult).id)).size !== incoming.length) {
    return new Response('invalid or duplicate review result rows', {status: 400});
  }

  let existing: {schema?: string; results?: ReviewResult[]} = {};
  try { existing = JSON.parse(await readFile(RESULTS_PATH, 'utf8')) as typeof existing; } catch { /* First explicit export creates the file. */ }
  if (existing.schema && existing.schema !== 'PWEB_V02_HUMAN_REVIEW_RESULTS_V1') return new Response('existing review export has an unknown schema', {status: 409});
  const merged = new Map((Array.isArray(existing.results) ? existing.results : []).filter(validResult).map(row => [row.id, row]));
  for (const row of incoming as ReviewResult[]) {
    const previous = merged.get(row.id);
    if (!previous || Date.parse(row.timestamp) >= Date.parse(previous.timestamp)) merged.set(row.id, row);
  }
  const results = [...merged.values()].sort((a, b) => a.category.localeCompare(b.category) || a.id.localeCompare(b.id));
  const output = {schema: 'PWEB_V02_HUMAN_REVIEW_RESULTS_V1', updatedAtUtc: new Date().toISOString(), results};
  await writeFile(RESULTS_PATH, `${JSON.stringify(output, null, 2)}\n`, 'utf8');
  return Response.json({ok: true, path: 'docs/runtime-v2/PWEB_V02_HUMAN_REVIEW_RESULTS_V1.json', exported: incoming.length, preservedOrMerged: results.length});
}
