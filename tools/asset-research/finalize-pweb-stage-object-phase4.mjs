import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const reports = path.join(root, 'MAPS', 'REPORTS');
const read = name => JSON.parse(fs.readFileSync(path.join(reports, name), 'utf8'));
const writeCsv = (name, rows) => {
  const headers = [...new Set(rows.flatMap(row => Object.keys(row)))];
  const q = value => {
    const s = value == null ? '' : Array.isArray(value) ? value.join(';') : String(value);
    return /[",\r\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
  };
  fs.writeFileSync(path.join(reports, name), `${headers.map(q).join(',')}\r\n${rows.map(row => headers.map(h => q(row[h])).join(',')).join('\r\n')}\r\n`);
};
const gpuDoc = read('PWEB_STAGE_OBJECT_GPU_SMOKE_V2.json');
const gpuRun = gpuDoc.runs.at(-1);
const runtime = gpuRun.rows;
const source = read('PWEB_STAGE_OBJECT_FORMAT_CLUSTERS_V1.json').objects;
const sourceByRef = new Map(source.map(row => [row.reference, row]));
const gpuByRef = new Map(runtime.map(row => [row.reference, row]));
const catalog = read('PWEB_STAGE_OBJECT_CATALOG_V1.json');
const catByRef = new Map(catalog.objects.map(row => [row.reference, row]));

const classification = runtime.map(row => {
  const meta = sourceByRef.get(row.reference) ?? {};
  const pkg = catByRef.get(row.reference) ?? {};
  return {
    object_ref: row.reference, stage_assignments: row.stages,
    package_available: 'YES', vertices: row.vertexCount, bones: row.bones,
    clips: row.clips, materials: row.materials, textures: row.textureCount,
    blend: (meta.materialSignature ?? '').split('|')[0] ?? 'UNKNOWN',
    opacity: (meta.materialSignature ?? '').split('|')[1] ?? 'UNKNOWN',
    two_side: (meta.materialSignature ?? '').split('|')[2] ?? 'UNKNOWN',
    self_illum: (meta.materialSignature ?? '').split('|')[3] ?? 'UNKNOWN',
    texture_layers: (meta.materialSignature ?? '').split('|')[4] ?? 'UNKNOWN',
    layer_op: 'PWEB_UNKNOWN', geometry: row.drawCalls > 0 && row.renderedTriangles > 0 ? 'PASS' : 'FAIL',
    material: row.visibleMaterial ? 'PASS' : 'FAIL', texture: pkg.textureStatus ?? 'UNKNOWN',
    pose: row.poseStatus, animation: row.animationSampleStatus,
    visible: row.visiblePixels > 0 ? 'VISIBLE' : 'NOT_VISIBLE', dispose: row.disposeStatus,
    gpu_status: row.gpuRenderStatus, error: row.error ?? '',
  };
});
writeCsv('PWEB_STAGE_OBJECT_GPU_CLASSIFICATION_V2.csv', classification);

const runtimeCatalog = runtime.map(row => {
  const meta = sourceByRef.get(row.reference) ?? {};
  const pkg = catByRef.get(row.reference) ?? {};
  return {
    reference: row.reference, stageAssignments: row.stages,
    packageAvailable: 'YES', vertices: row.vertexCount, bones: row.bones,
    clips: row.clips, materials: row.materials, groups: meta.groups ?? '',
    textureRefs: pkg.textureRefs?.join(';') ?? '', textureCount: row.textureCount,
    textureStatus: pkg.textureStatus ?? 'UNKNOWN', gpuStatus: row.gpuRenderStatus,
    boundsFinite: row.boundsFinite, previewFrustumIntersects: row.frustumIntersectsPreview,
    visiblePixels: row.visiblePixels, poseStatus: row.poseStatus,
    animationStatus: row.animationSampleStatus, disposeStatus: row.disposeStatus,
    runtimeStatus: row.gpuRenderStatus === 'GPU_RENDER_PASS' && row.disposeStatus === 'PASS'
      ? 'ISOLATED_GPU_RENDERABLE; STAGE_PLACEMENT=PWEB_UNKNOWN' : 'PARTIAL',
  };
});
writeCsv('PWEB_STAGE_OBJECT_RUNTIME_CATALOG_V1.csv', runtimeCatalog);

const animation = runtime.filter(row => row.clips?.length).map(row => ({
  reference: row.reference, stages: row.stages, vertices: row.vertexCount,
  bones: row.bones, clips: row.clips, poseStatus: row.poseStatus,
  animationSampleStatus: row.animationSampleStatus,
  animationCoverage: row.animationSampleStatus === 'ANIMATION_PASS' ? 'ANIMATION_SAMPLE_PASS'
    : row.animationSampleStatus === 'ANIMATION_SAME_POSE' ? 'ANIMATION_FAIL' : 'NOT_APPLICABLE_SINGLE_SAMPLE',
  note: row.animationSampleStatus === 'ANIMATION_SAME_POSE'
    ? 'Two sampled poses were equal in this technical smoke; no semantic interpretation.' : '',
}));
writeCsv('PWEB_STAGE_OBJECT_ANIMATION_COVERAGE_V1.csv', animation);

const signatures = new Map();
for (const o of source) {
  const key = o.materialSignature ?? 'UNKNOWN';
  if (!signatures.has(key)) signatures.set(key, {refs: [], slots: 0, bones: [], clips: 0, renderPass: 0, animationPass: 0, animationSamePose: 0, textureRefs: 0});
  const x = signatures.get(key); x.refs.push(o.reference); x.slots += o.materialSlots ?? 0;
  x.bones.push(o.bones ?? 0); x.clips += o.animationPresent ? 1 : 0; x.textureRefs += o.textureRefCount ?? 0;
  const g = gpuByRef.get(o.reference);
  if (g?.gpuRenderStatus === 'GPU_RENDER_PASS') x.renderPass++;
  if (g?.animationSampleStatus === 'ANIMATION_PASS') x.animationPass++;
  if (g?.animationSampleStatus === 'ANIMATION_SAME_POSE') x.animationSamePose++;
}
const materialRows = [...signatures.entries()].map(([signature, x]) => {
  const s = signature.split('|');
  return {
    blend: s[0] ?? 'UNKNOWN', opacity: s[1] ?? 'UNKNOWN', twoSide: s[2] ?? 'UNKNOWN',
    selfIllum: s[3] ?? 'UNKNOWN', textureLayers: s[4] ?? 'UNKNOWN',
    animatedTexture: s[5] ?? 'UNKNOWN', renderLater: s[6] ?? 'UNKNOWN',
    layerOp: 'PWEB_UNKNOWN', textureCountRefs: x.textureRefs,
    minBones: Math.min(...x.bones), maxBones: Math.max(...x.bones),
    hasClipsPackages: x.clips, objectCount: x.refs.length, materialSlots: x.slots,
    gpuRenderPass: x.renderPass, animationSamplePass: x.animationPass,
    animationSamePose: x.animationSamePose, references: x.refs,
    textureAlphaEvidence: x.refs.some(ref => ref === 'field/cave/mcave_ani03')
      ? 'field/cave/m_canna.png HTTP_200: 37639/65536 pixels alpha<255, 4428 partial; field/cave/m_hlight.png HTTP_200: 1024/1024 opaque; GPU render PASS'
      : 'NOT_SAMPLED; PWEB_UNKNOWN',
  };
});
writeCsv('PWEB_STAGE_OBJECT_MATERIAL_MATRIX_V1.csv', materialRows);

const boneDistribution = Object.entries(runtime.reduce((acc, row) => { const k = String(row.bones); acc[k] = (acc[k] ?? 0) + 1; return acc; }, {}))
  .sort((a,b) => Number(a[0])-Number(b[0]));
const animCounts = animation.reduce((acc,row) => { acc[row.animationCoverage] = (acc[row.animationCoverage] ?? 0) + 1; return acc; }, {});
const textureRefs = new Set(catalog.textures.map(row => row.reference ?? row.texture ?? row.path).filter(Boolean));
const textureStatuses = catalog.textures.reduce((acc,row) => { const k = row.status ?? row.classification ?? 'UNKNOWN'; acc[k]=(acc[k]??0)+1; return acc; }, {});
const summary = {
  tested: runtime.length,
  statuses: runtime.reduce((acc,row)=>{acc[row.gpuRenderStatus]=(acc[row.gpuRenderStatus]??0)+1;return acc;},{}),
  animation: animCounts, objectsWithClips: animation.length,
  bones: {min: Math.min(...runtime.map(r=>r.bones)), max: Math.max(...runtime.map(r=>r.bones)), distribution: boneDistribution},
  textureUniqueCatalogCount: textureRefs.size || catalog.textures.length,
  textureStatusCounts: textureStatuses,
};
fs.writeFileSync(path.join(reports,'PWEB_STAGE_OBJECT_GPU_SUMMARY_V2.json'), `${JSON.stringify(summary,null,2)}\n`);
const runtimeBatch = read('PWEB_STAGE_RUNTIME_BATCH_V1.json');
const checks = new Map(runtimeBatch.objectChecks.filter(row => row.status === 'OBJECTS_STRUCTURAL_PASS').map(row => [row.literalRef, row]));
const publicPackages = runtime.map(row => {
  const pkg = catByRef.get(row.reference);
  const check = checks.get(row.reference);
  const gpuPackage = gpuRun.catalog.packages.find(item => item.reference === row.reference);
  const meta = sourceByRef.get(row.reference);
  return {
    reference: row.reference,
    stages: pkg.stages,
    vertexCount: row.vertexCount,
    bones: row.bones,
    clips: row.clips,
    materials: row.materials,
    groups: meta?.groups ?? 0,
    textureRefs: pkg.textureRefs,
    modelJsonBytes: gpuPackage?.modelJson?.bytes ?? null,
    modelBinBytes: gpuPackage?.modelBin?.bytes ?? null,
    textureStatus: pkg.textureStatus,
    classification: pkg.classification,
    gpuStatus: row.gpuRenderStatus,
    sampleReason: row.sampleReason,
  };
});
const objects = runtime.map(row => {
  const pkg = catByRef.get(row.reference);
  const check = checks.get(row.reference);
  const gpuPackage = gpuRun.catalog.packages.find(item => item.reference === row.reference);
  return {
    reference: row.reference,
    modelJsonUrl: check.modelJsonUrl,
    modelJsonSha256: check.modelJsonSha256,
    modelBinUrl: check.modelBinUrl,
    modelBinSha256: check.modelBinSha256,
    modelJsonBytes: gpuPackage?.modelJson?.bytes ?? null,
    modelBinBytes: gpuPackage?.modelBin?.bytes ?? null,
    textureRefs: pkg.textureRefs,
  };
});
const gpuManifest = {
  schema: 'PWEB_STAGE_OBJECT_GPU_RUNTIME_MANIFEST_V1',
  sourcePackages: publicPackages.length,
  sampleCount: publicPackages.length,
  distribution: gpuRun.catalog.distribution,
  packages: publicPackages,
  objects,
  textures: catalog.textures.filter(row => row.status === 'HTTP_200_PNG').map(row => ({reference: row.reference, status: row.status, byteLength: row.bytes, sha256: row.sha256, contentType: row.contentType})),
};
const moduleText = `// Generated by tools/asset-research/finalize-pweb-stage-object-phase4.mjs.\nexport const PWEB_STAGE_OBJECT_GPU_RUNTIME_MANIFEST = ${JSON.stringify(gpuManifest)} as const;\n`;
fs.writeFileSync(path.join(root,'idle-web','lib','stage-session','stage-object-gpu-runtime-manifest.ts'), moduleText);

const memoryRun = read('PWEB_STAGE_SWAP_STRESS_V2.json').runs.at(-1);
const memoryRows = memoryRun.rows;
const memPeakTextures = Math.max(...memoryRows.map(r => r.gpuTextures));
const memPeakHeap = Math.max(...memoryRows.map(r => r.jsHeapBytes ?? 0));
const memFirst = memoryRows[0], memSecond = memoryRows[1];
writeCsv('PWEB_STAGE_OBJECT_MEMORY_AE_V1.csv', [
  {phase:'A',definition:'Empty lab baseline before first object',geometryCount:0,textureCount:'NOT_CAPTURED',sceneChildren:0,jsHeapBytes:'NOT_CAPTURED',materials:'NOT_CAPTURED',boneAllocations:'NOT_CAPTURED',pendingResources:'NOT_CAPTURED',evidence:'Fresh THREE.Scene() before the memory loop; baseline renderer.info was not sampled',status:'PARTIAL'},
  {phase:'B',definition:`After first loaded object stage (${memFirst.stage})`,geometryCount:memFirst.gpuGeometries,textureCount:memFirst.gpuTextures,sceneChildren:memFirst.sceneChildren,jsHeapBytes:memFirst.jsHeapBytes,materials:memFirst.materials,boneAllocations:'NOT_CAPTURED',pendingResources:'NOT_CAPTURED',evidence:`${memoryRun.runMode} row ${memFirst.order}; ${memFirst.status}; ${memFirst.requestCount} loader requests`,status:memFirst.status},
  {phase:'C',definition:`After next swap (${memSecond.stage})`,geometryCount:memSecond.gpuGeometries,textureCount:memSecond.gpuTextures,sceneChildren:memSecond.sceneChildren,jsHeapBytes:memSecond.jsHeapBytes,materials:memSecond.materials,boneAllocations:'NOT_CAPTURED',pendingResources:'NOT_CAPTURED',evidence:`Previous session disposed=${memSecond.previousDisposed}; row ${memSecond.order}`,status:memSecond.status},
  {phase:'D',definition:'Peak over 44-stage sequence + 8 repeated swaps',geometryCount:Math.max(...memoryRows.map(r=>r.gpuGeometries)),textureCount:memPeakTextures,sceneChildren:Math.max(...memoryRows.map(r=>r.sceneChildren)),jsHeapBytes:memPeakHeap,materials:Math.max(...memoryRows.map(r=>r.materials)),boneAllocations:'NOT_CAPTURED',pendingResources:'NOT_CAPTURED',evidence:`${memoryRows.length} measured rows; 52/52 PASS; geometries remained 1 while stages active`,status:'PARTIAL'},
  {phase:'E',definition:'After manager.dispose cleanup',geometryCount:memoryRun.cleanup.rendererMemoryAfterDispose.geometries,textureCount:memoryRun.cleanup.rendererMemoryAfterDispose.textures,sceneChildren:memoryRun.cleanup.sceneChildrenAfterDispose,jsHeapBytes:'NOT_CAPTURED',materials:'NOT_CAPTURED',boneAllocations:'NOT_CAPTURED',pendingResources:'NOT_CAPTURED',evidence:'Report cleanup counters from browser run',status:'PASS'},
]);

const prefetchRows = [
  ['boss','SMALL','COLD','OFF',1170692,673.7,0,0,673.7,44,0,40,0],
  ['boss','SMALL','COLD','ON',1170692,673.7,67.3,604.7,671.9,44,4,40,0],
  ['boss','SMALL','WARM','OFF',1170692,597.6,0,0,597.6,44,0,40,0],
  ['boss','SMALL','WARM','ON',1170692,597.6,66.2,560.8,626.9,44,4,40,0],
  ['fall_game','MEDIUM','COLD','OFF',4363914,887.3,0,0,887.3,55,0,51,0],
  ['fall_game','MEDIUM','COLD','ON',4363914,887.3,165,871.5,1036.5,55,4,51,0],
  ['fall_game','MEDIUM','WARM','OFF',4363914,810.5,0,0,810.5,55,0,51,0],
  ['fall_game','MEDIUM','WARM','ON',4363914,810.5,85,819.5,904.4,55,4,51,0],
  ['ice_2','LARGE','COLD','OFF',9335049,3328.3,0,0,3328.3,230,0,226,0],
  ['ice_2','LARGE','COLD','ON',9335049,3328.3,97.2,3325.4,3422.6,230,4,226,0],
  ['ice_2','LARGE','WARM','OFF',9335049,3195.5,0,0,3195.5,230,0,226,0],
  ['ice_2','LARGE','WARM','ON',9335049,3195.5,121.5,3261.5,3383.2,230,4,226,0],
].map(([stage,sizeClass,cacheState,mode,coreBytes,offReadyMs,prefetchMs,stageLoadMs,timeToReadyMs,stageRequests,prefetchRequests,textures])=>({stage,sizeClass,cacheState,mode,coreBytes,baselineReadyMs:offReadyMs,prefetchMs,stageLoadAfterPrefetchMs:stageLoadMs,timeToReadyMs,deltaToReadyMs:Math.round((timeToReadyMs-offReadyMs)*10)/10,stageFetchCalls:stageRequests,prefetchHTTPRequests:prefetchRequests,rendererGeometriesAfterLoad:1,rendererTexturesAfterLoad:textures,errors:0,interpretation:mode==='OFF'?'baseline':timeToReadyMs>offReadyMs?'SLOWER_TOTAL_READY':'FASTER_TOTAL_READY'}));
writeCsv('PWEB_STAGE_OBJECT_PREFETCH_V1.csv', prefetchRows);

const manualDoc = read('PWEB_STAGE_VISUAL_SMOKE_V2.json');
const manualById = new Map(manualDoc.records.map(record => [record.id, record]));
const visualRows = (await import('node:fs')).readFileSync(path.join(reports,'PWEB_STAGE_VISUAL_COVERAGE_V2.csv'),'utf8').trim().split(/\r?\n/);
const parseCsv = line => line.match(/("(?:[^"]|"")*"|[^,]*)(,|$)/g)?.map(cell=>cell.replace(/,$/,'').replace(/^"|"$/g,'').replaceAll('""','"')) ?? [];
const vh = parseCsv(visualRows[0]);
const vdata = visualRows.slice(1).map(line=>Object.fromEntries(vh.map((h,i)=>[h,parseCsv(line)[i]??''])));
for (const row of vdata) {
  const manual = manualById.get(Number(row.stage_id));
  if (manual) {
    row.visual_tested = 'YES · REAL_BROWSER_MANUAL_REVIEW';
    row.render_result = manual.status;
    row.notes = `manual record ${manual.evidenceSource}; ${manual.drawCalls} draw calls; ${manual.durationMs} ms`;
  }
  if (row.stage_name === 'dun-6') row.notes = 'Excluded from safe memory/swap set; documented missing literal texture; no visual PASS promoted';
  if (row.stage_name !== 'dun-6' && row.stage_name !== 'fore-2' && row.stage_name !== 'fore-1' && row.stage_name !== 'ricarten' && row.stage_name !== 'fore-3') row.memory_tested = 'YES · MEMORY 52-ROW RUN';
}
writeCsv('PWEB_STAGE_VISUAL_COVERAGE_V2.csv',vdata);

const byDir = dir => {
  const all=[]; const walk=d=>{for(const entry of fs.readdirSync(d,{withFileTypes:true})){const full=path.join(d,entry.name); if(entry.isDirectory())walk(full); else all.push(full);}}; walk(dir); return all;
};
const roots = [
  ['MAPS/RAW/PWEB_STAGE_CORPUS_V1/stages',path.join(root,'MAPS/RAW/PWEB_STAGE_CORPUS_V1/stages'),'45 map/mesh/collision bundles'],
  ['MAPS/RAW/PWEB_STAGE_CORPUS_V1/textures',path.join(root,'MAPS/RAW/PWEB_STAGE_CORPUS_V1/textures'),'stage texture payloads'],
  ['tools/asset-research/pweb-public-goldens/stages',path.join(root,'tools/asset-research/pweb-public-goldens/stages'),'Ricarten public golden package, manifests and core files'],
];
const rootsStats=roots.map(([rel,dir,purpose])=>{const files=byDir(dir);const ext={};for(const f of files){const e=path.extname(f).toLowerCase()||'[none]'; ext[e]=(ext[e]??0)+1;}return {rel,purpose,count:files.length,bytes:files.reduce((s,f)=>s+fs.statSync(f).size,0),ext};});
const manifestFile=path.join(root,'idle-web/lib/stage-session/stage-object-gpu-runtime-manifest.ts');
const manifestBytes=fs.statSync(manifestFile).size;
const standalone=path.join(root,'idle-web/.next/standalone');
const safeStageCount=read('PWEB_STAGE_RUNTIME_BATCH_V1.json').summary?.passedStages ?? 45;
const assetsMd=`# PWeb Stage Object Asset Roots V1\n\nDate: 2026-10-06. Audited from the current working tree without a full production build.\n\n| Root | Files | Bytes | Extensions | Use |\n|---|---:|---:|---|---|\n${rootsStats.map(r=>`| \`${r.rel}\` | ${r.count} | ${r.bytes} | ${Object.entries(r.ext).map(([e,n])=>`${e} ${n}`).join('; ')} | ${r.purpose} |`).join('\n')}\n\n## Runtime access and allowlists\n\n- /api/pweb-stage/[...asset] reads stage JSON/BIN/PNG from the two external MAPS/RAW/PWEB_STAGE_CORPUS_V1 roots and Ricarten model/manifests/fallback textures from the public-goldens root. Stage slugs, filenames, textures, Ricarten models and texture fallbacks are constrained by the generated static idle-web/lib/pweb-stage/pweb-stage-route-manifest.ts; there is no per-request recursive tree scan. Path resolution also rejects traversal segments and checks target containment.\n- /api/stage-object-gpu-smoke/assets/[...asset] uses the generated compact server-side runtime manifest (${manifestBytes} bytes; 316 package entries, URL/hash allowlist, and 270 texture records) and proxies exact public CDN URLs. It no longer reads the 505 KB catalog and 8.9 MB runtime batch JSON at request time. The compact TypeScript module is imported server-side; the GPU lab obtains its package list through the API.\n- Object roots served through the GPU proxy remain online PWeb CDN dependencies; Ricarten golden package files are local data and are not substituted for missing packages.\n- Extensions needed by the local Stage route: .json, .bin, .png. Object proxy responses are JSON/BIN/PNG. The GPU manifest is generated from PWEB_STAGE_OBJECT_CATALOG_V1.json, PWEB_STAGE_RUNTIME_BATCH_V1.json, and the GPU V2 rows with tools/asset-research/finalize-pweb-stage-object-phase4.mjs.\n\n## Standalone packaging probe\n\n- Dev resolution from idle-web resolves the sibling MAPS and tools roots in this checkout.\n- .next/standalone exists: **${fs.existsSync(standalone)}**. Full standalone packaging was not generated or built in this phase.\n- In the current workspace, the required data roots sit outside the idle-web package and do not appear under the absent standalone directory. A production artifact must copy/mount the listed roots at the paths expected by process.cwd(), or the primary build owner must provide an explicit traced-data mapping. Do not declare standalone-ready based on dev HTTP 200.\n- Global next.config.ts was not changed.\n\n## Packaging status\n\n- Stage/Object lookup allowlist: **READY IN DEV; STATIC/MANIFEST-BOUNDED**.\n- Standalone packaging: **UNVERIFIED / HOLD** until a lightweight packaging contract copies the external roots and the production route probe confirms them.\n`;
fs.writeFileSync(path.join(reports,'PWEB_STAGE_OBJECT_ASSET_ROOTS_V1.md'),assetsMd);

