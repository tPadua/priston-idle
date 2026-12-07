# PWeb monster semantic closure: BGuardian, Death Knight, Metalgolem

Date: 2026-10-02. Scope is limited to these three assets; the eight existing public goldens are used only for package/scale investigation. No runtime or shared files were changed.

## Findings with exact evidence

| Area | BGuardian | Death Knight | Metalgolem |
|---|---|---|---|
| Position | `PWEB_MATCH`: exact `float32(source / 256)`, XYZ unchanged; bounds agree | same | not semantically audited |
| UV | `PWEB_MATCH`: exact source float32 U,V at matching position/material | same | not semantically audited |
| Triangle sequence | `ORDER_ONLY`: all 4,073 position+UV+material triangles match as a multiset; ordered sequence differs | `PWEB_MATCH`: all 2,468 triangles match including sequence | not semantically audited |
| Bone index/name | `PWEB_MATCH`: identity index/name table | same | `PWEB_UNKNOWN` |
| Per-corner influence | `PWEB_MATCH`: all 12,219 matched corners have same bone name | all 7,404 | `PWEB_UNKNOWN` |
| Normal transform/encoder | `PWEB_DIVERGENT` for current adapter; source normal SNORM candidates did not reproduce public bytes. True exporter transform remains unknown | same | `PWEB_UNKNOWN` |
| Animation matrices | `PWEB_DIVERGENT` for the current adapter; sampled source matrix candidates do not reproduce all palette coefficients. Exact PWeb representation remains unknown | same | `PWEB_DIVERGENT` for current scale candidate; exact source matrix/translation base remains unknown |
| Events | `PWEB_MATCH` for all three public motion mappings: source INX event frames divided by 160 and key codes match | `PWEB_DIVERGENT`: event frame arrays match all six public motion mappings; two key values (`attack2`, `attack3`) differ from the local INX key bytes | `PWEB_MATCH` for all three public motion mappings: event frames and keys match |
| Disk package | `PWEB_MATCH` structurally: expanded 24-byte vertices followed by inline palettes | same | `PWEB_MATCH` structurally |

Machine-readable details live in `tools/asset-research/output/pweb-monster-contract/PWEB_SEMANTIC_GEOMETRY_AUDIT.json`, `PWEB_SEMANTIC_VERTEX_ATTRIBUTES.json`, and `PWEB_SEMANTIC_ANIMATION_AUDIT.json`. Bone remap tables are emitted as `PWEB_BONE_REMAP_BGUARDIAN.json` and `PWEB_BONE_REMAP_DEATH_KNIGHT.json` in that output directory.

The isolated loader harness passes structurally for all 8 public packages and all 7 existing converted packages. It checks headers, geometry ranges, bone ranges, inline clip ranges, and byte counts. Its own report explicitly says palette range validation does not prove pose equivalence, and it has no WebGL context; the PASS therefore does not satisfy the semantic-ready gate.

## Animation investigation limits

Clip alignment uses source start tick, sample count, and source motion name where names disambiguate duplicate tick ranges. The public clip step is 1; local source samples are evaluated at each source frame tick (`frameUnit: 160`). BGuardian aligns 8/8 clips and Death Knight 11/11. The public `motions` metadata event offsets and keys were compared with event slots at INX offset 396, stride 120, and event slots beginning at record byte 20. PWeb event values equal source event ticks divided by 160.

The current matrix audit tried source `qmat`, `localMatrix`, accumulated `tmResult`/`worldMatrix`, three row layouts, and translation unit factors 1, 1/256, and 256. Even the best candidate is far from a component-wise match (BGuardian: 104021/260190 rotation int16 values; Death Knight: 108288/209790). This means matrix ordering/representation is not closed; the candidate ranking is not evidence that PWeb uses `tmResult`. `tmResult` and `worldMatrix` are aliases in the local evaluator. Parent multiplication variants and a full signed coordinate-basis search remain open.

Across the eight sampled goldens, `min(16384, floor(32767 / maxAbsSourceWorldRotation))` reproduces 7/8 declared `rotScale` values. It predicts 13061 for Metalgolem, while PWeb declares 13060. The decoded PWeb maximum is 32766, but the local source maximum is 2.5086014569. This one-unit disagreement rejects the candidate as an exact universal rule; no Metalgolem-specific override was added. `tScale` is also not derived: public translation values reach int16 magnitude 32767, while the source exporter’s candidate translation ranges and bases have not yet been matched.

`PWEB_RUNTIME_READY = 0`. The available evidence supports the same source geometry/skeleton for BGuardian and Death Knight, with BGuardian triangle ordering as an export-only difference. It does not establish a different source revision. No complete PWeb-style re-encoder was emitted because normal and palette transforms remain unresolved.

## Next closure step

Continue against the public bundle and goldens: derive normal transformation from source bind/physique data; compare matrices using the exact PWeb coordinate-basis and fixed-point evaluation, including per-bone translation bases and parent multiplication; then re-derive `rotScale`/`tScale` against all eight models. Preserve this isolated audit and do not expand to the 241-model set until BGuardian and Death Knight pass every gate.
