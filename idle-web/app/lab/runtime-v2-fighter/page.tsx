import {readFile} from 'node:fs/promises';
import path from 'node:path';
import RuntimeV2FighterLab from '../../../components/RuntimeV2FighterLab';

export default async function RuntimeV2FighterPage() {
  const catalogPath = path.resolve(process.cwd(), '..', 'docs/runtime-v2/FIGHTER_SOURCE_CATALOG.json');
  const catalog = JSON.parse(await readFile(catalogPath, 'utf8')) as {inx: {records: unknown[]}};
  return <RuntimeV2FighterLab sourceRecords={catalog.inx.records} />;
}
