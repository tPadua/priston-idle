import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {parseStageSmd} from './stage-height.mjs';
import {exportStage, buildClientTextureFileIndex} from './export-stage19.mjs';
import {verifyMapStageSourceContract} from './verify-map-stage-source-contract.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const reportPath = path.join(root, 'tools/asset-research/output/map-texture-parity-v2.json');
const catalogPath = path.join(root, 'tools/asset-research/output/map-master-catalog.json');
const mapArgument = process.argv.slice(2).find(argument => argument.startsWith('--maps='));
const requestedMapIds = mapArgument ? [...new Set(mapArgument.slice('--maps='.length).split(',').map(Number))] : null;
if (requestedMapIds && (!requestedMapIds.length || requestedMapIds.some(id => !Number.isInteger(id) || id < 0 || id > 44))) {
  throw new Error('Usage: node tools/priston-data/bake-map-stages-atomic.mjs [--maps=<comma-separated map ids>]');
}
const progressPath = path.join(root, 'tools/asset-research/output/global-material-bake-v2-progress.json');
const mapsRoot = path.join(root, 'idle-web/generated-assets/game/maps');
const backupRoot = path.join(root, 'tools/asset-research/output/global-material-bake-v2/backups');
const supportedForms = new Set([0,1,2,3,4,...Array.from({length:13},(_,i)=>i+6)]);
const supportedOperations = new Set([0,4,7]);
const report = JSON.parse(fs.readFileSync(reportPath, 'utf8'));
const catalog = JSON.parse(fs.readFileSync(catalogPath, 'utf8'));
const auditByMap = new Map(report.maps.map(row => [row.mapId,row]));
const pipelineByMap = new Map(report.materialStagePipelineV1.maps.map(row => [row.mapId,row]));
const catalogByMap = new Map(catalog.maps.map(row => [row.mapId,row]));
const mapMatrix = [];
const unresolvedByMap = new Map();
for (const ref of report.exactUnresolvedActiveReferences ?? []) {
  const list = unresolvedByMap.get(ref.mapId) ?? [];
  list.push(ref);
  unresolvedByMap.set(ref.mapId,list);
}
const alphaReviewByMap = new Map();
for (const row of report.alphaAudit?.suspicious ?? []) {
  const rows = alphaReviewByMap.get(row.mapId) ?? [];
  rows.push(row);
  alphaReviewByMap.set(row.mapId, rows);
}
const timingByMap = new Map();
for (const row of report.materialStagePipelineV1.source.animationTiming.timingRows ?? []) {
  const list = timingByMap.get(row.mapId) ?? [];
  list.push(row);
  timingByMap.set(row.mapId,list);
}

function hashFile(filePath) {
  if (!fs.existsSync(filePath)) return null;
  return crypto.createHash('sha256').update(fs.readFileSync(filePath)).digest('hex');
}

