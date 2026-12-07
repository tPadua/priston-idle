import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { resolveMonsterInx } from './resolve-monster-inx.mjs';
import { parseMonsterInx } from './parse-monster-inx.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const generatedRoot = path.join(root, 'idle-web', 'generated-assets');
const indexPath = path.join(generatedRoot, 'game', 'monster-production-index.json');
const outputPath = path.join(root, 'tools', 'asset-research', 'output', 'monster-master-catalog.json');
const webOutputPath = path.join(generatedRoot, 'game', 'monster-master-catalog.json');
const textureAuditPath = path.join(root, 'tools', 'asset-research', 'output', 'monster-texture-issues.json');
const motionAuditPath = path.join(root, 'tools', 'asset-research', 'output', 'monster-motion-audit.json');

const readJson = file => JSON.parse(fs.readFileSync(file, 'utf8'));
const relative = file => path.relative(root, file).replaceAll(path.sep, '/');
const title = value => value
  .replace(/[-_]+/g, ' ')
  .replace(/\b\w/g, character => character.toUpperCase())
  .replace(/\bDpr\b/g, 'D-Pike')
  .replace(/\bDfi\b/g, 'D-Fighter');
const finiteArray = value => Array.isArray(value) && value.length === 3 && value.every(Number.isFinite) ? value : null;

function siblingFiles(sourceModel) {
  const directory = path.join(root, path.dirname(sourceModel));
  if (!fs.existsSync(directory)) return { smb: [], inx: null };
  const files = fs.readdirSync(directory).filter(file => /\.smb$/i.test(file));
  return {
    smb: files.map(file => path.posix.join(path.dirname(sourceModel).replaceAll('\\', '/'), file)).sort(),
    inx: resolveMonsterInx(root, sourceModel),
  };
}

const textureAudit = fs.existsSync(textureAuditPath) ? readJson(textureAuditPath) : null;
const textureAuditById = new Map((textureAudit?.candidates ?? []).filter(candidate => candidate.auditStatus !== 'PASS' && (candidate.summary?.missing ?? 0) > 0).map(candidate => [candidate.candidateId, candidate]));
const motionAudit = fs.existsSync(motionAuditPath) ? readJson(motionAuditPath) : null;
const motionAuditById = new Map((motionAudit?.records ?? []).map(candidate => [candidate.candidateId, candidate]));

function textureRows(asset, entry, candidateRoot, auditCandidate = null) {
  const source = asset?.sourceTextures ?? entry.sourceAssetIssue?.textureReferences?.map(item => item.originalReference) ?? [];
  const generated = asset?.generatedTextures ?? [];
  const issues = entry.sourceAssetIssue?.textureReferences ?? [];
  const audits = auditCandidate?.textureReferences ?? [];
  return source.map((originalPath, index) => {
    const issue = issues[index];
    const audit = audits[index] ?? (issue ? audits.find(item => item.originalReference === originalPath) : null);
    const metadata = asset?.textures?.[index] ?? (asset?.texture && index === 0 ? asset.texture : null);
    const exportedPath = generated[index] ?? null;
    const resolved = Boolean(asset?.texture && exportedPath);
    return {
      originalSourcePath: originalPath,
      exportedRuntimePath: exportedPath,
      resolved,
      width: metadata?.width ?? null,
      height: metadata?.height ?? null,
      format: metadata?.innerFormat ?? metadata?.wrapper ?? null,
      alpha: metadata?.alphaMode ? metadata.alphaMode !== 'OPAQUE' : null,
      issueClassification: resolved ? 'RESOLVED' : (audit?.classification ?? issue?.issueSubtype ?? (entry.valid ? 'OTHER_SOURCE_ISSUE' : 'SOURCE_TEXTURE_MISSING')),
      details: issue ?? null,
      audit: audit ?? null,
      runtimeUrl: exportedPath ? `/api/generated-monsters/${entry.candidateId}/${path.basename(exportedPath)}` : null,
      sourceAssetRoot: candidateRoot,
    };
  });
}

function motionRows(asset, sourceMotionIndex = [], sourceFile = null) {
  const catalog = sourceMotionIndex.length ? sourceMotionIndex.map(motion => ({ ...motion, sourceFile })) : (asset?.motionCatalog ?? []);
  return catalog.map(motion => ({
    name: motion.name,
    id: motion.id,
    sourceFile: asset?.sourceModel ?? null,
    start: motion.start ?? motion.startFrame ?? 0,
    end: motion.end ?? motion.endFrame ?? 0,
    frameStart: motion.startFrame ?? motion.start ?? null,
    frameEnd: motion.endFrame ?? motion.end ?? null,
    ticksPerFrame: motion.frameUnit ?? null,
    loop: motion.repeat ?? motion.type === 'looping',
    type: motion.type ?? null,
    state: motion.state ?? null,
    absoluteStart: motion.absoluteStart ?? null,
    absoluteEnd: motion.absoluteEnd ?? null,
    valid: Number.isFinite(motion.start ?? motion.startFrame) && Number.isFinite(motion.end ?? motion.endFrame) && (motion.start ?? motion.startFrame) <= (motion.end ?? motion.endFrame),
  }));
}

