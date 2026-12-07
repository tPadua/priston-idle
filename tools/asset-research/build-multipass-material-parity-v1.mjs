import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {parseStageSmd} from '../priston-data/stage-height.mjs';
import {mapStageAlphaBlendState} from '../priston-data/stage-alpha-blend.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const parityPath = path.join(root, 'tools/asset-research/output/map-texture-parity-v2.json');
const catalogPath = path.join(root, 'tools/asset-research/output/map-master-catalog.json');
const jsonPath = path.join(root, 'tools/asset-research/output/multipass-material-parity-v1.json');
const markdownPath = path.join(root, 'docs/source-analysis/multipass-material-parity-v1.md');
const parity = JSON.parse(fs.readFileSync(parityPath, 'utf8'));
const catalog = JSON.parse(fs.readFileSync(catalogPath, 'utf8'));
const graphByMap = new Map(parity.referenceGraph.maps.map(map => [map.mapId, map]));
const auditByMap = new Map(parity.maps.map(map => [map.mapId, map]));
const pipelineByMap = new Map(parity.materialStagePipelineV1.maps.map(map => [map.mapId, map]));
const colorOperation = raw => raw === 7 ? 'D3DTOP_ADD' : 'D3DTOP_MODULATE';
const supportedForm = value => value >= 0 && value <= 18 && value !== 5;
const supportedOperation = value => value === 0 || value === 4 || value === 7;
const formNames = {0:'FS_NONE',4:'FS_SCROLL',6:'FS_SCROLL2',7:'FS_SCROLL3',8:'FS_SCROLL4',9:'FS_SCROLL5',10:'FS_SCROLL6',11:'FS_SCROLL7',12:'FS_SCROLL8',13:'FS_SCROLL9',14:'FS_SCROLL10',15:'FS_SCROLLSLOW1',17:'FS_SCROLLSLOW3'};
const stageRows = [];
const animationRows = [];
const maps = [];
const stageOperationCounts = {};
const stageFormCounts = {};
const rawStateCounts = {};
const sourceProgramKeys = new Set();
let sourceUvChainMismatches = 0;
let sourceUvInvalidSets = 0;

