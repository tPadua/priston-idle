import {NextResponse} from 'next/server';
import {loadStageObjectGpuCatalog} from '../../../../lib/stage-session/stage-object-gpu-smoke-source';

export const runtime = 'nodejs';

export async function GET() {
  try {return NextResponse.json(await loadStageObjectGpuCatalog(), {headers: {'cache-control': 'no-store'}});}
  catch (error) {return NextResponse.json({error: error instanceof Error ? error.message : String(error)}, {status: 500});}
}
