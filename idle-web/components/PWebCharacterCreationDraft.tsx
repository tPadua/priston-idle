'use client';

import {useState} from 'react';
import {
  buildPWebCharacterCreationReplay,
  createPWebCharacterCreationDraft,
  updatePWebCharacterCreationDraft,
  type PWebCharacterCreationDraft as Draft,
  type PWebCharacterCreationReplay,
} from '../lib/playable-v01/playable-v02-character-creation';

export default function PWebCharacterCreationDraft() {
  const [draft, setDraft] = useState<Draft>(() => createPWebCharacterCreationDraft());
  const [preview, setPreview] = useState<PWebCharacterCreationReplay | null>(null);
  const [error, setError] = useState<string | null>(null);
  const update = (patch: Partial<Draft>) => {
    try {setDraft(current => updatePWebCharacterCreationDraft(current, patch));setError(null);setPreview(null);}
    catch (cause) {setError(cause instanceof Error ? cause.message : String(cause));}
  };
  const buildPreview = () => {
    try {setPreview(buildPWebCharacterCreationReplay(draft));setError(null);}
    catch (cause) {setError(cause instanceof Error ? cause.message : String(cause));setPreview(null);}
  };

  return <section aria-label="PWeb character creation DEV replay" style={{padding: 12, borderTop: '1px solid #604b2e'}}>
    <h3 style={{margin: '0 0 8px', color: '#e7ca8a', fontSize: 12}}>Creation flow · DEV replay</h3>
    <p style={{margin: '0 0 9px', color: '#b9ad94', fontSize: 10}}>PWeb UI contract only. No account request is sent; job and face values must come from an observed public choice list.</p>
    <label style={{display: 'grid', gap: 3, marginBottom: 7}}>Tribe
      <select value={draft.tribe ?? ''} onChange={event => update({tribe: event.target.value ? event.target.value as Draft['tribe'] : null})}>
        <option value="">Choose…</option><option value="tempskron">Tempskron</option><option value="morion">Morion</option>
      </select>
    </label>
    <label style={{display: 'grid', gap: 3, marginBottom: 7}}>PWeb `job.job` value
      <input type="number" min="0" step="1" value={draft.jobValue ?? ''} onChange={event => update({jobValue: event.target.value === '' ? null : Number(event.target.value)})}/>
    </label>
    <label style={{display: 'grid', gap: 3, marginBottom: 7}}>Face selector (1-based UI choice)
      <input type="number" min="1" step="1" value={draft.faceSelection ?? ''} onChange={event => update({faceSelection: event.target.value === '' ? null : Number(event.target.value)})}/>
    </label>
    <label style={{display: 'grid', gap: 3, marginBottom: 9}}>Character name
      <input maxLength={17} value={draft.name} onChange={event => update({name: event.target.value})}/>
    </label>
    <button type="button" onClick={buildPreview}>Preview PWeb request shape</button>
    {error && <p role="alert" style={{color: '#ffb8a8', fontSize: 10}}>{error}</p>}
    {preview && <pre style={{whiteSpace: 'pre-wrap', color: '#d9cfb9', fontSize: 10}}>{preview.status} · submitted={String(preview.submitted)}{'\n'}{JSON.stringify(preview.requestPreview)}</pre>}
  </section>;
}
