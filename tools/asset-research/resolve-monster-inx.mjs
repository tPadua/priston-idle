import fs from 'node:fs';
import path from 'node:path';

const stemOf = file => path.basename(file, path.extname(file)).toLowerCase();
export const normalizeMonsterStem = file => stemOf(file).replace(/^mon(?=[a-z0-9])/, '');

/** Resolve a motion index by model stem, including the Original client's `Mon` prefix. */
export function resolveMonsterInx(root, sourceModel, declaredCandidates = []) {
  if (!sourceModel) return null;
  const directory = path.join(root, path.dirname(sourceModel));
  if (!fs.existsSync(directory)) return null;
  const existingDeclared = declaredCandidates
    .filter(Boolean)
    .map(file => path.resolve(root, file))
    .filter(file => fs.existsSync(file) && path.extname(file).toLowerCase() === '.inx');
  const available = existingDeclared.length
    ? [...new Set(existingDeclared)]
    : fs.readdirSync(directory, { withFileTypes: true })
      .filter(entry => entry.isFile() && path.extname(entry.name).toLowerCase() === '.inx')
      .map(entry => path.join(directory, entry.name));

  const exact = available.filter(file => stemOf(file) === stemOf(sourceModel));
  if (exact.length === 1) return path.relative(root, exact[0]).replaceAll(path.sep, '/');
  if (exact.length > 1) return null;
  const normalized = available.filter(file => normalizeMonsterStem(file) === normalizeMonsterStem(sourceModel));
  return normalized.length === 1 ? path.relative(root, normalized[0]).replaceAll(path.sep, '/') : null;
}
