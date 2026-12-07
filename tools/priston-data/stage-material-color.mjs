// Source-backed mapping for smMATERIAL.Diffuse and smMATERIAL.SelfIllum.
// The helpers intentionally keep the serialized values intact: the exporter
// and runtime consume this metadata without changing geometry or texture data.

const sourceFieldsOf = materialRecord => materialRecord?.sourceFields ?? materialRecord;

const diffuseOf = sourceFields => {
  const diffuse = sourceFields?.Diffuse;
  if (Array.isArray(diffuse)) return diffuse;
  if (diffuse && typeof diffuse === 'object') return [diffuse.r, diffuse.g, diffuse.b];
  return null;
};

/** Preserve the source smFCOLOR Diffuse field without tinting normal stage materials. */
export function mapStageMaterialColorState(materialRecord) {
  const sourceFields = sourceFieldsOf(materialRecord);
  const diffuse = diffuseOf(sourceFields);
  if (!diffuse || diffuse.length !== 3) throw new Error('stage material color requires smMATERIAL.Diffuse RGB');
  const materialColorRaw = diffuse.map(Number);
  if (!materialColorRaw.every(Number.isFinite)) throw new Error('stage material color requires finite Diffuse RGB');
  if (!materialColorRaw.every(value => value >= 0 && value <= 1)) throw new Error('stage material Diffuse RGB must be in the source 0..1 range');

  // SetD3DRendState defaults every active Map 19 stage to MODULATE and uses
  // TEXTURE × CURRENT. CURRENT is the CPU-produced vertex color; Diffuse is
  // only consumed by the source blink branch, not normal stage lighting.
  const textureStageState = Array.isArray(sourceFields?.TextureStageState) ? sourceFields.TextureStageState : [];
  const colorOpRaw = Number(textureStageState[0] ?? 0);
  const colorOp = colorOpRaw === 0 || colorOpRaw === 4 ? 'D3DTOP_MODULATE' : `D3DTOP_${colorOpRaw}`;
  const diffuseUsedInBlink = (Number(sourceFields?.UseState ?? 0) & 0x4000) !== 0;
  return {
    materialColorRaw,
    materialColorNormalized: [...materialColorRaw],
    sourceField: 'Diffuse',
    sourceType: 'smFCOLOR { float r, g, b; }',
    sourceRange: '0..1',
    colorOpRaw,
    colorOp,
    colorArgs: {colorArg1: 'D3DTA_TEXTURE', colorArg2: 'D3DTA_CURRENT'},
    textureMaterialModulation: colorOp === 'D3DTOP_MODULATE',
    formula: 'normal stage: texture.rgb × CPU vertex color (D3DTA_CURRENT); Diffuse is not a normal-render tint',
    sourceConsumption: 'smTexture.cpp copies Diffuse; smRENDER3D::SetBlinkColor reads it only when UseState & sMATS_SCRIPT_BLINK_COLOR (0x4000).',
    diffuseUsedInNormalRender: false,
    diffuseUsedInBlink,
    blinkCondition: 'UseState & sMATS_SCRIPT_BLINK_COLOR (0x4000)',
    runtimeNormalTint: [1, 1, 1],
    materialModel: 'MeshBasicMaterial',
    selfIllumMaterialModel: 'MeshBasicMaterial',
    futureVertexColorExpected: true,
    isNeutralWhite: materialColorRaw.every(value => value === 1),
    runtimeColorMapping: 'metadata only; normal runtime tint is WHITE until source COLOR_0 exists',
    status: 'SOURCE_BACKED'
  };
}

/** Map source SelfIllum. The renderer uses it as a binary path selector. */
export function mapStageSelfIllumState(materialRecord) {
  const sourceFields = sourceFieldsOf(materialRecord);
  const selfIllumRaw = Number(sourceFields?.SelfIllum);
  if (!Number.isFinite(selfIllumRaw)) throw new Error('stage material SelfIllum must be finite');
  const enabled = selfIllumRaw !== 0;
  return {
    selfIllumRaw,
    sourceField: 'SelfIllum',
    sourceType: 'float',
    sourceRange: 'float (0..1 observed in Map 19)',
    enabled,
    boolean: true,
    selfIllumSemantics: enabled
      ? 'nonzero selects smRENDER3D::SetD3DRendBuff2: white RGB and zero specular, preserving alpha (lighting bypass)'
      : 'zero selects smRENDER3D::SetD3DRendBuff: normal vertex-lighting path',
    runtimeSelfIllumMapping: 'MeshBasicMaterial (lights disabled; map/color/alpha/blend/cull/sampler preserved)',
    materialModel: 'MeshBasicMaterial',
    selfIllumMaterialModel: 'MeshBasicMaterial',
    status: 'SOURCE_BACKED'
  };
}
