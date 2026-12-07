// Source-backed alpha/blend mapping for smMATERIAL records.
// The state names and factors mirror smRENDER3D::SetD3DRendState exactly.

const SOURCE_BLEND_STATES = Object.freeze({
  0: {name: 'SMMAT_BLEND_NONE', category: 'OPAQUE', alphaBlendEnabled: false, srcBlend: 'D3DBLEND_ONE', destBlend: 'D3DBLEND_ONE'},
  1: {name: 'SMMAT_BLEND_ALPHA', category: 'ALPHA_BLEND', alphaBlendEnabled: true, srcBlend: 'D3DBLEND_SRCALPHA', destBlend: 'D3DBLEND_INVSRCALPHA'},
  2: {name: 'SMMAT_BLEND_COLOR', category: 'OTHER_BLEND', alphaBlendEnabled: true, srcBlend: 'D3DBLEND_SRCCOLOR', destBlend: 'D3DBLEND_INVSRCCOLOR'},
  3: {name: 'SMMAT_BLEND_SHADOW', category: 'OTHER_BLEND', alphaBlendEnabled: true, srcBlend: 'D3DBLEND_ZERO', destBlend: 'D3DBLEND_SRCCOLOR'},
  4: {name: 'SMMAT_BLEND_LAMP', category: 'ADDITIVE', alphaBlendEnabled: true, srcBlend: 'D3DBLEND_SRCALPHA', destBlend: 'D3DBLEND_ONE'},
  5: {name: 'SMMAT_BLEND_ADDCOLOR', category: 'ADDITIVE', alphaBlendEnabled: true, srcBlend: 'D3DBLEND_SRCCOLOR', destBlend: 'D3DBLEND_ONE'},
  6: {name: 'SMMAT_BLEND_INVSHADOW', category: 'OTHER_BLEND', alphaBlendEnabled: true, srcBlend: 'D3DBLEND_ZERO', destBlend: 'D3DBLEND_INVSRCCOLOR'}
});

const sourceFieldsOf = materialRecord => materialRecord?.sourceFields ?? materialRecord;

/**
 * Map one parsed smMATERIAL to the render states reached by the stage renderer.
 * No material IDs or texture names are encoded here; all decisions come from
 * the serialized material fields and the renderer's fixed constants.
 */
export function mapStageAlphaBlendState(materialRecord) {
  const sourceFields = sourceFieldsOf(materialRecord);
  if (!sourceFields || !Number.isInteger(sourceFields.BlendType) || sourceFields.BlendType < 0) throw new Error('invalid smMATERIAL.BlendType');
  if (!Number.isInteger(sourceFields.MapOpacity) || sourceFields.MapOpacity < 0) throw new Error('invalid smMATERIAL.MapOpacity');
  if (!Number.isFinite(sourceFields.Transparency)) throw new Error('invalid smMATERIAL.Transparency');

  const blend = SOURCE_BLEND_STATES[sourceFields.BlendType];
  const alphaTestEnabled = sourceFields.MapOpacity !== 0;
  const transparency = sourceFields.Transparency;
  const opacity = 1 - transparency;
  if (!Number.isFinite(opacity)) throw new Error('invalid smMATERIAL opacity');

  // SetD3DRendState receives AlphaTestDepth=60 from the client render setup;
  // ZWriteAuto is enabled around smSTAGE3D::DrawStage2 in playmain.cpp.
  const alphaTest = {
    enabled: alphaTestEnabled,
    sourceField: 'smTEXTUREHANDLE::MapOpacity',
    materialSourceField: 'MapOpacity',
    sourceValue: sourceFields.MapOpacity,
    alphaRef: 60,
    alphaFunc: 'D3DCMP_GREATEREQUAL',
    proof: 'smRENDER3D::SetD3DRendState: texture MapOpacity != 0 -> ALPHATESTENABLE TRUE; ALPHAREF AlphaTestDepth; ALPHAFUNC D3DCMP_GREATEREQUAL'
  };
  // The source field and the C++ literal are both float32. Comparing the
  // parsed value against JavaScript's double 0.2 misclassifies 0.2f as greater.
  const depthWrite = Math.fround(transparency) <= Math.fround(0.2);
  const depth = {
    enabled: true,
    depthWrite,
    sourceField: 'Transparency',
    sourceValue: transparency,
    threshold: 0.2,
    zWriteAuto: true,
    proof: 'smRENDER3D::SetD3DRendState: ZWriteAuto && Transparency > 0.2f -> ZWRITEENABLE FALSE'
  };

  if (!blend) {
    return {
      sourceField: 'BlendType', sourceValue: sourceFields.BlendType,
      sourceName: null, category: 'DEFERRED', alphaBlendEnabled: null,
      srcBlend: null, destBlend: null, customBlending: false,
      alphaTest, depthWrite, depth, transparency, opacity,
      opacityScale: '1 - Transparency (source vertex alpha = 255 - BYTE(Transparency * 255))',
      textureAlphaParticipation: alphaTestEnabled,
      deferredReason: 'BlendType has no case in SetD3DRendState; state depends on prior device state.'
    };
  }

  return {
    sourceField: 'BlendType', sourceValue: sourceFields.BlendType,
    sourceName: blend.name, category: blend.category, alphaBlendEnabled: blend.alphaBlendEnabled,
    srcBlend: blend.srcBlend, destBlend: blend.destBlend,
    customBlending: blend.alphaBlendEnabled,
    alphaTest, depthWrite, depth, transparency, opacity,
    opacityScale: '1 - Transparency (source vertex alpha = 255 - BYTE(Transparency * 255))',
    textureAlphaParticipation: alphaTestEnabled,
    proof: 'smRENDER3D::SetD3DRendState: switch(lpMaterial->BlendType) sets ALPHABLENDENABLE/SRCBLEND/DESTBLEND'
  };
}

export {SOURCE_BLEND_STATES};
