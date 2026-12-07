import {readFile, writeFile} from 'node:fs/promises';
import path from 'node:path';

export const runtime = 'nodejs';

const reportRoot = path.resolve(process.cwd(), '..', 'MAPS', 'REPORTS');
const qualityPath = path.join(reportRoot, 'PWEB_STAGE_QUALITY_MATRIX_V2.json');
const certificationPath = path.join(reportRoot, 'PWEB_STAGE_VISUAL_CERTIFICATION_V4.json');
const REVIEW_STATUSES = new Set(['PASS', 'PARTIAL', 'FAIL', 'UNKNOWN']);

type QualityStage = {
  id: number;
  stage: string;
  displayName?: string;
  mesh: {status: string; triangles?: number; vertices?: number};
  textures: {status: string; uniqueReferences?: number; completeReferences?: number; failedReferences?: number; missingLiteralRefs?: string[]};
  collision: {status: string; groundStatus: string};
  objects: {status: string; references: number; knownPackagesWithPublicPose: number; missingPackages: string[]; placementStatus: string};
  visual: {currentStatus: string; historicalEvidence?: string};
};

async function readQuality(): Promise<{stages: QualityStage[]}> {
  return JSON.parse(await readFile(qualityPath, 'utf8')) as {stages: QualityStage[]};
}

function safeStage(stage: QualityStage): boolean {
  return stage.mesh.status === 'MESH_RUNTIME_PASS'
    && stage.textures.status === 'TEXTURES_COMPLETE'
    && stage.collision.status === 'COLLISION_PASS'
    && stage.collision.groundStatus === 'GROUND_PASS';
}

function catalog(quality: {stages: QualityStage[]}) {
  return quality.stages.map(stage => ({
    id: stage.id,
    stage: stage.stage,
    displayName: stage.displayName ?? null,
    safe: safeStage(stage),
    meshStatus: stage.mesh.status,
    textureStatus: stage.textures.status,
    textureRefs: stage.textures.uniqueReferences ?? null,
    missingTextureRefs: stage.textures.missingLiteralRefs ?? [],
    collisionStatus: stage.collision.status,
    groundStatus: stage.collision.groundStatus,
    objectStatus: stage.objects.status,
    objectCount: stage.objects.references,
    knownObjectPackages: stage.objects.knownPackagesWithPublicPose,
    missingObjectPackages: stage.objects.missingPackages,
    placementStatus: stage.objects.placementStatus,
    visualStatus: stage.visual.currentStatus,
  }));
}

export async function GET() {
  try {
    const quality = await readQuality();
    let report: unknown = null;
    try {report = JSON.parse(await readFile(certificationPath, 'utf8'));}
    catch (error) {
      if (!(error && typeof error === 'object' && 'code' in error && error.code === 'ENOENT')) throw error;
    }
    const stages = catalog(quality);
    return Response.json({schema: 'PWEB_STAGE_VISUAL_CERTIFICATION_V4', stages, safeStageCount: stages.filter(stage => stage.safe).length, dun6: stages.find(stage => stage.stage === 'dun-6') ?? null, report});
  } catch (error) {
    return Response.json({error: error instanceof Error ? error.message : String(error)}, {status: 500});
  }
}

export async function POST(request: Request) {
  if (process.env.NODE_ENV !== 'development') return new Response('Certification report writes are enabled only in development.', {status: 404});
  const contentLength = Number(request.headers.get('content-length') ?? 0);
  if (contentLength > 6_000_000) return new Response('Certification report exceeds the 6 MB limit.', {status: 413});
  try {
    const payload = await request.json() as {schema?: unknown; generatedAt?: unknown; run?: unknown; rows?: unknown};
    const quality = await readQuality();
    if (payload.schema !== 'PWEB_STAGE_VISUAL_CERTIFICATION_V4' || !Array.isArray(payload.rows) || payload.rows.length !== quality.stages.length) {
      return new Response('Expected the V4 report schema with exactly 45 stage rows.', {status: 400});
    }
    const expected = new Map(quality.stages.map(stage => [stage.id, stage]));
    const seen = new Set<number>();
    for (const item of payload.rows) {
      if (!item || typeof item !== 'object') return new Response('Invalid stage row.', {status: 400});
      const row = item as {id?: unknown; stage?: unknown; strictReview?: {status?: unknown}; enhancedReview?: {status?: unknown}; thumbnail?: unknown};
      const stage = expected.get(Number(row.id));
      if (!stage || row.stage !== stage.stage || seen.has(stage.id)) return new Response('Stage IDs/slugs must match the captured 45-stage catalog exactly once.', {status: 400});
      seen.add(stage.id);
      for (const [kind, review] of [['strict', row.strictReview], ['enhanced', row.enhancedReview]] as const) {
        if (!review || !REVIEW_STATUSES.has(String(review.status))) return new Response(`Invalid ${kind} review status for ${stage.stage}.`, {status: 400});
        if (stage.stage === 'dun-6' && review.status === 'PASS') return new Response(`Dun-6 cannot receive ${kind} PASS while its literal texture reference is partial.`, {status: 400});
      }
      if (row.thumbnail !== null && row.thumbnail !== undefined && (typeof row.thumbnail !== 'string' || !row.thumbnail.startsWith('data:image/webp;base64,') || row.thumbnail.length > 250_000)) {
        return new Response(`Invalid thumbnail for ${stage.stage}.`, {status: 400});
      }
    }
    const body = JSON.stringify(payload, null, 2);
    if (Buffer.byteLength(body, 'utf8') > 6_000_000) return new Response('Certification report exceeds the 6 MB limit.', {status: 413});
    await writeFile(certificationPath, `${body}\n`, 'utf8');
    return Response.json({saved: true, path: 'MAPS/REPORTS/PWEB_STAGE_VISUAL_CERTIFICATION_V4.json', rows: payload.rows.length});
  } catch (error) {
    return Response.json({error: error instanceof Error ? error.message : String(error)}, {status: 400});
  }
}
