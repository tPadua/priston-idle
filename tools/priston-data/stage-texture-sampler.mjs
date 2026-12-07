// Source-backed texture addressing and filtering for smSTAGE3D materials.
// Addressing is a legacy renderer default; min/mag are texture-stage states.

const SOURCE_ADDRESS = Object.freeze({
  sourceFile: 'src/smLib3d/smDsx.cpp',
  sourceFunction: 'RenderDevice::InitRender',
  owner: 'global-renderer',
  sourceField: 'D3DRENDERSTATE_TEXTUREADDRESS',
  sourceValue: 'D3DTADDRESS_WRAP',
  addressU: 'D3DTADDRESS_WRAP',
  addressV: 'D3DTADDRESS_WRAP',
  threeWrapS: 'RepeatWrapping',
  threeWrapT: 'RepeatWrapping',
  perMaterial: false,
  perTexture: false,
  perStage: false,
  proof: 'RenderDevice::InitRender sets D3DRENDERSTATE_TEXTUREADDRESS to D3DTADDRESS_WRAP; no stage path sets CLAMP or MIRROR.'
});

const SOURCE_FILTERS = Object.freeze({
  point: {d3d: 'D3DTFN_POINT', three: 'NearestFilter'},
  linear: {d3d: 'D3DTFN_LINEAR', three: 'LinearFilter'}
});

const SOURCE_MAG_FILTERS = Object.freeze({
  point: {d3d: 'D3DTFG_POINT', three: 'NearestFilter'},
  linear: {d3d: 'D3DTFG_LINEAR', three: 'LinearFilter'}
});

const SOURCE_MIP_FILTERS = Object.freeze({
  none: {d3d: 'D3DTFP_NONE'},
  point: {d3d: 'D3DTFP_POINT'},
  linear: {d3d: 'D3DTFP_LINEAR'}
});

const sourceFieldsOf = materialRecord => materialRecord?.sourceFields ?? materialRecord ?? {};

function validateMaterial(materialRecord) {
  const fields = sourceFieldsOf(materialRecord);
  for (const field of ['TextureType', 'TextureCounter', 'AnimTexCounter']) {
    if (!Number.isInteger(fields[field]) || fields[field] < 0) throw new Error(`invalid smMATERIAL.${field}`);
  }
  if (fields.TextureCounter > 8 || fields.AnimTexCounter > 32) throw new Error('smMATERIAL texture counter exceeds source arrays');
  return fields;
}

/** Map the legacy global address state to both U and V. */
export function mapStageTextureAddressState() {
  return {...SOURCE_ADDRESS};
}

function mipAwareMinFilter(minKind, mipKind, mipmapsAvailable) {
  if (!mipmapsAvailable) return SOURCE_FILTERS[minKind].three;
  if (minKind === 'point' && mipKind === 'point') return 'NearestMipmapNearestFilter';
  if (minKind === 'point' && mipKind === 'linear') return 'NearestMipmapLinearFilter';
  if (minKind === 'linear' && mipKind === 'point') return 'LinearMipmapNearestFilter';
  if (minKind === 'linear' && mipKind === 'linear') return 'LinearMipmapLinearFilter';
  return SOURCE_FILTERS[minKind].three;
}

/**
 * Map the source texture-stage state for one material/stage. The active stage
 * branches in SetD3DRendState use LINEAR MIN/MAG; inactive stages are reset to
 * POINT. DisplayStage controls MIPFILTER globally on stage 0.
 */
