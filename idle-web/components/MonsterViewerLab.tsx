'use client';

import { useMemo, useState } from 'react';
import ModelViewer from './ModelViewer';

type CatalogEntry = any;
type Filter = 'ALL'|'VALID'|'PRODUCTION_READY'|'SOURCE_TEXTURE_ISSUE'|'ANIMATED'|'ANIMATED_NO_INX'|'BIND_POSE'|'STATIC';

const labelFor = (entry:CatalogEntry) => `${entry.displayName} — ${entry.candidateId} — ${entry.productionStatus}`;
const statusClass = (entry:CatalogEntry) => entry.valid ? 'READY' : (entry.sourceIssueClassification ?? entry.productionStatus);
const motionGroup = (name:string) => name === 'Attack' ? 'ATTACK' : name === 'Damage' ? 'DAMAGE/HIT' : ['Stand','Walk','Run'].includes(name) ? 'LOCOMOTION' : 'OTHER';

function asViewerAsset(entry:CatalogEntry) {
  const model = entry.model;
  if (!model?.bindReference || !model?.generatedModel) return null;
  const occurrences = new Map<string, number>();
  const motionTotals = new Map<string, number>();
  for (const motion of entry.motions ?? []) motionTotals.set(motion.name, (motionTotals.get(motion.name) ?? 0) + 1);
  const motions = (entry.motions ?? []).map((motion:any) => {
    const occurrence = (occurrences.get(motion.name) ?? 0) + 1;
    occurrences.set(motion.name, occurrence);
    const selectionName = (motionTotals.get(motion.name) ?? 0) > 1 ? `${motion.name} ${occurrence}` : motion.name;
    return {
    ...motion,
    selectionId: `${motion.id}:${occurrence}`,
    selectionName,
    start: motion.start ?? motion.frameStart ?? 0,
    end: motion.end ?? motion.frameEnd ?? 0,
    absoluteStart: motion.absoluteStart ?? (motion.start ?? motion.frameStart ?? 0) * (motion.ticksPerFrame ?? 1),
    absoluteEnd: motion.absoluteEnd ?? (motion.end ?? motion.frameEnd ?? 0) * (motion.ticksPerFrame ?? 1),
    frameUnit: motion.frameUnit ?? motion.ticksPerFrame ?? 1,
    repeat: motion.loop ?? false,
    duration: (motion.end ?? motion.frameEnd ?? 0) - (motion.start ?? motion.frameStart ?? 0) + 1,
    type: motion.type ?? (motion.loop ? 'looping' : 'one-shot'),
    };
  });
  return {
    candidateId: entry.candidateId,
    rawTexture: model.generatedTextures?.[0] ?? undefined,
    glbHash: model.glb?.outputSHA256 ?? model.sourceHash ?? '',
    transformMode: model.transformMode ?? 'SOURCE_PIPELINE',
    physiqueRefs: model.physiqueRefs ?? 0,
    vertexAssignments: model.vertexAssignments ?? 0,
    vertices: entry.geometry.vertices ?? 0,
    triangles: entry.geometry.triangles ?? 0,
    bind: model.bindReference,
    stand: model.standVariants ?? {},
    runtimeData: model.runtimeData,
    motionCatalog: motions,
    motionValidation: model.motionValidation ?? [],
  };
}

