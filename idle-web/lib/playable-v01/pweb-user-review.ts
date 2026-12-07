export type PWebUserReviewStatus = 'PASS' | 'PARTIAL' | 'FAIL' | 'UNKNOWN';
export type PWebEnhancedPreference = 'NEUTRAL' | 'VIVID' | 'CRISP' | 'CUSTOM' | 'NO_PREFERENCE';
export type PWebReviewIssueCategory = 'ORIENTATION' | 'SCALE' | 'POSITION' | 'TEXTURE' | 'COLOR' | 'ANIMATION' | 'MATERIAL' | 'EQUIPMENT' | 'HUD' | 'CAMERA' | 'OTHER';
export type PWebUserReviewVote = Readonly<{
  status?: PWebUserReviewStatus;
  enhancedPreference?: PWebEnhancedPreference;
  notes: string;
  savedAt: string;
  issueCategory?: PWebReviewIssueCategory;
  checklist?: Readonly<Record<string, boolean>>;
}>;
export type PWebUserReviewVotes = Readonly<Record<string, PWebUserReviewVote>>;

export const PWEB_V02_USER_REVIEW_STORAGE_KEY = 'prisonidle.pweb-core-review-queue.v1';
export const PWEB_V02_ACCEPTANCE_JOURNEY = Object.freeze([
  {id: 'character', label: 'Character'}, {id: 'movement', label: 'Movement'}, {id: 'run', label: 'Run'},
  {id: 'click-movement', label: 'Click movement'}, {id: 'monster-target', label: 'Monster target'}, {id: 'attack', label: 'Attack'},
  {id: 'damage', label: 'Damage'}, {id: 'monster-death', label: 'Monster death'}, {id: 'drop', label: 'Drop'},
  {id: 'pickup', label: 'Pickup'}, {id: 'inventory', label: 'Inventory'}, {id: 'equip', label: 'Equip'},
  {id: 'skill', label: 'Skill'}, {id: 'stage-change', label: 'Stage change'}, {id: 'return', label: 'Return'},
  {id: 'enhanced-toggle', label: 'Enhanced toggle'}, {id: 'strict-restore', label: 'Strict restore'},
] as const);
export const PWEB_V02_CAMERA_REVIEW_TASKS = Object.freeze([
  {id: 'follow', label: 'Player follow'}, {id: 'orbit', label: 'Orbit'}, {id: 'zoom', label: 'Zoom'}, {id: 'recenter', label: 'Recenter'},
] as const);
export const PWEB_V02_HUD_REVIEW_TASKS = Object.freeze([
  {id: '1280x720', label: '1280×720'}, {id: '1920x1080', label: '1920×1080'},
] as const);

const STATUSES: readonly PWebUserReviewStatus[] = ['PASS', 'PARTIAL', 'FAIL', 'UNKNOWN'];
const ENHANCED_PREFERENCES: readonly PWebEnhancedPreference[] = ['NEUTRAL', 'VIVID', 'CRISP', 'CUSTOM', 'NO_PREFERENCE'];
const ISSUE_CATEGORIES: readonly PWebReviewIssueCategory[] = ['ORIENTATION', 'SCALE', 'POSITION', 'TEXTURE', 'COLOR', 'ANIMATION', 'MATERIAL', 'EQUIPMENT', 'HUD', 'CAMERA', 'OTHER'];

