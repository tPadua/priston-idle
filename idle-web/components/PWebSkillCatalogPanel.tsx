'use client';

import {useEffect, useMemo, useState} from 'react';
import {resolvePWebSkillActionPreview, type PWebSkillCharacterMotionEntry, type PWebSkillPreviewContext} from '../lib/playable-v01/pweb-skill-action-preview';
import type {PWebCharacterMotionSelectors} from '../lib/playable-v01/pweb-character-animation-controller';
import styles from './PlayableV02.module.css';

type PWebSkillVisualRecord = Readonly<{
  code: string;
  displayName: string | null;
  publicVisualMotion: string;
  publicVisualHandlerTypes: readonly string[];
  iconPathTemplate: string;
  iconIdMapping: string;
  serverTargetType: string;
  requiredLevel: string;
  manaCost: string;
  staminaCost: string;
  cooldown: string;
  requirements: string;
  characterClipMapping: string;
  semanticEvidence: string;
  clientAutomationTargetHint?: string;
  clientAutomationRangeHint?: string;
  clientAutomationLineWidthHint?: string | null;
  clientAutomationHintEvidence?: string;
}>;

type PWebSkillCatalog = Readonly<{
  schema: 'PWEB_SKILL_CATALOG_V1';
  scope: string;
  counts: Readonly<{
    publicSkillVisualMappings: number;
    skillTokensIncludingVisualEvents: number;
    clientAutomationTargetHints: number;
  }>;
  rows: readonly PWebSkillVisualRecord[];
}>;

type PWebSkillMotionCrossref = Readonly<{schema: 'PWEB_SKILL_CHARACTER_MOTION_CROSSREF_V1'; rows: readonly PWebSkillCharacterMotionEntry[]}>;

type Props = Readonly<{
  context: PWebSkillPreviewContext;
  actionStatus: string;
  onPreview: (skillCode: string, rawSkill: string, selectors: PWebCharacterMotionSelectors, clipId: string) => void;
}>;

export default function PWebSkillCatalogPanel({context, actionStatus, onPreview}: Props) {
  const [catalog, setCatalog] = useState<PWebSkillCatalog | null>(null);
  const [crossref, setCrossref] = useState<PWebSkillMotionCrossref | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    const loadJson = async <T,>(url: string): Promise<T> => {
      const response = await fetch(url, {signal: controller.signal});
      if (!response.ok) throw new Error(`HTTP ${response.status} for ${url}`);
      return response.json() as Promise<T>;
    };
    void Promise.all([
      loadJson<PWebSkillCatalog>('/data/pweb-skills-v1.json'),
      loadJson<PWebSkillMotionCrossref>('/data/pweb-skill-character-motion-crossref-v1.json'),
    ]).then(([value, motionCrossref]) => {
        if (value.schema !== 'PWEB_SKILL_CATALOG_V1' || !Array.isArray(value.rows)) throw new Error('schema do catálogo não reconhecido');
        if (motionCrossref.schema !== 'PWEB_SKILL_CHARACTER_MOTION_CROSSREF_V1' || !Array.isArray(motionCrossref.rows)) throw new Error('schema do cross-reference de motions não reconhecido');
        setCatalog(value);
        setCrossref(motionCrossref);
      })
      .catch(reason => {
        if (!controller.signal.aborted) setError(reason instanceof Error ? reason.message : String(reason));
      });
    return () => controller.abort();
  }, []);

  const rows = useMemo(() => {
    const query = filter.trim().toLocaleLowerCase();
    if (!catalog || !query) return catalog?.rows ?? [];
    return catalog.rows.filter(row => `${row.code} ${row.publicVisualMotion} ${row.publicVisualHandlerTypes.join(' ')}`.toLocaleLowerCase().includes(query));
  }, [catalog, filter]);

  return <section className={styles.skillCatalog} aria-label="PWeb public skill visual catalog">
    <div className={styles.skillCatalogHeader}>
      <h2>Skill visual catalog · DEV · local clip preview only</h2>
      <span>{catalog && crossref ? `${catalog.counts.publicSkillVisualMappings} public mappings · ${catalog.counts.clientAutomationTargetHints} client hints` : 'loading public catalog…'}</span>
    </div>
    <p>Visual label and exact Character motion only. Preview changes the local clip; it does not cast, create effects, damage a target, or assert cooldown/cost/authority. Character unlocks and server action remain PWEB_AUTH_REQUIRED.</p>
    <p>Context · {context.packageCode}/{context.family}/{context.skeleton} · map {context.mapId ?? 'unknown'} · job {context.jobCode ?? 'unknown'} · weapon {context.weaponCode ?? 'none'} · target {context.targetSelected ? 'selected' : 'not selected'}</p>
    <p role="status" aria-live="polite">{actionStatus || 'No local skill visual preview requested.'}</p>
    <label>Filter by code, visual motion or handler<input value={filter} onChange={event => setFilter(event.target.value)} placeholder="SKILL_… / motion / cast"/></label>
    {error && <p role="status">Catalog unavailable: {error}</p>}
    {catalog && crossref && <div className={styles.skillCatalogList} role="list" aria-label={`${rows.length} filtered skill visual mappings`}>
      {rows.map(row => <article key={row.code} role="listitem">
        <strong>{row.code}</strong>
        <span>motion: {row.publicVisualMotion} · handlers: {row.publicVisualHandlerTypes.join(', ') || 'none'}</span>
        {(() => {
          const resolution = resolvePWebSkillActionPreview(crossref.rows, row.code, context);
          return <>
            <small>Character motion: {resolution.reference ? `${resolution.reference.clip} · map ${resolution.reference.map} · job ${resolution.reference.jobs} · ${context.weaponCode} · events ${resolution.reference.events.join('/') || 'none'} · ${resolution.status}` : resolution.status}</small>
            <small>Target / level / MP / stamina / cooldown: PWEB_AUTH_REQUIRED · {resolution.reason}</small>
            <button type="button" disabled={!resolution.previewAllowed || !resolution.reference || !resolution.selectors} onClick={() => {
              if (resolution.reference && resolution.selectors) onPreview(row.code, resolution.reference.rawSkill, resolution.selectors, resolution.reference.clip);
            }}>Preview local clip · {resolution.reference?.clip ?? 'unavailable'}</button>
          </>;
        })()}
        {row.clientAutomationTargetHint && <small>client hint only: target={row.clientAutomationTargetHint}{row.clientAutomationRangeHint ? ` · range=${row.clientAutomationRangeHint}` : ''}</small>}
      </article>)}
      {!rows.length && <p>No public visual mappings match this filter.</p>}
    </div>}
    {!catalog && !error && <p role="status">Loading the published PWeb client metadata…</p>}
  </section>;
}
