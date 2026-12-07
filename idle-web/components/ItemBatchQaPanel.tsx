'use client';
import { useEffect, useState } from 'react';
export default function ItemBatchQaPanel() {
  const [batch, setBatch] = useState<any>(null); const [code, setCode] = useState('');
  useEffect(() => { fetch('/api/item-batch').then(response => response.ok ? response.json() : null).then(value => { setBatch(value); setCode(value?.items?.[0]?.canonicalCode ?? ''); }).catch(() => setBatch(null)); }, []);
  const item = batch?.items?.find((entry:any) => entry.canonicalCode === code);
  return <section className="panel" data-testid="item-batch-qa"><h2>Item Batch QA</h2>{!batch ? <p className="muted">Batch manifest unavailable.</p> : <><label>ITEM BATCH<select aria-label="ITEM BATCH" value={code} onChange={event => setCode(event.target.value)}>{batch.items.map((entry:any) => <option key={entry.canonicalCode} value={entry.canonicalCode}>{entry.canonicalCode} · {entry.name}</option>)}</select></label>{item&&<p className="muted">{item.canonicalCode} · {item.category} · {item.visualRoles.join(', ')} · model {item.source.physicalModel ?? 'none'} · textures {Object.values(item.generated).map((asset:any) => asset.textures?.length ?? 0).reduce((a:number,b:number)=>a+b,0)} · conversion {item.conversionStatus}</p>}</>}</section>;
}
