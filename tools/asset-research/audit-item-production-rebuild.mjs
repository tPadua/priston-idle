import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { validateGlb } from './gltf-writer.mjs';

const root = path.resolve(import.meta.dirname, '../..');
const outputDir = path.join(root, 'tools/asset-research/output');
const manifestPath = path.join(outputDir, 'item-runtime-production-manifest.json');
const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
const phase = process.argv.includes('--after') ? 'after' : 'before';

function collectOutputs() {
  const outputs = [];
  for (const item of manifest.items ?? []) {
    const add = (value, role) => {
      if (!value || typeof value.generated !== 'string' || !value.generated.toLowerCase().endsWith('.glb')) return;
      outputs.push({ itemCode: item.canonicalCode, itemName: item.name, itemCategory: item.category, visualRoles: item.visualRoles ?? [], role, source: value.source ?? null, generated: value.generated, textures: value.textures ?? [], modelLocalPositionScale: value.modelLocalPositionScale ?? value.modelLocalConversion?.positionScale ?? null, manifestHash: value.glbSHA256 ?? value.result?.outputSHA256 ?? null });
    };
    add(item.generated?.ground, 'ground');
    add(item.generated?.equipped, `equipped:${(item.visualRoles ?? []).filter(role => role.endsWith('_ATTACHMENT')).join('+') || 'unspecified'}`);
    for (const [className, armor] of Object.entries(item.generated?.armor ?? {})) add(armor, `armor:${className}`);
  }
  return outputs;
}

function readGlbJson(file) {
  const bytes = fs.readFileSync(file);
  if (bytes.length < 20 || bytes.readUInt32LE(0) !== 0x46546c67 || bytes.readUInt32LE(4) !== 2 || bytes.readUInt32LE(8) !== bytes.length) throw new Error('INVALID_GLB_HEADER');
  let offset = 12, json = null, binary = null;
  while (offset + 8 <= bytes.length) {
    const length = bytes.readUInt32LE(offset), type = bytes.readUInt32LE(offset + 4);
    offset += 8;
    if (offset + length > bytes.length) throw new Error('INVALID_GLB_CHUNK_RANGE');
    if (type === 0x4e4f534a) json = JSON.parse(bytes.subarray(offset, offset + length).toString('utf8').trim());
    if (type === 0x004e4942) binary = bytes.subarray(offset, offset + length);
    offset += length;
  }
  if (!json || !binary) throw new Error('GLB_CHUNK_MISSING');
  return { bytes, json, binary };
}

function finiteIdentityTransforms(nodes) {
  let finite = true, nonIdentity = 0;
  const near = (a, b) => Math.abs(a - b) <= 1e-6;
  for (const node of nodes ?? []) {
    for (const key of ['translation', 'rotation', 'scale', 'matrix']) if (node[key] && !node[key].every(Number.isFinite)) finite = false;
    const identity = (!node.matrix || node.matrix.every((v, i) => near(v, [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1][i]))) &&
      (!node.translation || node.translation.every((v, i) => near(v, [0, 0, 0][i]))) &&
      (!node.rotation || node.rotation.every((v, i) => near(v, [0, 0, 0, 1][i]))) &&
      (!node.scale || node.scale.every((v, i) => near(v, [1, 1, 1][i])));
    if (!identity) nonIdentity++;
  }
  return { finite, nonIdentity };
}