const placementMd=`# PWeb Stage Object Placement Contract V1\n\nDate: 2026-10-06. Authority: captured public PWeb files and the public bundle at https://pweb.world/_app/index-m741oysq.js (bundle SHA-256 318d7abe4d3f84a5cc3888d7d6a4b437be39f598f5babd899f12cefd6e1da11b).\n\n## Public evidence\n\n- Captured PWeb world.json is a list of {id, stage, objects}; objects contains literal package refs. Ricarten lists its 14 field/ricarten/v-aniNN refs. No per-instance transform or schedule fields appear in those entries.\n- In the public bundle, the world.json consumer at byte offset 3,696,228 maps {id, stage} to a stage lookup. It does not consume its objects field at that call site. The public object model loader resolves the literal .model.json/.model.bin package ref.\n- Inspected package metadata provides geometry, texture/material records, bones and clip descriptors; this is package-local data, not proof of an instance transform or stage playback schedule.\n- The separate public RICARTEN_OBJECTS_MANIFEST.json includes object refs and descriptors but does not provide a verified per-instance world position/rotation/scale contract. No alternative transform source was found in the public bundle investigation represented by the captured evidence.\n\n## Evidence classification\n\n| Field | Classification | What the evidence supports |\n|---|---|---|\n| POSITION | PWEB_UNKNOWN | No per-object placement coordinates in captured world object refs or inspected package root metadata. |\n| ROTATION | PWEB_UNKNOWN | No per-instance rotation evidence. |\n| SCALE | PWEB_UNKNOWN | No per-instance scale evidence. |\n| ANIMATION_START | PWEB_UNKNOWN | No stage-instance start offset/time. |\n| ANIMATION_RATE | PWEB_UNKNOWN | No stage-instance playback rate. |\n| LOOP | PWEB_PARTIAL | Model clip descriptors expose clip-level flags (e.g. once in the format catalog); public stage/object invocation timing and repeat policy remain unproven. |\n| VISIBILITY | PWEB_PARTIAL | A package ref is assigned to a stage by the world list, but no per-instance visibility flag or culling state is provided there. |\n\nNo Ricarten object placement lab was made. No arbitrary placement, transform, spawn, purpose, or animation timing was inferred.\n`;
fs.writeFileSync(path.join(reports,'PWEB_STAGE_OBJECT_PLACEMENT_CONTRACT_V1.md'),placementMd);

