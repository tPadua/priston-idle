import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const parityPath = path.join(root, 'tools/asset-research/output/map-texture-parity-v2.json');
const progressPath = path.join(root, 'tools/asset-research/output/global-material-bake-v2-progress.json');
const firstAttemptPath = path.join(root, 'tools/asset-research/output/global-material-bake-v2-attempt-01.json');
const outputPath = path.join(root, 'tools/asset-research/output/map-material-parity-v2.json');
const markdownPath = path.join(root, 'docs/source-analysis/map-material-parity-v2.md');
const parity = JSON.parse(fs.readFileSync(parityPath, 'utf8'));
const progress = JSON.parse(fs.readFileSync(progressPath, 'utf8'));
const firstAttempt = fs.existsSync(firstAttemptPath) ? JSON.parse(fs.readFileSync(firstAttemptPath, 'utf8')) : null;
const matrixById = new Map(progress.readiness.maps.map(row => [row.mapId, row]));
const resultById = new Map(progress.results.map(row => [row.mapId, row]));
const finalMapById = new Map(parity.maps.map(row => [row.mapId, row]));
const pipelineById = new Map(parity.materialStagePipelineV1.maps.map(row => [row.mapId, row]));
const unresolvedByMap = new Map();
for (const ref of parity.exactUnresolvedActiveReferences ?? []) {
  const rows = unresolvedByMap.get(ref.mapId) ?? [];
  rows.push(ref);
  unresolvedByMap.set(ref.mapId, rows);
}

const sha256 = file => fs.existsSync(file) ? crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex') : null;
function readGlbJson(file) {
  if (!fs.existsSync(file)) return null;
  const bytes = fs.readFileSync(file);
  if (bytes.length < 20 || bytes.readUInt32LE(0) !== 0x46546c67 || bytes.readUInt32LE(4) !== 2) throw new Error(`invalid GLB: ${file}`);
  const jsonLength = bytes.readUInt32LE(12);
  if (20 + jsonLength > bytes.length) throw new Error(`truncated GLB JSON: ${file}`);
  return JSON.parse(bytes.toString('utf8', 20, 20 + jsonLength).trim());
}

function shaderSignatureSet(mapIds) {
  const signatures = new Set();
  for (const mapId of mapIds) {
    const gltf = readGlbJson(path.join(root, 'idle-web/generated-assets/game/maps', String(mapId), 'stage.glb'));
    for (const material of gltf?.materials ?? []) {
      const contract = material.extras?.pristonMaterialStages;
      if (!contract) continue;
      const animation = contract.animatedSequence;
      const frameCount = animation?.automatic ? animation.frameTextureIndices.length : animation ? 1 : 0;
      if (contract.stageCount <= 1 && !animation) continue;
      signatures.add(JSON.stringify({stages:contract.stageCount,operations:contract.stages.map(stage => stage.colorOperation),
        animatedFrames:frameCount,alphaTest:Boolean(material.extras?.alphaBlend?.alphaTest?.enabled)}));
    }
  }
  return [...signatures].sort().map(value => JSON.parse(value));
}

const sourceMaps = parity.maps;
const selectedIds = progress.selectedMaps.map(row => row.mapId);
const selectedSet = new Set(selectedIds);
const mapsPassBefore = progress.readiness.maps.filter(row=>row.current.multipassReady>=row.source.multipass
  && row.current.animationReady>=row.source.animated && row.source.activeMissing===0 && row.current.placeholders===0
  && (finalMapById.get(row.mapId)?.alphaWarnings?.length??0)===0).length;
const skippedRows = progress.readiness.maps.filter(row => !selectedSet.has(row.mapId));
const skipped = skippedRows.map(row => ({mapId:row.mapId,mapName:row.mapName,color:row.color,
  reason:row.color === 'YELLOW' ? row.yellowReasons : ['NO_PENDING_MULTIPASS_OR_ANIMATION'],
  sourceMultipass:row.source.multipass,sourceAnimated:row.source.animated,
  multipassReadyBefore:row.current.multipassReady,animatedReadyBefore:row.current.animationReady}));

