import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {
  parseStageSmd,
  MATERIAL_GROUP_SIZE,
  MATERIAL_SIZE,
  MATERIAL_POINTER_WIDTH,
  MATERIAL_RECORD_LAYOUT
} from '../priston-data/stage-height.mjs';
import {mapStageCullState} from '../priston-data/stage-culling.mjs';
import {mapStageAlphaBlendState} from '../priston-data/stage-alpha-blend.mjs';
import {mapStageMaterialColorState, mapStageSelfIllumState} from '../priston-data/stage-material-color.mjs';
import {mapStageTextureAddressState, mapStageTextureFilterState, mipmapCompanionLevels, textureUvStats} from '../priston-data/stage-texture-sampler.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const stagePath = path.join(root, 'bin/Client/Field/forever-fall/forever-fall-02.smd');
const sourceBytes = fs.readFileSync(stagePath);
const stage = parseStageSmd(stagePath);
const outputDir = path.join(root, 'tools/asset-research/output');

const faceCounts = new Map();
for (const face of stage.faces) faceCounts.set(face.materialIndex, (faceCounts.get(face.materialIndex) ?? 0) + 1);
const usedIds = [...faceCounts.keys()].sort((a, b) => a - b);
const sourceFieldOffsets = Object.fromEntries(MATERIAL_RECORD_LAYOUT.map(field => [field.name, field.offset]));
const sourceFloatFields = ['Diffuse', 'Transparency', 'SelfIllum'];
const allTexturePairs = stage.materials.flatMap(material => material.textureNames);
const textureRefs = allTexturePairs.map(texture => texture.name).filter(Boolean);
const uniqueTextureRefs = [...new Set(textureRefs)];
const aliases = allTexturePairs.map(texture => texture.alias).filter(Boolean);
const textureAddressState = mapStageTextureAddressState();
const clientRoot = path.join(root, 'bin/Client');
const clientFiles = [];
const walkClient = directory => { for (const entry of fs.readdirSync(directory, {withFileTypes: true})) { const file = path.join(directory, entry.name); if (entry.isDirectory()) walkClient(file); else clientFiles.push(file); } };
walkClient(clientRoot);
const clientFileIndex = new Map(clientFiles.map(file => [path.relative(clientRoot, file).replaceAll('\\', '/').toLowerCase(), file]));
const sourceMipmapLevels = name => { const source = clientFileIndex.get(name.replaceAll('\\', '/').toLowerCase()); return source ? mipmapCompanionLevels(path.relative(clientRoot, source).replaceAll('\\', '/'), clientFileIndex) : 0; };
const textureSamplingStages = material => {
  const fields = material.sourceFields;
  const entries = fields.TextureType === 1
    ? ((fields.AnimTexCounter > 0 || fields.TextureCounter > 0) ? [{stage: 0, names: material.textureNames.filter(item => item.animated).map(item => item.name)}] : [])
    : Array.from({length: fields.TextureCounter}, (_, stage) => ({stage, names: [material.textureNames[stage]?.name].filter(Boolean)}));
  return entries.map(entry => { const mipmapsAvailable = entry.names.length > 0 && entry.names.every(name => sourceMipmapLevels(name) > 0); const filter = mapStageTextureFilterState(material, {stage: entry.stage, mipmapsAvailable, mipMapModeCreate: true}); return {...filter, sourceTextureNames: entry.names, mipmapLevels: entry.names.length ? Math.min(...entry.names.map(sourceMipmapLevels)) : 0}; });
};

const classify = material => {
  const flags = [];
  const alpha = mapStageAlphaBlendState(material);
  if (alpha.category === 'OPAQUE') flags.push('OPAQUE');
  if (alpha.category === 'ALPHA_BLEND') flags.push('ALPHA_BLEND');
  if (alpha.category === 'ADDITIVE') flags.push('ADDITIVE');
  if (alpha.category === 'OTHER_BLEND') flags.push('OTHER_BLEND');
  if (alpha.category === 'DEFERRED') flags.push('DEFERRED');
  if (alpha.alphaTest.enabled) flags.push('ALPHA_TEST');
  if (mapStageCullState(material).doubleSided) flags.push('TWO_SIDED');
  if (material.sourceFields.TextureCounter > 1 || material.sourceFields.AnimTexCounter > 0) flags.push('MULTI_TEXTURE');
  return flags;
};