export function readPWebUserReviewVotes(storage: Pick<Storage, 'getItem'> | null): PWebUserReviewVotes {
  try {
    const parsed = JSON.parse(storage?.getItem(PWEB_V02_USER_REVIEW_STORAGE_KEY) ?? '{}') as {votes?: unknown};
    if (!parsed.votes || typeof parsed.votes !== 'object') return {};
    return Object.fromEntries(Object.entries(parsed.votes as Record<string, unknown>).flatMap(([id, value]) => {
      if (!value || typeof value !== 'object') return [];
      const vote = value as Record<string, unknown>;
      const status = STATUSES.includes(vote.status as PWebUserReviewStatus) ? vote.status as PWebUserReviewStatus : undefined;
      const enhancedPreference = ENHANCED_PREFERENCES.includes(vote.enhancedPreference as PWebEnhancedPreference) ? vote.enhancedPreference as PWebEnhancedPreference : undefined;
      if ((!status && !enhancedPreference) || typeof vote.notes !== 'string' || typeof vote.savedAt !== 'string') return [];
      const issueCategory = ISSUE_CATEGORIES.includes(vote.issueCategory as PWebReviewIssueCategory) ? vote.issueCategory as PWebReviewIssueCategory : undefined;
      const checklist = vote.checklist && typeof vote.checklist === 'object' && !Array.isArray(vote.checklist) && Object.values(vote.checklist).every(value => typeof value === 'boolean')
        ? vote.checklist as Record<string, boolean> : undefined;
      return [[id, { ...(status ? {status} : {}), ...(enhancedPreference ? {enhancedPreference} : {}), notes: vote.notes.slice(0, 1200), savedAt: vote.savedAt,
        ...(issueCategory ? {issueCategory} : {}), ...(checklist ? {checklist} : {}) } satisfies PWebUserReviewVote]];
    }));
  } catch {return {};}
}

/** Writes only when called by an explicit human save action. */
export function savePWebUserReviewVote(
  storage: Pick<Storage, 'getItem' | 'setItem'> | null,
  id: string,
  status: PWebUserReviewStatus,
  notes: string,
  now = new Date(),
  extras: Pick<PWebUserReviewVote, 'issueCategory' | 'checklist'> = {},
): PWebUserReviewVotes {
  if (!storage) throw new Error('Local review storage is unavailable.');
  if (!id.trim() || !STATUSES.includes(status)) throw new Error('Invalid review task or status.');
  const votes = readPWebUserReviewVotes(storage);
  if (extras.issueCategory && !ISSUE_CATEGORIES.includes(extras.issueCategory)) throw new Error('Invalid issue category.');
  if ((status === 'PARTIAL' || status === 'FAIL') && !extras.issueCategory) throw new Error('PARTIAL and FAIL votes require an issue category.');
  if (status !== 'PARTIAL' && status !== 'FAIL' && extras.issueCategory) throw new Error('Issue category is only valid for PARTIAL or FAIL.');
  const next = {...votes, [id]: {status, notes: notes.slice(0, 1200), savedAt: now.toISOString(), ...extras}};
  storage.setItem(PWEB_V02_USER_REVIEW_STORAGE_KEY, JSON.stringify({schema: 'PWEB_CORE_REVIEW_QUEUE_V1', votes: next}));
  return next;
}

/** Enhanced preference is saved independently from a Strict parity status. */
export function savePWebEnhancedPreference(
  storage: Pick<Storage, 'getItem' | 'setItem'> | null,
  id: string,
  preference: PWebEnhancedPreference,
  notes: string,
  now = new Date(),
): PWebUserReviewVotes {
  if (!storage) throw new Error('Local review storage is unavailable.');
  if (!id.trim() || !ENHANCED_PREFERENCES.includes(preference)) throw new Error('Invalid Enhanced preference task or value.');
  const votes = readPWebUserReviewVotes(storage);
  const previous = votes[id];
  const next = {...votes, [id]: {...(previous?.status ? {status: previous.status} : {}), enhancedPreference: preference,
    notes: notes.slice(0, 1200), savedAt: now.toISOString(), ...(previous?.issueCategory ? {issueCategory: previous.issueCategory} : {}), ...(previous?.checklist ? {checklist: previous.checklist} : {})}};
  storage.setItem(PWEB_V02_USER_REVIEW_STORAGE_KEY, JSON.stringify({schema: 'PWEB_CORE_REVIEW_QUEUE_V1', votes: next}));
  return next;
}