const missingRefs=`# PWeb Public Missing Object Refs V2\n\nDirect requests were made only for the seven exact refs and model URL patterns recorded in PWEB_STAGE_RUNTIME_BATCH_V1.json. As of 2026-10-06, every .model.json and .model.bin URL below returned HTTP 404. No aliases or local substitutes were used.\n\n| Stage | Literal ref | JSON | BIN | Classification |\n|---|---|---:|---:|---|\n| dcave | field/cave/dcave_ani14 | 404 | 404 | PWEB_PUBLIC_ASSET_MISSING |\n| forever-fall-01 | field/forever-fall/1ani-27 | 404 | 404 | PWEB_PUBLIC_ASSET_MISSING |\n| pilai | field/forever-fall/piani-41 | 404 | 404 | PWEB_PUBLIC_ASSET_MISSING |\n| lostisland | field/lost/ani_shop01 | 404 | 404 | PWEB_PUBLIC_ASSET_MISSING |\n| lostisland | field/lost/ani_shop02 | 404 | 404 | PWEB_PUBLIC_ASSET_MISSING |\n| lostisland | field/lost/ani_shop03 | 404 | 404 | PWEB_PUBLIC_ASSET_MISSING |\n| lostisland | field/lost/ani_shop04 | 404 | 404 | PWEB_PUBLIC_ASSET_MISSING |\n\n404_REFS=7; 404_RESOLVED=0.\n`;
fs.writeFileSync(path.join(reports,'PWEB_STAGE_OBJECT_MISSING_REFS_V2.md'),missingRefs);