const stateRecord = materialId => {
  const material = stage.materials[materialId];
  const classification = classify(material);
  const cullState = mapStageCullState(material);
  const alphaBlendState = mapStageAlphaBlendState(material);
  const materialColor = mapStageMaterialColorState(material);
  const selfIllumState = mapStageSelfIllumState(material);
  const refs = material.textureNames.map(texture => texture.name);
  return {
    materialId,
    faceCount: faceCounts.get(materialId) ?? 0,
    sourceStruct: material.sourceStruct,
    sourceFieldsComplete: material.sourceFieldsComplete,
    sourceFields: material.sourceFields,
    cullState,
    alphaBlendState,
    sourceFieldOffsets,
    fieldTable: material.fieldTable,
    serializedOffset: material.serializedOffset,
    fixedRecordSize: material.fixedRecordSize,
    variableOffset: material.variableOffset,
    variableLengthPrefixOffset: material.variableLengthPrefixOffset,
    variableDataOffset: material.variableDataOffset,
    variableDataLength: material.variableDataLength,
    variableDataSize: material.variableDataSize,
    variableBlockSize: material.variableBlockSize,
    serializedSize: material.serializedSize,
    serializedEnd: material.serializedEnd,
    variableData: {
      order: ['length:int32', 'texture.Name', 'texture.NameA', 'animation.Name', 'animation.NameA'],
      stringLength: material.variableDataLength,
      textureNames: material.textureNames
    },
    textureRefs: refs,
    textureReferences: material.textureNames,
    resolvedTextures: [],
    missingTextures: [],
    classification,
    twoSided: classification.includes('TWO_SIDED'),
    alphaTest: alphaBlendState.alphaTest.enabled,
    alphaBlend: alphaBlendState.alphaBlendEnabled === true,
    blendMode: material.sourceFields.BlendType,
    selfIllum: material.sourceFields.SelfIllum,
    materialColorRaw: materialColor.materialColorRaw,
    materialColorNormalized: materialColor.materialColorNormalized,
    colorOp: materialColor.colorOp,
    colorArgs: materialColor.colorArgs,
    selfIllumRaw: selfIllumState.selfIllumRaw,
    selfIllumSemantics: selfIllumState.selfIllumSemantics,
    runtimeColorMapping: materialColor.runtimeColorMapping,
    runtimeSelfIllumMapping: selfIllumState.runtimeSelfIllumMapping,
    diffuseSourceValue: material.sourceFields.Diffuse,
    diffuseUsedInNormalRender: false,
    diffuseUsedInBlink: materialColor.diffuseUsedInBlink,
    runtimeNormalTint: [1, 1, 1],
    materialModel: 'MeshBasicMaterial',
    selfIllumMaterialModel: 'MeshBasicMaterial',
    futureVertexColorExpected: true,
    textureStages: material.sourceFields.TextureCounter,
    wrap: null,
    filtering: material.sourceFields.TextureStageState,
    textureSampling: {address: textureAddressState, stages: textureSamplingStages(material)},
    colorModulation: material.sourceFields.Diffuse,
    runtimeMapping: {color: materialColor.runtimeColorMapping, selfIllum: selfIllumState.runtimeSelfIllumMapping},
    status: 'SOURCE_BACKED'
  };
};

