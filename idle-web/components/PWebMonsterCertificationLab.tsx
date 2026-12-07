'use client';

import {useRef, useState} from 'react';
import {runPWebMonsterVisualCertification, type MonsterCertificationReport} from '../lib/playable-v01/monster-visual-certification';

export default function PWebMonsterCertificationLab() {
  const host = useRef<HTMLDivElement>(null);
  const running = useRef(false);
  const [isRunning, setIsRunning] = useState(false);
  const [status, setStatus] = useState('READY');
  const [progress, setProgress] = useState(0);
  const [report, setReport] = useState<MonsterCertificationReport | null>(null);
  const [writeError, setWriteError] = useState('');

  const run = async () => {
    if (running.current || !host.current) return;
    running.current = true;
    setIsRunning(true);
    setProgress(0);
    setReport(null);
    setWriteError('');
    const runId = globalThis.crypto?.randomUUID?.() ?? `monster-cert-${Date.now()}-${Math.random().toString(16).slice(2)}`;
    try {
      const result = await runPWebMonsterVisualCertification({
        host: host.current,
        runId,
        onProgress(message, completed, total) {
          setStatus(message);
          setProgress(completed / Math.max(total, 1));
        },
        async onCheckpoint(snapshot) {
          setReport(snapshot);
          const response = await fetch('/api/pweb-mobs/certification-v4-report', {
            method: 'POST', headers: {'content-type': 'application/json'}, body: JSON.stringify(snapshot),
          });
          if (!response.ok) throw new Error(`Report checkpoint rejected (${response.status}): ${await response.text()}`);
          const saved = await response.json() as {rows: number; runStatus: string};
          setStatus(`${snapshot.runStatus} · saved ${saved.rows}/${snapshot.totals.expectedRelations} rows`);
        },
      });
      setReport(result);
      setProgress(1);
      setStatus(result.runStatus === 'COMPLETE' ? 'CERTIFICATION COMPLETE' : `CERTIFICATION INCOMPLETE · ${result.rows.length}/${result.totals.expectedRelations}`);
      if (result.fatalError) setWriteError(result.fatalError);
    } catch (error) {
      setStatus('CERTIFICATION STOPPED');
      setWriteError(error instanceof Error ? error.message : String(error));
    } finally {
      running.current = false;
      setIsRunning(false);
    }
  };

  const failures = report?.rows.filter(row => row.gpu_status === 'FAIL' || row.dispose_status === 'FAIL' || row.error) ?? [];
  return <main style={{minHeight: '100vh', padding: 24, color: '#e8f1ef', background: '#101719', fontFamily: 'system-ui, sans-serif'}}>
    <header style={{maxWidth: 1100, margin: '0 auto'}}>
      <div style={{color: '#72d6ba', fontSize: 12, letterSpacing: 2}}>PWEB MONSTER · VISUAL CERTIFICATION</div>
        <h1 style={{margin: '8px 0'}}>Active catalog GPU certification</h1>
      <p style={{maxWidth: 900, color: '#a7b6b5', lineHeight: 1.6}}>
        One run covers every exact slug/package relation in the active runtime catalog, the seven historical visibility cases first, resolvable visual states, hover/target, damage/death, and 100,000 calls through the V02 facade. Unknown PWeb behavior stays unknown. The run does not change model scale.
      </p>
      <button type="button" onClick={() => void run()} disabled={isRunning} style={{padding: '14px 20px', borderRadius: 8, border: 0, background: isRunning ? '#526260' : '#72d6ba', color: '#07120f', fontWeight: 800, cursor: isRunning ? 'wait' : 'pointer'}}>
        {isRunning ? 'RUNNING FULL CATALOG GPU CERTIFICATION…' : 'RUN FULL CATALOG GPU CERTIFICATION'}
      </button>
      <div role="status" aria-live="polite" style={{marginTop: 16, fontWeight: 700}}>{status}{report ? ` · ${report.rows.length}/${report.totals.expectedRelations} · GPU ${report.totals.gpuPass ?? 0} pass / ${report.totals.gpuFail ?? 0} fail / ${report.totals.gpuBlocked ?? 0} blocked` : ''}</div>
      <progress max={1} value={progress} style={{display: 'block', width: '100%', height: 12, margin: '8px 0 16px'}} />
      {writeError && <pre role="alert" style={{whiteSpace: 'pre-wrap', color: '#ff9a89'}}>{writeError}</pre>}
      <div ref={host} aria-label="Monster certification WebGL output" style={{width: '100%', maxWidth: 720, height: 360, background: '#141c20', border: '1px solid #344447', margin: '16px 0'}} />
      <p style={{fontSize: 13, color: '#a7b6b5'}}>Checkpointed locally to <code>MOBS/REPORTS/PWEB_MONSTER_GPU_CERTIFICATION_V4.json</code> and <code>MOBS/REPORTS/PWEB_MONSTER_GPU_CERTIFICATION_V4.csv</code>.</p>
    </header>
    {report && <section style={{maxWidth: 1500, margin: '24px auto'}}>
      <h2>Current run · {report.runStatus}</h2>
      <div style={{display: 'flex', flexWrap: 'wrap', gap: 8}}>
        {Object.entries(report.totals).map(([key, value]) => <span key={key} style={{padding: '7px 10px', background: '#1c282a', borderRadius: 6}}>{key}: {String(value)}</span>)}
      </div>
      {!!report.presentation.facadeStress && <pre style={{overflow: 'auto', padding: 12, background: '#1c282a'}}>{JSON.stringify(report.presentation, null, 2) ?? ''}</pre>}
      {failures.length > 0 && <><h2>Failures and diagnostics</h2><pre style={{maxHeight: 440, overflow: 'auto', padding: 12, background: '#1c282a'}}>{JSON.stringify(failures, null, 2)}</pre></>}
      <div style={{overflow: 'auto', maxHeight: 600, border: '1px solid #344447', marginTop: 16}}>
        <table style={{borderCollapse: 'collapse', minWidth: 1250, width: '100%', fontSize: 12}}>
          <thead><tr>{['#', 'slug/package', 'bones', 'vertices', 'stride', 'clips', 'geometry', 'materials', 'textures', 'pose', 'GPU', 'pixels', 'retry', 'hover', 'target', 'damage', 'death', 'dispose', 'error'].map(value => <th key={value} style={{position: 'sticky', top: 0, padding: 8, background: '#1c282a', textAlign: 'left'}}>{value}</th>)}</tr></thead>
          <tbody>{report.rows.map(row => <tr key={`${row.slug}/${row.package}`}>
            <td style={{padding: 8}}>{row.index}</td><td style={{padding: 8}}>{row.slug}/{row.package}</td><td style={{padding: 8}}>{row.bones}</td><td style={{padding: 8}}>{row.vertices}</td><td style={{padding: 8}}>{row.vertex_stride}</td><td style={{padding: 8}}>{row.clips}</td>
            <td style={{padding: 8}}>{row.geometry_status}</td><td style={{padding: 8}}>{row.material_status}</td><td style={{padding: 8}}>{row.texture_status}</td><td style={{padding: 8}}>{row.pose_status}</td><td style={{padding: 8}}>{row.gpu_status}</td><td style={{padding: 8}}>{row.visible_pixels}</td><td style={{padding: 8}}>{row.retry_count}</td>
            <td style={{padding: 8}}>{row.hover_status}</td><td style={{padding: 8}}>{row.target_status}</td><td style={{padding: 8}}>{row.damage_status}</td><td style={{padding: 8}}>{row.death_status}</td><td style={{padding: 8}}>{row.dispose_status}</td><td style={{padding: 8, maxWidth: 360, overflowWrap: 'anywhere'}}>{row.error}</td>
          </tr>)}</tbody>
        </table>
      </div>
    </section>}
  </main>;
}
