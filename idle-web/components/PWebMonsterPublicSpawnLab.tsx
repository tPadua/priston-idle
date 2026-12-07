'use client';

import {useMemo, useState, type CSSProperties} from 'react';

export type PublicMonsterGuideRow = {name?: string; level?: number; pct?: number};
export type PublicMonsterZoneRow = {x?: number; z?: number; r?: number; n?: string};
export type PublicMonsterBossRow = {
  name?: string; level?: number; stage?: string; field?: string; schedule?: string; reopen?: string; state?: string;
  spawnIn?: number | string; leavesIn?: number | string; at?: {x?: number; z?: number}; spawn?: {x?: number; z?: number};
  hours?: readonly number[] | string; minute?: number;
};
export type PublicMonsterGuideStage = {nightOnly?: boolean; monsters?: readonly PublicMonsterGuideRow[]; zones?: readonly PublicMonsterZoneRow[]};
export type PublicMonsterGuideCapture = {
  server: string; label: string; url: string; http: number; capturedAt: string; byteLength: number; sha256: string;
  stages: Readonly<Record<string, PublicMonsterGuideStage>>; bosses: readonly PublicMonsterBossRow[];
};
export type PublicMonsterGuideSnapshot = {
  schema: string; capturedAt: string;
  stageComparison: {
    catalogEntries: number; returnedStageKeys: number;
    catalogStagesWithoutMapSpawnKey: readonly {id: number; slug: string}[];
    mapSpawnKeysOutsideCatalog: readonly string[];
    returnedStagesWithoutSpeciesOrZoneRows: readonly string[];
  };
  summary: readonly {server: string; label: string; http: number; stageKeys: number; speciesRows: number; uniqueSpeciesNames: number; zones: number; bosses: number; sha256: string}[];
  captures: readonly PublicMonsterGuideCapture[];
};

const styles: Record<string, CSSProperties> = {
  page: {maxWidth: 1180, margin: '0 auto', padding: 28, color: '#e8edf0'},
  panel: {background: '#1d2933', border: '1px solid #34414c', borderRadius: 8, padding: 18, margin: '16px 0'},
  tag: {display: 'inline-block', padding: '5px 9px', borderRadius: 4, background: '#473616', color: '#ffd782', fontWeight: 800, letterSpacing: '.04em'},
  muted: {color: '#a8b6bf'},
  controls: {display: 'flex', gap: 16, flexWrap: 'wrap', alignItems: 'end'},
  tableWrap: {overflowX: 'auto'},
  table: {width: '100%', borderCollapse: 'collapse'},
  cell: {textAlign: 'left', borderBottom: '1px solid #34414c', padding: 9, verticalAlign: 'top'},
};

function display(value: unknown): string {return value === undefined || value === null || value === '' ? '—' : String(value);}