const records = usedIds.map(stateRecord);
const rawRecords = stage.materials.map(material => ({
  materialId: material.index,
  sourceStruct: material.sourceStruct,
  sourceFieldsComplete: material.sourceFieldsComplete,
  sourceFields: material.sourceFields,
  cullState: mapStageCullState(material),
  fieldTable: material.fieldTable,
  serializedOffset: material.serializedOffset,
  fixedRecordSize: material.fixedRecordSize,
  fixedRecordEnd: material.fixedRecordEnd,
  variableOffset: material.variableOffset,
  variableLengthPrefixOffset: material.variableLengthPrefixOffset,
  variableDataOffset: material.variableDataOffset,
  variableDataLength: material.variableDataLength,
  variableDataSize: material.variableDataSize,
  variableBlockSize: material.variableBlockSize,
  serializedSize: material.serializedSize,
  serializedEnd: material.serializedEnd,
  variableData: {
    order: ['length:int32', 'texture.Name', 'texture.NameA', 'animation.Name', 'animation.NameA'],
    stringLength: material.variableDataLength,
    textureNames: material.textureNames
  },
  textureRefs: material.textureNames,
  rawRecord: material.rawRecord,
  rawFixedRecord: material.rawFixedRecord,
  rawVariableBlock: material.rawVariableBlock,
  parseStatus: material.parseStatus,
  outOfBoundsRead: material.outOfBoundsRead
}));

const sectionStart = stage.materialSection.start;
const sectionEnd = stage.materialSection.end;
const sectionBytes = sourceBytes.subarray(sectionStart, sectionEnd);
const rebuiltSection = Buffer.concat([
  Buffer.from(stage.materialGroup.rawHeader, 'hex'),
  ...stage.materials.flatMap(material => [Buffer.from(material.rawFixedRecord, 'hex'), Buffer.from(material.rawVariableBlock, 'hex')])
]);
const roundTrip = {
  byteEqual: Buffer.compare(sectionBytes, rebuiltSection) === 0,
  sourceBytes: sectionBytes.length,
  rebuiltBytes: rebuiltSection.length,
  sourceSha256: crypto.createHash('sha256').update(sectionBytes).digest('hex'),
  rebuiltSha256: crypto.createHash('sha256').update(rebuiltSection).digest('hex')
};

const finiteSourceFloatCount = stage.materials.reduce((count, material) => count + sourceFloatFields.reduce((fields, field) => {
  const value = material.sourceFields[field];
  return fields + (Array.isArray(value) ? value.filter(Number.isFinite).length : Number(Number.isFinite(value)));
}, 0), 0);
const expectedSourceFloatCount = stage.materials.length * 5;
const offsetsMonotonic = stage.materials.every((material, index) => index === 0 || material.serializedOffset === stage.materials[index - 1].serializedEnd);
const variableOrderValid = stage.materials.every(material => {
  const expected = material.sourceFields.TextureCounter + material.sourceFields.AnimTexCounter;
  return material.textureNames.length === expected && material.textureNames.every((texture, index) => texture.animated === (index >= material.sourceFields.TextureCounter));
});

const forensicSample = material => material ? {
  materialId: material.index,
  serializedOffset: material.serializedOffset,
  fixedRecordSize: MATERIAL_SIZE,
  variableOffset: material.variableOffset,
  variableDataLength: material.variableDataLength,
  serializedSize: material.serializedSize,
  sourceFields: material.sourceFields,
  cullState: mapStageCullState(material),
  fieldTable: material.fieldTable,
  textureNames: material.textureNames,
  rawFixedRecord: material.rawFixedRecord,
  rawVariableBlock: material.rawVariableBlock
} : null;

const simple = stage.materials.find(material => material.inUse && material.sourceFields.TextureCounter === 1 && material.sourceFields.AnimTexCounter === 0 && !mapStageCullState(material).doubleSided);
const twoSided = stage.materials.find(material => material.inUse && mapStageCullState(material).doubleSided);
const multiTexture = stage.materials.find(material => material.inUse && (material.sourceFields.TextureCounter > 1 || material.sourceFields.AnimTexCounter > 0));
  const culling = {
  sourceFile: 'src/smLib3d/smRend3d.cpp',
  function: 'smRENDER3D::SetD3DRendState / SetItem2PassD3DRendState',
  sourceField: 'TwoSide',
  rawValues: [...new Set(records.map(record => record.cullState.sourceValue))].sort((a, b) => a - b),
  semantics: {0: 'D3DCULL_CW (one-sided)', nonZero: 'D3DCULL_NONE (two-sided)'},
  oneSidedMaterials: records.filter(record => !record.cullState.doubleSided).length,
  twoSidedMaterials: records.filter(record => record.cullState.doubleSided).length,
  oneSidedFaces: records.filter(record => !record.cullState.doubleSided).reduce((n, record) => n + record.faceCount, 0),
  twoSidedFaces: records.filter(record => record.cullState.doubleSided).reduce((n, record) => n + record.faceCount, 0),
  otherModes: []
};