function buildEntry(entry) {
  const candidateRoot = path.join(generatedRoot, 'game', entry.assetRoot ?? `monsters/${entry.candidateId}`);
  const assetFile = path.join(candidateRoot, 'asset.json');
  const wrapper = fs.existsSync(assetFile) ? readJson(assetFile) : null;
  const asset = wrapper?.asset ?? null;
  const sourceModel = entry.source?.sourceModel ?? asset?.sourceModel ?? null;
  const siblings = sourceModel ? siblingFiles(sourceModel) : { smb: [], inx: null };
  const sourceName = sourceModel ? path.basename(sourceModel, path.extname(sourceModel)) : entry.candidateId.split('-').at(-1);
  const displayName = title(sourceName);
  const auditCandidate = textureAuditById.get(entry.candidateId) ?? null;
  const motionCandidate = motionAuditById.get(entry.candidateId) ?? null;
  const textures = textureRows(asset, entry, entry.assetRoot ?? null, auditCandidate);
  const sourceMotionIndex = siblings.inx ? parseMonsterInx(path.join(root, siblings.inx)) : [];
  const motions = motionRows(asset, sourceMotionIndex, siblings.inx);
  const bounds = asset?.physiqueSummary?.boundingBox ?? asset?.motionValidation?.find(item => item.bounds)?.bounds ?? null;
  const geometryObjects = Array.isArray(asset?.geometry?.objects) ? asset.geometry.objects : [];
  const convertedBounds = geometryObjects.reduce((acc, object) => {
    const box = object.rawBoundingBox;
    if (!box) return acc;
    for (let i = 0; i < 3; i++) { acc.min[i] = Math.min(acc.min[i], box.min[i]); acc.max[i] = Math.max(acc.max[i], box.max[i]); }
    return acc;
  }, { min: [Infinity, Infinity, Infinity], max: [-Infinity, -Infinity, -Infinity] });
  const validConvertedBounds = convertedBounds && convertedBounds.min.every(Number.isFinite) ? convertedBounds : null;
  const sizes = bounds?.size ?? (bounds?.min && bounds?.max ? bounds.max.map((value, i) => value - bounds.min[i]) : null);
  const scales = [...new Map(geometryObjects.map(object => [JSON.stringify(object.scale ?? []), object.scale])).values()];
  const textureStatus = textures.length === 0 ? 'NO_TEXTURE_REFS' : textures.every(texture => texture.resolved) ? 'RESOLVED' : 'SOURCE_TEXTURE_ISSUE';
  const animationStatus = motions.length ? 'ANIMATED' : (asset?.runtimeMode?.startsWith('BIND') ? 'BIND_POSE' : 'STATIC');
  const materials = Array.from({ length: asset?.geometry?.materials ?? 0 }, (_, materialIndex) => ({
    materialIndex,
    primaryTexture: textures[materialIndex]?.originalSourcePath ?? textures[0]?.originalSourcePath ?? null,
    twoSided: 'UNKNOWN',
    alphaTest: 'UNKNOWN',
    alphaBlend: 'UNKNOWN',
    additive: 'UNKNOWN',
    selfIllum: 'UNKNOWN',
    wrap: asset?.texture?.filters ?? null,
    sourceBacked: false,
    notes: 'Only flags proven by the serialized SMD/texture pipeline are populated.',
  }));
  return {
    candidateId: entry.candidateId,
    assetRoot: entry.assetRoot ?? `monsters/${entry.candidateId}`,
    displayName,
    sourceName,
    sourceDir: sourceModel ? path.dirname(sourceModel).replaceAll('\\', '/') : null,
    sourceModel,
    associatedSmbFiles: siblings.smb,
    inxPath: siblings.inx,
    sourceTextureRefs: textures.map(texture => texture.originalSourcePath),
    runtimeMode: asset?.runtimeMode ?? entry.runtimeMode ?? 'UNKNOWN',
    productionStatus: entry.status ?? 'UNKNOWN',
    auditStatus: entry.auditStatus ?? null,
    valid: Boolean(entry.valid && asset),
    textureStatus,
    materialStatus: materials.length ? 'AUDITED' : 'NONE',
    animationStatus,
    geometry: {
      objects: Array.isArray(asset?.geometry?.objects) ? geometryObjects.length : Number(asset?.geometry?.objects ?? 0),
      vertices: asset?.geometry?.vertices ?? null,
      triangles: asset?.geometry?.triangles ?? null,
      materials: asset?.geometry?.materials ?? materials.length,
      nonFinite: asset?.physiqueNonFinite ?? 0,
    },
    bounds: {
      raw: validConvertedBounds,
      converted: bounds ? { min: finiteArray(bounds.min), max: finiteArray(bounds.max) } : validConvertedBounds,
      size: finiteArray(sizes) ?? (validConvertedBounds ? validConvertedBounds.max.map((value, i) => value - validConvertedBounds.min[i]) : null),
      worldHeight: Array.isArray(sizes) ? sizes[1] : validConvertedBounds ? validConvertedBounds.max[1] - validConvertedBounds.min[1] : null,
    },
    scale: scales.length === 1 ? scales[0] : scales,
    orientation: { axisMapping: asset?.axisConversion ?? 'UNKNOWN', forward: 'UNKNOWN', pivot: 'SOURCE_OBJECT_TRANSFORM' },
    sourceIssueClassification: entry.sourceAssetIssue ? 'SOURCE_ASSET_TEXTURE_ISSUE' : null,
    notes: entry.sourceAssetIssue ? 'Blocked by source texture issue; no synthetic texture is supplied.' : null,
    textureAuditStatus: auditCandidate ? 'SOURCE_ASSET_MISSING_CONFIRMED' : null,
    textureAudit: auditCandidate ? { report: 'tools/asset-research/output/monster-texture-issues.json', ...auditCandidate.summary } : null,
    walkStatus: motionCandidate?.walk?.status ?? null,
    attackStatus: motionCandidate ? (motionCandidate.attacks.length ? (motionCandidate.attacks.some(attack => attack.status === 'FAIL') ? 'FAIL' : motionCandidate.attacks.some(attack => attack.status === 'SOURCE_MOTION_LIMITATION') ? 'SOURCE_MOTION_LIMITATION' : 'PASS_SOURCE_EXACT') : (motionCandidate.runtimeMode?.startsWith('BIND') ? 'NOT_APPLICABLE_BIND_POSE' : 'NOT_PRESENT_IN_SOURCE')) : null,
    damageStatus: motionCandidate ? (motionCandidate.damages?.length ? (motionCandidate.damages.some(damage => damage.status === 'FAIL') ? 'FAIL' : motionCandidate.damages.some(damage => damage.status === 'SOURCE_MOTION_LIMITATION') ? 'SOURCE_MOTION_LIMITATION' : 'PASS_SOURCE_EXACT') : motionCandidate.damage?.status ?? null) : null,
    motionQaStatus: motionCandidate?.motionQaStatus ?? (motionCandidate ? (motionCandidate.issues.some(issue => issue !== 'PHYSIQUE_NOT_EVALUATED_NO_SMB_OR_SMD') || [motionCandidate.walk, ...motionCandidate.attacks, ...(motionCandidate.damages ?? [])].some(motion => motion.status === 'FAIL') ? 'FAIL' : 'AUDITED') : null),
    motionAudit: motionCandidate ? { report: 'tools/asset-research/output/monster-motion-audit.json', walk: motionCandidate.walk, attacks: motionCandidate.attacks, damage: motionCandidate.damage, damages: motionCandidate.damages ?? [], issues: motionCandidate.issues } : null,
    textures,
    materials,
    motions,
    model: asset ? {
      generatedModel: asset.generatedModel,
      generatedTextures: asset.generatedTextures ?? [],
      runtimeData: asset.runtimeData ?? null,
      bindReference: asset.bindReference ?? null,
      standVariants: asset.standVariants ?? {},
      glb: asset.glb?.validation ?? null,
      sourceHash: asset.sourceModelHash ?? entry.source?.sourceHash ?? null,
      motionValidation: asset.motionValidation ?? [],
      geometryObjects,
      transformMode: asset.transformMode ?? null,
      physiqueRefs: asset.physiqueUniqueRefs ?? 0,
      vertexAssignments: asset.physiqueVertexAssignments ?? 0,
      previewMotion: asset.previewMotion ?? null,
    } : null,
    mapsUsing: entry.mapsUsing ?? [],
    blocker: entry.sourceAssetIssue ?? null,
    searchText: [entry.candidateId, displayName, sourceName, sourceModel, entry.status, asset?.runtimeMode].filter(Boolean).join(' ').toLowerCase(),
  };
}

const index = readJson(indexPath);
const entries = index.entries.map(buildEntry).sort((left, right) => left.candidateId.localeCompare(right.candidateId));
const catalog = {
  version: 1,
  generatedAt: new Date().toISOString(),
  source: { productionIndex: relative(indexPath), viewerRoute: '/lab/model-viewer' },
  totalCandidates: entries.length,
  uniqueCandidateIds: new Set(entries.map(entry => entry.candidateId)).size,
  entries,
};
for (const file of [outputPath, webOutputPath]) fs.writeFileSync(file, JSON.stringify(catalog, null, 2) + '\n');
console.log(`Wrote ${entries.length} monster candidates to ${relative(outputPath)} and ${relative(webOutputPath)}`);
