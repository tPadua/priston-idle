import {NextResponse} from 'next/server';
import {getPWebWorldClockSnapshot} from '../../../lib/gameplay/pweb-world-clock-server';

export const dynamic = 'force-dynamic';

export async function GET() {
  return NextResponse.json(getPWebWorldClockSnapshot(), {headers: {'Cache-Control': 'no-store'}});
}