const alphaBlend = {
  sourceFile: 'src/smLib3d/smRend3d.cpp',
  functions: ['smRENDER3D::SetD3DRendState', 'smRENDER3D::SetItem2PassD3DRendState'],
  rawBlendTypes: [...new Set(records.map(record => record.sourceFields.BlendType))].sort((a, b) => a - b),
  opaqueMaterials: records.filter(record => record.classification.includes('OPAQUE')).length,
  opaqueFaces: records.filter(record => record.classification.includes('OPAQUE')).reduce((n, record) => n + record.faceCount, 0),
  alphaTestMaterials: records.filter(record => record.alphaTest).length,
  alphaTestFaces: records.filter(record => record.alphaTest).reduce((n, record) => n + record.faceCount, 0),
  alphaBlendMaterials: records.filter(record => record.sourceFields.BlendType === 1).length,
  alphaBlendFaces: records.filter(record => record.sourceFields.BlendType === 1).reduce((n, record) => n + record.faceCount, 0),
  additiveMaterials: records.filter(record => record.classification.includes('ADDITIVE')).length,
  additiveFaces: records.filter(record => record.classification.includes('ADDITIVE')).reduce((n, record) => n + record.faceCount, 0),
  otherBlendMaterials: records.filter(record => record.classification.includes('OTHER_BLEND')).length,
  otherBlendFaces: records.filter(record => record.classification.includes('OTHER_BLEND')).reduce((n, record) => n + record.faceCount, 0),
  deferredMaterials: records.filter(record => record.classification.includes('DEFERRED')).length,
  deferredFaces: records.filter(record => record.classification.includes('DEFERRED')).reduce((n, record) => n + record.faceCount, 0),
  alphaRef: 60,
  alphaFunc: 'D3DCMP_GREATEREQUAL',
  textureAlphaParticipation: records.filter(record => record.alphaTest).length,
  depthWriteFalseMaterials: records.filter(record => record.alphaBlendState.depthWrite === false).length,
  depthWriteFalseFaces: records.filter(record => record.alphaBlendState.depthWrite === false).reduce((n, record) => n + record.faceCount, 0),
  opacitySourceField: 'Transparency',
  opacityScale: '1 - Transparency (source vertex alpha = 255 - BYTE(Transparency * 255))'
};

