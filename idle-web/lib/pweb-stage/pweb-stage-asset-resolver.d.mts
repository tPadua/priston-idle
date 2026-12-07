export type PWebAssetManifest = {
  routes: Record<string, string>;
  entries: Record<string, {logicalAsset: string; availability: string; physicalPath: string | null; contentType: string; sizeBytes: number | null}>;
};
export declare function normalizePWebAssetRoute(parts: unknown): string | null;
export declare function resolvePWebAssetRoot(options?: {envRoot?: string; cwd?: string; production?: boolean}): string;
export declare function resolvePWebAsset(manifest: PWebAssetManifest, routeParts: string[], root: string): {entry: PWebAssetManifest['entries'][string]; file: string} | null;
export declare function resolvePWebLogicalAsset(manifest: PWebAssetManifest, logicalAsset: string, root: string): {entry: PWebAssetManifest['entries'][string]; file: string} | null;
export declare function pwebContentRange(header: string | null, size: number): {start: number; end: number} | {error: 'invalid'} | null;