function classifyReadiness() {
  for (const map of report.maps) {
    const pipeline = pipelineByMap.get(map.mapId);
    const unresolved = unresolvedByMap.get(map.mapId) ?? [];
    const activeRefs = map.references.filter(row => row.active);
    const activeDecodeFailures = activeRefs.filter(row => /DECODE|IMAGE_READ|CORRUPT/i.test(row.resolutionStatus ?? '') || row.runtimeReady === false && row.resolutionStatus === 'DECODE_FAILED').length;
    const activeUnsupportedFormats = activeRefs.filter(row => /UNSUPPORTED_FORMAT/i.test(row.resolutionStatus ?? '')).length;
    const unsupportedStageMaterials = map.multiLayerMaterials.filter(material => {
      const count = material.textureCounter;
      return !material.sourceTextureStageState.slice(0,count).every(value => supportedOperations.has(value))
        || !material.sourceTextureFormState.slice(0,count).every(value => supportedForms.has(value));
    });
    const mapUv = report.materialStagePipelineV1.source.sourceMaps.find(row => row.mapId === map.mapId);
    const sequences = timingByMap.get(map.mapId) ?? [];
    const animationAmbiguities = map.animatedMaterials.filter(material => {
      const timing = sequences.find(row => row.materialIndex === material.materialIndex);
      return !timing || timing.automatic !== true || timing.frameCount !== material.animationFrames
        || timing.frameMask !== timing.frameCount - 1 || timing.shiftFrameSpeed < 0 || timing.shiftFrameSpeed > 31;
    });
    const currentPipeline = pipelineByMap.get(map.mapId);
    const currentPlaceholders = map.generatedExportAudit?.placeholderMaterialCount ?? 0;
    const activeVariantConflicts = unresolved.filter(row => row.status === 'VARIANT_CONFLICT');
    const hardSourceFailure = unsupportedStageMaterials.length > 0
      || (mapUv && (mapUv.texLinkChainMismatches > 0 || mapUv.missingOrNonFiniteUvSets > 0));
    const yellowReasons = [];
    if (map.missingActive > 0) yellowReasons.push('ACTIVE_TEXTURE_UNRESOLVED');
    if (activeDecodeFailures > 0) yellowReasons.push('ACTIVE_TEXTURE_DECODE_FAILURE');
    if (activeUnsupportedFormats > 0) yellowReasons.push('ACTIVE_UNSUPPORTED_TEXTURE_FORMAT');
    if (unresolved.some(row => row.status === 'REFERENCE_MALFORMED')) yellowReasons.push('MALFORMED_ACTIVE_REFERENCE');
    if (activeVariantConflicts.length > 0) yellowReasons.push('ACTIVE_VARIANT_CONFLICT');
    if (unresolved.some(row => row.status === 'RECOVERY_CANDIDATE_EXACT')) yellowReasons.push('UNPROVEN_RECOVERY_CANDIDATE');
    if (animationAmbiguities.length > 0) yellowReasons.push('ANIMATION_CONTRACT_INCOMPLETE');
    const alphaReviewRows = alphaReviewByMap.get(map.mapId) ?? [];
    const alphaReviewBlockingCount = alphaReviewRows.filter(row =>
      !Number.isInteger(row.sourceFlags?.blendType) || row.sourceFlags.blendType < 0 || row.sourceFlags.blendType > 6
      || !Number.isFinite(row.sourceFlags?.transparency)).length;
    if (alphaReviewBlockingCount > 0) yellowReasons.push('UNSUPPORTED_ALPHA_RENDER_STATE');
    if (currentPlaceholders > 0) yellowReasons.push('EXISTING_PLACEHOLDER_MATERIAL');
    const color = hardSourceFailure ? 'RED' : yellowReasons.length ? 'YELLOW' : 'GREEN';
    const mapDirectory = path.join(mapsRoot,String(map.mapId));
    const metadataPath = path.join(mapDirectory,'metadata.json');
    const currentMetadata = fs.existsSync(metadataPath) ? JSON.parse(fs.readFileSync(metadataPath,'utf8')) : {};
    const multipassSource = map.multiLayerMaterials.length;
    const animationSource = map.animatedMaterials.length;
    const multipassReady = currentPipeline?.multiStageReadyMaterialCount ?? 0;
    const animationReady = currentPipeline?.animatedSequenceReadyCount ?? 0;
    mapMatrix.push({mapId:map.mapId,mapName:map.mapName,color,yellowReasons,
      source:{multipass:multipassSource,animated:animationSource,activeTextureReferences:map.activeTextureReferences,
        activeMissing:map.missingActive,activeDecodeFailures,activeUnsupportedFormats,
        activeVariantConflicts:activeVariantConflicts.length,malformedActiveReferences:unresolved.filter(row=>row.status==='REFERENCE_MALFORMED').length,
        stageStatesSupported:unsupportedStageMaterials.length===0,animationTimingSourceBacked:animationAmbiguities.length===0,
        animationTimingAmbiguities:animationAmbiguities.length,uvChainMismatches:mapUv?.texLinkChainMismatches??null,
        invalidUvSets:mapUv?.missingOrNonFiniteUvSets??null},
      advisories:{sourceAlphaDistributionReviews:alphaReviewRows.length,
        sourceAlphaDistributionBlocking:alphaReviewBlockingCount>0,
        sourceAlphaDistributionBlockingCount:alphaReviewBlockingCount,
        rationale:'Image alpha coverage alone does not select blending; the serialized material render contract is checked against the C++ source during atomic bake validation.'},
      current:{multipassReady,animationReady,materialStagesVersion:currentMetadata.materialStagesVersion??null,
        placeholders:currentPlaceholders,stageGlbSHA256:hashFile(path.join(mapDirectory,'stage.glb'))},
      selectedForBake:color==='GREEN'&&(multipassReady<multipassSource||animationReady<animationSource)});
  }
  return mapMatrix;
}

