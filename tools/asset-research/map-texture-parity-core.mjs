const TEXTURE_EXTENSIONS = new Set(['.tga', '.bmp', '.png', '.jpg', '.jpeg', '.dds', '.tif', '.tiff']);

/** Deterministic Win32 path normalization: slash/case normalization and the
 * documented removal of trailing spaces and periods from each path segment.
 * This never changes a basename or guesses a different directory. */
export function normalizeSourceTextureReference(reference) {
  if (typeof reference !== 'string' || !reference.length) return {status: 'REFERENCE_MALFORMED', key: null};
  const slashPath = reference.replaceAll('\\', '/');
  if (slashPath.startsWith('//') || /^[a-z]:\//i.test(slashPath)) return {status: 'REFERENCE_MALFORMED', key: null};
  const segments = slashPath.split('/').filter(Boolean).map(segment => segment.replace(/[ .]+$/g, ''));
  if (!segments.length || segments.some(segment => !segment || segment === '.' || segment === '..')) return {status: 'REFERENCE_MALFORMED', key: null};
  const path = segments.join('/'), key = path.toLowerCase();
  if (!TEXTURE_EXTENSIONS.has(key.slice(key.lastIndexOf('.')))) return {status: 'REFERENCE_MALFORMED', key};
  return {status: 'NORMALIZED', key, path, changed: slashPath !== path};
}

const fileKey = file => normalizeSourceTextureReference(file.relativePath).key;
const filePath = file => normalizeSourceTextureReference(file.relativePath).path;

/** Resolve only full normalized paths or a unique exact filename explicitly
 * named by the source material. No edit-distance or prefix matching is used. */
export function createTextureResolver(primaryFiles, alternateFilesBySource) {
  const primaryByPath = new Map(), alternateByPath = new Map(), alternateByName = new Map();
  const append = (index, key, file) => { const group = index.get(key) ?? []; group.push(file); index.set(key, group); };
  for (const file of primaryFiles) { const key = fileKey(file); if (key) append(primaryByPath, key, file); }
  for (const {source, files} of alternateFilesBySource) for (const file of files) {
    const pathKey = fileKey(file);
    if (pathKey) append(alternateByPath, pathKey, {file, source});
    const name = file.basename.toLowerCase();
    append(alternateByName, name, {file, source});
  }
  return reference => {
    const normalized = normalizeSourceTextureReference(reference);
    if (normalized.status !== 'NORMALIZED') return {status: normalized.status, reference, normalizedPath: normalized.key, candidates: []};
    const primary = primaryByPath.get(normalized.key) ?? [];
    if (primary.length === 1) {
      const sourceCaseMismatch = filePath(primary[0]) !== normalized.path;
      const windowsTrailingNormalization = normalized.changed && reference.replaceAll('\\', '/') !== normalized.path;
      return {status: sourceCaseMismatch ? 'CASE_PATH_MISMATCH' : 'RESOLVED_PRIMARY', reference, normalizedPath: normalized.key,
        normalization: windowsTrailingNormalization ? 'WINDOWS_TRAILING_SPACE_OR_PERIOD' : sourceCaseMismatch ? 'CASE_INSENSITIVE_PATH' : 'EXACT', resolved: primary[0], candidates: primary};
    }
    if (primary.length > 1) return {status: 'VARIANT_CONFLICT', reference, normalizedPath: normalized.key, candidates: primary};

    const exactPathMatches = alternateByPath.get(normalized.key) ?? [];
    const candidateRows = exactPathMatches.length ? exactPathMatches : (alternateByName.get(normalized.key.slice(normalized.key.lastIndexOf('/') + 1)) ?? []);
    const candidateMatches = candidateRows.map(({file, source}) => ({...file, source, ...(!exactPathMatches.length ? {matchBasis: 'EXACT_FILENAME_SOURCE_REFERENCE'} : {})}));
    if (!candidateMatches.length) return {status: 'MISSING_ALL_SOURCES', reference, normalizedPath: normalized.key, candidates: []};
    const hashes = new Set(candidateMatches.map(file => file.sha256).filter(Boolean));
    if (hashes.size > 1) return {status: 'VARIANT_CONFLICT', reference, normalizedPath: normalized.key, candidates: candidateMatches};
    return {status: 'RECOVERY_CANDIDATE_EXACT', reference, normalizedPath: normalized.key,
      matchBasis: exactPathMatches.length ? 'NORMALIZED_RELATIVE_PATH' : 'EXACT_FILENAME_SOURCE_REFERENCE', candidates: candidateMatches};
  };
}

export function resolveTextureReference(reference, primaryFiles, alternateFilesBySource) {
  return createTextureResolver(primaryFiles, alternateFilesBySource)(reference);
}

export function classifyAlpha({hasAlpha, alphaMin, alphaMax, alphaCoverage = 0, transparentCoverage = alphaCoverage, hasIntermediateAlpha = false}) {
  if (!hasAlpha) return {type: 'NO_ALPHA', coverage: 'OPAQUE'};
  if (!Number.isFinite(alphaMin) || !Number.isFinite(alphaMax)) return {type: 'ALPHA_UNKNOWN', coverage: 'UNKNOWN'};
  const type = alphaMin === 255 && alphaMax === 255 ? 'OPAQUE_ALPHA'
    : alphaMin >= 0 && alphaMax <= 255 && !hasIntermediateAlpha ? 'BINARY_ALPHA'
    : 'GRADIENT_ALPHA';
  const coverage = transparentCoverage >= 0.5 ? 'MOSTLY_TRANSPARENT'
    : transparentCoverage > 0 ? 'PARTLY_TRANSPARENT' : 'MOSTLY_OPAQUE';
  return {type, coverage};
}

export function classifySourceMaterial(material) {
  const fields = material?.sourceFields ?? material ?? {};
  const blendType = fields.BlendType;
  const category = blendType === 0 ? 'OPAQUE' : blendType === 1 ? 'ALPHA_BLEND'
    : blendType === 4 || blendType === 5 ? 'ADDITIVE'
    : [2, 3, 6].includes(blendType) ? 'OTHER_BLEND' : 'UNKNOWN';
  return {category, blendType, alphaTest: Number(fields.MapOpacity) !== 0,
    transparency: Number.isFinite(fields.Transparency) ? fields.Transparency : null,
    opacity: Number.isFinite(fields.Transparency) ? 1 - fields.Transparency : null,
    twoSided: Number(fields.TwoSide) !== 0,
    depthWrite: Number.isFinite(fields.Transparency) ? Math.fround(fields.Transparency) <= Math.fround(0.2) : null,
    textureType: Number.isInteger(fields.TextureType) ? fields.TextureType : null,
    textureStages: Number.isInteger(fields.TextureCounter) ? fields.TextureCounter : 0,
    animatedStages: Number.isInteger(fields.AnimTexCounter) ? fields.AnimTexCounter : 0};
}

export function classifyDuplicateGroups(records) {
  const byHash = new Map(), byName = new Map(), byNameHash = new Map(), byPathHash = new Map();
  for (const record of records) {
    if (record.sha256) { const group = byHash.get(record.sha256) ?? []; group.push(record); byHash.set(record.sha256, group); }
    const name = record.basename.toLowerCase(), group = byName.get(name) ?? []; group.push(record); byName.set(name, group);
    if (record.sha256) {
      const nameHashKey = `${name}\0${record.sha256}`, sameNameHash = byNameHash.get(nameHashKey) ?? []; sameNameHash.push(record); byNameHash.set(nameHashKey, sameNameHash);
      const pathHashKey = `${fileKey(record)}\0${record.sha256}`, samePathHash = byPathHash.get(pathHashKey) ?? []; samePathHash.push(record); byPathHash.set(pathHashKey, samePathHash);
    }
  }
  let exactDuplicateGroups = 0, sameNameSameContentGroups = 0, sameNameDifferentContentGroups = 0, differentNameSameContentGroups = 0, uniqueAssets = 0;
  const groupClasses = [];
  for (const [key, files] of byPathHash) if (files.length > 1) { exactDuplicateGroups++; groupClasses.push({classification: 'EXACT_DUPLICATE', path: key.split('\0')[0], sha256: files[0].sha256, sources: files.map(file => file.sourceRoot)}); }
  for (const [key, files] of byNameHash) if (files.length > 1) { sameNameSameContentGroups++; groupClasses.push({classification: 'SAME_NAME_SAME_CONTENT', filename: files[0].basename, sha256: files[0].sha256, sources: files.map(file => file.sourceRoot)}); }
  for (const [sha256, files] of byHash) {
    if (files.length === 1) continue;
    const names = new Set(files.map(file => file.basename.toLowerCase()));
    if (names.size > 1) { differentNameSameContentGroups++; groupClasses.push({classification: 'DIFFERENT_NAME_SAME_CONTENT', sha256, paths: files.map(file => `${file.sourceRoot}/${file.relativePath}`)}); }
  }
  for (const [name, files] of byName) {
    const hashes = new Set(files.map(file => file.sha256).filter(Boolean));
    if (hashes.size > 1) { sameNameDifferentContentGroups++; groupClasses.push({classification: 'SAME_NAME_DIFFERENT_CONTENT', filename: name, hashes: [...hashes]}); }
  }
  uniqueAssets = [...byHash.values()].filter(files => files.length === 1).length;
  return {exactDuplicateGroups, sameNameSameContentGroups, sameNameDifferentContentGroups, differentNameSameContentGroups, uniqueAssets, groupClasses};
}

export {TEXTURE_EXTENSIONS};