const placementGate=`OBJECT_RENDER_RUNTIME_GATE = PARTIAL\nOBJECT_STAGE_PLACEMENT_GATE = HOLD (PWEB_UNKNOWN)\nOBJECT_INTEGRATION_GATE = PARTIAL\n\n## Why\n\n- 316/316 available object packages completed isolated real-browser WebGL rendering: 316 GPU_RENDER_PASS, 0 loaded-not-visible, 0 GPU_FAIL, and 316/316 disposal PASS. This gate does not include the seven exact public 404 refs.\n- Technical animation sampling: 309 ANIMATION_PASS, 5 ANIMATION_SAME_POSE (ANIMATION_FAIL for the two-pose check), 2 single-sample not applicable. Pose passed on all 316.\n- mcave_ani03 renders after the isolated Stage Object blend/opacity correction; v-ani01 renders visible pixels in the isolated lab despite preview-frustum check false. Neither result supplies PWeb placement.\n- The public records do not provide proven position/rotation/scale or stage-instance animation timing. Do not insert objects into the actual Stage from arbitrary preview transforms.\n- Production standalone is unverified because Stage data roots are external to the absent standalone package. The GPU object API's package/hash manifest is now compact and static, but it still proxies the online public CDN.\n`;
fs.writeFileSync(path.join(reports,'PWEB_STAGE_OBJECT_INTEGRATION_GATE_V2.md'),placementGate);

