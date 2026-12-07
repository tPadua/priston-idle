import {connection} from 'next/server';
import Link from 'next/link';
import data from '../../../game-data/assets.json';

export default async function Page(){
  await connection();
  return <><h1>Assets Lab</h1><p>Metadata catalogue plus the first browser-ready real asset.</p><p className="panel"><Link href="/lab/model-viewer">Open the ArmBeetle real-asset model viewer</Link></p><table><thead><tr><th>Original path</th><th>Resolved path</th><th>Status</th><th>Classification</th><th>Extension</th><th>Size</th><th>Header hex</th><th>Probable type</th><th>References</th><th>Parser status</th></tr></thead><tbody>{data.map(a=><tr key={a.path}><td><code>{a.originalPath}</code></td><td><code>{a.resolvedPath??'—'}</code></td><td>{a.status}</td><td>{a.classification}</td><td>{a.extension}</td><td>{a.size??'UNRESOLVED'}</td><td><code>{a.header??'UNRESOLVED'}</code></td><td>{a.probableType}</td><td>{a.references.slice(0,3).join(', ')}{a.references.length>3?'…':''}</td></tr>)}</tbody></table></>;
}
