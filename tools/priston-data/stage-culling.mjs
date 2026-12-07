// Source-backed culling mapping from smRENDER3D::SetD3DRendState and
// SetItem2PassD3DRendState (src/smLib3d/smRend3d.cpp).  TwoSide is the only
// source field used by those functions to select D3DRENDERSTATE_CULLMODE.
export function mapStageCullState(materialRecord) {
  const sourceFields = materialRecord?.sourceFields ?? materialRecord;
  if (!sourceFields || !Object.hasOwn(sourceFields, 'TwoSide')) throw new Error('stage culling requires serialized smMATERIAL.TwoSide');
  const sourceValue = sourceFields.TwoSide;
  if (!Number.isInteger(sourceValue) || sourceValue < 0) throw new Error(`invalid smMATERIAL.TwoSide value: ${sourceValue}`);
  const twoSided = sourceValue !== 0;
  return {
    sourceField: 'TwoSide',
    sourceValue,
    d3dCullMode: twoSided ? 'D3DCULL_NONE' : 'D3DCULL_CW',
    threeSide: twoSided ? 'DoubleSide' : 'FrontSide',
    doubleSided: twoSided,
    proof: 'smRENDER3D::SetD3DRendState: TwoSide ? D3DCULL_NONE : D3DCULL_CW'
  };
}