export default function PWebMonsterPublicSpawnLab({snapshot}: {snapshot: PublicMonsterGuideSnapshot}) {
  const [server, setServer] = useState(snapshot.captures[0]?.server ?? 'br');
  const capture = snapshot.captures.find(row => row.server === server) ?? snapshot.captures[0];
  const stageOptions = useMemo(() => Object.entries(capture?.stages ?? {}).filter(([, row]) => (row.monsters?.length ?? 0) + (row.zones?.length ?? 0) > 0).map(([slug]) => slug), [capture]);
  const [stage, setStage] = useState(stageOptions[0] ?? '');
  const stageRecord = capture?.stages[stage];
  const stages = stageRecord?.monsters ?? [];
  const zones = stageRecord?.zones ?? [];

  return <main style={styles.page}>
    <header style={{display: 'flex', justifyContent: 'space-between', gap: 16, alignItems: 'center', flexWrap: 'wrap'}}>
      <div><p style={{...styles.muted, marginBottom: 4}}>DEV-ONLY · PWEB MONSTER PUBLIC GUIDE SNAPSHOT</p><h1 style={{marginTop: 0}}>Public spawn guide inspector</h1></div>
      <a href="/lab/pweb-monsters" style={{color: '#90cbea'}}>Back to Monster asset lab</a>
    </header>

    <section style={styles.panel}>
      <span style={styles.tag}>PUBLIC_GUIDE_DATA · NOT_LIVE_RUNTIME</span>
      <p>Snapshot captured {new Date(snapshot.capturedAt).toLocaleString()} from unauthenticated public GETs. Species rows and zone rows are displayed independently; the source does not associate a zone with a species. This page never creates or moves Monster entities.</p>
      <div style={styles.controls}>
        <label>Server<br/><select value={server} onChange={event => {setServer(event.target.value); const next = snapshot.captures.find(row => row.server === event.target.value); setStage(Object.entries(next?.stages ?? {}).find(([, entry]) => (entry.monsters?.length ?? 0) + (entry.zones?.length ?? 0) > 0)?.[0] ?? '');}}>{snapshot.captures.map(row => <option key={row.server} value={row.server}>{row.label} ({row.server})</option>)}</select></label>
        <label>Stage with public rows<br/><select value={stage} onChange={event => setStage(event.target.value)}>{stageOptions.map(slug => <option key={slug} value={slug}>{slug}</option>)}</select></label>
        <span style={styles.muted}>{capture?.url} · HTTP {capture?.http} · SHA-256 {capture?.sha256}</span>
      </div>
    </section>

    <section style={styles.panel}>
      <h2>Public stage guide · {stage || 'no stage selected'}</h2>
      <p>Source flags: <strong>PUBLIC_GUIDE_DATA</strong> · <strong>NOT_LIVE_RUNTIME</strong> · nightOnly: {display(stageRecord?.nightOnly)}</p>
      <div style={styles.tableWrap}><table style={styles.table}><thead><tr>{['Name','Guide level','Percent'].map(label => <th key={label} style={styles.cell}>{label}</th>)}</tr></thead><tbody>
        {stages.map((row, index) => <tr key={`${row.name}-${index}`}><td style={styles.cell}>{display(row.name)}</td><td style={styles.cell}>{display(row.level)}</td><td style={styles.cell}>{display(row.pct)}</td></tr>)}
        {!stages.length && <tr><td style={styles.cell} colSpan={3}>No species guide rows for this stage in the selected server snapshot.</td></tr>}
      </tbody></table></div>
      <h3>Zones · {zones.length}</h3>
      <p style={styles.muted}>Coordinates below are the source values as delivered (`x`, `z`, `r`, `n`). No positions are synthesized.</p>
      <div style={styles.tableWrap}><table style={styles.table}><thead><tr>{['x','z','r','n'].map(label => <th key={label} style={styles.cell}>{label}</th>)}</tr></thead><tbody>
        {zones.map((row, index) => <tr key={`zone-${index}`}><td style={styles.cell}>{display(row.x)}</td><td style={styles.cell}>{display(row.z)}</td><td style={styles.cell}>{display(row.r)}</td><td style={styles.cell}>{display(row.n)}</td></tr>)}
        {!zones.length && <tr><td style={styles.cell} colSpan={4}>No zone guide rows for this stage in the selected server snapshot.</td></tr>}
      </tbody></table></div>
    </section>

    <section style={styles.panel}>
      <span style={styles.tag}>PUBLIC_GUIDE_STATUS · NOT_LIVE_ENTITY</span>
      <h2>Boss guide/status records · {capture?.bosses.length ?? 0}</h2>
      <p>These rows carry no live Monster runtime ID or model path. Coordinates remain guide values and are never auto-spawned.</p>
      <div style={styles.tableWrap}><table style={styles.table}><thead><tr>{['Name','Level','Stage / field','Status','Schedule','At x/z','Spawn x/z','Spawn in','Leaves in'].map(label => <th key={label} style={styles.cell}>{label}</th>)}</tr></thead><tbody>
        {capture?.bosses.map((boss, index) => <tr key={`${boss.name}-${index}`}><td style={styles.cell}>{display(boss.name)}</td><td style={styles.cell}>{display(boss.level)}</td><td style={styles.cell}>{display(boss.stage)} / {display(boss.field)}</td><td style={styles.cell}>{display(boss.state)}</td><td style={styles.cell}>{display(boss.schedule)}</td><td style={styles.cell}>{display(boss.at?.x)} / {display(boss.at?.z)}</td><td style={styles.cell}>{display(boss.spawn?.x)} / {display(boss.spawn?.z)}</td><td style={styles.cell}>{display(boss.spawnIn)}</td><td style={styles.cell}>{display(boss.leavesIn)}</td></tr>)}
      </tbody></table></div>
    </section>

    <section style={styles.panel}>
      <h2>Stage key coverage comparison</h2>
      <p>Local PWeb stage catalogue: {snapshot.stageComparison.catalogEntries}; public map-spawns keys: {snapshot.stageComparison.returnedStageKeys}.</p>
      <p>Catalogue stages without a public map-spawns key: {snapshot.stageComparison.catalogStagesWithoutMapSpawnKey.map(row => `${row.id}:${row.slug}`).join(', ') || 'none'}.</p>
      <p>Public keys outside the catalogue: {snapshot.stageComparison.mapSpawnKeysOutsideCatalog.join(', ') || 'none'}.</p>
      <p>Returned stages with neither species nor zone rows: {snapshot.stageComparison.returnedStagesWithoutSpeciesOrZoneRows.join(', ') || 'none'}.</p>
      <p style={styles.muted}>The capture establishes presence or absence only; it does not infer why a catalogue stage has no returned key.</p>
    </section>
  </main>;
}