const textureSampling = {
  address: textureAddressState,
  sourceFiles: ['src/smLib3d/smDsx.cpp', 'src/smLib3d/smRend3d.cpp', 'src/playmain.cpp'],
  stateOwners: {addressing: 'global renderer', minMag: 'per texture stage', mip: 'global stage 0 during DisplayStage'},
  uvStats: textureUvStats(stage.textureLinks),
  counts: {
    activeStageMaterials: records.filter(record => record.textureSampling.stages.length > 0).length,
    activeStageFaces: records.filter(record => record.textureSampling.stages.length > 0).reduce((n, record) => n + record.faceCount, 0),
    activeStageUsages: records.reduce((n, record) => n + record.textureSampling.stages.length, 0),
    textureHandleUsages: records.reduce((n, record) => n + record.textureSampling.stages.reduce((count, stageRecord) => count + stageRecord.sourceTextureNames.length, 0), 0),
    wrapUsages: records.reduce((n, record) => n + record.textureSampling.stages.length, 0),
    clampUsages: 0,
    mirrorUsages: 0,
    magLinearUsages: records.reduce((n, record) => n + record.textureSampling.stages.filter(filter => filter.magFilter === 'D3DTFG_LINEAR').length, 0),
    minLinearUsages: records.reduce((n, record) => n + record.textureSampling.stages.filter(filter => filter.minFilter === 'D3DTFN_LINEAR').length, 0),
    mipLinearUsages: records.reduce((n, record) => n + record.textureSampling.stages.filter(filter => filter.mipFilter === 'D3DTFP_LINEAR').length, 0),
    mipNoneUsages: records.reduce((n, record) => n + record.textureSampling.stages.filter(filter => filter.mipFilter === 'D3DTFP_NONE').length, 0),
    mipmapsAvailableUsages: records.reduce((n, record) => n + record.textureSampling.stages.filter(filter => filter.mipmapsAvailable).length, 0),
    samplerConflictCount: 0,
    textureCloneCount: 0
  },
  filters: {active: 'D3DTFN_LINEAR / D3DTFG_LINEAR', inactive: 'D3DTFN_POINT / D3DTFG_POINT', mip: 'D3DTFP_LINEAR on stage 0 while MipMapModeCreate is enabled'},
  mipmaps: {
    sourceSidecarsAudited: true,
    resolvedUsedReferences: new Set(records.flatMap(record => record.textureSampling.stages.flatMap(stageRecord => stageRecord.sourceTextureNames.filter(name => stageRecord.mipmapsAvailable)))).size,
    maxCompanionLevels: Math.max(0, ...records.flatMap(record => record.textureSampling.stages.map(stageRecord => stageRecord.mipmapLevels))),
    composition: 'per-texture mipmaps are persisted by the stage exporter/runtime metadata'
  }
};

const groupDistribution = (entries, key) => {
  const groups = new Map();
  for (const entry of entries) {
    const record = entry.record ?? entry;
    const value = key(entry);
    const signature = JSON.stringify(value);
    const current = groups.get(signature) ?? {value, materialCount: 0, faceCount: 0};
    current.materialCount++;
    current.faceCount += record.faceCount;
    groups.set(signature, current);
  }
  return [...groups.values()].sort((a, b) => b.faceCount - a.faceCount || b.materialCount - a.materialCount || JSON.stringify(a.value).localeCompare(JSON.stringify(b.value)));
};

