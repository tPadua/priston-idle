import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {parseStageSmd} from './stage-height.mjs';
import {mapStageAlphaBlendState} from './stage-alpha-blend.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const supportedForms = value => Number.isInteger(value) && value >= 0 && value <= 18 && value !== 5;
const supportedOperations = value => value === 0 || value === 4 || value === 7;
const assert = (condition, message) => { if (!condition) throw new Error(message); };

function readGlb(glbPath) {
  const bytes = fs.readFileSync(glbPath);
  assert(bytes.length >= 20 && bytes.readUInt32LE(0) === 0x46546c67 && bytes.readUInt32LE(4) === 2, `invalid GLB header: ${glbPath}`);
  const jsonLength = bytes.readUInt32LE(12);
  assert(20 + jsonLength <= bytes.length, `GLB JSON chunk exceeds file: ${glbPath}`);
  const gltf = JSON.parse(bytes.toString('utf8', 20, 20 + jsonLength).trim());
  return {bytes, gltf};
}

function assertMaterialBlend(sourceMaterial, gltfMaterial, mapId, materialIndex) {
  const expected = mapStageAlphaBlendState(sourceMaterial);
  const actual = gltfMaterial.extras?.alphaBlend;
  assert(actual && actual.sourceValue === expected.sourceValue && actual.category === expected.category
    && actual.alphaBlendEnabled === expected.alphaBlendEnabled && actual.srcBlend === expected.srcBlend
    && actual.destBlend === expected.destBlend && actual.depthWrite === expected.depthWrite
    && actual.alphaTest?.enabled === expected.alphaTest.enabled && actual.alphaTest?.alphaRef === expected.alphaTest.alphaRef
    && actual.alphaTest?.alphaFunc === expected.alphaTest.alphaFunc,
  `map ${mapId} material ${materialIndex} framebuffer blend/alpha/depth metadata differs from source`);
  const expectedTwoSide = Number(sourceMaterial.sourceFields.TwoSide) !== 0;
  assert(gltfMaterial.extras?.sourceValue === Number(sourceMaterial.sourceFields.TwoSide)
    && gltfMaterial.extras?.threeSide === (expectedTwoSide ? 'DoubleSide' : 'FrontSide'),
  `map ${mapId} material ${materialIndex} TwoSide metadata differs from source`);
}