function saveProgress(extra = {}) {
  const matrixById = new Map(mapMatrix.map(row=>[row.mapId,row]));
  const result = {
    schemaVersion:1,report:'global-material-bake-v2-progress',projectHead:report.projectHead,
    generatedAt:new Date().toISOString(),phase:'CONTROLLED_GREEN_ROLLOUT',
    readiness:{green:mapMatrix.filter(row=>row.color==='GREEN').length,yellow:mapMatrix.filter(row=>row.color==='YELLOW').length,
      red:mapMatrix.filter(row=>row.color==='RED').length,maps:mapMatrix},
    selectedMaps:selection.map(id=>({mapId:id,mapName:matrixById.get(id)?.mapName??null})),
    results: progress.results, ...extra
  };
  fs.mkdirSync(path.dirname(progressPath),{recursive:true});
  fs.writeFileSync(progressPath,JSON.stringify(result,null,2)+'\n');
}

function safeRemoveStaging(stagingDir) {
  const resolved = path.resolve(stagingDir);
  const expectedParent = path.resolve(mapsRoot);
  if (path.dirname(resolved)!==expectedParent || !path.basename(resolved).startsWith('.global-material-bake-v2-staging-')) {
    throw new Error(`refusing to remove unexpected staging path: ${resolved}`);
  }
  if (fs.existsSync(resolved)) fs.rmSync(resolved,{recursive:true,force:true});
}

function preserveMapSidecars(currentDir,stagingDir) {
  if (!fs.existsSync(currentDir)) return [];
  const copied=[];
  for (const name of fs.readdirSync(currentDir)) {
    if (['stage.glb','metadata.json','textures'].includes(name)) continue;
    const source=path.join(currentDir,name), target=path.join(stagingDir,name);
    if (fs.existsSync(target)) throw new Error(`staged output unexpectedly contains sidecar ${name}`);
    fs.cpSync(source,target,{recursive:true,errorOnExist:true,force:false});
    copied.push(name);
  }
  return copied;
}

function nextBackupPath(mapId,previousHash) {
  fs.mkdirSync(backupRoot,{recursive:true});
  const base=path.join(backupRoot,`map-${mapId}-${previousHash?.slice(0,12)??'no-prior'}-${Date.now()}`);
  if (fs.existsSync(base)) throw new Error(`backup destination already exists: ${base}`);
  return base;
}