function validateGeometry(file, sourceTextureRefs) {
  const { bytes, json, binary } = readGlbJson(file);
  const base = validateGlb(file);
  let finiteGeometry = true, accessorBoundsMatch = true, attributeCountsMatch = true, indicesInRange = true, materialReferencesValid = true, textureReferencesValid = true;
  const positionBounds = [];
  const readAccessor = (index) => {
    const accessor = json.accessors?.[index], view = json.bufferViews?.[accessor?.bufferView];
    if (!accessor || !view) throw new Error('ACCESSOR_BUFFER_VIEW_MISSING');
    const componentBytes = ({ 5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4 })[accessor.componentType];
    const lanes = ({ SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT2: 4, MAT3: 9, MAT4: 16 })[accessor.type];
    if (!componentBytes || !lanes) throw new Error('ACCESSOR_COMPONENT_TYPE_INVALID');
    const elementBytes = componentBytes * lanes, stride = view.byteStride ?? elementBytes;
    const start = (view.byteOffset ?? 0) + (accessor.byteOffset ?? 0);
    if (start < 0 || stride < elementBytes || start + Math.max(0, accessor.count - 1) * stride + elementBytes > binary.length) throw new Error('ACCESSOR_OUT_OF_BINARY_RANGE');
    const read = (at) => accessor.componentType === 5126 ? binary.readFloatLE(at) : accessor.componentType === 5125 ? binary.readUInt32LE(at) : accessor.componentType === 5123 ? binary.readUInt16LE(at) : accessor.componentType === 5122 ? binary.readInt16LE(at) : accessor.componentType === 5121 ? binary.readUInt8(at) : accessor.componentType === 5120 ? binary.readInt8(at) : NaN;
    const values = [];
    for (let i = 0; i < accessor.count; i++) for (let lane = 0; lane < lanes; lane++) values.push(read(start + i * stride + lane * componentBytes));
    return { accessor, values, lanes };
  };
  for (const mesh of json.meshes ?? []) for (const primitive of mesh.primitives ?? []) {
    const positionIndex = primitive.attributes?.POSITION;
    if (!Number.isInteger(positionIndex)) throw new Error('POSITION_ACCESSOR_MISSING');
    const positions = readAccessor(positionIndex), accessor = positions.accessor;
    if (accessor.type !== 'VEC3' || accessor.componentType !== 5126 || accessor.count < 1) throw new Error('POSITION_ACCESSOR_SHAPE_INVALID');
    const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < positions.values.length; i++) {
      const value = positions.values[i], axis = i % 3;
      if (!Number.isFinite(value)) finiteGeometry = false;
      min[axis] = Math.min(min[axis], value); max[axis] = Math.max(max[axis], value);
    }
    const declared = Array.isArray(accessor.min) && Array.isArray(accessor.max) && accessor.min.length === 3 && accessor.max.length === 3 && [...accessor.min, ...accessor.max].every(Number.isFinite);
    if (!declared || min.some((value, i) => Math.abs(value - accessor.min[i]) > 1e-5 || Math.abs(max[i] - accessor.max[i]) > 1e-5)) accessorBoundsMatch = false;
    positionBounds.push({ min, max, vertexCount: accessor.count });
    for (const key of ['NORMAL', 'TEXCOORD_0']) {
      const index = primitive.attributes?.[key];
      if (index === undefined) continue;
      const attribute = readAccessor(index);
      if (attribute.accessor.count !== accessor.count) attributeCountsMatch = false;
      if (!attribute.values.every(Number.isFinite)) finiteGeometry = false;
    }
    const indexData = readAccessor(primitive.indices);
    if (!indexData.values.every(Number.isInteger) || indexData.values.some(index => index < 0 || index >= accessor.count)) indicesInRange = false;
    if (!Number.isInteger(primitive.material) || !json.materials?.[primitive.material]) materialReferencesValid = false;
  }
  for (const texture of json.textures ?? []) if (!Number.isInteger(texture.source) || !json.images?.[texture.source]) textureReferencesValid = false;
  for (const material of json.materials ?? []) {
    const textureIndex = material.pbrMetallicRoughness?.baseColorTexture?.index;
    if (textureIndex !== undefined && (!Number.isInteger(textureIndex) || !json.textures?.[textureIndex])) textureReferencesValid = false;
  }
  for (const image of json.images ?? []) {
    if (image.bufferView !== undefined && !json.bufferViews?.[image.bufferView]) textureReferencesValid = false;
    if (!image.bufferView && !image.uri) textureReferencesValid = false;
  }
  const transforms = finiteIdentityTransforms(json.nodes);
  const hierarchyRefsValid = (json.nodes ?? []).every(node => (node.mesh === undefined || Number.isInteger(node.mesh) && !!json.meshes?.[node.mesh]) && (node.children ?? []).every(index => Number.isInteger(index) && !!json.nodes?.[index])) &&
    (json.scenes ?? []).every(scene => (scene.nodes ?? []).every(index => Number.isInteger(index) && !!json.nodes?.[index]));
  const sceneRoots = json.scenes?.[json.scene]?.nodes ?? [];
  const visited = new Set(), visiting = new Set(); let cycle = false;
  const visitNode = index => { if (visiting.has(index)) { cycle = true; return; } if (visited.has(index)) return; visiting.add(index); visited.add(index); for (const child of json.nodes?.[index]?.children ?? []) visitNode(child); visiting.delete(index); };
  for (const index of sceneRoots) visitNode(index);
  const nodeHierarchyValid = hierarchyRefsValid && !cycle && visited.size === (json.nodes ?? []).length;
  const sourceTextureRefsExist = sourceTextureRefs.every(ref => fs.existsSync(path.resolve(root, ref)));
  const validation = { glb: base.valid, finiteGeometry, accessorBoundsMatch, attributeCountsMatch, indicesInRange, materialReferencesValid, textureReferencesValid, nodeTransformsFinite: transforms.finite, nodeHierarchyValid, sourceTextureRefsExist, nonIdentityNodeTransforms: transforms.nonIdentity, positionPrimitiveCount: positionBounds.length, positionBounds };
  validation.pass = Object.entries(validation).filter(([key]) => key !== 'positionBounds' && key !== 'positionPrimitiveCount').every(([, value]) => value === true || value === 0);
  return { validation, sha256: crypto.createHash('sha256').update(bytes).digest('hex'), bytes: bytes.length, json };
}

