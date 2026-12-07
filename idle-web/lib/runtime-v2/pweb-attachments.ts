import {decodePWebPose, pwebAffineMultiply, selectPWebSample, type PWebClip} from './pweb-player';
import type {PWebModelMetadata} from './pweb-model-geometry';

export type PWebMount = {bone: number; bind?: number[]};
export type PWebAttachmentResult = {itemCode: string; state: string; mountName: string; bone: number; gripRows: number[]; rows: number[]; matrix4: number[]; status: 'PWEB_MATCH' | 'PWEB_UNKNOWN'};

const PWEB_DEFAULT_ITEM_GRIP = [1, 0, 0, 0, 0, 0, -1, 0, 0, 1, 0, 0];
const PWEB_STANDARD_ITEM_ROOT = [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, -1, 0];

/** Decode/interpolate every bone's transform at a PWeb source tick. */
export function decodePWebRigidItemPoseAtTick(metadata: Pick<PWebModelMetadata, 'vertexCount' | 'vertexStride' | 'bones' | 'rotScale' | 'tScale' | 'clips'>, bytes: ArrayBuffer, sourceTick: number): Float32Array {
  const clip = metadata.clips?.timeline;
  if (!Number.isInteger(metadata.bones) || metadata.bones < 1 || !clip || metadata.rotScale === undefined || metadata.tScale === undefined || metadata.rotScale <= 0 || metadata.tScale <= 0) throw new Error('PWeb item requires a valid timeline and public quantization scales');
  const offset = clip.offset;
  const sampleBytes = metadata.bones * 24, timelineBytes = sampleBytes * clip.samples;
  if (!Number.isInteger(offset) || offset < metadata.vertexCount * metadata.vertexStride || !Number.isSafeInteger(timelineBytes) || offset + timelineBytes > bytes.byteLength) throw new Error('PWeb item timeline is outside the model binary');
  const timeline = clip as PWebClip, selection = selectPWebSample('timeline', timeline, sourceTick);
  return decodePWebPose(bytes, 0, timeline, selection, {bones: metadata.bones, rotScale: metadata.rotScale!, tScale: metadata.tScale!});
}

/** Decode the first public item pose. */
export function decodePWebRigidItemPose(metadata: Pick<PWebModelMetadata, 'vertexCount' | 'vertexStride' | 'bones' | 'rotScale' | 'tScale' | 'clips'>, bytes: ArrayBuffer): Float32Array {
  return decodePWebRigidItemPoseAtTick(metadata, bytes, metadata.clips?.timeline?.startTick ?? 0);
}

/** Row-major affine inverse used for PWeb's inverse item-root grip. */
export function pwebAffineInvert(rows: readonly number[]): number[] {
  if (rows.length !== 12) throw new RangeError('PWeb affine matrices must contain 12 row-major coefficients');
  const [a, b, c, tx, d, e, f, ty, g, h, i, tz] = rows;
  const A = e * i - f * h, B = c * h - b * i, C = b * f - c * e;
  const D = f * g - d * i, E = a * i - c * g, F = c * d - a * f;
  const G = d * h - e * g, H = b * g - a * h, I = a * e - b * d;
  const determinant = a * A + b * D + c * G;
  if (!Number.isFinite(determinant) || Math.abs(determinant) < 1e-12) throw new Error('PWeb item root transform is singular');
  const inverseDeterminant = 1 / determinant;
  const rotation = [A, B, C, D, E, F, G, H, I].map(value => value * inverseDeterminant);
  const inverseTranslation = [
    -(rotation[0] * tx + rotation[1] * ty + rotation[2] * tz),
    -(rotation[3] * tx + rotation[4] * ty + rotation[5] * tz),
    -(rotation[6] * tx + rotation[7] * ty + rotation[8] * tz),
  ];
  return [rotation[0], rotation[1], rotation[2], inverseTranslation[0], rotation[3], rotation[4], rotation[5], inverseTranslation[1], rotation[6], rotation[7], rotation[8], inverseTranslation[2]];
}

