export type PWebCreationTribe = 'tempskron' | 'morion';
export type PWebCharacterCreationDraft = Readonly<{
  tribe: PWebCreationTribe | null;
  jobValue: number | null;
  faceSelection: number | null;
  name: string;
}>;
export type PWebCharacterCreationReplay = Readonly<{
  status: 'PWEB_AUTH_REQUIRED';
  requestPreview: Readonly<{name: string; job: number; face: number}>;
  submitted: false;
}>;

export function createPWebCharacterCreationDraft(): PWebCharacterCreationDraft {
  return Object.freeze({tribe: null, jobValue: null, faceSelection: null, name: ''});
}

export function updatePWebCharacterCreationDraft(draft: PWebCharacterCreationDraft, patch: Partial<PWebCharacterCreationDraft>): PWebCharacterCreationDraft {
  const next = {...draft, ...patch};
  if (next.tribe !== null && next.tribe !== 'tempskron' && next.tribe !== 'morion') throw new RangeError('tribe must match a public PWeb choice');
  if (next.jobValue !== null && (!Number.isInteger(next.jobValue) || next.jobValue < 0)) throw new RangeError('jobValue must be a non-negative integer copied from PWeb job.job');
  if (next.faceSelection !== null && (!Number.isInteger(next.faceSelection) || next.faceSelection < 1)) throw new RangeError('faceSelection must be a positive one-based PWeb face choice');
  if (next.name.length > 17 || /\s/.test(next.name)) throw new RangeError('PWeb creation name must be at most 17 characters and contain no whitespace');
  return Object.freeze(next);
}

/** Builds the observed request shape for DEV inspection only; it never invokes the account connection. */
export function buildPWebCharacterCreationReplay(draft: PWebCharacterCreationDraft): PWebCharacterCreationReplay {
  if (!draft.tribe || draft.jobValue === null || draft.faceSelection === null || !draft.name) throw new Error('tribe, job value, face selection, and name are required before preview');
  if (/\s/.test(draft.name)) throw new Error('PWeb creation name cannot contain whitespace');
  return Object.freeze({
    status: 'PWEB_AUTH_REQUIRED',
    requestPreview: Object.freeze({name: draft.name, job: draft.jobValue, face: draft.faceSelection - 1}),
    submitted: false,
  });
}