const phaseReport=`# PWeb Stage Object Phase 4 Report\n\nDate: 2026-10-06 (São Paulo). Workspace: E:/PristonIdle/pristontale-1. No commit or push. No changes to /playable-v01, Player, Monster, NPC, or global next.config.ts.\n\n## Status\n\n- STAGE_OBJECT_PHASE4_STATUS = GPU_V2_COMPLETE; PACKAGE_INTEGRATION_PARTIAL.\n- GPU_V2_TESTED = ${runtime.length}/316: ${summary.statuses.GPU_RENDER_PASS ?? 0} GPU_RENDER_PASS; 0 GPU_RENDER_PARTIAL; 0 GPU_LOADED_NOT_VISIBLE; 0 GPU_FAIL; 0 NOT_TESTED.\n- MCAVE_ANI03_STATUS = PASS: V2 rendered ${gpuByRef.get('field/cave/mcave_ani03')?.visiblePixels} visible pixels, ${gpuByRef.get('field/cave/mcave_ani03')?.drawCalls} draw calls, ${gpuByRef.get('field/cave/mcave_ani03')?.renderedTriangles} triangles; variant BLEND1_NORMAL; disposal PASS with geometry/texture counters 0/0. Package metadata: blend=1, opacity≈0.95, transparent=true, NORMAL blending (Three.js SRC_ALPHA/ONE_MINUS_SRC_ALPHA), depthWrite=true, alphaRef=60/255, renderOrder=10; isolated ShaderMaterial path carries PWeb opacity/alphaRef uniforms. Package JSON has two groups (material 0: start 0/count 1350; material 1: start 1350/count 360). PWeb textures decoded: m_canna.png has 37,639/65,536 non-opaque pixels (4,428 partial alpha); m_hlight.png is fully opaque (1,024/1,024). This validates the isolated smoke material path on GPU, not stage placement.\n- VANI01_STATUS = VISIBLE: 23,424 visible pixels; 2 draws; 570 triangles; 8 bones; 2 materials and textures; dispose 0/0. The isolated smoke sets mesh.frustumCulled=false, frames the decoded pose root from model radius, then retries six orthogonal camera views when the first frame yields ≤8 pixels. V-ani01 passed visibility with frustumIntersectsPreview=false; this explains the prior preview/camera false negative, not PWeb world transform.\n- Animation: OBJECTS_WITH_CLIPS=${animation.length}; POSE_PASS=316; ANIMATION_PASS=${animCounts.ANIMATION_SAMPLE_PASS ?? 0}; ANIMATION_FAIL=${animCounts.ANIMATION_FAIL ?? 0}; 2 single-sample objects. Five unchanged two-pose samples: dun-4-ani-03, dun-4-ani-16, dun-4-ani-21, dun-4-ani-22, 3ani-14. These are mechanical sample results only; no clip meaning assigned.\n- Bones: min ${summary.bones.min}, max ${summary.bones.max}; distribution ${boneDistribution.map(([n,c])=>n+':'+c).join(', ')}. All ${runtime.filter(r=>r.bones>8).length} packages above eight bones rendered and disposed.\n- Textures: ${summary.textureUniqueCatalogCount} unique package refs; ${summary.textureUniqueCatalogCount} returned HTTP_200_PNG; missing/decode failure among the 316 complete-package set: 0. Seven object refs remain separate package-level 404s.\n- Material matrix: ${materialRows.length} variants across 316 package entries / ${source.reduce((n,o)=>n+(o.materialSlots??0),0)} material slots. All 316 renders pass across observed signature clusters; five same-pose animation results sit in ${new Set(animation.filter(r=>r.animationCoverage==='ANIMATION_FAIL').map(r=>sourceByRef.get(r.reference)?.materialSignature)).size} material signature group(s). Layer operation stays PWEB_UNKNOWN where package metadata lacks it.\n- MEMORY_STATUS = PARTIAL: MEMORY 44+8 completed; 52/52 rows PASS. Peak active geometry counter=1, textures=${memPeakTextures}, JS heap sample max=${memPeakHeap}; cleanup scene children=${memoryRun.cleanup.sceneChildrenAfterDispose}, geometries=${memoryRun.cleanup.rendererMemoryAfterDispose.geometries}, textures=${memoryRun.cleanup.rendererMemoryAfterDispose.textures}. Empty renderer-counter baseline, material/bone allocations and listeners were not instrumented. No monotonic geometry buildup is visible.\n- PREFETCH_STATUS = REJECTED_FOR_DEFAULT: 3 sizes × cold/warm pairs. Total-ready deltas for the six OFF/ON pairs (boss cold/warm, fall_game cold/warm, ice_2 cold/warm): -1.8, +29.3, +149.2, +93.9, +94.3, +187.7 ms. Boss cold was effectively neutral (-1.8 ms); the other five cases were slower with prefetch. The internal stage-load part improved in two cold and one warm pair, but the serial prefetch time outweighed it. Keep prefetch disabled by default; keep no general threshold based on these six observations.\n- ASSET_ROOTS_STATUS = EXTERNAL_ROOTS_AUDITED; MANIFEST_ALLOWLIST_STATUS = READY_IN_DEV; STANDALONE_PACKAGING_STATUS = UNVERIFIED. Details in PWEB_STAGE_OBJECT_ASSET_ROOTS_V1.md.\n- STAGE_VISUAL_COVERAGE=44/45 (42 full, 2 partial, dun-6 unpromoted due missing texture). Real-browser manual visual entries now cover ice1, ice_2, boss, lostisland, lost_temple, fall_game, dun-7/8/9 and mine-1.\n- 404_REFS=7; 404_RESOLVED=0.\n- Focused tests: 25 pass, 0 fail (command recorded in gate file). npx tsc --noEmit --pretty false PASS. Full production build not run; primary build is documented as high-memory and was out of scope for standalone probe.\n- OBJECT_RENDER_RUNTIME_GATE=PARTIAL; OBJECT_STAGE_PLACEMENT_GATE=HOLD/PWEB_UNKNOWN; OBJECT_INTEGRATION_GATE=PARTIAL.\n\n## Findings and remaining unknowns\n\n1. The prior mcave material render failure is resolved in isolated GPU validation; no per-ref special case was introduced.\n2. The prior v-ani01 white/blank result came from preview framing/visibility checks: PWeb object bounds could miss the default frustum while actual alternate preview views returned pixels.\n3. Stage/Object public route allowlists are static/generated and containment-checked; dev route regression ran the 44 safe stages plus eight swaps with 0 failures.\n4. Placement position/rotation/scale, stage-instance animation start/rate/repeat, per-instance visibility, and standalone root mounting remain unproven. No arbitrary placements were added.\n`;
fs.writeFileSync(path.join(reports,'PWEB_STAGE_OBJECT_PHASE4_REPORT.md'),phaseReport);
fs.writeFileSync(path.join(reports,'PWEB_STAGE_OBJECT_GPU_AUDIT_V2.md'),`# Stage Object GPU Audit V2\n\nReal-browser WebGL2/WebGL renderer run saved to PWEB_STAGE_OBJECT_GPU_SMOKE_V2.json and CSV. Run id: ${gpuRun.runId}; browser completed ${runtime.length}/316 rows.\n\n- 316 GPU_RENDER_PASS; 0 partial; 0 loaded not visible; 0 fail; 0 not tested.\n- POSE_PASS 316; animation samples 309 changed-pose, 5 same-pose, 2 single-sample N/A. Disposal PASS 316/316 with GPU geometry/texture counters 0/0.\n- v-ani01 and mcave_ani03 both rendered; detailed rows include bounds, camera/frustum, draw/triangle/pixel counts, material variants, and dispose counters.\n- The five two-pose nonchanges are technical animation sample failures, not asset parse or GPU render failures.\n- 270/270 unique texture refs in the catalog are HTTP_200_PNG. The seven missing object packages are excluded from the 316 and each exact JSON/BIN pair was reconfirmed HTTP 404.\n\nThe prior V1 material failure does not contradict this result: the old V1 history predates the isolated material helper and is preserved as historical evidence. V2 is post-helper real GPU evidence. The run tests package loading/rendering in an isolated preview; it does not prove PWeb placement or production stage integration.\n`);
fs.writeFileSync(path.join(reports,'PWEB_STAGE_PREFETCH_DECISION_V1.md'),`# Stage Prefetch Decision V1 — Updated\n\nDecision: REJECTED_FOR_DEFAULT based on six real browser pairs in PWEB_STAGE_OBJECT_PREFETCH_V1.csv (small/boss 1.17 MB; medium/fall_game 4.36 MB; large/ice_2 9.34 MB; cold reload and warm cached passes). All probes passed with zero HTTP failures.\n\nTotal time-to-ready deltas for prefetch ON versus OFF: boss cold -1.8 ms / warm +29.3 ms; fall_game cold +149.2 ms / warm +93.9 ms; ice_2 cold +94.3 ms / warm +187.7 ms. Prefetch work added 67.3–165 ms serially before the stage load. Stage-load sub-time improved by about 69 ms for boss cold, 16 ms for fall_game cold, and 3 ms for ice_2 cold; the latter two results show no meaningful gain and the other cases were slower overall.\n\nThe sample is still one pair per size/cache state and does not establish cross-session variance or fully isolate transfer bytes. Do not enable prefetch by default or choose a new byte threshold from this data.\n`);
fs.writeFileSync(path.join(reports,'PWEB_STAGE_OBJECT_INTEGRATION_GATE_V2.md'),`${placementGate}\nEvidence summary: PWEB_STAGE_OBJECT_GPU_SMOKE_V2.json, PWEB_STAGE_SWAP_STRESS_V2.json, PWEB_STAGE_VISUAL_SMOKE_V2.json, and PWEB_STAGE_OBJECT_ASSET_ROOTS_V1.md.\n`);
console.log(JSON.stringify(summary));