export default function MonsterViewerLab({ catalog }:{ catalog:{entries:CatalogEntry[];totalCandidates:number;uniqueCandidateIds:number} }) {
  const entries = useMemo(() => [...catalog.entries].sort((a,b)=>a.displayName.localeCompare(b.displayName)||a.candidateId.localeCompare(b.candidateId)), [catalog.entries]);
  const defaultEntry = entries.find(entry=>entry.candidateId==='bin-client-char-monster-armbeetle-armbeetle') ?? entries.find(entry=>entry.valid) ?? entries[0];
  const [selectedId,setSelectedId] = useState(defaultEntry?.candidateId ?? '');
  const [query,setQuery] = useState('');
  const [filter,setFilter] = useState<Filter>('ALL');
  const filtered = useMemo(() => entries.filter(entry => {
    const matchesQuery = !query.trim() || entry.searchText.includes(query.trim().toLowerCase());
    const matchesFilter = filter==='ALL' || filter==='VALID' && entry.valid || filter==='PRODUCTION_READY' && ['BUILT','REUSED_GLOBAL','SKIPPED'].includes(entry.productionStatus) || filter==='SOURCE_TEXTURE_ISSUE' && entry.sourceIssueClassification==='SOURCE_ASSET_TEXTURE_ISSUE' || filter==='ANIMATED' && entry.animationStatus==='ANIMATED' || filter==='ANIMATED_NO_INX' && entry.animationStatus==='ANIMATED' && !entry.inxPath || filter==='BIND_POSE' && entry.animationStatus==='BIND_POSE' || filter==='STATIC' && entry.animationStatus==='STATIC';
    return matchesQuery && matchesFilter;
  }), [entries,query,filter]);
  const selected = entries.find(entry=>entry.candidateId===selectedId) ?? filtered[0] ?? entries[0];
  const viewerAsset = selected ? asViewerAsset(selected) : null;
  const textureTotals = selected?.textures ?? [];
  const missingTextureRows = textureTotals.filter((texture:any) => !texture.resolved);
  const bounds = selected?.bounds ?? {};
  const objectRows = selected?.model?.geometryObjects ?? [];
  const auditedMotions = selected?.motionAudit ? [selected.motionAudit.walk, ...(selected.motionAudit.attacks ?? []), ...(selected.motionAudit.damages ?? (selected.motionAudit.damage ? [selected.motionAudit.damage] : []))].filter((motion:any) => motion?.present) : [];

  return <>
    <section className="panel">
      <h2>Monster Master Selector</h2>
      <label>Search by name / source / candidateId<input value={query} onChange={event=>setQuery(event.target.value)} placeholder="Armored Beetle, frost, ..." /></label>
      <label>Filter<select value={filter} onChange={event=>setFilter(event.target.value as Filter)}><option value="ALL">ALL</option><option value="VALID">VALID</option><option value="PRODUCTION_READY">PRODUCTION_READY</option><option value="SOURCE_TEXTURE_ISSUE">SOURCE_TEXTURE_ISSUE</option><option value="ANIMATED">ANIMATED</option><option value="ANIMATED_NO_INX">ANIMATED_NO_INX</option><option value="BIND_POSE">BIND_POSE</option><option value="STATIC">STATIC</option></select></label>
      <label>Monster<select value={selected?.candidateId ?? ''} onChange={event=>setSelectedId(event.target.value)}>{filtered.map(entry=><option key={entry.candidateId} value={entry.candidateId}>{labelFor(entry)}</option>)}</select></label>
      <p className="muted">Showing {filtered.length} of {entries.length} candidates · unique candidateIds {catalog.uniqueCandidateIds} · selector entries are structurally deduplicated.</p>
    </section>

    {!selected ? <p className="warning">No monster candidates match this filter.</p> : <>
      <div className="model-layout"><section className="panel">{viewerAsset ? <ModelViewer key={selected.candidateId} objects={objectRows} asset={viewerAsset} /> : <div className="panel"><h2>Model unavailable</h2><p>This candidate is not rendered with a fake placeholder.</p><p className="warning">{selected.sourceIssueClassification ?? selected.productionStatus}</p></div>}</section>
        <aside className="panel"><h2>{selected.displayName}</h2><p><code>{selected.candidateId}</code></p><p>Source name: <strong>{selected.sourceName}</strong></p><p>Status: <strong>{statusClass(selected)}</strong> · runtime: {selected.runtimeMode} · valid: {String(selected.valid)}</p>{selected.blocker&&<p className="warning">Blocker: {selected.sourceIssueClassification} — {selected.notes}</p>}<h3>Identity / source files</h3><ul><li>SMD: <code>{selected.sourceModel ?? 'NOT RESOLVED'}</code></li><li>SMB: <code>{selected.associatedSmbFiles?.join(', ') || 'NONE'}</code></li><li>INX: <code>{selected.inxPath ?? 'NONE'}</code></li><li>Texture refs: {selected.sourceTextureRefs?.length ?? 0}</li></ul><h3>Geometry / scale / orientation</h3><p>{selected.geometry.objects} objects · {selected.geometry.vertices ?? '—'} vertices · {selected.geometry.triangles ?? '—'} triangles · {selected.geometry.materials} materials</p><p>Non-finite: {selected.geometry.nonFinite} · world height: {bounds.worldHeight ?? 'UNKNOWN'}</p><p>Bounds min/max: <code>{JSON.stringify(bounds.converted ?? bounds.raw ?? null)}</code></p><p>Size XYZ: <code>{JSON.stringify(bounds.size ?? null)}</code></p><p>Scale: <code>{JSON.stringify(selected.scale)}</code></p><p>Axis: {selected.orientation.axisMapping} · forward: {selected.orientation.forward} · pivot: {selected.orientation.pivot}</p></aside></div>

      <section className="panel"><h2>Textures ({textureTotals.length})</h2><p className={missingTextureRows.length ? 'warning' : 'muted'}>Missing textures: {missingTextureRows.length}</p><table><thead><tr><th>Source path</th><th>Runtime path</th><th>Status</th><th>Dimensions</th><th>Format</th><th>Alpha</th><th>Classification</th><th>Matches / resolution</th><th>Reason</th></tr></thead><tbody>{textureTotals.length ? textureTotals.map((texture:any,index:number)=>{const audit=texture.audit; return <tr key={`${texture.originalSourcePath}-${index}`}><td><code>{texture.originalSourcePath}</code></td><td><code>{texture.exportedRuntimePath ?? 'NOT EXPORTED'}</code></td><td>{texture.resolved?'RESOLVED':'MISSING'}</td><td>{texture.width&&texture.height?`${texture.width}×${texture.height}`:'UNKNOWN'}</td><td>{texture.format??'UNKNOWN'}</td><td>{texture.alpha===null?'UNKNOWN':texture.alpha?'YES':'NO'}</td><td>{audit?.classification ?? texture.issueClassification}</td><td><code>{audit?.filesystemMatches?.join(', ') || audit?.resolution || '—'}</code></td><td>{audit?.reason ?? texture.details?.issueSubtype ?? '—'}</td></tr>}) : <tr><td colSpan={9}>No texture references were serialized.</td></tr>}</tbody></table></section>
      <section className="panel"><h2>Materials ({selected.materials?.length ?? 0})</h2><table><thead><tr><th>Index</th><th>Primary texture</th><th>Two-sided</th><th>Alpha test/blend</th><th>Additive</th><th>SelfIllum</th><th>Evidence</th></tr></thead><tbody>{selected.materials?.length ? selected.materials.map((material:any)=><tr key={material.materialIndex}><td>{material.materialIndex}</td><td><code>{material.primaryTexture ?? 'NONE'}</code></td><td>{material.twoSided}</td><td>{material.alphaTest} / {material.alphaBlend}</td><td>{material.additive}</td><td>{material.selfIllum}</td><td>{material.sourceBacked?'SOURCE_BACKED':'UNKNOWN / NOT PROVEN'}</td></tr>) : <tr><td colSpan={7}>No material metadata available.</td></tr>}</tbody></table></section>
      <section className="panel"><h2>Motion fidelity audit</h2><p>WALK: <strong>{selected.walkStatus ?? 'NOT AUDITED'}</strong> · ATTACK: <strong>{selected.attackStatus ?? 'NOT AUDITED'}</strong> · DAMAGE/HIT: <strong>{selected.damageStatus ?? 'NOT AUDITED'}</strong> · QA: <strong>{selected.motionQaStatus ?? 'NOT AUDITED'}</strong></p><p>ATTACK clips: {selected.motionAudit?.attacks?.length ?? 0} · multiple attack selection is source-indexed in the viewer.</p><table><thead><tr><th>Group</th><th>Clip / source code</th><th>INX / SMB</th><th>Range</th><th>Duration</th><th>Loop</th><th>Runtime / events / QA</th><th>Status</th></tr></thead><tbody>{auditedMotions.length ? auditedMotions.map((motion:any,index:number)=><tr key={`${motion.motionCode}-${index}`}><td>{motionGroup(motion.motionCode === '0x50' ? 'Walk' : motion.motionCode === '0x100' ? 'Attack' : motion.motionCode === '0x110' ? 'Damage' : 'Other')}</td><td>{motion.motionCode ?? 'UNKNOWN'} <code>{motion.start}–{motion.end}</code></td><td><code>{motion.sourceInx ?? 'UNKNOWN'}</code><br/><code>{motion.sourceSmb ?? 'UNKNOWN'}</code></td><td>{motion.start ?? '—'}–{motion.end ?? '—'}</td><td>{motion.duration?.frames ?? '—'} frames / {motion.duration?.ticks ?? '—'} ticks</td><td>{motion.loop === null ? 'UNKNOWN' : motion.loop ? 'YES' : 'NO'}</td><td>{motion.runtimeLinked === null ? 'UNKNOWN' : motion.runtimeLinked ? 'LINKED' : 'SOURCE-ONLY'}<br/>events: {motion.eventFrames?.join(', ') || 'none'}<br/>finite: {motion.finite === null ? 'UNKNOWN' : motion.finite ? 'YES' : 'NO'}<br/>{motion.rootTranslation}</td><td>{motion.status}</td></tr>) : <tr><td colSpan={8}>No source-backed WALK/ATTACK/DAMAGE clips were audited.</td></tr>}</tbody></table></section>
      <section className="panel"><h2>Animation Lab metadata ({selected.motions?.length ?? 0} motions)</h2><p>Runtime mode: {selected.runtimeMode} · animation status: {selected.animationStatus} · physique refs: {selected.model?.physiqueRefs ?? 0}</p><table><thead><tr><th>Clip</th><th>Source file</th><th>Frames</th><th>Ticks/frame</th><th>Loop</th><th>Type</th><th>Non-finite</th></tr></thead><tbody>{selected.motions?.length ? selected.motions.map((motion:any)=><tr key={motion.id}><td>{motion.name} <code>{motion.id}</code></td><td><code>{motion.sourceFile ?? selected.sourceModel ?? 'UNKNOWN'}</code></td><td>{motion.frameStart}–{motion.frameEnd}</td><td>{motion.ticksPerFrame ?? 'UNKNOWN'}</td><td>{motion.loop?'YES':'NO'}</td><td>{motion.type ?? 'UNKNOWN'}</td><td>{selected.model?.motionValidation?.find((item:any)=>item.id===motion.id)?.nonFinite ?? 0}</td></tr>) : <tr><td colSpan={7}>No source-backed motions. Bind pose/static mode is preserved.</td></tr>}</tbody></table></section>
    </>}
  </>;
}