function bakeOneMap(mapId,clientFileIndex) {
  const sourceMap=catalogByMap.get(mapId), audit=auditByMap.get(mapId), matrixRow=mapMatrix.find(row=>row.mapId===mapId);
  if (!sourceMap||!audit||!matrixRow) throw new Error(`map ${mapId} missing source, audit, or readiness row`);
  if (matrixRow.color!=='GREEN') throw new Error(`map ${mapId} is ${matrixRow.color}; it cannot enter the Green bake batch`);
  const sourceFile=path.join(root,sourceMap.stageSourcePath);
  const sourceStage=parseStageSmd(sourceFile);
  const currentDir=path.join(mapsRoot,String(mapId));
  const stagingDir=path.join(mapsRoot,`.global-material-bake-v2-staging-${mapId}-${process.pid}-${Date.now()}`);
  const previousHash=hashFile(path.join(currentDir,'stage.glb'));
  const oldMetadata=fs.existsSync(path.join(currentDir,'metadata.json'))?JSON.parse(fs.readFileSync(path.join(currentDir,'metadata.json'),'utf8')):{};
  const started=Date.now();
  fs.mkdirSync(stagingDir,{recursive:false});
  try {
    const metadata=exportStage({stage:sourceStage,sourceFile,outputDir:stagingDir,mapId,mapName:sourceMap.displayName,clientFileIndex});
    const verified=verifyMapStageSourceContract({mapId,outputDir:stagingDir,sourceStage,mapAudit:audit});
    const expectedMultipass=audit.multiLayerMaterials.length;
    const expectedAnimation=audit.animatedMaterials.length;
    if (verified.multipassCount!==expectedMultipass||verified.animationCount!==expectedAnimation) throw new Error(`map ${mapId} count gate mismatch`);
    const sidecars=preserveMapSidecars(currentDir,stagingDir);
    const backup=fs.existsSync(currentDir)?nextBackupPath(mapId,previousHash):null;
    if (backup) fs.renameSync(currentDir,backup);
    try {
      fs.renameSync(stagingDir,currentDir);
    } catch (error) {
      if (backup&&fs.existsSync(backup)&&!fs.existsSync(currentDir)) fs.renameSync(backup,currentDir);
      throw error;
    }
    let finalVerification;
    try {
      finalVerification=verifyMapStageSourceContract({mapId,outputDir:currentDir,sourceStage,mapAudit:audit});
      if (finalVerification.glbSHA256!==verified.glbSHA256) throw new Error(`map ${mapId} GLB hash changed during atomic replacement`);
    } catch (error) {
      const failed=path.join(mapsRoot,`.global-material-bake-v2-staging-${mapId}-failed-${process.pid}-${Date.now()}`);
      fs.renameSync(currentDir,failed);
      if (backup&&fs.existsSync(backup)) fs.renameSync(backup,currentDir);
      safeRemoveStaging(failed);
      throw error;
    }
    return {mapId,mapName:sourceMap.displayName,bakeStatus:'PASS',validationStatus:'PASS',
      multipassSource:expectedMultipass,multipassExported:verified.multipassCount,
      animatedSource:expectedAnimation,animatedExported:verified.animationCount,
      activeMissing:audit.missingActive,placeholders:verified.placeholders,stageCounts:verified.stageCounts,
      glbBytes:metadata.glb.size,previousSHA256:previousHash,newSHA256:metadata.glb.sha256,
      previousMetadataStagesVersion:oldMetadata.materialStagesVersion??null,backup,sidecarsPreserved:sidecars,
      sourceFile:path.relative(root,sourceFile).replaceAll('\\','/'),outputDirectory:path.relative(root,currentDir).replaceAll('\\','/'),
      durationMs:Date.now()-started};
  } catch (error) {
    safeRemoveStaging(stagingDir);
    throw error;
  }
}