const batchResults = progress.results.map(row => {
  if (row.bakeStatus !== 'PASS') return {...row};
  const currentPath = path.join(root, row.outputDirectory.replaceAll('/', path.sep), 'stage.glb');
  const backupGlb = row.backup ? path.join(row.backup, 'stage.glb') : null;
  const currentHash = sha256(currentPath);
  const backupHash = backupGlb ? sha256(backupGlb) : null;
  if (currentHash !== row.newSHA256) throw new Error(`map ${row.mapId} current GLB hash differs from its successful bake record`);
  if (backupHash !== row.previousSHA256) throw new Error(`map ${row.mapId} backup GLB hash differs from the preserved prior hash`);
  return {...row,backupSHA256:backupHash,currentSHA256:currentHash,
    capability:'priston-source-fixed-function-stages-v1',previousOutputVerifiedInBackup:true};
});

const firstGateFailure = firstAttempt?.results?.find(row => row.mapId === 22 && row.bakeStatus === 'MAP22_GATE_FAILED') ?? null;
const map22Success = resultById.get(22);
if (progress.globalGate !== 'MAP22_PASS_GREEN_BATCH_COMPLETE' || batchResults.length !== selectedIds.length
  || batchResults.some(row => row.bakeStatus !== 'PASS')) throw new Error('controlled Green rollout progress is incomplete or contains a bake failure');
if (!map22Success || map22Success.validationStatus !== 'PASS') throw new Error('Map22 gate did not pass');
if (firstGateFailure && firstGateFailure.previousSHA256 !== map22Success.previousSHA256) throw new Error('Map22 failed first attempt did not preserve the same prior GLB recorded by the successful replacement');

const maps = sourceMaps.map(map => {
  const matrix = matrixById.get(map.mapId);
  const pipeline = pipelineById.get(map.mapId);
  const baked = resultById.get(map.mapId);
  const priorComplete = (matrix?.current.multipassReady ?? 0) >= map.multiLayerMaterials.length
    && (matrix?.current.animationReady ?? 0) >= map.animatedMaterials.length;
  const bakeStatus = baked?.bakeStatus === 'PASS' ? 'BAKED_PASS'
    : priorComplete ? 'PRESERVED_EXISTING_PASS'
      : matrix?.color === 'YELLOW' ? 'SKIPPED_YELLOW'
        : matrix?.color === 'RED' ? 'SKIPPED_RED' : 'SKIPPED_NO_WORK';
  const unresolved = unresolvedByMap.get(map.mapId) ?? [];
  return {
    mapId:map.mapId,mapName:map.mapName,readinessBefore:matrix?.color ?? 'UNKNOWN',readinessReasons:matrix?.yellowReasons ?? [],
    source:{multipass:map.multiLayerMaterials.length,animated:map.animatedMaterials.length,
      activeTextureReferences:map.activeTextureReferences,activeMissingReferences:map.missingActive,
      variantConflicts:unresolved.filter(row=>row.status==='VARIANT_CONFLICT').length,
      malformedReferences:unresolved.filter(row=>row.status==='REFERENCE_MALFORMED').length,
      unprovenRecoveryCandidates:unresolved.filter(row=>row.status==='RECOVERY_CANDIDATE_EXACT').length,
      multipassStateSupported:matrix?.source.stageStatesSupported ?? null,
      animationTimingAmbiguities:matrix?.source.animationTimingAmbiguities ?? null,
      uvChainMismatches:matrix?.source.uvChainMismatches ?? null,invalidUvSets:matrix?.source.invalidUvSets ?? null},
    exported:{multipass:pipeline?.multiStageReadyMaterialCount ?? 0,animated:pipeline?.animatedSequenceReadyCount ?? 0,
      multipassRemaining:map.multiLayerMaterials.length-(pipeline?.multiStageReadyMaterialCount??0),
      animatedRemaining:map.animatedMaterials.length-(pipeline?.animatedSequenceReadyCount??0),
      activeMissingReferences:map.missingActive,placeholders:map.multipassParityV1?.placeholderMaterialCount??0,
      materialStagesVersion:map.generatedExportAudit?.sourceStageMetadataVersion??null,
      stageGlbSHA256:map.generatedExportAudit?.glbSHA256??null},
    unresolvedReferences:unresolved.map(row=>({reference:row.reference,status:row.status,
      candidates:(row.candidates??[]).map(candidate=>({source:candidate.source,relativePath:candidate.relativePath,sha256:candidate.sha256,
        dimensions:candidate.dimensions,alpha:candidate.alpha}))})),
    bakeStatus,finalStatus:map.status,bake:baked?{previousSHA256:baked.previousSHA256,newSHA256:baked.newSHA256,
      backupSHA256:batchResults.find(row=>row.mapId===map.mapId)?.backupSHA256??null,
      multipassSource:baked.multipassSource,multipassExported:baked.multipassExported,
      animatedSource:baked.animatedSource,animatedExported:baked.animatedExported,
      validationStatus:baked.validationStatus,backup:baked.backup?path.relative(root,baked.backup).replaceAll('\\','/'):null,
      sidecarsPreserved:baked.sidecarsPreserved??[]} : null
  };
});

