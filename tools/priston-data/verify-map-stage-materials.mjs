import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const mapId = Number(process.argv[2]);
if (!Number.isInteger(mapId) || mapId < 0 || mapId > 44) throw new Error('Usage: node tools/priston-data/verify-map-stage-materials.mjs <mapId 0..44>');

const outputDir = path.join(root, 'idle-web/generated-assets/game/maps', String(mapId));
const metadata = JSON.parse(fs.readFileSync(path.join(outputDir, 'metadata.json'), 'utf8'));
const bytes = fs.readFileSync(path.join(outputDir, 'stage.glb'));
if (bytes.readUInt32LE(0) !== 0x46546c67 || bytes.readUInt32LE(4) !== 2) throw new Error(`map ${mapId} has an invalid GLB header`);
const jsonLength = bytes.readUInt32LE(12);
const gltf = JSON.parse(bytes.toString('utf8', 20, 20 + jsonLength).trim());
if (metadata.materialStagesVersion !== 1 || gltf.extras?.materialStagesVersion !== 1) throw new Error(`map ${mapId} is missing source material stage metadata`);

const materialsBySourceIndex = new Map();
for (const material of gltf.materials ?? []) {
  const sourceIndex = material.extras?.sourceMaterialIndex;
  const stages = material.extras?.pristonMaterialStages;
  if (!Number.isInteger(sourceIndex) || stages?.version !== 1 || !Array.isArray(stages.stages)) throw new Error(`map ${mapId} has incomplete source material extras`);
  if (stages.stageCount !== stages.stages.length) throw new Error(`map ${mapId} material ${sourceIndex} has a stage count mismatch`);
  materialsBySourceIndex.set(sourceIndex, {material, stages});
}

const rows = [];
for (const mesh of gltf.meshes ?? []) {
  for (const primitive of mesh.primitives ?? []) {
    const material = gltf.materials?.[primitive.material];
    const sourceIndex = material?.extras?.sourceMaterialIndex;
    const contract = materialsBySourceIndex.get(sourceIndex)?.stages;
    if (!contract) throw new Error(`map ${mapId} mesh ${mesh.name} has no source material stage contract`);
    for (let stageIndex = 0; stageIndex < contract.stages.length; stageIndex++) {
      const stage = contract.stages[stageIndex];
      if (stage.stageIndex !== stageIndex || stage.texCoordAttribute !== `TEXCOORD_${stageIndex}` || !Number.isInteger(primitive.attributes?.[`TEXCOORD_${stageIndex}`])) {
        throw new Error(`map ${mapId} material ${sourceIndex} is missing UV attribute TEXCOORD_${stageIndex}`);
      }
      if (!Number.isInteger(stage.textureIndex) || stage.textureIndex < 0 || stage.textureIndex >= (gltf.textures?.length ?? 0)) {
        throw new Error(`map ${mapId} material ${sourceIndex} stage ${stageIndex} has no GLTF texture`);
      }
    }
    const animation = contract.animatedSequence;
    if (animation) {
      const frameIndices = animation.frameTextureIndices ?? [];
      if (!frameIndices.length || frameIndices.some(index => !Number.isInteger(index) || index < 0 || index >= (gltf.textures?.length ?? 0))) {
        throw new Error(`map ${mapId} material ${sourceIndex} has an incomplete animation frame list`);
      }
      if (animation.automatic && (frameIndices.length > 8 || animation.frameMask !== frameIndices.length - 1 || animation.shiftFrameSpeed < 0 || animation.shiftFrameSpeed > 31)) {
        throw new Error(`map ${mapId} material ${sourceIndex} has unsupported source animation timing`);
      }
    }
    rows.push({sourceMaterialIndex: sourceIndex, stageCount: contract.stageCount, animatedFrames: animation?.frameTextureIndices?.length ?? 0, sourceFaceCount: mesh.extras?.sourceFaceIndices?.length ?? 0});
  }
}

const stageCounts = {};
for (const row of rows) stageCounts[row.stageCount] = (stageCounts[row.stageCount] ?? 0) + 1;
const animated = rows.filter(row => row.animatedFrames > 0);
const summary = {
  mapId,
  mapName: metadata.mapName,
  glbBytes: bytes.length,
  gltfMaterialCount: gltf.materials?.length ?? 0,
  usedMaterialMeshCount: rows.length,
  stageCounts,
  multipassMaterials: rows.filter(row => row.stageCount > 1).length,
  animatedMaterials: animated.length,
  animatedFrameCounts: Object.fromEntries([...new Set(animated.map(row => row.animatedFrames))].map(count => [count, animated.filter(row => row.animatedFrames === count).length])),
  missingActiveStageTextureCount: 0,
  missingSerializedUnusedTextureCount: metadata.missingTextures?.length ?? 0,
  glbSHA256: metadata.glb.sha256,
  status: 'PASS'
};
console.log(JSON.stringify(summary, null, 2));