const progress={results:[]};
const selection=[];
let workSelection=[];
classifyReadiness();
const initialCounts={green:mapMatrix.filter(row=>row.color==='GREEN').length,yellow:mapMatrix.filter(row=>row.color==='YELLOW').length,red:mapMatrix.filter(row=>row.color==='RED').length};
const required=mapMatrix.filter(row=>row.selectedForBake).sort((a,b)=>b.source.multipass-a.source.multipass||a.source.animated-b.source.animated||a.mapId-b.mapId).map(row=>row.mapId);
if (requestedMapIds) {
  const invalid = requestedMapIds.filter(id => {
    const row = mapMatrix.find(item => item.mapId === id);
    return !row?.selectedForBake || row.color !== 'GREEN';
  });
  if (invalid.length) throw new Error(`requested maps are not Green pending bake candidates: ${invalid.join(', ')}`);
  const previousProgress = JSON.parse(fs.readFileSync(progressPath, 'utf8'));
  if (previousProgress.globalGate !== 'MAP22_PASS_GREEN_BATCH_COMPLETE') throw new Error('targeted recovery requires the completed prior Map22 Green rollout record');
  progress.results.push(...previousProgress.results);
  selection.push(...previousProgress.selectedMaps.map(row => row.mapId));
  const alreadyBaked = requestedMapIds.filter(id => progress.results.some(row => row.mapId === id && row.bakeStatus === 'PASS'));
  if (alreadyBaked.length) throw new Error(`requested maps already have successful rollout records: ${alreadyBaked.join(', ')}`);
  workSelection = [...requestedMapIds];
  const map22Gate = verifyMapStageSourceContract({mapId:22,mapAudit:auditByMap.get(22)});
  if (map22Gate.status !== 'PASS' || map22Gate.multipassCount !== 321) throw new Error('existing Map22 regression gate failed before targeted recovery');
  selection.push(...workSelection);
  saveProgress({initialCounts,globalGate:'MAP22_EXISTING_OUTPUT_REVALIDATED_TARGETED_RECOVERY',batchesStarted:0,
    targetedMapIds:workSelection});
} else {
  if (!required.includes(22)) throw new Error('Map22 is not a Green bake candidate; refusing to continue rollout');
  workSelection = [22,...required.filter(id=>id!==22)];
  selection.push(...workSelection);
  saveProgress({initialCounts,globalGate:'WAITING_FOR_MAP22',batchesStarted:0});
}
console.log(JSON.stringify({readiness:initialCounts,readinessMatrixPath:path.relative(root,progressPath).replaceAll('\\','/'),
  selectedMapIds:selection,workMapIds:workSelection,map22:{sourceMultipass:mapMatrix.find(row=>row.mapId===22).source.multipass,
    sourceAnimations:mapMatrix.find(row=>row.mapId===22).source.animated,activeMissing:mapMatrix.find(row=>row.mapId===22).source.activeMissing}},null,2));

const clientFileIndex=buildClientTextureFileIndex();
console.log(JSON.stringify({primaryTextureIndexFiles:clientFileIndex.size,loadedOnce:true}));
for (let index=0;index<workSelection.length;index++) {
  const mapId=workSelection[index];
  try {
    const result=bakeOneMap(mapId,clientFileIndex);
    progress.results.push(result);
    if (mapId===22) progress.globalGate='MAP22_PASS_CONTINUE_GREEN_BATCH';
    saveProgress({initialCounts,globalGate:progress.globalGate??'MAP22_PASS_CONTINUE_GREEN_BATCH',batchesStarted:index+1});
    console.log(JSON.stringify({event:'MAP_BAKE_PASS',completed:index+1,total:workSelection.length,...result}));
  } catch (error) {
    const failure={mapId,mapName:mapMatrix.find(row=>row.mapId===mapId)?.mapName,bakeStatus:mapId===22?'MAP22_GATE_FAILED':'BAKE_FAILED',
      validationStatus:'FAIL',error:error?.stack??String(error),previousSHA256:hashFile(path.join(mapsRoot,String(mapId),'stage.glb'))};
    progress.results.push(failure);
    progress.globalGate=mapId===22?'STOPPED_MAP22_GATE_FAILED':'MAP22_PASSED_LOCAL_MAP_FAILURE_CONTINUED';
    saveProgress({initialCounts,globalGate:progress.globalGate,batchesStarted:index+1});
    console.error(JSON.stringify({event:'MAP_BAKE_FAIL',...failure}));
    if (mapId===22) process.exit(1);
  }
}
progress.globalGate='MAP22_PASS_GREEN_BATCH_COMPLETE';
saveProgress({initialCounts,globalGate:progress.globalGate,batchesStarted:selection.length,targetedMapIds:requestedMapIds??null});
console.log(JSON.stringify({event:'GREEN_BATCH_COMPLETE',progressPath:path.relative(root,progressPath).replaceAll('\\','/'),
  greenBefore:initialCounts.green,yellowBefore:initialCounts.yellow,redBefore:initialCounts.red,
  selected:selection.length,processed:workSelection.length,passed:progress.results.filter(row=>row.bakeStatus==='PASS').length,
  failed:progress.results.filter(row=>row.bakeStatus==='BAKE_FAILED').length,
  globalGate:progress.globalGate},null,2));
