export type PWebItemVisualInstance = Readonly<{
  instanceId: string;
  definitionCode: string;
  /** Optional item-specific visual asset supplied by a separately proven resolver. */
  equippedAsset?: string;
  /** Armor resolver output from public models/armor.json; must match this item and host job. */
  armorVariant?: Readonly<{itemCode: string; jobCode: number; modelReference: string; packageCode: string}>;
}>;

export type PWebCharacterVisualHost = Readonly<{family: string; jobCode?: number}>;
export type PWebEquipmentVisualHandoff = Readonly<{
  status: 'PWEB_MATCH' | 'PWEB_PARTIAL' | 'PWEB_UNKNOWN';
  operation: 'ATTACH_AT_MOUNT' | 'REPLACE_BODY' | 'UNKNOWN';
  asset: string | null;
  attachment: Readonly<{mountName: string; bone: number}> | null;
  evidence: string;
}>;

export type PWebEquipmentVisualResolution = Readonly<{
  status: 'PWEB_MATCH' | 'PWEB_PARTIAL' | 'PWEB_UNKNOWN';
  operation: 'ATTACH_AT_MOUNT' | 'REPLACE_BODY' | 'UNKNOWN';
  asset: string | null;
  mount: string | null;
  bone: number | null;
  bodyReplacement: boolean;
  evidence: string;
  reason?: string;
}>;

export type PWebEquipmentVisualResolutionV4 = Readonly<{
  version: 4;
  status: PWebEquipmentVisualResolution['status'];
  operation: PWebEquipmentVisualResolution['operation'];
  asset: string | null;
  bodyReplacement: boolean;
  mount: string | null;
  bone: number | null;
  grip: Readonly<{kind: 'INVERSE_ITEM_ROOT' | 'NONE' | 'UNKNOWN'; rows: readonly number[] | null; evidence: string}>;
  evidence: string;
  unknownReason: string | null;
}>;

/** Pure visual routing contract. It never loads assets or mutates a character. */
export function applyEquipmentVisual(character: PWebCharacterVisualHost, itemInstance: PWebItemVisualInstance): PWebEquipmentVisualHandoff {
  const code = itemInstance.definitionCode.toUpperCase();
  if (character.family !== 'M1') return {status: 'PWEB_UNKNOWN', operation: 'UNKNOWN', asset: null, attachment: null, evidence: 'Only the M1/66-bone public attachment resolver is established.'};
  if (code === 'WA108') return {
    status: 'PWEB_PARTIAL',
    operation: 'ATTACH_AT_MOUNT',
    asset: itemInstance.equippedAsset ?? 'models/drop/wa108',
    attachment: {mountName: 'bip weapon01', bone: 32},
    evidence: 'Public PWeb manager resolves WA108 through models/drop/index.json to drop/wa108 and renders it through the wear mount. The V02 direct PWeb model integration is present; playable viewport visual acceptance remains pending.',
  };
  if (code === 'DS101') return {
    status: 'PWEB_PARTIAL',
    operation: 'ATTACH_AT_MOUNT',
    asset: itemInstance.equippedAsset ?? 'models/drop/ds101',
    attachment: {mountName: 'bip01 l forearm', bone: 12},
    evidence: 'Public drop index maps DS101 to ds101 and the public DS-prefix wear resolver selects bip01 l forearm / bone 12; V02 loads this exact rigid package. Playable viewport visual acceptance remains pending.',
  };
  if (code.startsWith('DS')) return {
    status: 'PWEB_PARTIAL', operation: 'ATTACH_AT_MOUNT', asset: null,
    attachment: {mountName: 'bip01 l forearm', bone: 12},
    evidence: 'Public resolver selects the left forearm mount for DS-prefix codes, but a per-code public model/mount and V02 adapter have only been audited for DS101.',
  };
  if (code.startsWith('DA')) {
    const variant = itemInstance.armorVariant;
    if (/^DA[12]\d\d$/.test(code) && variant?.itemCode.toUpperCase() === code && variant.jobCode === character.jobCode && /^char\/tmabcd\/[a-z0-9_.-]+$/i.test(variant.modelReference) && variant.packageCode === variant.modelReference.slice('char/tmabcd/'.length)) return {
      status: 'PWEB_PARTIAL', operation: 'REPLACE_BODY', asset: variant.modelReference, attachment: null,
      evidence: `Public models/armor.json resolver maps ${code} for job ${variant.jobCode} to ${variant.modelReference}; this proves job-specific package selection, not viewport appearance acceptance or server eligibility.`,
    };
    return {status: 'PWEB_UNKNOWN', operation: 'UNKNOWN', asset: null, attachment: null, evidence: 'Public DA1/DA2 armor body mapping requires a matching itemCode + jobCode variant from models/armor.json. DA4 and mismatched or missing variants remain unresolved.'};
  }
  return {status: 'PWEB_UNKNOWN', operation: 'UNKNOWN', asset: null, attachment: null, evidence: 'No item-specific equipped visual operation was established for this definition code.'};
}

/** V3 integrator entry point; requires proof data for job-specific body assets and never derives equipped assets from ground-only links. */
export function resolveEquipmentVisual(item: PWebItemVisualInstance, characterContext: PWebCharacterVisualHost): PWebEquipmentVisualResolution {
  // The V3 facade owns exact equipped mappings. Caller-supplied ground/model paths
  // must never turn into equipped visuals; armor remains gated by the public job variant.
  const {equippedAsset: _untrustedAsset, ...provenItem}=item;
  const result=applyEquipmentVisual(characterContext,provenItem);
  const attachment=result.attachment;
  return Object.freeze({
    status:result.status,operation:result.operation,asset:result.asset,mount:attachment?.mountName??null,bone:attachment?.bone??null,
    bodyReplacement:result.operation==='REPLACE_BODY',evidence:result.evidence,
    ...(result.status==='PWEB_UNKNOWN'?{reason:result.evidence}:{}),
  });
}

/** V4 contract exposes how runtime grip is evaluated without inventing a matrix before asset bytes load. */
export function resolveEquipmentVisualV4(item: PWebItemVisualInstance, characterContext: PWebCharacterVisualHost): PWebEquipmentVisualResolutionV4 {
  const resolution=resolveEquipmentVisual(item,characterContext);
  const attached=resolution.operation==='ATTACH_AT_MOUNT'&&resolution.mount!==null&&resolution.bone!==null;
  return Object.freeze({
    version:4 as const,status:resolution.status,operation:resolution.operation,asset:resolution.asset,
    bodyReplacement:resolution.bodyReplacement,mount:resolution.mount,bone:resolution.bone,
    grip:attached?Object.freeze({kind:'INVERSE_ITEM_ROOT' as const,rows:null,evidence:'The attachment runtime computes actor bone × inverse(item root pose) from loaded item bytes; concrete matrix is resolved at render time.'}):Object.freeze({kind:resolution.status==='PWEB_UNKNOWN'?'UNKNOWN' as const:'NONE' as const,rows:null,evidence:attached?'':'No item grip transform is used for this operation.'}),
    evidence:resolution.evidence,unknownReason:resolution.status==='PWEB_UNKNOWN'?(resolution.reason??resolution.evidence):null,
  });
}