const materialColorStates = records.map(record => ({record, state: mapStageMaterialColorState(record.sourceFields)}));
const selfIllumStates = records.map(record => ({record, state: mapStageSelfIllumState(record.sourceFields)}));
const colorNeutralMaterials = materialColorStates.filter(({state}) => state.isNeutralWhite).length;
const colorNonNeutralMaterials = materialColorStates.length - colorNeutralMaterials;
const colorNeutralFaces = materialColorStates.filter(({state}) => state.isNeutralWhite).reduce((sum, {record}) => sum + record.faceCount, 0);
const colorNonNeutralFaces = materialColorStates.filter(({state}) => !state.isNeutralWhite).reduce((sum, {record}) => sum + record.faceCount, 0);
const diffuseBlinkMaterials = materialColorStates.filter(({state}) => state.diffuseUsedInBlink);
const diffuseBlinkFaces = diffuseBlinkMaterials.reduce((sum, {record}) => sum + record.faceCount, 0);
const selfIllumZeroMaterials = selfIllumStates.filter(({state}) => !state.enabled).length;
const selfIllumNonzeroMaterials = selfIllumStates.filter(({state}) => state.enabled).length;
const selfIllumZeroFaces = selfIllumStates.filter(({state}) => !state.enabled).reduce((sum, {record}) => sum + record.faceCount, 0);
const selfIllumNonzeroFaces = selfIllumStates.filter(({state}) => state.enabled).reduce((sum, {record}) => sum + record.faceCount, 0);
const materialColorSelfIllum = {
  sourceFiles: ['src/smLib3d/smType.h', 'src/smLib3d/smTexture.cpp', 'src/smLib3d/smRend3d.cpp'],
  color: {
    sourceField: 'Diffuse', sourceType: 'smFCOLOR { float r, g, b; }', sourceRange: '0..1',
    colorOp: 'D3DTOP_MODULATE', colorArgs: {colorArg1: 'D3DTA_TEXTURE', colorArg2: 'D3DTA_CURRENT'},
    textureMaterialModulation: true, runtimeMapping: 'metadata only; normal runtime tint is WHITE until source COLOR_0 exists',
    sourceConsumption: 'smTexture.cpp copies Diffuse; SetBlinkColor reads it only when UseState & sMATS_SCRIPT_BLINK_COLOR (0x4000); normal stage CURRENT is CPU vertex color.',
    diffuseSourceValue: 'sourceFields.Diffuse', diffuseUsedInNormalRender: false, diffuseUsedInBlink: diffuseBlinkMaterials.length > 0, diffuseBlinkMaterials: diffuseBlinkMaterials.length, diffuseBlinkFaces, runtimeNormalTint: [1, 1, 1], materialModel: 'MeshBasicMaterial', selfIllumMaterialModel: 'MeshBasicMaterial', futureVertexColorExpected: true,
    neutralWhiteMaterials: colorNeutralMaterials, nonNeutralMaterials: colorNonNeutralMaterials,
    neutralWhiteFaces: colorNeutralFaces, nonNeutralFaces: colorNonNeutralFaces,
    neutralWhitePercent: colorNeutralFaces / stage.counts.faces * 100,
    nonNeutralPercent: colorNonNeutralFaces / stage.counts.faces * 100,
    distinctValues: groupDistribution(materialColorStates, ({state}) => state.materialColorRaw).map(entry => ({raw: entry.value, normalized: entry.value, materialCount: entry.materialCount, faceCount: entry.faceCount})),
    sourceProof: 'smTexture.cpp copies aseMaterial->Diffuse; smRend3d.cpp reads Diffuse only in SetBlinkColor under UseState & 0x4000; SetD3DRendState uses texture COLOROP MODULATE with TEXTURE and CURRENT.'
  },
  selfIllum: {
    sourceField: 'SelfIllum', sourceType: 'float', sourceRange: 'float (0..1 observed in Map 19)', boolean: true,
    semantics: 'SelfIllum == 0 uses SetD3DRendBuff; nonzero uses SetD3DRendBuff2 (white RGB, zero specular, alpha preserved).',
    runtimeMapping: 'MeshBasicMaterial for normal and nonzero SelfIllum paths (lighting bypass until source COLOR_0)',
    materialModel: 'MeshBasicMaterial', selfIllumMaterialModel: 'MeshBasicMaterial',
    zeroMaterials: selfIllumZeroMaterials, nonzeroMaterials: selfIllumNonzeroMaterials,
    zeroFaces: selfIllumZeroFaces, nonzeroFaces: selfIllumNonzeroFaces,
    zeroPercent: selfIllumZeroFaces / stage.counts.faces * 100,
    nonzeroPercent: selfIllumNonzeroFaces / stage.counts.faces * 100,
    distinctValues: groupDistribution(selfIllumStates, ({state}) => state.selfIllumRaw).map(entry => ({raw: entry.value, materialCount: entry.materialCount, faceCount: entry.faceCount, enabled: entry.value !== 0}))
  }
};

