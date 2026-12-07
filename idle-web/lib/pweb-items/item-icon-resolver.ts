export type PWebIconTemplate = Readonly<{code?: string; image?: string}>;
export type PWebIconAuditStatus = 'HTTP_PASS'|'HTTP_404'|'DECODE_FAIL'|'HTTP_FAIL'|'NO_ICON';
export type PWebIconAuditEvidence = Readonly<{path:string;status:PWebIconAuditStatus}>;
export type PWebIconResolution = Readonly<{
  code: string|null;
  path: string|null;
  url: string|null;
  status: PWebIconAuditStatus|'AUDIT_UNKNOWN'|'INVALID_PATH';
  strategy: 'TEMPLATE_IMAGE_DIRECT'|'NONE';
  evidence: string;
}>;

const DEFAULT_ASSET_ROOT='https://cdn.pweb.world/assets';
const allowedRoot=/^https:\/\/(?:cdn\.)?pweb\.world\/assets$|^https:\/\/127\.0\.0\.1:\d+\/pweb-assets$/i;

/** Mirrors the public client: template.image is passed through directly; there is no alias or fallback search. */
export function resolvePWebItemIcon(
  template: PWebIconTemplate,
  audit?: PWebIconAuditEvidence,
  assetRoot=DEFAULT_ASSET_ROOT,
): PWebIconResolution {
  const code=typeof template.code==='string'?template.code:null;
  if(!template.image) return {code,path:null,url:null,status:'NO_ICON',strategy:'NONE',evidence:'No image path is declared by this template.'};
  const assetPath=template.image;
  if(!/^image\/sinimage\/items\/[a-z0-9_./-]+\.png$/i.test(assetPath)||assetPath.includes('..')||assetPath.includes('\\'))
    return {code,path:assetPath,url:null,status:'INVALID_PATH',strategy:'NONE',evidence:'The declared path is outside the observed public item-icon path form; it is returned as data but not resolved into a URL.'};
  if(!allowedRoot.test(assetRoot)) throw new Error('PWeb item icons require the public PWeb asset root');
  const auditMatches=audit?.path===assetPath;
  const status=auditMatches?audit.status:'AUDIT_UNKNOWN';
  const evidence=status==='HTTP_404'
    ?'The exact declared path returned HTTP 404 in the full icon audit. No alternate path or alias is applied.'
    :status==='HTTP_PASS'
      ?'The exact declared path returned HTTP 200 and decoded in the full icon audit.'
      :audit&& !auditMatches
        ?'The supplied audit belongs to a different path and was ignored; no alias or fallback is applied.'
        :'The public inventory consumer assigns template.image directly; this exact path has no supplied audit result.';
  return {code,path:assetPath,url:`${assetRoot.replace(/\/$/,'')}/${assetPath}`,status,strategy:'TEMPLATE_IMAGE_DIRECT',evidence};
}