function inventory() {
  const manifestOutputs = collectOutputs();
  const referenced = new Set(manifestOutputs.map(output => path.resolve(root, output.generated)));
  const physical = [];
  const generatedRoot = path.join(root, 'idle-web/generated-assets/items');
  const walk = dir => { for (const entry of fs.readdirSync(dir, { withFileTypes: true })) { const full = path.join(dir, entry.name); if (entry.isDirectory()) walk(full); else if (entry.name.toLowerCase().endsWith('.glb')) physical.push(path.resolve(full)); } };
  walk(generatedRoot);
  const physicalSet = new Set(physical);
  const missing = [...referenced].filter(file => !physicalSet.has(file));
  const orphans = physical.filter(file => !referenced.has(file));
  const assetRows = manifestOutputs.map(output => {
    const absolute = path.resolve(root, output.generated);
    if (!fs.existsSync(absolute)) return { ...output, classification: 'MISSING_PHYSICAL_FILE', validation: { pass: false } };
    try {
      const result = validateGeometry(absolute, output.textures);
      const fixedMetadata = output.modelLocalPositionScale === 1 / 256;
      const manifestHashMatches = output.manifestHash === null || output.manifestHash === result.sha256;
      const classification = fixedMetadata && manifestHashMatches ? 'CURRENT_FIXED_OUTPUT' : phase === 'before' ? 'STALE_PRE_FIX_OUTPUT' : 'POST_REBUILD_SCALE_OR_HASH_MISMATCH';
      return { ...output, sourceFormat: path.extname(output.source ?? '').toLowerCase().replace('.', '') || 'unknown', fileBytes: result.bytes, sha256: result.sha256, manifestHashMatches, classification, actualPositionBounds: result.validation.positionBounds, validation: result.validation };
    } catch (error) {
      return { ...output, classification: 'INVALID_GL B'.replace(' ', ''), validation: { pass: false, error: error.message } };
    }
  });
  const counts = Object.fromEntries(['CURRENT_FIXED_OUTPUT', 'STALE_PRE_FIX_OUTPUT', 'MISSING_PHYSICAL_FILE', 'INVALID_GLB', 'POST_REBUILD_SCALE_OR_HASH_MISMATCH'].map(status => [status, assetRows.filter(row => row.classification === status).length]));
  const roleCounts = {};
  for (const row of assetRows) roleCounts[row.role] = (roleCounts[row.role] ?? 0) + 1;
  const validationFailures = assetRows.filter(row => row.validation?.pass !== true).map(row => ({ generated: row.generated, itemCode: row.itemCode, validation: row.validation }));
  return { productionEntries: manifest.items?.length ?? 0, manifestReferencedGlbs: manifestOutputs.length, uniqueManifestReferencedGlbs: referenced.size, physicalGlbs: physical.length, missingGlbs: missing.map(file => path.relative(root, file).replaceAll('\\', '/')), orphanGlbs: orphans.map(file => path.relative(root, file).replaceAll('\\', '/')), counts, roleCounts, validationFailures, assets: assetRows };
}