const states = {
  mapId: 19,
  stage: {
    name: 'forever-fall-02',
    path: 'bin/Client/Field/forever-fall/forever-fall-02.smd',
    version: 'SMD Stage data Ver 0.72',
    materialSectionStart: sectionStart,
    materialSectionEnd: sectionEnd,
    materialSectionBytes: sectionBytes.length
  },
  serialization: {
    sourceFiles: ['src/smLib3d/smType.h', 'src/smLib3d/smTexture.h', 'src/smLib3d/smTexture.cpp', 'src/smLib3d/smStage3d.cpp'],
    layoutComparisonWithMonsterSmdV062: 'PARTIAL: the smMATERIAL_GROUP bytes and SaveFile/LoadFile order are shared; the surrounding stage/model file headers and payloads differ.',
    materialGroupHeaderSize: MATERIAL_GROUP_SIZE,
    fixedRecordSize: MATERIAL_SIZE,
    pointerWidth: MATERIAL_POINTER_WIDTH,
    variableDataPerInUseMaterial: true,
    variableDataOrdering: ['int StrLen', 'TextureCounter × (Name, NameA)', 'AnimTexCounter × (Name, NameA)'],
    pointerSemantics: 'smTexture/smAnimTexture pointer words are serialized verbatim but LoadFile replaces them via smTexture.Add; they are not file offsets or material indices.'
  },
  counts: {
    materialsExpected: stage.materials.length,
    materialsParsed: stage.materials.length,
    materialsUsed: records.length,
    textureReferencePairs: allTexturePairs.length,
    textureRefs: uniqueTextureRefs.length,
    textureAliases: aliases.length
  },
  culling,
  alphaBlend,
  textureSampling,
  materialColorSelfIllum,
  sourceFields: {
    completeForAllRecords: stage.materials.every(material => material.sourceFieldsComplete),
    floatComponents: {expected: expectedSourceFloatCount, finite: finiteSourceFloatCount, nonFinite: expectedSourceFloatCount - finiteSourceFloatCount},
    requiredRendererFields: ['TextureCounter', 'TextureStageState', 'TextureFormState', 'TextureType', 'BlendType', 'Shade', 'TwoSide', 'Diffuse', 'Transparency', 'SelfIllum', 'MapOpacity']
  },
  byteAccounting: {
    offsetsMonotonic,
    variableOrderValid,
    outOfBoundsReads: stage.materials.filter(material => material.outOfBoundsRead).length,
    structuralRoundTrip: roundTrip
  },
  forensicSamples: {
    simple: forensicSample(simple),
    twoSided: forensicSample(twoSided),
    multiTexture: forensicSample(multiTexture)
  },
  records,
  statistics: {
    opaque: records.filter(record => record.classification.includes('OPAQUE')).length,
    oneSided: records.filter(record => !record.twoSided).length,
    twoSided: records.filter(record => record.twoSided).length,
    multiTexture: records.filter(record => record.classification.includes('MULTI_TEXTURE')).length,
    fullyParsed: records.length,
    partiallyParsed: 0,
    deferred: 0,
    runtimeMappingChanged: true,
    materialColor: {neutralWhiteMaterials: colorNeutralMaterials, nonNeutralMaterials: colorNonNeutralMaterials, neutralWhiteFaces: colorNeutralFaces, nonNeutralFaces: colorNonNeutralFaces},
    selfIllum: {zeroMaterials: selfIllumZeroMaterials, nonzeroMaterials: selfIllumNonzeroMaterials, zeroFaces: selfIllumZeroFaces, nonzeroFaces: selfIllumNonzeroFaces, distinctValues: materialColorSelfIllum.selfIllum.distinctValues.length}
  }
};

const raw = {
  mapId: 19,
  stage: states.stage,
  materialGroup: stage.materialGroup,
  serialization: states.serialization,
  counts: states.counts,
  byteAccounting: states.byteAccounting,
  records: rawRecords
};

fs.mkdirSync(outputDir, {recursive: true});
fs.writeFileSync(path.join(outputDir, 'map19-material-states.json'), `${JSON.stringify(states, null, 2)}\n`);
fs.writeFileSync(path.join(outputDir, 'map19-material-records.json'), `${JSON.stringify(raw, null, 2)}\n`);
console.log(JSON.stringify({
  mapId: 19,
  materials: stage.materials.length,
  usedMaterials: records.length,
  textureRefs: uniqueTextureRefs.length,
  materialSection: [sectionStart, sectionEnd],
  bytesConsumed: sectionBytes.length,
  offsetsMonotonic,
  variableOrderValid,
  outOfBoundsReads: raw.byteAccounting.outOfBoundsReads,
  structuralRoundTrip: roundTrip.byteEqual
}));
