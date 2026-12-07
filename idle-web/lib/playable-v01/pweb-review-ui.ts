export type PWebReviewUiVote = Readonly<{
  status?: string;
  enhancedPreference?: string;
}>;

export type PWebReviewUiTask = Readonly<{
  id: string;
  lane: string;
  baselineNote?: string;
}>;

export function isPWebReviewTaskPending(task: PWebReviewUiTask, vote: PWebReviewUiVote | undefined): boolean {
  return task.lane === 'Stage Enhanced' ? !vote?.enhancedPreference : !vote?.status && !task.baselineNote;
}

export function findNextPWebReviewTaskIndex<T extends PWebReviewUiTask>(
  tasks: readonly T[],
  votes: Readonly<Record<string, PWebReviewUiVote>>,
  currentIndex = -1,
): number {
  if (!tasks.length) return -1;
  for (let offset = 1; offset <= tasks.length; offset++) {
    const index = (currentIndex + offset + tasks.length) % tasks.length;
    if (isPWebReviewTaskPending(tasks[index], votes[tasks[index].id])) return index;
  }
  return -1;
}

export type PWebReviewShortcut = 'PREVIOUS' | 'NEXT' | 'RESET_CAMERA' | 'FULLSCREEN' | 'ESCAPE'
  | 'VOTE_PASS' | 'VOTE_PARTIAL' | 'VOTE_FAIL' | 'VOTE_UNKNOWN' | 'STAGE_STRICT' | 'STAGE_VIVID' | 'STAGE_CRISP';

const PWEB_REVIEW_QUEUE_KEYS = new Set(['ArrowLeft', 'ArrowRight', '1', '2', '3', '4', 'r', 'R', 'f', 'F', 'Escape', 'q', 'Q', 'w', 'W', 'e', 'E']);

export function forwardPWebReviewQueueKey(key: string): boolean {
  if (typeof window === 'undefined' || window.parent === window || !PWEB_REVIEW_QUEUE_KEYS.has(key)) return false;
  window.parent.postMessage({type: 'PWEB_REVIEW_QUEUE_KEY', key}, window.location.origin);
  return true;
}

export function getPWebReviewShortcut(key: string, editable: boolean, stageReview: boolean, allowStatusVote = true): PWebReviewShortcut | null {
  if (editable) return null;
  if (key === 'ArrowLeft') return 'PREVIOUS';
  if (key === 'ArrowRight') return 'NEXT';
  if (key === 'Escape') return 'ESCAPE';
  if (key.toLowerCase() === 'r') return 'RESET_CAMERA';
  if (key.toLowerCase() === 'f') return 'FULLSCREEN';
  if (stageReview && key.toLowerCase() === 'q') return 'STAGE_STRICT';
  if (stageReview && key.toLowerCase() === 'w') return 'STAGE_VIVID';
  if (stageReview && key.toLowerCase() === 'e') return 'STAGE_CRISP';
  if (!allowStatusVote && /^[1-4]$/.test(key)) return null;
  return ({'1': 'VOTE_PASS', '2': 'VOTE_PARTIAL', '3': 'VOTE_FAIL', '4': 'VOTE_UNKNOWN'} as const)[key as '1' | '2' | '3' | '4'] ?? null;
}