const current = inventory();
const historicalProvenance = {
  historicalMassReport: 'item-mass-conversion-report.json reports PRODUCTION_MASS_CONVERSION_COMPLETE, 566/566 items, 937 GLBs, with zero failed GLBs.',
  historicalCallPath: 'run-item-mass-conversion.mjs -> writeStaticGlb; the tracked pre-fix writer call omitted positionScale, and pre-fix writer defaulted it to 1.',
  correctedCallPath: 'run-item-mass-conversion.mjs and run-item-production-batch.mjs now pass positionScale=1/256; QA re-export metadata explicitly stores that scale.',
  classificationRule: 'Before rebuild, only manifest outputs carrying the corrected 1/256 metadata and matching GLB hash count as current; other outputs generated by the proven pre-fix mass path count stale. After rebuild, each physical GLB must carry corrected scale metadata and pass physical geometry/reference checks.'
};

if (phase === 'before') {
  const report = { schemaVersion: 1, phase: 'PRE_REBUILD_BLAST_RADIUS', auditDate: new Date().toISOString().slice(0, 10), historicalProvenance, ...current };
  fs.writeFileSync(path.join(outputDir, 'item-production-rebuild-audit.before.json'), JSON.stringify(report, null, 2) + '\n');
  console.log(JSON.stringify({ phase, productionEntries: current.productionEntries, glbs: current.manifestReferencedGlbs, counts: current.counts, physicalGlbs: current.physicalGlbs, missing: current.missingGlbs.length, orphans: current.orphanGlbs.length, validationFailures: current.validationFailures.length }));
} else {
  const before = JSON.parse(fs.readFileSync(path.join(outputDir, 'item-production-rebuild-audit.before.json'), 'utf8'));
  const report = { schemaVersion: 1, phase: 'POST_REBUILD_VALIDATION', auditDate: new Date().toISOString().slice(0, 10), historicalProvenance, before: { productionEntries: before.productionEntries, manifestReferencedGlbs: before.manifestReferencedGlbs, physicalGlbs: before.physicalGlbs, missingGlbs: before.missingGlbs, orphanGlbs: before.orphanGlbs, counts: before.counts, assets: before.assets }, after: { productionEntries: current.productionEntries, manifestReferencedGlbs: current.manifestReferencedGlbs, uniqueManifestReferencedGlbs: current.uniqueManifestReferencedGlbs, physicalGlbs: current.physicalGlbs, missingGlbs: current.missingGlbs, orphanGlbs: current.orphanGlbs, counts: current.counts, roleCounts: current.roleCounts, validationFailures: current.validationFailures, assets: current.assets }, productionAccounting: { manifestEntries: manifest.items?.length ?? 0, expectedProductionGlbs: 937, manifestReferencedGlbs: current.manifestReferencedGlbs, physicalGlbs: current.physicalGlbs, missing: current.missingGlbs.length, trueOrphans: current.orphanGlbs.length }, status: current.manifestReferencedGlbs === 937 && current.physicalGlbs === 937 && current.missingGlbs.length === 0 && current.orphanGlbs.length === 0 && current.validationFailures.length === 0 && current.counts.CURRENT_FIXED_OUTPUT === 937 ? 'PASS_ALL_PRODUCTION_GLBS_REBUILT_AND_VALIDATED' : 'FAIL_REVIEW_REBUILD_OUTPUTS' };
  fs.writeFileSync(path.join(outputDir, 'item-production-rebuild-audit.json'), JSON.stringify(report, null, 2) + '\n');
  console.log(JSON.stringify({ phase, status: report.status, productionEntries: current.productionEntries, glbs: current.manifestReferencedGlbs, counts: current.counts, physicalGlbs: current.physicalGlbs, missing: current.missingGlbs.length, orphans: current.orphanGlbs.length, validationFailures: current.validationFailures.length }));
}