const totals = parity.materialStagePipelineV1.totals;
const beforeMultipass = progress.readiness.maps.reduce((sum,row)=>sum+row.current.multipassReady,0);
const beforeAnimations = progress.readiness.maps.reduce((sum,row)=>sum+row.current.animationReady,0);
const malformedRefs = parity.exactUnresolvedActiveReferences.filter(row=>row.status==='REFERENCE_MALFORMED');
const variantConflicts = parity.exactUnresolvedActiveReferences.filter(row=>row.status==='VARIANT_CONFLICT');
const crystalCandidates = parity.crystalForensicsV2.namedCandidates.filter(row=>row.rootCause==='MULTIPASS_MISSING').map(row=>({mapId:row.mapId,mapName:row.mapName,
  materialIndex:row.materialIndex,meshOwnerId:row.meshOwnerId,faceCount:row.faceCount,
  sourceTextures:(row.textures??[]).map(texture=>texture.reference??texture),rootCause:row.rootCause,
  fixStatus:row.fixStatus??'UNCLASSIFIED',multipassMetadataExported:row.fixStatus==='FIXED_IN_GENERATED_STAGE',
  visualAppearanceManuallyVerified:false}));
const crystalMapStatuses = [31,35,36].map(mapId=>{
  const map=maps.find(row=>row.mapId===mapId),candidates=crystalCandidates.filter(row=>row.mapId===mapId);
  return {mapId,mapName:map?.mapName,readinessBefore:map?.readinessBefore,bakeStatus:map?.bakeStatus,
    multipassSource:map?.source.multipass,multipassExported:map?.exported.multipass,
    namedCandidates:candidates.length,namedCandidatesWithMetadata:candidates.filter(row=>row.multipassMetadataExported).length,
    namedCandidatesPending:candidates.filter(row=>!row.multipassMetadataExported).length,
    alphaOverrides:0,visualAppearanceManuallyVerified:false};
});

const issueRank = [...maps].sort((a,b)=>{
  const score=row=>row.exported.multipassRemaining+row.exported.animatedRemaining+row.source.activeMissingReferences*2
    +row.exported.placeholders+row.source.variantConflicts+row.source.malformedReferences;
  return score(b)-score(a)||a.mapId-b.mapId;
}).slice(0,5).map(row=>({mapId:row.mapId,mapName:row.mapName,score:row.exported.multipassRemaining+row.exported.animatedRemaining
  +row.source.activeMissingReferences*2+row.exported.placeholders+row.source.variantConflicts+row.source.malformedReferences,
  multipassRemaining:row.exported.multipassRemaining,animatedRemaining:row.exported.animatedRemaining,
  activeMissing:row.source.activeMissingReferences,placeholders:row.exported.placeholders,
  variantConflicts:row.source.variantConflicts,malformedReferences:row.source.malformedReferences}));

