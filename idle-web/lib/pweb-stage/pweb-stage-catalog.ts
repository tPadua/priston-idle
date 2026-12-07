/** Public PWeb world id/slug pairs recovered from world.json for IDs 0–44. */
export const PWEB_STAGE_CATALOG = [
  {id: 0, slug: 'fore-3'},
  {id: 1, slug: 'fore-2'},
  {id: 2, slug: 'fore-1'},
  {id: 3, slug: 'ricarten'},
  {id: 4, slug: 'ruin-4'},
  {id: 5, slug: 'ruin-3'},
  {id: 6, slug: 'ruin-2'},
  {id: 7, slug: 'ruin-1'},
  {id: 8, slug: 'de-1'},
  {id: 9, slug: 'village-1'},
  {id: 10, slug: 'de-2'},
  {id: 11, slug: 'de-3'},
  {id: 12, slug: 'de-4'},
  {id: 13, slug: 'dun-1'},
  {id: 14, slug: 'dun-2'},
  {id: 15, slug: 'dun-3'},
  {id: 16, slug: 'office'},
  {id: 17, slug: 'forever-fall-04'},
  {id: 18, slug: 'forever-fall-03'},
  {id: 19, slug: 'forever-fall-02'},
  {id: 20, slug: 'forever-fall-01'},
  {id: 21, slug: 'pilai'},
  {id: 22, slug: 'dun-4'},
  {id: 23, slug: 'dun-5'},
  {id: 24, slug: 'tcave'},
  {id: 25, slug: 'mcave'},
  {id: 26, slug: 'dcave'},
  {id: 27, slug: 'iron-1'},
  {id: 28, slug: 'iron-2'},
  {id: 29, slug: 'ice_ura'},
  {id: 30, slug: 'sod-1'},
  {id: 31, slug: 'ice1'},
  {id: 32, slug: 'quest_iv'},
  {id: 33, slug: 'castle'},
  {id: 34, slug: 'greedy'},
  {id: 35, slug: 'ice_2'},
  {id: 36, slug: 'boss'},
  {id: 37, slug: 'lostisland'},
  {id: 38, slug: 'lost_temple'},
  {id: 39, slug: 'fall_game'},
  {id: 40, slug: 'dun-7'},
  {id: 41, slug: 'dun-8'},
  {id: 42, slug: 'dun-9'},
  {id: 43, slug: 'dun-6'},
  {id: 44, slug: 'mine-1'},
] as const;

export type PWebStageSlug = typeof PWEB_STAGE_CATALOG[number]['slug'];
export type PWebStageId = typeof PWEB_STAGE_CATALOG[number]['id'];
export type PWebStageReference = PWebStageSlug | PWebStageId;

export function resolvePWebStageSlug(stage: PWebStageReference | string): PWebStageSlug {
  const match = typeof stage === 'number'
    ? PWEB_STAGE_CATALOG.find(item => item.id === stage)
    : PWEB_STAGE_CATALOG.find(item => item.slug === stage);
  if (!match) throw new Error(`Unknown PWeb stage reference: ${String(stage)}`);
  return match.slug;
}
