# PWeb inline monster model package, observed V1

Status: observed public package contract, not a complete source exporter specification.

## Files and metadata

The public assets examined are a `.model.json` file and a `.model.bin` file. The JSON supplies `vertexCount`, `vertexStride`, `materials`, `groups`, `bones`, `rotScale`, `tScale`, `clips`, and (when present) `motions`. Bone names are optional in the sampled public set: BGuardian and Death Knight expose `boneNames`; at least one other sampled model omits that field. The eight sampled monster models reference no external `.skel.bin` from their model JSON.

## Binary layout

All offsets are byte offsets from the start of `.model.bin`. Integers and floats are little-endian.

```text
0
| vertexCount records, each vertexStride bytes
|   observed stride: 24
|   +0  float32 x, y, z       (12 bytes)
|   +12 float32 u, v          (8 bytes)
|   +20 int8 normal x, y, z   (3 bytes)
|   +23 uint8 bone index      (1 byte)
| clip palettes, inline and in JSON clip-offset order
|   samples * bones * 24 bytes per clip
|     per bone/sample: 12 little-endian int16 values
|     3 rows x 4 components: [r0c0,r0c1,r0c2,t0, r1c0,r1c1,r1c2,t1, r2c0,r2c1,r2c2,t2]
```

For BGuardian, geometry occupies bytes `[0, 293256)` and the 8 clips occupy the rest of the 987096-byte BIN. Death Knight geometry occupies `[0, 177696)` and its 11 clips occupy the rest of the 737136-byte BIN. Both have contiguous clip ranges, no trailing bytes, and every clip starts at its JSON `offset`. For these models, each offset is even, each clip size is a multiple of two, and the first clip begins immediately after geometry; no padding bytes were observed. Other sampled models follow the same expanded-geometry/inline-palette shape. Consumers should still honor declared offsets rather than infer clip order.

The JSON clip record carries at least `offset`, `samples`, `step`, `loop`, and `startTick`. Public sampled clips use `step: 1`. `motions` separately associates selected clips with gameplay state, key, and event frame offsets; clip records themselves do not carry that event list.

## Semantic limits

The normal field is stored as three signed bytes and the public renderer binds it as a normalized integer vertex attribute. This establishes storage and shader input behavior. It does not establish how the offline exporter transformed or quantized the source normal. The public matrices decode as `int16 / rotScale` for the 3x3 block and `int16 * tScale` for translation. The exact scale-selection rules and translation base rule remain unproven.

Evidence is in `tools/asset-research/output/pweb-monster-contract/PWEB_BINARY_ANALYSIS.json` and `PWEB_GOLDEN_ASSETS.json`.