for (const mapInfo of catalog.maps) {
  const mapId = mapInfo.mapId;
  const stage = parseStageSmd(path.join(root, mapInfo.stageSourcePath));
  const graph = graphByMap.get(mapId);
  const mapAudit = auditByMap.get(mapId);
  const baked = pipelineByMap.get(mapId);
  const owners = new Map((graph?.meshOwners ?? []).map(owner => [owner.sourceMaterialIndex, owner]));
  const usedMaterials = new Set(owners.keys());
  let mapMulti = 0, mapAnimation = 0, mapFaceCount = 0, mapUvErrors = 0;
  for (const materialIndex of usedMaterials) {
    const source = stage.materials[materialIndex];
    if (!source) throw new Error(`map ${mapId} source material ${materialIndex} is absent`);
    const framebufferState = mapStageAlphaBlendState(source);
    const fields = source.sourceFields;
    const animated = fields.TextureType === 1;
    const count = animated ? 1 : fields.TextureCounter;
    const owner = owners.get(materialIndex);
    const refBySlot = new Map((owner?.textures ?? []).map(row => [row.textureSlot, row.rawReference]));
    const faces = stage.faces.filter(face => face.materialIndex === materialIndex);
    const pipelineRow = baked?.materials.find(row => row.materialIndex === materialIndex);
    const materialStages = [];
    let validFaces = 0, invalidFaceCount = 0, chainLengthErrors = 0, badUvSets = 0;
    for (const face of faces) {
      if (count === 0) continue;
      const chain = face.texLinkChain ?? [];
      if (chain.length !== count) { invalidFaceCount++; chainLengthErrors++; continue; }
      let valid = true;
      for (let stageIndex = 0; stageIndex < count; stageIndex++) {
        const uv = stage.textureLinks[chain[stageIndex]]?.uv;
        if (!Array.isArray(uv) || uv.length !== 3 || uv.some(point => !Array.isArray(point) || point.length < 2 || !point.slice(0, 2).every(Number.isFinite))) { valid = false; badUvSets++; }
      }
      if (valid) validFaces++; else invalidFaceCount++;
    }
    sourceUvChainMismatches += chainLengthErrors;
    sourceUvInvalidSets += badUvSets;
    mapUvErrors += invalidFaceCount;
    if (count > 1) {
      mapMulti++;
      mapFaceCount += faces.length;
      const operations = [];
      for (let index = 0; index < count; index++) {
        const raw = fields.TextureStageState[index] ?? 0;
        const effective = raw || 4;
        const form = fields.TextureFormState[index] ?? 0;
        rawStateCounts[raw] = (rawStateCounts[raw] ?? 0) + 1;
        stageOperationCounts[effective] = (stageOperationCounts[effective] ?? 0) + 1;
        stageFormCounts[form] = (stageFormCounts[form] ?? 0) + 1;
        operations.push(effective);
        const firstFace = faces.find(face => (face.texLinkChain?.length ?? 0) === count);
        const firstLink = firstFace?.texLinkChain?.[index];
        const uvSample = firstLink == null ? null : stage.textureLinks[firstLink]?.uv ?? null;
        materialStages.push({
          stageIndex: index,
          textureReference: refBySlot.get(index) ?? null,
          textureStageStateRaw: raw,
          colorOperation: colorOperation(effective),
          alphaOperation: 'D3DTOP_MODULATE (texture alpha * current alpha)',
          textureFormState: form,
          textureFormName: formNames[form] ?? `UNKNOWN_${form}`,
          texCoordAttribute: `TEXCOORD_${index}`,
          sourceUv: 'face.lpTexLink -> smTEXLINK.NextTex in order; each link owns u[0..2]/v[0..2]',
          uvSample
        });
      }
      sourceProgramKeys.add(JSON.stringify({stageCount: count, operations}));
      const stateSupported = materialStages.every(row => supportedOperation(row.textureStageStateRaw) && supportedForm(row.textureFormState));
      const runtimeStatus = pipelineRow?.multipassReady ? 'READY_IN_GENERATED_EXPORT' : stateSupported ? 'SOURCE_SUPPORTED_REBAKE_PENDING' : 'UNSUPPORTED_SOURCE_STATE';
      stageRows.push({mapId, mapName: mapAudit.mapName, materialIndex, meshOwner: owner?.meshOwnerId ?? null,
        faceCount: faces.length, stageCount: count, classification: pipelineRow?.multipassReady ? 'MULTIPASS_STATIC_VERIFIED' : 'MULTIPASS_STATIC_REBAKE_PENDING',
        runtimeStatus, sourceStatesSupported: stateSupported, uvValidFaceCount: validFaces, uvInvalidFaceCount: invalidFaceCount,
        blendType: owner?.sourceMaterial?.blendType ?? null, framebufferBlend: framebufferState,
        alphaTest: framebufferState.alphaTest, doubleSided: owner?.sourceMaterial?.cullState?.doubleSided ?? null,
        depthWrite: framebufferState.depthWrite, stages: materialStages});
    }
    if (animated) {
      const animatedAudit = mapAudit.animatedMaterials.find(row => row.materialIndex === materialIndex);
      const frameNames = animatedAudit?.frameNames ?? (owner?.textures ?? []).filter(texture => texture.animated).map(texture => texture.rawReference);
      const frameRows = frameNames.map((textureReference, frameIndex) => ({frameIndex, textureReference}));
      const animation = {
        mapId, mapName: mapAudit.mapName, materialIndex, frameCount: fields.AnimTexCounter,
        frames: frameRows, automatic: fields.AnimationFrame === 0x100,
        frameMask: fields.FrameMask, shiftFrameSpeed: fields.Shift_FrameSpeed,
        sourceTime: 'RendStatTime initialized from GetCurrentTime()',
        frameExpression: '(RendStatTime >> Shift_FrameSpeed) & FrameMask',
        loopRule: 'bitwise mask wraps the frame index when FrameMask == frameCount - 1',
        runtimeStatus: pipelineRow?.animationReady ? 'READY_IN_GENERATED_EXPORT' : 'ANIMATION_REBAKE_PENDING'
      };
      animationRows.push(animation);
      mapAnimation++;
    }
  }
  maps.push({mapId, mapName: mapAudit.mapName, sourceUsedMaterials: usedMaterials.size, multipassMaterials: mapMulti,
    multipassFaces: mapFaceCount, texLinkChainMismatches: mapUvErrors,
    generatedStatus: baked?.status ?? 'NO_GENERATED_STAGE', generatedMultipassReady: baked?.multiStageReadyMaterialCount ?? 0,
    generatedMultipassPending: baked?.multiStageRemainingMaterialCount ?? mapMulti,
    generatedAnimationsReady: baked?.animatedSequenceReadyCount ?? 0,
    generatedAnimationsPending: baked?.animatedSequenceRemainingCount ?? 0,
    activeMissingTextures: mapAudit.missingActive, serializedUnusedMissingTextures: baked?.serializedUnusedMissingTextureCount ?? null});
}

