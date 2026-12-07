import type {AnimationPlayerV2} from './animation-player';

export const FIGHTER_ATTACHMENT_BINDINGS = {
  'weapon-right': {bone: 'Bip weapon01', source: 'src/character.cpp:319,1533'},
  'left-hand': {bone: 'Bip01 L Hand', source: 'src/character.cpp:320,1539'},
  shield: {bone: 'Bip01 L Forearm', source: 'src/character.cpp:321,1537'},
  'bow-back': {bone: 'Bip in-cro', source: 'src/character.cpp:325,1539'},
  'crossbow-back': {bone: 'Bip in-bow', source: 'src/character.cpp:324,1539'},
} as const;

export type FighterAttachmentName = keyof typeof FIGHTER_ATTACHMENT_BINDINGS;
export type FighterAttachmentPose = {name: FighterAttachmentName; sourceBone: string; boneIndex: number; source: string; rows: number[][]; matrix4: number[]};

/** Resolves equipment mount points from the same sampled M1 palette used by body and head. */
export class FighterAttachmentsV2 {
  constructor(private readonly player: AnimationPlayerV2) {}

  attachment(name: FighterAttachmentName): FighterAttachmentPose {
    const binding = FIGHTER_ATTACHMENT_BINDINGS[name];
    const boneIndex = this.player.getBoneIndex(binding.bone);
    const flatRows = this.player.getBoneMatrix(boneIndex);
    const rows = [flatRows.slice(0, 4), flatRows.slice(4, 8), flatRows.slice(8, 12)];
    const [x, y, z] = rows;
    // Three.Matrix4.elements is column-major; these rows map source [x,y,z] to rendered [x,z,y].
    const matrix4 = [x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, x[3], y[3], z[3], 1];
    return {name, sourceBone: binding.bone, boneIndex, source: binding.source, rows, matrix4};
  }
}
