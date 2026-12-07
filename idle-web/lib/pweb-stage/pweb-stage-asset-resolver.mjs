import path from 'node:path';

const ROOT_ENV = 'PWEB_ASSET_ROOT';

export function normalizePWebAssetRoute(parts) {
  if (!Array.isArray(parts) || parts.length === 0 || parts.some(part => typeof part !== 'string' || !part || part === '.' || part === '..' || part.includes('\\') || part.includes('\0') || part.startsWith('/'))) return null;
  return parts.join('/');
}

export function resolvePWebAssetRoot({envRoot = process.env[ROOT_ENV], cwd = process.cwd(), production = process.env.NODE_ENV === 'production'} = {}) {
  if (typeof envRoot === 'string' && envRoot.trim()) return path.resolve(cwd, envRoot.trim());
  if (production) throw new Error(`${ROOT_ENV} is required in production. Set it to the Stage asset root containing stages/, textures/, objects/, and manifests/.`);
  // The generated local root is intentionally limited to Stage/Object runtime assets.
  return path.resolve(cwd, '.pweb-stage-assets');
}

export function resolvePWebAsset(manifest, routeParts, root) {
  const routeKey = normalizePWebAssetRoute(routeParts);
  if (!routeKey) return null;
  const logicalAsset = manifest.routes?.[routeKey];
  if (typeof logicalAsset !== 'string') return null;
  return resolvePWebLogicalAsset(manifest, logicalAsset, root);
}

export function resolvePWebLogicalAsset(manifest, logicalAsset, root) {
  if (typeof logicalAsset !== 'string') return null;
  const entry = manifest.entries?.[logicalAsset];
  if (!entry || entry.availability !== 'LOCAL' || typeof entry.physicalPath !== 'string') return null;
  const relativeParts = entry.physicalPath.split('/');
  if (relativeParts.some(part => !part || part === '.' || part === '..' || part.includes('\\'))) return null;
  const target = path.resolve(root, ...relativeParts);
  const rootPath = path.resolve(root);
  if (target === rootPath || !target.startsWith(`${rootPath}${path.sep}`)) return null;
  return {entry, file: target};
}

export function pwebContentRange(header, size) {
  if (!header) return null;
  const match = /^bytes=(\d*)-(\d*)$/.exec(header.trim());
  if (!match || (!match[1] && !match[2])) return {error: 'invalid'};
  let start, end;
  if (!match[1]) {
    const suffix = Number(match[2]);
    if (!Number.isSafeInteger(suffix) || suffix <= 0) return {error: 'invalid'};
    start = Math.max(0, size - suffix);
    end = size - 1;
  } else {
    start = Number(match[1]);
    end = match[2] ? Number(match[2]) : size - 1;
    if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start > end || start >= size) return {error: 'invalid'};
    end = Math.min(end, size - 1);
  }
  return {start, end};
}
