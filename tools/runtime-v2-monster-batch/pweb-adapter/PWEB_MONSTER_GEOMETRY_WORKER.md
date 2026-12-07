# PWeb monster geometry worker path

Status: public bundle implementation observed; this describes the client-side post-download geometry conversion, not the disk exporter.

## Expanded BIN to worker attributes

The public loader reads the 24-byte expanded record into four typed views (`Wnt` in the captured bundle):

- five `float32` words: position XYZ and UV;
- four signed-byte slots backing the normal attribute (GPU attribute size 3, normalized);
- four unsigned-byte slots backing the bone attribute (GPU attribute size 1).

The worker path is requested with model compaction enabled (`mm.compact`), and requests indexing when `mm.indexModels` is enabled. The local fallback calls the same compact/index path when no worker is available. The final GPU attributes remain split into float, normal, and bone arrays; the model receives an index buffer.

## Dedupe key

The observed worker/fallback routine (`VSt` calling `WSt`) hashes a vertex from the raw binary words of all three attribute streams:

1. all five 32-bit words for position and UV;
2. one packed 32-bit word for the four normal bytes;
3. one packed 32-bit word for the four bone bytes.

The hash is FNV-1a style (`0x811c9dc3` seed and multiplier `16777619`), followed by `hash ^= hash >>> 15`. Collisions use linear probing and compare every participating word for exact equality. Thus the hash is only a lookup accelerator; identity is exact bitwise equality. Float values are not epsilon-compared or numerically canonicalized. Signed zero and distinct NaN payloads, if present, remain distinct bit patterns.

The routine retains the first expanded vertex for each unique key, returns an index for every original corner, and copies unique attributes in first-seen order. It selects `Uint16Array` while the unique vertex count is at most 65535, otherwise `Uint32Array`. Material is not part of the vertex key; material ranges remain geometry groups over the index stream. Repeated identical vertices can therefore be shared across groups.

## Consequence for local indexing

An exact key containing position, UV, normal, and bone is the observed PWeb behavior. A position/UV-only key would merge corners with different normals or bone assignment and is not equivalent. This audit has not added this strategy to the shared runtime. Source excerpt locations in the captured public bundle: `Wnt` around byte 1127120 and `WSt`/`VSt` around byte 1128500–1129300 in `tools/asset-research/output/pweb-monster-contract/pweb-live-bundle.js` (bundle hash/URL in `PWEB_LIVE_BUNDLE.json`).