export function verifyMapStageSourceContract({mapId, outputDir, sourceStage = null, mapAudit = null} = {}) {
  assert(Number.isInteger(mapId) && mapId >= 0 && mapId <= 44, 'mapId must be 0..44');
  const mapDirectory = path.join(root, 'idle-web/generated-assets/game/maps', String(mapId));
  const directory = outputDir ? path.resolve(outputDir) : mapDirectory;
  const metadata = JSON.parse(fs.readFileSync(path.join(directory, 'metadata.json'), 'utf8'));
  const {bytes, gltf} = readGlb(path.join(directory, 'stage.glb'));
  assert(metadata.mapId === mapId && metadata.materialStagesVersion === 1 && metadata.materialStagesCapability === 'priston-source-fixed-function-stages-v1', `map ${mapId} bake metadata marker is missing`);
  assert(gltf.extras?.materialStagesVersion === 1 && gltf.extras?.materialStagesCapability === 'priston-source-fixed-function-stages-v1', `map ${mapId} GLB capability marker is missing`);
  if (!sourceStage) {
    const catalog = JSON.parse(fs.readFileSync(path.join(root, 'tools/asset-research/output/map-master-catalog.json'), 'utf8'));
    const row = catalog.maps.find(map => map.mapId === mapId);
    assert(row, `map ${mapId} is missing from the source catalog`);
    sourceStage = parseStageSmd(path.join(root, row.stageSourcePath));
  }
  if (mapAudit) assert(mapAudit.missingActive === 0, `map ${mapId} has ${mapAudit.missingActive} active unresolved source texture references`);

  const materialBySource = new Map();
  for (let index = 0; index < (gltf.materials ?? []).length; index++) {
    const material = gltf.materials[index];
    const sourceIndex = material.extras?.sourceMaterialIndex;
    assert(Number.isInteger(sourceIndex), `map ${mapId} GLTF material ${index} lacks sourceMaterialIndex`);
    assert(!materialBySource.has(sourceIndex), `map ${mapId} has duplicate material source index ${sourceIndex}`);
    materialBySource.set(sourceIndex, {material, gltfIndex: index});
  }
  const primitiveBySource = new Map();
  for (const mesh of gltf.meshes ?? []) for (const primitive of mesh.primitives ?? []) {
    const sourceIndex = primitive.extras?.sourceMaterialIndex ?? gltf.materials?.[primitive.material]?.extras?.sourceMaterialIndex;
    assert(Number.isInteger(sourceIndex), `map ${mapId} mesh primitive lacks source material owner`);
    assert(!primitiveBySource.has(sourceIndex), `map ${mapId} has more than one exported mesh primitive for source material ${sourceIndex}`);
    primitiveBySource.set(sourceIndex, {mesh, primitive});
  }

  const usedIds = new Set(sourceStage.faces.map(face => face.materialIndex));
  let multipassCount = 0, animationCount = 0, totalStages = 0, verifiedFaces = 0;
  let placeholderCount = 0;
  const stageCounts = {};
  const materialRows = [];
  for (const materialIndex of usedIds) {
    const source = sourceStage.materials[materialIndex];
    assert(source, `map ${mapId} source material ${materialIndex} is absent`);
    const fields = source.sourceFields;
    const animated = fields.TextureType === 1;
    const expectedCount = animated ? 1 : fields.TextureCounter;
    const exported = materialBySource.get(materialIndex);
    const meshRow = primitiveBySource.get(materialIndex);
    assert(exported && meshRow, `map ${mapId} used material ${materialIndex} is missing from GLB`);
    const stagesContract = exported.material.extras?.pristonMaterialStages;
    assert(stagesContract?.version === 1 && stagesContract.stageCount === expectedCount
      && Array.isArray(stagesContract.stages) && stagesContract.stages.length === expectedCount,
    `map ${mapId} material ${materialIndex} source TextureCounter ${expectedCount} collapsed or differs in GLB`);
    stageCounts[expectedCount] = (stageCounts[expectedCount] ?? 0) + 1;
    totalStages += expectedCount;
    const staticTextures = source.textureNames.filter(texture => !texture.animated);
    const animationFrames = source.textureNames.filter(texture => texture.animated);
    const expectedStageTextures = animated ? [animationFrames[0]?.name] : staticTextures.slice(0, expectedCount).map(texture => texture.name);
    assert(expectedStageTextures.length === expectedCount && expectedStageTextures.every(Boolean), `map ${mapId} material ${materialIndex} source stage texture list is incomplete`);

    for (let stageIndex = 0; stageIndex < expectedCount; stageIndex++) {
      const contract = stagesContract.stages[stageIndex];
      const rawOperation = fields.TextureStageState[stageIndex] ?? 0;
      const expectedColorOperation = rawOperation === 0 ? 4 : rawOperation;
      const expectedForm = fields.TextureFormState[stageIndex] ?? 0;
      assert(contract.stageIndex === stageIndex && contract.textureReference === expectedStageTextures[stageIndex]
        && contract.textureStageStateRaw === rawOperation && contract.colorOperation === expectedColorOperation
        && contract.alphaOperation === 4 && contract.textureFormState === expectedForm
        && contract.texCoordAttribute === `TEXCOORD_${stageIndex}`,
      `map ${mapId} material ${materialIndex} stage ${stageIndex} order/texture/state/form differs from source`);
      assert(supportedOperations(rawOperation) && supportedForms(expectedForm), `map ${mapId} material ${materialIndex} stage ${stageIndex} uses an unsupported source state`);
      assert(Number.isInteger(meshRow.primitive.attributes?.[`TEXCOORD_${stageIndex}`]), `map ${mapId} material ${materialIndex} is missing UV set TEXCOORD_${stageIndex}`);
      assert(contract.textureSampling && contract.textureSampling.stage === stageIndex, `map ${mapId} material ${materialIndex} stage ${stageIndex} sampler metadata is missing`);
      const texture = gltf.textures?.[contract.textureIndex];
      assert(texture && texture.extras?.sourceReference === expectedStageTextures[stageIndex], `map ${mapId} material ${materialIndex} stage ${stageIndex} texture does not resolve to its source reference`);
      const image = gltf.images?.[texture.source];
      assert(image && Number.isInteger(image.bufferView) && image.bufferView >= 0 && image.bufferView < (gltf.bufferViews?.length ?? 0), `map ${mapId} material ${materialIndex} stage ${stageIndex} image is not embedded in the GLB`);
    }
    const ownedFaces = sourceStage.faces.filter(face => face.materialIndex === materialIndex);
    const exportedFaceIndices = meshRow.primitive.extras?.sourceFaceIndices;
    assert(Array.isArray(exportedFaceIndices) && exportedFaceIndices.length === ownedFaces.length
      && JSON.stringify(exportedFaceIndices) === JSON.stringify(ownedFaces.map(face => face.index)),
    `map ${mapId} material ${materialIndex} exported source face list differs from source (${exportedFaceIndices?.length ?? 'missing'} vs ${ownedFaces.length})`);
    for (const face of ownedFaces) {
      const chain = face.texLinkChain ?? [];
      if (expectedCount > 0) {
        assert(chain.length === expectedCount, `map ${mapId} face ${face.index} TexLink chain length ${chain.length} differs from source stage count ${expectedCount}`);
        for (let stageIndex = 0; stageIndex < expectedCount; stageIndex++) {
          const uv = sourceStage.textureLinks[chain[stageIndex]]?.uv;
          assert(Array.isArray(uv) && uv.length === 3 && uv.every(pair => Array.isArray(pair) && pair.length >= 2 && pair.slice(0, 2).every(Number.isFinite)), `map ${mapId} face ${face.index} stage ${stageIndex} source UV link is incomplete`);
        }
      }
      verifiedFaces++;
    }
    assertMaterialBlend(source, exported.material, mapId, materialIndex);
    if (animated) {
      animationCount++;
      const animation = stagesContract.animatedSequence;
      const expectedFrames = animationFrames.map(frame => frame.name);
      assert(animation && animation.frameTextureReferences?.length === fields.AnimTexCounter
        && JSON.stringify(animation.frameTextureReferences) === JSON.stringify(expectedFrames)
        && animation.frameTextureIndices?.length === fields.AnimTexCounter
        && animation.automatic === (fields.AnimationFrame === 0x100)
        && animation.frameMask === fields.FrameMask && animation.shiftFrameSpeed === fields.Shift_FrameSpeed,
      `map ${mapId} material ${materialIndex} animation frame order/timing differs from source`);
      assert(animation.automatic && fields.AnimTexCounter <= 8 && fields.FrameMask === fields.AnimTexCounter - 1
        && fields.Shift_FrameSpeed >= 0 && fields.Shift_FrameSpeed <= 31,
      `map ${mapId} material ${materialIndex} animation timing is unsupported`);
      for (const frameIndex of animation.frameTextureIndices) {
        const frameTexture = gltf.textures?.[frameIndex];
        assert(frameTexture && gltf.images?.[frameTexture.source], `map ${mapId} material ${materialIndex} has an unresolved animation frame texture`);
      }
    }
    if (expectedCount > 0 && !exported.material.pbrMetallicRoughness?.baseColorTexture) placeholderCount++;
    if (expectedCount > 1) multipassCount++;
    materialRows.push({materialIndex, stageCount:expectedCount, animated, sourceFaces:ownedFaces.length});
  }
  assert(placeholderCount === 0, `map ${mapId} produced ${placeholderCount} used placeholder materials`);
  if (mapAudit) {
    const expectedMultipass = mapAudit.multiLayerMaterials.length;
    const expectedAnimations = mapAudit.animatedMaterials.length;
    assert(multipassCount === expectedMultipass, `map ${mapId} multipass count ${multipassCount} differs from source audit ${expectedMultipass}`);
    assert(animationCount === expectedAnimations, `map ${mapId} animation count ${animationCount} differs from source audit ${expectedAnimations}`);
  }
  return {mapId, mapName:metadata.mapName, glbBytes:bytes.length, glbSHA256:metadata.glb.sha256,
    usedMaterials:usedIds.size, stageCounts, totalStages, multipassCount, animationCount, verifiedFaces,
    placeholders:placeholderCount, missingActiveTextures:mapAudit?.missingActive ?? null,
    serializedUnusedMissingTextures:metadata.missingTextures?.length ?? 0, materialRows, status:'PASS'};
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))) {
  const mapId = Number(process.argv[2]);
  if (!Number.isInteger(mapId) || mapId < 0 || mapId > 44) throw new Error('Usage: node tools/priston-data/verify-map-stage-source-contract.mjs <mapId 0..44> [outputDir]');
  const report = JSON.parse(fs.readFileSync(path.join(root, 'tools/asset-research/output/map-texture-parity-v2.json'), 'utf8'));
  console.log(JSON.stringify(verifyMapStageSourceContract({mapId, outputDir:process.argv[3] ? path.resolve(process.argv[3]) : undefined,
    mapAudit:report.maps.find(map => map.mapId === mapId)}), null, 2));
}
