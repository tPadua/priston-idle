/**
 * Bind source Physique objects to the material-split meshes produced by the
 * static GLB writer. Each primitive keeps the expanded source-vertex order
 * for its own material group.
 */
export function buildArmorRuntimePrimitiveBindings(objects, meshesBySourceObject, boneNames) {
  const bindings = new Map();
  const incompatible = [];

  for (const object of objects ?? []) {
    const primitiveRecords = Array.isArray(object.primitiveExpandedSourceIndices)
      ? object.primitiveExpandedSourceIndices.map(record => Array.isArray(record) ? {expandedSourceIndices: record} : record)
      : [{expandedSourceIndices: object.expandedSourceIndices}];
    const meshes = meshesBySourceObject.get(object.index) ?? [];

    if (meshes.length !== primitiveRecords.length) {
      incompatible.push({objectIndex: object.index, reason: 'PRIMITIVE_COUNT_MISMATCH'});
      continue;
    }
    if (!Array.isArray(object.vertices) || object.vertices.length !== object.physiqueReferences?.length) {
      incompatible.push({objectIndex: object.index, reason: 'PHYSIQUE_VERTEX_MISMATCH'});
      continue;
    }
    if (object.physiqueReferences.some(bone => !boneNames.has(bone))) {
      incompatible.push({objectIndex: object.index, reason: 'UNKNOWN_PHYSIQUE_BONE'});
      continue;
    }

    const segments = [];
    for (let primitiveIndex = 0; primitiveIndex < primitiveRecords.length; primitiveIndex += 1) {
      const {materialIndex, expandedSourceIndices} = primitiveRecords[primitiveIndex];
      const mesh = meshes[primitiveIndex];
      const position = mesh?.geometry?.getAttribute?.('position');
      const normal = mesh?.geometry?.getAttribute?.('normal');
      if (!Array.isArray(expandedSourceIndices) || !mesh || !position || !normal || position.count !== expandedSourceIndices.length || normal.count !== expandedSourceIndices.length || expandedSourceIndices.some(index => !Number.isInteger(index) || index < 0 || index >= object.vertices.length)) {
        incompatible.push({objectIndex: object.index, primitiveIndex, reason: 'PRIMITIVE_VERTEX_MISMATCH'});
        continue;
      }
      segments.push({mesh, materialIndex, expandedSourceIndices});
    }

    if (segments.length === primitiveRecords.length) bindings.set(object.index, segments);
  }

  return {bindings, incompatible};
}