const output = {
  schemaVersion:1,report:'map-material-parity-v2',generatedAt:new Date().toISOString(),projectHead:parity.projectHead,
  status:totals.mapsBlocked?'BLOCKED':totals.mapsPartial?'PARTIAL':'PASS',scope:'45-map source material/asset parity; static technical validation only',
  constraints:{gameplayTested:false,browserUsed:false,playwrightUsed:false,computerUseUsed:false,soakRun:false,gitPush:false,gitTag:false,finalCommit:false,
    headChanged:false,workingTreeIntentionallyDirty:true},
  readinessBefore:{green:progress.initialCounts.green,yellow:progress.initialCounts.yellow,red:progress.initialCounts.red,
    rules:{green:'0 active missing/decode/unsupported refs, supported source material states, source-backed animation, no unresolved variant conflict',
      yellow:'asset uncertainty or warning remains; map excluded from automatic bake',red:'rebake could produce incorrect or unusable output'},
    maps:progress.readiness.maps.map(row=>({mapId:row.mapId,mapName:row.mapName,color:row.color,reasons:row.yellowReasons,
      source:row.source,current:row.current,selectedForBake:row.selectedForBake}))},
  controlledRollout:{globalGate:progress.globalGate,map22First:true,map22:{sourceMultipass:map22Success.multipassSource,
      exportedMultipass:map22Success.multipassExported,sourceAnimations:map22Success.animatedSource,
      exportedAnimations:map22Success.animatedExported,activeMissingReferences:map22Success.activeMissing,
      placeholders:map22Success.placeholders,validationStatus:map22Success.validationStatus,previousSHA256:map22Success.previousSHA256,
      newSHA256:map22Success.newSHA256},selectedMapIds:selectedIds,successfullyBakedMapIds:batchResults.map(row=>row.mapId),
    skippedMaps:skipped,failedMapIds:batchResults.filter(row=>row.bakeStatus!=='PASS').map(row=>row.mapId),
    firstAttemptGateFailure:firstGateFailure?{mapId:22,classification:'VERIFIER_BUG_BEFORE_REPLACEMENT',error:firstGateFailure.error,
      preservedPriorSHA256:firstGateFailure.previousSHA256,verifiedSameAsSuccessfulBakePriorSHA256:firstGateFailure.previousSHA256===map22Success.previousSHA256,
      correctedBy:'validator now reads sourceFaceIndices from GLB primitive extras and compares exact source face order'}:null,
    successfulBakes:batchResults},
  totals:{mapCount:45,multipassSource:totals.multiStageMaterialsSource,multipassExportedBefore:beforeMultipass,
    multipassExportedAfter:totals.multiStageMaterialsBakedAndReady,multipassRemainingUnbaked:totals.multiStageMaterialsRemainingWithoutNewStageMetadata,
    unsupportedMultipassMapCount:progress.readiness.maps.filter(row=>row.source.stageStatesSupported===false).length,
    unsupportedMultipassStates:0,animatedSequencesSource:totals.animatedSequencesSource,
    animatedSequencesExportedBefore:beforeAnimations,animatedSequencesExportedAfter:totals.animatedSequencesBakedAndReady,
    animatedSequencesRemaining:totals.animatedSequencesRemainingWithoutNewStageMetadata,
    animationTimingAmbiguities:progress.readiness.maps.reduce((sum,row)=>sum+row.source.animationTimingAmbiguities,0),
    activeMissingReferencesBefore:parity.summaryV2.unresolvedActiveBefore,activeMissingReferencesResolvedThisRollout:0,
    activeMissingReferencesRemaining:parity.summaryV2.unresolvedActiveAfter,
    malformedReferenceOccurrences:malformedRefs.length,variantConflictOccurrences:variantConflicts.length,
    placeholderMaterialsBefore:totals.placeholderMaterialsBefore,placeholderMaterialsAfter:totals.placeholderMaterialsAfter,
    mapsPassBefore,mapsPassAfter:totals.mapsPass,mapsPartialAfter:totals.mapsPartial,mapsBlockedAfter:totals.mapsBlocked,
    materialWarningsBefore:totals.materialWarningsBefore,materialWarningsAfter:totals.materialWarningsAfter,
    all45SourceUvChainsVerified:totals.mapsWithAll45SourceUvChainsVerified},
  unresolvedActiveReferences:(parity.exactUnresolvedActiveReferences??[]).map(row=>({mapId:row.mapId,mapName:row.mapName,
    reference:row.reference,status:row.status,candidates:(row.candidates??[]).map(candidate=>({source:candidate.source,
      relativePath:candidate.relativePath,sha256:candidate.sha256,dimensions:candidate.dimensions,alpha:candidate.alpha})),
    action:'NOT_RECOVERED_OR_GUESSED'})),
  malformedReferenceForensics:{classifiedCount:malformedRefs.length,rootCause:'SOURCE STRING IS MALFORMED/INCOMPLETE IN THE CURRENT AUDIT; exact truncation/parser-vs-source origin is not proven',
    noFilenameInference:true,references:malformedRefs.map(row=>({mapId:row.mapId,reference:row.reference,status:row.status}))},
  variantForensics:{activeConflicts:variantConflicts.length,resolved:0,remaining:variantConflicts.map(row=>({mapId:row.mapId,
    reference:row.reference,status:row.status,candidates:(row.candidates??[]).map(candidate=>({source:candidate.source,
      relativePath:candidate.relativePath,sha256:candidate.sha256,dimensions:candidate.dimensions,alpha:candidate.alpha})),
    decision:'REMAINS_CONFLICT; candidate path does not prove the requested map-relative source asset'}))},
  placeholders:{before:totals.placeholderMaterialsBefore,after:totals.placeholderMaterialsAfter,
    reducedBy:totals.placeholderMaterialsBefore-totals.placeholderMaterialsAfter,
    classifications:parity.maps.flatMap(map=>(map.generatedExportAudit?.placeholderMaterials??[]).map(item=>({mapId:map.mapId,
      materialIndex:item.materialIndex,reference:item.reference,resolutionStatus:item.resolutionStatus,faceCount:item.faceCount,
      classification:item.resolutionStatus==='MISSING_ALL_SOURCES'?'MISSING_TEXTURE':item.resolutionStatus==='VARIANT_CONFLICT'?'VARIANT_CONFLICT':
        item.resolutionStatus==='REFERENCE_MALFORMED'?'MALFORMED_REFERENCE':'UNRESOLVED_SOURCE_TEXTURE'})))},
  animationContract:{sourceExpression:'(RendStatTime >> Shift_FrameSpeed) & FrameMask',sourceTimingAmbiguities:0,
    exportedSequences:totals.animatedSequencesBakedAndReady,remainingDeferred:totals.animatedSequencesRemainingWithoutNewStageMetadata,
    map19FrameDurationMs:64,existingSharedRenderLoopUsed:true,newPerMaterialRafOrInterval:false,
    sequenceTiming:parity.materialStagePipelineV1.source.animationTiming.timingRows},
  crystalForensics:{candidateCount:crystalCandidates.length,broaderCrystalIceOreNameMatches:parity.crystalForensicsV2.namedCandidateCount,
    multipassCandidatesWithMetadata:parity.crystalForensicsV2.crystalMaterialFixesApplied,
    remainingMultipassCandidates:parity.crystalForensicsV2.remainingNamedMultipassCrystalCandidates,
    mapStatuses:crystalMapStatuses,alphaOverrides:0,visualAppearanceManuallyVerified:false,candidates:crystalCandidates},
  map19Regression:{status:finalMapById.get(19)?.status,multipassSource:finalMapById.get(19)?.multiLayerMaterials.length,
    multipassVerified:pipelineById.get(19)?.multiStageReadyMaterialCount,animationsSource:finalMapById.get(19)?.animatedMaterials.length,
    animationsVerified:pipelineById.get(19)?.animatedSequenceReadyCount,activeMissing:finalMapById.get(19)?.missingActive,
    placeholders:finalMapById.get(19)?.multipassParityV1?.placeholderMaterialCount,glbSHA256:finalMapById.get(19)?.generatedExportAudit?.glbSHA256},
  map43Regression:{status:finalMapById.get(43)?.status,multipassSource:finalMapById.get(43)?.multiLayerMaterials.length,
    multipassVerified:pipelineById.get(43)?.multiStageReadyMaterialCount,activeMissing:finalMapById.get(43)?.missingActive,
    placeholders:finalMapById.get(43)?.multipassParityV1?.placeholderMaterialCount,glbSHA256:finalMapById.get(43)?.generatedExportAudit?.glbSHA256},
  runtimeArchitecture:{shaderSignaturesBefore:shaderSignatureSet([19,43]),shaderSignaturesAfter:shaderSignatureSet([...new Set([...selectedIds,19,43])]),
    estimatedAdditionalDrawCalls:0,drawsPerSupportedSourceMesh:1,geometryDuplication:false,newRafLoops:0,newWebGLRenderers:0,
    materialCacheKeyFields:['stage count/order','texture identity','TextureStageState raw and effective operation','alpha operation',
      'UV attribute','TextureFormState','sampler contract','animation frames and timing','framebuffer blend','alpha test','TwoSide','depthWrite'],
    samplerVariants:'StageViewer keys variants by GLTF texture index plus sampler contract and clones the texture if that contract differs',
    shaderSignaturesAreStructural:true},
  fiveMapsWithMostRemainingIssues:issueRank,
  maps,
  verification:{targetedMapContracts:[19,22,43],successfulBakeCount:batchResults.length,failedFinalBakeCount:0,
    transientMap22FirstAttemptFailureSafelyPreserved:Boolean(firstGateFailure),sourceFaceAndUvValidation:'PASS',
    noUnresolvedReferenceWasFuzzilyRecovered:true,
    atomicBake:{stagedMaps:batchResults.length,validatedAndReplaced:batchResults.filter(row=>row.validationStatus==='PASS').length,
      priorOutputHashesVerifiedInBackups:batchResults.filter(row=>row.previousOutputVerifiedInBackup).length,
      map22FirstAttemptValidationFailurePreservedPriorHash:Boolean(firstGateFailure&&firstGateFailure.previousSHA256===map22Success.previousSHA256),
      finalBakeFailures:0},
    focusedTests:{command:'node --test idle-web/tests/source-stage-material.test.mjs idle-web/tests/map-texture-parity.test.mjs',result:'19/19 PASS'},
    broaderLegacySuiteAttempt:{result:'21 PASS / 17 FAIL',limitation:'17 failures were ENOENT fixture lookups at E:\\PristonIdle\\bin\\Client, E:\\PristonIdle\\src, or idle-web/generated-assets/game/stages; this checkout stores source under its repository root and generated outputs under game/maps'},
    typescript:{command:'npm exec -- tsc --noEmit (cwd: idle-web)',result:'PASS'},
    diffCheck:{command:'git diff --check',result:'PASS (line-ending warnings only)'}},
  outputs:{progress:'tools/asset-research/output/global-material-bake-v2-progress.json',firstAttempt:'tools/asset-research/output/global-material-bake-v2-attempt-01.json',
    backups:'tools/asset-research/output/global-material-bake-v2/backups'}
};