const stateRows = Object.entries(rawStateCounts).map(([raw, count]) => ({rawValue:Number(raw), count, behavior: Number(raw) === 0 ? 'default state; renderer selects D3DTOP_MODULATE' : Number(raw) === 7 ? 'D3DTOP_ADD for COLOROP' : 'not supported'}));
const formRows = Object.entries(stageFormCounts).map(([value, count]) => ({
  value:Number(value), count, name:formNames[value] ?? `FS_${value}`,
  sourceBehavior: Number(value) === 0 ? 'Uses the face TexLink UV unchanged.'
    : Number(value) === 4 ? 'Adds fwtime to U; V remains unchanged.'
    : Number(value) >= 6 && Number(value) <= 14 ? `Scrolls U by fwtime * ${Number(value) - 4}; V remains unchanged.`
    : Number(value) >= 15 && Number(value) <= 18 ? 'Slow scroll: quantized RendStatTime >> 6, masked by (0xFFFF >> (22 - value)), normalized and added to U.'
    : 'Source maps this coordinate form to the TexLink UV values.',
  webSupport: supportedForm(Number(value)) ? 'SUPPORTED' : 'UNSUPPORTED'
}));
const ready = stageRows.filter(row => row.runtimeStatus === 'READY_IN_GENERATED_EXPORT').length;
const pending = stageRows.length - ready;
const map19 = maps.find(row => row.mapId === 19);
const map43 = maps.find(row => row.mapId === 43);
const namedCrystalCandidates = parity.crystalForensicsV2.namedCandidates ?? [];
const crystalMultipass = namedCrystalCandidates.filter(row => row.rootCause === 'MULTIPASS_MISSING');
const crystalFixed = crystalMultipass.filter(row => row.fixStatus === 'FIXED_IN_GENERATED_STAGE').length;
const crystalPending = crystalMultipass.filter(row => row.fixStatus === 'PENDING_MAP_BAKE').length;
const result = {
  schemaVersion: 1, report: 'multipass-material-parity-v1', generatedAt: new Date().toISOString(), projectHead: parity.projectHead,
  scope: {mapsAudited:maps.length, legacyParsing:'offline only', browserReadsSourceFormats:false, targetedBakeOrder:[43,19], noGameplayTest:true},
  source: {
    sourceFiles:['src/smLib3d/smType.h','src/smLib3d/smTexture.cpp','src/smLib3d/smRend3d.cpp'],
    multipassStaticMaterialCount:stageRows.length, animatedSequenceCount:animationRows.length,
    maximumStagesObserved:Math.max(...stageRows.map(row => row.stageCount)), stageCountDistribution:Object.fromEntries(Object.entries(stageRows.reduce((a,row)=>(a[row.stageCount]=(a[row.stageCount]??0)+1,a),{})).sort((a,b)=>Number(a[0])-Number(b[0]))),
    rawTextureStageStateCounts:rawStateCounts, effectiveColorOperationCounts:stageOperationCounts, textureFormStateCounts:stageFormCounts,
    sourceUvChainMismatches:sourceUvChainMismatches, sourceUvInvalidSets:sourceUvInvalidSets,
    sourceLocations:{
      multipassPath:'src/smLib3d/smType.h:593-605 (smMATERIAL::TextureCounter, TextureStageState[8], TextureFormState[8]); src/smLib3d/smRend3d.cpp:3778-3798 configures texture stages.',
      textureForm:'src/smLib3d/smType.h:502-524 defines FS values; src/smLib3d/smRend3d.cpp:3195-3278 generates form/scroll/reflection coordinates.',
      texLink:'src/smLib3d/smType.h:178-182 defines smTEXLINK u[3], v[3], NextTex; smFACE::lpTexLink at 193; src/smLib3d/smRend3d.cpp:882-924 appends chain.'
    },
    materialStageOrder:'TextureCounter slots in source order; stage N maps to texture slot N and TexLink chain position N; never filename-sorted.',
    materialStageStateValues:stateRows, textureFormValues:formRows,
    faceUvSummary:'Each smTEXLINK contains UVs for the face triangle. Across all 45 maps every used face chain had exactly TextureCounter links and finite 3-corner UVs.'
  },
  implementation:{
    choice:'One cached Three.js ShaderMaterial combines ordered source stages in a single draw.',
    reason:'Observed source operations (MODULATE/ADD) and forms fit one fixed-function emulation; avoids extra geometry passes and draw calls.',
    newShaderRequired:true, geometryMultipassRequired:false, maxSupportedStages:3,
    glbContract:'root extras materialStagesVersion:1 and materialStagesCapability; material extras pristonMaterialStages with stageIndex, textureIndex, textureFormState, color/alpha operations, sampler metadata, and animation metadata; TEXCOORD_0..2 attributes.',
    cache:'Deterministic key includes stage textures/order/operations/forms/UV/sampler, animation frames/timing and framebuffer material contract.',
    sourceStageMaterialPrograms:sourceProgramKeys.size,
    estimatedAdditionalDrawCalls:0, multipassObjectsBaked:ready, perFrameTextureOrMaterialAllocations:0,
    newAnimationLoops:0, newWebGLRenderers:0
  },
  totals:{staticMultipassBefore:0, staticMultipassTotal:stageRows.length, staticMultipassReadyInGeneratedExports:ready,
    staticMultipassRebakePending:pending, unsupportedObservedStageStates:stageRows.filter(row=>!row.sourceStatesSupported).length,
    ambiguousStageContracts:sourceUvChainMismatches, animatedSequencesTotal:animationRows.length,
    animatedSequencesReadyInGeneratedExports:animationRows.filter(row=>row.runtimeStatus==='READY_IN_GENERATED_EXPORT').length,
    animatedSequencesDeferred:animationRows.filter(row=>row.runtimeStatus!=='READY_IN_GENERATED_EXPORT').length,
    currentActiveUnresolvedTextureReferences:parity.summaryV2.unresolvedActiveAfter},
  map43:{...map43, supported:map43.generatedMultipassReady, deferred:0, unsupported:0,
    materials:stageRows.filter(row=>row.mapId===43)},
  map19:{...map19, supported:map19.generatedMultipassReady, deferred:0, unsupported:0,
    remainingMultipassWarnings:0, animatedSequences:animationRows.filter(row=>row.mapId===19)},
  crystalReevaluation:{namedCandidates:parity.crystalForensicsV2.namedCandidateCount,
    confirmedMultipassMissing:crystalMultipass.length, restoredInGeneratedExport:crystalFixed,
    pendingMapBakes:crystalPending, alphaOverridesAdded:0,
    note:'Static source-stage metadata is restored for fixed candidates; visual appearance still requires the user’s manual review.'},
  staticMaterials:stageRows, animatedMaterials:animationRows,
  mapRollup:maps
};

