import {getPlayableMonsterPackages, V01_GOLDEN_MONSTERS, type PlayableMonsterPackage} from './monster-catalog';

export type PWebMonsterGpuSample = PlayableMonsterPackage & {readonly reasons: readonly string[]};

/** Deterministic 40-package diversity sample. Reasons are catalog structure only. */
export function getPWebMonsterGpuSamples(targetCount = 40): readonly PWebMonsterGpuSample[] {
  if (!Number.isSafeInteger(targetCount) || targetCount < 1) throw new RangeError('GPU smoke sample count must be a positive integer');
  const entries = [...getPlayableMonsterPackages()].sort((a, b) => `${a.slug}/${a.package}`.localeCompare(`${b.slug}/${b.package}`));
  if (targetCount > entries.length) throw new RangeError(`only ${entries.length} unique slug/package relations are cataloged`);
  const selected = new Map<string, {entry: PlayableMonsterPackage; reasons: string[]}>();
  const add = (entry: PlayableMonsterPackage | undefined, reason: string) => {
    if (!entry) return;
    const key = `${entry.slug}\u0000${entry.package}`;
    const current = selected.get(key) ?? {entry, reasons: []};
    if (!current.reasons.includes(reason)) current.reasons.push(reason);
    selected.set(key, current);
  };

  for (const entry of V01_GOLDEN_MONSTERS) add(entry, 'V0.1 golden regression');
  for (const identity of [
    {slug: 'ghost', package: 'ghost'},
    {slug: 'monmudy', package: 'monmudyjel'},
  ]) add(entries.find(entry => entry.slug === identity.slug && entry.package === identity.package), 'blend=5 regression');
  const byBones = [...entries].sort((a, b) => a.bones - b.bones || `${a.slug}/${a.package}`.localeCompare(`${b.slug}/${b.package}`));
  for (const [label, index] of [
    ['minimum bones', 0], ['lower quartile bones', Math.floor((byBones.length - 1) * 0.25)],
    ['median bones', Math.floor((byBones.length - 1) * 0.5)], ['upper quartile bones', Math.floor((byBones.length - 1) * 0.75)],
    ['maximum bones', byBones.length - 1],
  ] as const) add(byBones[index], label);
  add([...entries].sort((a, b) => a.materials - b.materials)[0], 'minimum materials');
  add([...entries].sort((a, b) => b.materials - a.materials)[0], 'maximum materials');
  for (const group of [...new Set(entries.flatMap(entry => entry.duplicateGroup ? [entry.duplicateGroup] : []))].sort()) {
    for (const entry of entries.filter(candidate => candidate.duplicateGroup === group)) add(entry, `duplicate BIN group ${group}`);
  }

  // Spread remaining choices through the catalog to cover varied families and asset sizes.
  const remaining = entries.filter(entry => !selected.has(`${entry.slug}\u0000${entry.package}`));
  while (selected.size < targetCount && remaining.length) {
    const needed = targetCount - selected.size;
    const index = Math.min(remaining.length - 1, Math.floor((selected.size / targetCount) * remaining.length));
    const [entry] = remaining.splice(index, 1);
    add(entry, `catalog spread ${targetCount - needed + 1}`);
  }
  return [...selected.values()].slice(0, targetCount).map(({entry, reasons}) => ({...entry, reasons}));
}