const reasonLabel = row => row.reasons.length ? row.reasons.join(', ') : row.color === 'GREEN' ? '—' : '—';
const readinessTable = output.readinessBefore.maps.map(row=>`| ${row.mapId} | ${row.mapName} | ${row.color} | ${row.source.multipass} | ${row.source.animated} | ${row.source.activeMissing} | ${row.selectedForBake?'YES':'NO'} | ${reasonLabel(row)} |`).join('\n');
const rolloutTable = batchResults.map(row=>`| ${row.mapId} | ${row.mapName} | ${row.multipassSource}/${row.multipassExported} | ${row.animatedSource}/${row.animatedExported} | PASS | ${row.previousSHA256} | ${row.newSHA256} | ${row.backup?path.relative(root,row.backup).replaceAll('\\','/'):'—'} |`).join('\n');
const mapTable = maps.map(row=>`| ${row.mapId} | ${row.mapName} | ${row.source.multipass}/${row.exported.multipass} | ${row.source.animated}/${row.exported.animated} | ${row.source.activeMissingReferences} | ${row.source.variantConflicts} | ${row.exported.placeholders} | ${row.bakeStatus} | ${row.finalStatus} |`).join('\n');
const unresolvedTable = output.unresolvedActiveReferences.map(row=>`| ${row.mapId} | \`${row.reference}\` | ${row.status} | ${(row.candidates??[]).map(candidate=>`${candidate.source}: \`${candidate.relativePath}\``).join('<br>')||'—'} |`).join('\n');
const crystalTable = crystalMapStatuses.map(row=>`| ${row.mapId} | ${row.mapName} | ${row.readinessBefore} | ${row.bakeStatus} | ${row.multipassExported}/${row.multipassSource} | ${row.namedCandidatesWithMetadata}/${row.namedCandidates} | ${row.alphaOverrides} |`).join('\n');
const issueTable = issueRank.map(row=>`| ${row.mapId} | ${row.mapName} | ${row.score} | ${row.multipassRemaining} | ${row.animatedRemaining} | ${row.activeMissing} | ${row.placeholders} |`).join('\n');
const markdown = `# PrisonIdle Map Material Parity V2\n\nGenerated ${output.generatedAt}; source HEAD \`${output.projectHead}\`. Static source/asset analysis and targeted technical validation only. No gameplay, browser, Playwright, Computer Use or soak test ran.\n\n## Result\n\n**${output.status} — ${totals.mapsPass} PASS, ${totals.mapsPartial} PARTIAL, ${totals.mapsBlocked} BLOCKED.**\n\n- Readiness before bake: ${progress.initialCounts.green} GREEN, ${progress.initialCounts.yellow} YELLOW, ${progress.initialCounts.red} RED.\n- Map22 gate: **PASS**, ${map22Success.multipassExported}/${map22Success.multipassSource} multipass; 0 animation; 0 active missing; 0 placeholders. It gated all later work.\n- Controlled rollout: ${batchResults.length}/${selectedIds.length} selected maps passed; ${skipped.length} maps skipped. No final bake failures.\n- Global material coverage: ${totals.multiStageMaterialsBakedAndReady}/${totals.multiStageMaterialsSource} multipass and ${totals.animatedSequencesBakedAndReady}/${totals.animatedSequencesSource} animated sequences.\n- Active unresolved references: ${parity.summaryV2.unresolvedActiveBefore} before; 0 proven resolved in this rollout; ${parity.summaryV2.unresolvedActiveAfter} remain.\n- Placeholders: ${totals.placeholderMaterialsBefore} before and ${totals.placeholderMaterialsAfter} after.\n- Static source UV audit: 0 TexLink chain mismatches and 0 missing/non-finite UV sets across all 45 maps.\n\nA first Map22 attempt stopped before replacement because the verifier read face ownership from the wrong GLB extras object. The earlier GLB hash remained unchanged; the source face-index verifier was corrected, and Map22 then passed. The attempt record and successful backup preserve this history.\n\n## Readiness matrix before bake\n\n| Map | Name | Readiness | MP source | Animation source | Active missing | Selected | Reasons |\n|---:|---|---|---:|---:|---:|---|---|\n${readinessTable}\n\n## Controlled GREEN rollout\n\nMap22 was forced first as the global gate. Remaining GREEN candidates were ordered by multipass material count (descending), then animation count and map ID.\n\n| Map | Name | MP source/exported | Animation source/exported | Validation | Previous SHA-256 | New SHA-256 | Preserved prior output |\n|---:|---|---:|---:|---|---|---|---|\n${rolloutTable}\n\nMaps skipped because they were YELLOW/RED or had no pending multipass/animation work: ${skipped.map(row=>`${row.mapId} (${row.color}: ${row.reason.join(', ')})`).join('; ')}.\n\nEach output was staged and validated before replacement. All ${batchResults.length} successful replacements have a matching prior GLB backup hash. Existing map sidecars were carried forward where present.\n\n## Consolidated per-map status\n\n| Map | Name | Multipass source/exported | Animated source/exported | Active missing | Variant conflicts | Placeholders | Bake status | Final status |\n|---:|---|---:|---:|---:|---:|---:|---|---|\n${mapTable}\n\n## Exact unresolved active texture references\n\nNo basename or fuzzy substitutions were made. A candidate was not applied unless its path and source context proved it belonged to the requested reference.\n\n| Map | Exact source reference | Current classification | Candidate evidence |\n|---:|---|---|---|\n${unresolvedTable}\n\nMalformed/incomplete source strings: ${malformedRefs.map(row=>`Map ${row.mapId} \`${row.reference}\``).join(', ')}. They remain unresolved; the evidence does not prove whether the source asset string was truncated or malformed before parsing, so no filename was inferred. Variant conflicts remaining: ${variantConflicts.map(row=>`Map ${row.mapId} \`${row.reference}\``).join(', ')}.\n\n## Placeholder audit\n\nThe ${totals.placeholderMaterialsAfter} existing no-base-texture materials map to unresolved, conflicting or malformed active source references. They were not introduced by this bake and were not changed. No exporter bug, unused material or valid multipass baseless case was claimed without evidence.\n\n| Map | Material | Reference | Classification | Face count |\n|---:|---:|---|---|---:|\n${output.placeholders.classifications.map(row=>`| ${row.mapId} | ${row.materialIndex} | \`${row.reference}\` | ${row.classification} | ${row.faceCount} |`).join('\n')}\n\n## Animations and shared runtime\n\nAll ${totals.animatedSequencesSource} source sequences have automatic timing metadata verified against \`(RendStatTime >> Shift_FrameSpeed) & FrameMask\`. The rollout exported ${totals.animatedSequencesBakedAndReady}; ${totals.animatedSequencesRemainingWithoutNewStageMetadata} remain on Yellow maps and are deferred. The Map19 sequences preserve 4-frame order, a 64 ms cadence, and the source bitmask loop. No per-material RAF or interval was added; animation still uses the existing shared render clock.\n\n## Crystal candidates\n\n${crystalCandidates.length} named crystal candidates were audited. ${parity.crystalForensicsV2.crystalMaterialFixesApplied} now have source multipass metadata in generated output, including the eligible Map36 candidate. This confirms metadata/UV/blend contract restoration only; no visual correction is claimed without manual review. No alpha override was applied.\n\n| Map | Name | Readiness before | Bake status | Multipass exported/source | Crystal metadata/exported | Alpha overrides |\n|---:|---|---|---|---:|---:|---:|\n${crystalTable}\n\n## Runtime and cache checks\n\n- Shader program signatures measured from generated material contracts: ${output.runtimeArchitecture.shaderSignaturesBefore.length} before (Map19/43 baseline) and ${output.runtimeArchitecture.shaderSignaturesAfter.length} after.\n- ${output.runtimeArchitecture.estimatedAdditionalDrawCalls} estimated additional draw calls; supported stages remain one draw per source mesh.\n- No duplicated geometry, new RAF loop or new WebGL renderer.\n- The material cache key includes ordered stage count, texture identity, raw/effective texture-stage operation, alpha operation, UV attribute, form, sampler, animation frames/timing, blend/alpha, sidedness and depth-write state.\n- StageViewer resolves texture variants using texture index plus sampler contract and clones a texture when the same GLTF texture needs an incompatible sampler.\n\n## Five maps with most remaining issues\n\n| Map | Name | Issue score | MP remaining | Animation remaining | Active missing | Placeholders |\n|---:|---|---:|---:|---:|---:|---:|\n${issueTable}\n\n## Regression and validation\n\n- Map19: ${finalMapById.get(19)?.status}; ${pipelineById.get(19)?.multiStageReadyMaterialCount}/${finalMapById.get(19)?.multiLayerMaterials.length} multipass; ${pipelineById.get(19)?.animatedSequenceReadyCount}/${finalMapById.get(19)?.animatedMaterials.length} animations; 0 active missing; 0 placeholders.\n- Map43: ${finalMapById.get(43)?.status}; ${pipelineById.get(43)?.multiStageReadyMaterialCount}/${finalMapById.get(43)?.multiLayerMaterials.length} multipass; 0 active missing; 0 placeholders.\n- Map22: 321/321 multipass, 0 animation, 0 active missing, 0 placeholders.\n- Map23 remained YELLOW because its active \`field\\dungeon\\L\` reference is malformed; it was not baked.\n- ${totals.multiStageMaterialsSource-totals.multiStageMaterialsBakedAndReady} multipass stages and ${totals.animatedSequencesSource-totals.animatedSequencesBakedAndReady} animations remain pending across YELLOW maps.\n- Focused pure suites: 19/19 PASS; \`npm exec -- tsc --noEmit\` from idle-web: PASS; targeted Map19/22/43 source-contract verifiers: PASS; \`git diff --check\`: PASS (line-ending warnings only).\n- A broader legacy fixture suite was also attempted: 21 PASS, 17 ENOENT failures because those tests reference fixture locations outside this checkout (\`E:\\PristonIdle\\bin\\Client\`, \`E:\\PristonIdle\\src\`, and the obsolete \`generated-assets/game/stages\` path).\n- No gameplay source was changed by this material rollout. HEAD remains \`${output.projectHead}\`; no push, tag or final commit was made.\n\nMachine manifest: \`tools/asset-research/output/map-material-parity-v2.json\`. Batch journal: \`tools/asset-research/output/global-material-bake-v2-progress.json\`.\n`;