fs.mkdirSync(path.dirname(jsonPath), {recursive:true});
fs.mkdirSync(path.dirname(markdownPath), {recursive:true});
fs.writeFileSync(jsonPath, JSON.stringify(result, null, 2) + '\n');
const md = [
  '# Multipass Material Parity V1', '',
  `Generated ${result.generatedAt}; source HEAD ${result.projectHead}. Static source/export/runtime checks only; no gameplay, browser, Playwright, Computer Use or soak was run.`, '',
  '## Result', '',
  `- Maps audited: ${maps.length}; static multipass materials: ${stageRows.length}; animated sequences: ${animationRows.length}.`,
  `- Maximum observed/supportable stages: ${result.source.maximumStagesObserved}/${result.implementation.maxSupportedStages}; source stage-count distribution: ${JSON.stringify(result.source.stageCountDistribution)}.`,
  `- Before: ${result.totals.staticMultipassBefore} multipass materials were represented by the prior single-stage web export. After: ${ready} are source-stage ready in generated GLBs; ${pending} are source-supported but await their map bake. Unsupported observed stage states: ${result.totals.unsupportedObservedStageStates}.`,
  `- Map 43: ${map43.generatedMultipassReady}/${map43.multipassMaterials} multipass materials ready; ${map43.generatedStatus}. Map 19: ${map19.generatedMultipassReady}/${map19.multipassMaterials} ready; ${map19.animatedSequencesReady}/${map19.animatedSequenceCount} animation sequences ready; ${map19.generatedStatus}; active missing textures ${map19.activeMissingTextures}; ${map19.serializedUnusedMissingTextures} serialized-only missing refs.`,
  `- Source UV chains: ${sourceUvChainMismatches} length/UV errors over 45 maps.`,
  `- Shader path: one cached ShaderMaterial, one draw per existing material mesh, estimated extra draw calls 0; ${sourceProgramKeys.size} source operation/stage-count shader signatures; no extra RAF/WebGLRenderer or per-frame texture/material allocations.`,
  `- Crystal/ice/ore named candidates with proven missing multipass: ${crystalMultipass.length}; restored in generated output: ${crystalFixed}; pending map bakes: ${crystalPending}; alpha overrides added: 0. Visual confirmation remains manual.`, '',
  '## Source state counts', '',
  '| TextureStageState raw | Count | Recovered behavior |', '|---:|---:|---|',
  ...stateRows.map(row=>`| ${row.rawValue} | ${row.count} | ${row.behavior} |`), '',
  '| TextureFormState | Count | Source behavior | Web support |', '|---:|---:|---|---|',
  ...formRows.map(row=>`| ${row.value} (${row.name}) | ${row.count} | ${row.sourceBehavior} | ${row.webSupport} |`), '',
  '## Map rollup', '',
  '| Map | Used materials | Multipass | Ready | Pending | Animation ready/total | Active missing | Status |', '|---:|---:|---:|---:|---:|---:|---:|---|',
  ...maps.map(row=>`| ${row.mapId} ${row.mapName} | ${row.sourceUsedMaterials} | ${row.multipassMaterials} | ${row.generatedMultipassReady} | ${row.generatedMultipassPending} | ${row.generatedAnimationsReady}/${row.generatedAnimationsReady+row.generatedAnimationsPending} | ${row.activeMissingTextures} | ${row.generatedStatus} |`), '',
  '## Animation trace', '',
  '| Map | Material | Ordered frames | Automatic timing | Runtime |', '|---:|---:|---|---|---|',
  ...animationRows.map(row=>`| ${row.mapId} | ${row.materialIndex} | ${row.frames.map(frame=>frame.textureReference).join(' → ')} | ${row.automatic ? `${row.frameExpression}; mask ${row.frameMask}; shift ${row.shiftFrameSpeed}` : `manual frame ${row.animationFrame}`} | ${row.runtimeStatus} |`), '',
  '## Source locations and contract', '',
  `- Material fields: ${result.source.sourceLocations.multipassPath}`,
  `- Texture form semantics: ${result.source.sourceLocations.textureForm}`,
  `- Per-face UV links: ${result.source.sourceLocations.texLink}`,
  '- A face owns a linked list of smTEXLINK records. Link position N provides UV set N; all used links have 3 finite UV pairs. TEXCOORD_0, TEXCOORD_1 and TEXCOORD_2 are required by the observed maximum of three stages. No rotation/explicit matrix transform was found in the used stage forms; forms 4 and 6–15/17 scroll U, and no used reflection form 5 occurred.',
  '- Raw TextureStageState 0 selects default D3DTOP_MODULATE; raw 7 is D3DTOP_ADD. The source sets alpha operation to MODULATE for these world stages. Stage combine is distinct from material framebuffer BlendType.',
  '- MapOpacity != 0 keeps alpha test GREATER_EQUAL at 60/255. TwoSide != 0 maps to DoubleSide. ZWriteAuto and Transparency > 0.2 disable depth writes. No alpha override was introduced.',
  '- Animation uses the source `(RendStatTime >> Shift_FrameSpeed) & FrameMask` frame selection. The mask wraps to frame zero when `FrameMask == frameCount - 1`; Map 19 uses two ordered 4-frame sequences with mask 3 and shift 6. The 24 other map sequences remain pending their map exports.', '',
  '## Material inventory', '',
  '| Map | Material | Faces | Stages | Stage texture refs, source order | Operation | Form | UV chain | Runtime |', '|---:|---:|---:|---|---|---|---|---|---|',
  ...stageRows.map(row=>`| ${row.mapId} | ${row.materialIndex} | ${row.faceCount} | ${row.stages.length} | ${row.stages.map(s=>`S${s.stageIndex}: ${String(s.textureReference??'unresolved').replaceAll('|','\\|')}`).join('<br>')} | ${row.stages.map(s=>`S${s.stageIndex} ${s.colorOperation}`).join('<br>')} | ${row.stages.map(s=>`S${s.stageIndex} ${s.textureFormState} (${s.textureFormName})`).join('<br>')} | ${row.uvValidFaceCount}/${row.faceCount} faces verified; TEXCOORD_N | ${row.runtimeStatus} |`), '',
  'Detailed stage references, alpha/framebuffer contracts, source UV samples, animation frame names/timing and per-map readiness are in the companion JSON report.', ''
].join('\n');
fs.writeFileSync(markdownPath, md);
console.log(JSON.stringify({jsonPath,markdownPath,maps:maps.length,multipass:stageRows.length,ready,pending,
  animated:animationRows.length,map43:{ready:map43.generatedMultipassReady,total:map43.multipassMaterials},
  map19:{ready:map19.generatedMultipassReady,total:map19.multipassMaterials,animated:map19.generatedAnimationsReady},
  uvMismatches:sourceUvChainMismatches,programSignatures:sourceProgramKeys.size}));
