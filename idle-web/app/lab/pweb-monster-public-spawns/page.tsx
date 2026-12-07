import {readFile} from 'node:fs/promises';
import path from 'node:path';
import {notFound} from 'next/navigation';
import PWebMonsterPublicSpawnLab, {type PublicMonsterGuideSnapshot} from '../../../components/PWebMonsterPublicSpawnLab';

export const dynamic = 'force-dynamic';

export default async function PWebMonsterPublicSpawnLabPage() {
  if (process.env.NODE_ENV !== 'development') notFound();
  const file = path.resolve(process.cwd(), '../MOBS/REPORTS/PWEB_MONSTER_PUBLIC_SPAWN_CATALOG_V1.json');
  const snapshot = JSON.parse(await readFile(file, 'utf8')) as PublicMonsterGuideSnapshot;
  return <PWebMonsterPublicSpawnLab snapshot={snapshot}/>;
}