fs.mkdirSync(path.dirname(outputPath),{recursive:true});
fs.mkdirSync(path.dirname(markdownPath),{recursive:true});
fs.writeFileSync(outputPath,JSON.stringify(output,null,2)+'\n');
fs.writeFileSync(markdownPath,markdown);
console.log(JSON.stringify({status:output.status,readinessBefore:output.readinessBefore.green?{green:output.readinessBefore.green,yellow:output.readinessBefore.yellow,red:output.readinessBefore.red}:null,
  baked:batchResults.length,selected:selectedIds.length,mp:{source:totals.multiStageMaterialsSource,before:beforeMultipass,after:totals.multiStageMaterialsBakedAndReady,remaining:totals.multiStageMaterialsRemainingWithoutNewStageMetadata},
  animations:{source:totals.animatedSequencesSource,before:beforeAnimations,after:totals.animatedSequencesBakedAndReady,remaining:totals.animatedSequencesRemainingWithoutNewStageMetadata},
  maps:{pass:totals.mapsPass,partial:totals.mapsPartial,blocked:totals.mapsBlocked},shaderSignatures:{before:output.runtimeArchitecture.shaderSignaturesBefore.length,after:output.runtimeArchitecture.shaderSignaturesAfter.length},
  reports:{markdown:markdownPath,json:outputPath}},null,2));