export function mapStageTextureFilterState(materialRecord, {stage = 0, mipmapsAvailable = false, mipMapModeCreate = true} = {}) {
  const fields = validateMaterial(materialRecord);
  if (!Number.isInteger(stage) || stage < 0 || stage > 7) throw new Error('invalid texture stage');
  const animated = fields.TextureType === 1;
  const active = animated ? stage === 0 && (fields.TextureCounter > 0 || fields.AnimTexCounter > 0) : stage < fields.TextureCounter;
  const minKind = active ? 'linear' : 'point';
  const magKind = active ? 'linear' : 'point';
  // playmain::DisplayStage sets stage 0 to D3DTFP_LINEAR while MipMapModeCreate
  // is enabled, then restores D3DTFP_NONE after drawing. No stage-1 write exists.
  const mipKind = active && stage === 0 && mipMapModeCreate ? 'linear' : 'none';
  const minFilter = mipAwareMinFilter(minKind, mipKind, active && mipmapsAvailable);
  return {
    stage,
    active,
    sourceFile: 'src/smLib3d/smRend3d.cpp',
    functions: ['smRENDER3D::SetD3DRendState', 'smRENDER3D::SetItem2PassD3DRendState'],
    owner: 'texture-stage',
    sourceFields: ['TextureType', 'TextureCounter', 'AnimTexCounter'],
    sourceValues: {TextureType: fields.TextureType, TextureCounter: fields.TextureCounter, AnimTexCounter: fields.AnimTexCounter},
    minFilter: SOURCE_FILTERS[minKind].d3d,
    magFilter: SOURCE_MAG_FILTERS[magKind].d3d,
    mipFilter: SOURCE_MIP_FILTERS[mipKind].d3d,
    mipMapModeCreate: Boolean(mipMapModeCreate),
    mipmapsAvailable: Boolean(mipmapsAvailable),
    generateMipmaps: Boolean(active && mipmapsAvailable),
    threeMinFilter: minFilter,
    threeMagFilter: SOURCE_MAG_FILTERS[magKind].three,
    threeWrapS: 'RepeatWrapping',
    threeWrapT: 'RepeatWrapping',
    proof: active
      ? 'smRENDER3D::SetD3DRendState active texture stage -> D3DTFN_LINEAR/D3DTFG_LINEAR'
      : 'smRENDER3D::SetD3DRendState clears inactive texture stages with D3DTFN_POINT/D3DTFG_POINT'
  };
}

export function mipmapCompanionLevels(sourcePath, files) {
  if (!sourcePath || !files) return 0;
  const ext = sourcePath.slice(sourcePath.lastIndexOf('.'));
  const stem = sourcePath.slice(0, -ext.length);
  let levels = 0;
  for (let index = 1; index <= 4; index++) {
    const candidate = `${stem}_mm${index}${ext}`.replaceAll('\\', '/').toLowerCase();
    if (!files.has(candidate)) break;
    levels++;
  }
  return levels;
}

export function textureUvStats(textureLinks) {
  const stats = {minU: Infinity, maxU: -Infinity, minV: Infinity, maxV: -Infinity, uNegativeLinks: 0, uGreaterThanOneLinks: 0, vNegativeLinks: 0, vGreaterThanOneLinks: 0, links: textureLinks.length};
  for (const link of textureLinks) {
    const us = link.uv.map(value => value[0]);
    const vs = link.uv.map(value => value[1]);
    for (const value of us) { stats.minU = Math.min(stats.minU, value); stats.maxU = Math.max(stats.maxU, value); }
    for (const value of vs) { stats.minV = Math.min(stats.minV, value); stats.maxV = Math.max(stats.maxV, value); }
    if (us.some(value => value < 0)) stats.uNegativeLinks++;
    if (us.some(value => value > 1)) stats.uGreaterThanOneLinks++;
    if (vs.some(value => value < 0)) stats.vNegativeLinks++;
    if (vs.some(value => value > 1)) stats.vGreaterThanOneLinks++;
  }
  for (const field of ['minU', 'maxU', 'minV', 'maxV']) if (!Number.isFinite(stats[field])) stats[field] = null;
  return stats;
}

export const SOURCE_TEXTURE_ADDRESS = SOURCE_ADDRESS;
export const SOURCE_TEXTURE_FILTERS = SOURCE_FILTERS;
