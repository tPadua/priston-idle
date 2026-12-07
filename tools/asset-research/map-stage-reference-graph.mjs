import {classifySourceMaterial} from './map-texture-parity-core.mjs';

/**
 * Build the stage -> exported material mesh -> source material -> texture
 * ownership edges for one parsed SMD stage. SMD has spatial cell ownership,
 * not named scene objects, so cell coordinates are retained as the source
 * object context and each used material maps to the GLB node emitted by the
 * current stage exporter.
 */
export function buildMapStageReferenceGraph({mapId, stage}) {
  if (!Number.isInteger(mapId) || !stage || !Array.isArray(stage.faces) || !Array.isArray(stage.materials) || !(stage.cells instanceof Map)) {
    throw new TypeError('map stage graph requires mapId and a parsed SMD stage');
  }

  const materialFaces = new Map();
  for (const face of stage.faces) {
    if (!stage.materials[face.materialIndex]) throw new Error(`map ${mapId}: face ${face.index} has invalid material ${face.materialIndex}`);
    const rows = materialFaces.get(face.materialIndex) ?? [];
    rows.push(face.index);
    materialFaces.set(face.materialIndex, rows);
  }

  const faceCells = new Map();
  for (const [cellKey, faceIndices] of stage.cells) {
    for (const faceIndex of faceIndices) {
      if (!Number.isInteger(faceIndex) || !stage.faces[faceIndex]) throw new Error(`map ${mapId}: cell ${cellKey} refers to invalid face ${faceIndex}`);
      const owners = faceCells.get(faceIndex) ?? [];
      owners.push(cellKey);
      faceCells.set(faceIndex, owners);
    }
  }

  const meshes = [...materialFaces.entries()].sort(([a], [b]) => a - b).map(([materialIndex, faceIndices]) => {
    const material = stage.materials[materialIndex];
    const cellKeys = new Set(faceIndices.flatMap(faceIndex => faceCells.get(faceIndex) ?? []));
    const refs = material.textureNames.map((texture, textureSlot) => ({
      textureSlot,
      rawReference: texture.name,
      animated: texture.animated === true
    }));
    return {
      meshOwnerId: `map-${mapId}:stage-material-${materialIndex}`,
      meshName: `Stage material ${materialIndex}`,
      sourceMaterialIndex: materialIndex,
      sourceFaceCount: faceIndices.length,
      sourceFaceIndices: faceIndices,
      sourceCellKeys: [...cellKeys].sort((a, b) => {
        const [ax, az] = a.split(',').map(Number), [bx, bz] = b.split(',').map(Number);
        return az - bz || ax - bx;
      }),
      sourceMaterial: {
        inUse: material.inUse,
        textureCounter: material.sourceFields.TextureCounter,
        animatedTextureCounter: material.sourceFields.AnimTexCounter,
        textureType: material.sourceFields.TextureType,
        textureStageState: material.sourceFields.TextureStageState,
        textureFormState: material.sourceFields.TextureFormState,
        mapOpacity: material.sourceFields.MapOpacity,
        blendType: material.sourceFields.BlendType,
        transparency: material.sourceFields.Transparency,
        twoSide: material.sourceFields.TwoSide,
        materialFlags: classifySourceMaterial(material.sourceFields)
      },
      textures: refs
    };
  });

  const meshByMaterial = new Map(meshes.map(mesh => [mesh.sourceMaterialIndex, mesh]));
  const unmappedFaceIndices = stage.faces.filter(face => !faceCells.has(face.index)).map(face => face.index);
  return {
    mapId,
    stagePath: stage.file,
    sourceCounts: stage.counts,
    sourceNamedObjectCount: null,
    sourceNamedObjectLimitation: 'SMD stage contains cell/face/material ownership, not named scene objects.',
    exportedMaterialMeshCount: meshes.length,
    facesWithoutCellOwner: unmappedFaceIndices.length,
    unmappedFaceIndices,
    meshOwners: meshes,
    meshByMaterial
  };
}
