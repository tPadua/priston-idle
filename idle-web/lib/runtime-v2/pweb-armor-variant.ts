import {waitForPWebRequest} from './pweb-request-cache';

export type PWebArmorCatalog = Readonly<{jobRow: readonly number[]; rows: readonly (readonly string[])[]}>;
export type PWebArmorVariant = Readonly<{
  jobCode: number;
  itemCode: string;
  jobRowIndex: number;
  armorSlotIndex: number;
  modelReference: string;
  packageCode: string;
}>;

const DEFAULT_PWEB_ASSET_ROOT = 'https://cdn.pweb.world/assets';
const armorCatalogCache = new Map<string, Promise<PWebArmorCatalog>>();

function normalizeAssetRoot(root: string): string {
  const normalized = root.replace(/\/$/, '');
  if (normalized!=='/pweb-assets'&&!/^https:\/\/(?:cdn\.)?pweb\.world\/assets$/i.test(normalized) && !/^https:\/\/127\.0\.0\.1:\d+\/pweb-assets$/i.test(normalized)) {
    throw new Error('PWeb armor data requires the public PWeb asset root');
  }
  return normalized;
}

export function validatePWebArmorCatalog(value: unknown): asserts value is PWebArmorCatalog {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('invalid PWeb armor catalog');
  const catalog = value as Partial<PWebArmorCatalog>;
  if (!Array.isArray(catalog.jobRow) || catalog.jobRow.length < 12 || !Array.isArray(catalog.rows) || catalog.rows.length < 11) throw new Error('invalid PWeb armor row mapping');
  for (const row of catalog.rows) {
    if (!Array.isArray(row) || row.length < 102 || row.some(model => typeof model !== 'string' || !/^char\/tmabcd\/[a-z0-9_.-]+$/i.test(model))) throw new Error('invalid PWeb armor model row');
  }
  for (let job = 1; job <= 11; job++) {
    const rowIndex = catalog.jobRow[job];
    if (!Number.isInteger(rowIndex) || rowIndex < 0 || rowIndex >= catalog.rows.length) throw new Error(`invalid PWeb armor job row for code ${job}`);
  }
}

/** Mirrors the public PWeb `w_(job, armorCode)` row/slot resolver for DA1/DA2 only. */
export function resolvePWebArmorVariant(catalog: PWebArmorCatalog, jobCode: number, itemCode: string): PWebArmorVariant {
  validatePWebArmorCatalog(catalog);
  const code = itemCode.toUpperCase();
  if (!Number.isInteger(jobCode) || jobCode < 1 || jobCode > 11) throw new RangeError(`unknown PWeb job code ${jobCode}`);
  if (!/^DA[12]\d\d$/.test(code)) throw new RangeError(`PWeb armor body resolver is not established for ${code}`);
  const jobRowIndex = catalog.jobRow[jobCode];
  // Mesma regra do cliente público (pweb.world, função de armadura). Number(code.slice(3)) pega só os dois últimos dígitos:
  // DA103 -> 3 (b003), DA118 -> 18 (b018). Se x > 25, x -= 1; DA126 usa a linha 29.
  let armorSlotIndex = Number(code.slice(3));
  if (armorSlotIndex > 25) armorSlotIndex -= 1;
  if (code === 'DA126') armorSlotIndex = 29;
  const modelReference = catalog.rows[jobRowIndex]?.[armorSlotIndex];
  if (!modelReference) throw new RangeError(`PWeb armor model is absent for job ${jobCode} / ${code}`);
  const packageCode = modelReference.slice('char/tmabcd/'.length);
  return Object.freeze({jobCode, itemCode: code, jobRowIndex, armorSlotIndex, modelReference, packageCode});
}

export function loadPWebArmorCatalog(options: {assetRootUrl?: string; signal?: AbortSignal; fetcher?: typeof fetch} = {}): Promise<PWebArmorCatalog> {
  const root = normalizeAssetRoot(options.assetRootUrl ?? DEFAULT_PWEB_ASSET_ROOT);
  let pending = armorCatalogCache.get(root);
  if (!pending) {
    const request = options.fetcher ?? globalThis.fetch.bind(globalThis);
    const url = `${root}/models/armor.json`;
    pending = (async () => {
      const response = await request(url, {cache: 'force-cache'});
      if (!response.ok) throw new Error(`PWeb armor catalog request failed (${response.status})`);
      const value: unknown = await response.json();
      validatePWebArmorCatalog(value);
      return value;
    })();
    armorCatalogCache.set(root, pending);
    void pending.catch(() => {if (armorCatalogCache.get(root) === pending) armorCatalogCache.delete(root);});
  }
  return waitForPWebRequest(pending, options.signal);
}

export function clearPWebArmorCatalogCacheForTests(): void {armorCatalogCache.clear();}