function itemGrip(itemRootPose: Float32Array): number[] {
  if (itemRootPose.length !== 12) throw new RangeError('PWeb equipment root pose must contain one 3×4 affine matrix');
  if (itemRootPose.every((value, index) => value === PWEB_STANDARD_ITEM_ROOT[index])) return [...PWEB_DEFAULT_ITEM_GRIP];
  return pwebAffineInvert(Array.from(itemRootPose));
}

/** Public B5t mount resolver, using each skeleton's declared attachment indices. */
export function resolvePWebRigAttachment(itemCode:string,state:string,pose:Float32Array,attachments:Record<string,PWebMount>,itemRootPose:Float32Array):PWebAttachmentResult{
  const code=itemCode.toUpperCase(),bowExceptions=new Set([2,3,4,8,9,10,13,17,20]);
  const mountName=code.startsWith('DS')?'bip01 l forearm':/^WS1/.test(code)&&!bowExceptions.has(Number(code.slice(3)))?'bip01 l hand':/^W[A-Z]\d{3}$/.test(code)?'bip weapon01':null;
  if(!mountName)throw new Error(`Unsupported PWeb equipment mount: ${code}`);
  const mount=attachments[mountName];
  if(!mount||!Number.isInteger(mount.bone)||mount.bone<0||pose.length%12||mount.bone>=pose.length/12)throw new Error(`Missing rig attachment ${mountName}`);
  const gripRows=itemGrip(itemRootPose),rows=pwebAffineMultiply(Array.from(pose.subarray(mount.bone*12,mount.bone*12+12)),gripRows);
  if(!rows.every(Number.isFinite))throw new Error('Non-finite attachment pose');
  const [a,b,c]=[rows.slice(0,4),rows.slice(4,8),rows.slice(8,12)];
  return {itemCode:code,state,mountName,bone:mount.bone,gripRows,rows,matrix4:[a[0],b[0],c[0],0,a[1],b[1],c[1],0,a[2],b[2],c[2],0,a[3],b[3],c[3],1],status:'PWEB_MATCH'};
}

/**
 * PWeb selects a character attachment by item code, then uses actorBone ×
 * inverse(itemRootBone). The skeleton attach.bind field identifies attachment
 * helpers for other systems; the public wear() path does not use it as grip.
 */
export function resolvePWebAttachment(itemCode: string, state: string, pose: Float32Array, attachments: Record<string, PWebMount>, itemRootPose: Float32Array): PWebAttachmentResult {
  const code = itemCode.toUpperCase();
  let mountName: string;
  if (/^WA\d{3}$/.test(code)) mountName = 'bip weapon01';
  else if (code.startsWith('DS')) mountName = 'bip01 l forearm';
  else throw new Error(`PWeb mount selection is unknown for ${itemCode}`);
  const mount = attachments[mountName];
  if (!mount || pose.length !== 66 * 12) throw new Error(`PWeb ${itemCode} attachment contract is incomplete`);
  const bone = /^WA\d{3}$/.test(code) ? 32 : 12;
  if (mount.bone !== bone) throw new Error(`PWeb ${itemCode} attachment index disagrees with the public rig`);
  const boneRows = Array.from(pose.subarray(bone * 12, bone * 12 + 12));
  const gripRows = itemGrip(itemRootPose);
  const rows = pwebAffineMultiply(boneRows, gripRows);
  const [r0, r1, r2] = [rows.slice(0, 4), rows.slice(4, 8), rows.slice(8, 12)];
  const matrix4 = [r0[0], r1[0], r2[0], 0, r0[1], r1[1], r2[1], 0, r0[2], r1[2], r2[2], 0, r0[3], r1[3], r2[3], 1];
  return {itemCode: code, state, mountName, bone, gripRows, rows, matrix4, status: 'PWEB_MATCH'};
}

export function pwebDefaultItemGripForTests(): number[] {return [...PWEB_DEFAULT_ITEM_GRIP];}
