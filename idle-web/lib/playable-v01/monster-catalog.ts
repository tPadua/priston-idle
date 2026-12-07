/**
 * Generated from MOBS/REPORTS/PWEB_MONSTER_RUNTIME_BATCH_V1.json and the recorded PWeb blend=5 contract.
 * Rebuild with: node tools/asset-research/generate-playable-monster-catalog.mjs
 * Entries are slug/package relations; this local catalog is not a complete public Monster corpus.
 */

import publicAdditions from '../../game-data/pweb-monster-additions.json';

export type PlayableMonsterRuntimeStatus = 'RUNTIME_PASS' | 'STRUCTURAL_PASS_VISUAL_UNTESTED' | 'PARTIAL' | 'FAIL' | 'PWEB_UNKNOWN';
export type PlayableMonsterIdentity = {readonly slug: string; readonly package: string};
export type PlayableMonsterPackage = PlayableMonsterIdentity & {
  readonly bones: number;
  readonly vertices: number;
  readonly materials: number;
  readonly textures: number;
  readonly clips: number;
  readonly runtimeStatus: PlayableMonsterRuntimeStatus;
  readonly duplicateGroup: string | null;
};
export type MonsterCatalogRange = number | {readonly min?: number; readonly max?: number};
export type PlayableMonsterPackageFilter = {
  readonly bones?: MonsterCatalogRange;
  readonly clips?: MonsterCatalogRange;
  readonly materials?: MonsterCatalogRange;
  readonly duplicateGroup?: string | null;
};

export const PWEB_MONSTER_CORPUS_COMPLETE = false as const;

const MONSTER_PACKAGES = [
  {
    "slug": "arhdyra",
    "package": "arhdyra",
    "bones": 34,
    "vertices": 10500,
    "materials": 1,
    "textures": 1,
    "clips": 7,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "armbeetle",
    "package": "armbeetle",
    "bones": 60,
    "vertices": 2172,
    "materials": 1,
    "textures": 1,
    "clips": 6,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "bal_crystal",
    "package": "bal_crystal",
    "bones": 1,
    "vertices": 336,
    "materials": 2,
    "textures": 2,
    "clips": 3,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "beetle",
    "package": "beetle",
    "bones": 27,
    "vertices": 2820,
    "materials": 1,
    "textures": 1,
    "clips": 8,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "bguardian",
    "package": "bguardian",
    "bones": 59,
    "vertices": 12219,
    "materials": 5,
    "textures": 5,
    "clips": 8,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "blizzardgiant",
    "package": "blizzardgiant",
    "bones": 30,
    "vertices": 2430,
    "materials": 2,
    "textures": 2,
    "clips": 6,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "bloodyknight",
    "package": "bknight",
    "bones": 50,
    "vertices": 8538,
    "materials": 3,
    "textures": 3,
    "clips": 6,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "castledoor",
    "package": "castledoor",
    "bones": 5,
    "vertices": 2652,
    "materials": 2,
    "textures": 2,
    "clips": 2,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "cavemush",
    "package": "cmush",
    "bones": 47,
    "vertices": 1782,
    "materials": 1,
    "textures": 1,
    "clips": 5,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "chaingolem",
    "package": "chaingolem",
    "bones": 28,
    "vertices": 2229,
    "materials": 3,
    "textures": 3,
    "clips": 6,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "chaoscara",
    "package": "chaoscara",
    "bones": 55,
    "vertices": 7344,
    "materials": 5,
    "textures": 5,
    "clips": 7,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "chimera",
    "package": "kimera_a",
    "bones": 43,
    "vertices": 7878,
    "materials": 3,
    "textures": 3,
    "clips": 7,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "cokris",
    "package": "cokris",
    "bones": 43,
    "vertices": 609,
    "materials": 3,
    "textures": 2,
    "clips": 5,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "coldeye",
    "package": "coldeye",
    "bones": 15,
    "vertices": 3198,
    "materials": 1,
    "textures": 1,
    "clips": 7,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": "1"
  },
  {
    "slug": "coldeye",
    "package": "redeye",
    "bones": 15,
    "vertices": 3198,
    "materials": 1,
    "textures": 1,
    "clips": 7,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": "1"
  },
  {
    "slug": "cstone",
    "package": "cstone",
    "bones": 12,
    "vertices": 144,
    "materials": 1,
    "textures": 1,
    "clips": 1,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "cyclopswarrior",
    "package": "cyclopswarrior",
    "bones": 26,
    "vertices": 3081,
    "materials": 4,
    "textures": 4,
    "clips": 7,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "d_ar",
    "package": "dar",
    "bones": 46,
    "vertices": 8892,
    "materials": 9,
    "textures": 9,
    "clips": 8,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "d_atal",
    "package": "datal",
    "bones": 56,
    "vertices": 9777,
    "materials": 7,
    "textures": 7,
    "clips": 8,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "d_fi",
    "package": "dfi",
    "bones": 58,
    "vertices": 9312,
    "materials": 6,
    "textures": 6,
    "clips": 9,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "d_kn",
    "package": "dkn",
    "bones": 58,
    "vertices": 9699,
    "materials": 8,
    "textures": 8,
    "clips": 9,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "d_meca",
    "package": "dmeca",
    "bones": 58,
    "vertices": 12075,
    "materials": 8,
    "textures": 8,
    "clips": 8,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "d_pa",
    "package": "dpike",
    "bones": 52,
    "vertices": 10062,
    "materials": 8,
    "textures": 8,
    "clips": 9,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "d_pr",
    "package": "dpr",
    "bones": 65,
    "vertices": 7140,
    "materials": 7,
    "textures": 7,
    "clips": 9,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "darkguard",
    "package": "skullac",
    "bones": 57,
    "vertices": 7824,
    "materials": 5,
    "textures": 5,
    "clips": 4,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "darkmage",
    "package": "skullma",
    "bones": 71,
    "vertices": 5508,
    "materials": 3,
    "textures": 3,
    "clips": 5,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "darkphalanx",
    "package": "darkphalanx",
    "bones": 46,
    "vertices": 9810,
    "materials": 4,
    "textures": 4,
    "clips": 6,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "deadhopy",
    "package": "deadhopy",
    "bones": 5,
    "vertices": 2196,
    "materials": 1,
    "textures": 1,
    "clips": 5,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "deadkinghopy",
    "package": "deadkinghopy",
    "bones": 19,
    "vertices": 4392,
    "materials": 2,
    "textures": 2,
    "clips": 6,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "deadzone",
    "package": "deadzone",
    "bones": 56,
    "vertices": 3441,
    "materials": 3,
    "textures": 2,
    "clips": 7,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "death_knight",
    "package": "death_knight",
    "bones": 45,
    "vertices": 7404,
    "materials": 6,
    "textures": 6,
    "clips": 11,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "devilbird",
    "package": "devilbird",
    "bones": 45,
    "vertices": 4578,
    "materials": 2,
    "textures": 2,
    "clips": 7,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "doral",
    "package": "doral",
    "bones": 26,
    "vertices": 1563,
    "materials": 1,
    "textures": 1,
    "clips": 7,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "esnail",
    "package": "esnail",
    "bones": 51,
    "vertices": 1836,
    "materials": 1,
    "textures": 1,
    "clips": 7,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "evilmaple",
    "package": "evilmaple",
    "bones": 27,
    "vertices": 2595,
    "materials": 2,
    "textures": 2,
    "clips": 6,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "evilplant",
    "package": "evilplant",
    "bones": 27,
    "vertices": 2580,
    "materials": 2,
    "textures": 2,
    "clips": 6,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "evilspirit",
    "package": "evilspirit",
    "bones": 29,
    "vertices": 1518,
    "materials": 2,
    "textures": 2,
    "clips": 6,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "figon",
    "package": "figon",
    "bones": 29,
    "vertices": 1998,
    "materials": 2,
    "textures": 2,
    "clips": 6,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "firegolem",
    "package": "firegolem",
    "bones": 29,
    "vertices": 1518,
    "materials": 2,
    "textures": 2,
    "clips": 6,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "fireworm",
    "package": "fireworm",
    "bones": 27,
    "vertices": 4806,
    "materials": 2,
    "textures": 2,
    "clips": 4,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "frost",
    "package": "frost",
    "bones": 39,
    "vertices": 4026,
    "materials": 2,
    "textures": 2,
    "clips": 11,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "frozen",
    "package": "frozen",
    "bones": 39,
    "vertices": 3138,
    "materials": 2,
    "textures": 2,
    "clips": 7,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "ghost",
    "package": "ghost",
    "bones": 57,
    "vertices": 1434,
    "materials": 1,
    "textures": 1,
    "clips": 5,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "goblinchief",
    "package": "goblinchief",
    "bones": 41,
    "vertices": 3039,
    "materials": 4,
    "textures": 4,
    "clips": 7,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": "2"
  },
  {
    "slug": "goblinchief",
    "package": "noschief",
    "bones": 41,
    "vertices": 3039,
    "materials": 4,
    "textures": 4,
    "clips": 7,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": "2"
  },
  {
    "slug": "goblinshaman",
    "package": "goblinshaman",
    "bones": 35,
    "vertices": 10986,
    "materials": 1,
    "textures": 1,
    "clips": 7,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "gorgon",
    "package": "gorgon",
    "bones": 48,
    "vertices": 9786,
    "materials": 4,
    "textures": 4,
    "clips": 6,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "great_greven",
    "package": "great_greven",
    "bones": 40,
    "vertices": 2766,
    "materials": 2,
    "textures": 2,
    "clips": 6,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "grotesque",
    "package": "grotesque",
    "bones": 32,
    "vertices": 4092,
    "materials": 3,
    "textures": 3,
    "clips": 8,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "guardian",
    "package": "guardian",
    "bones": 63,
    "vertices": 5220,
    "materials": 6,
    "textures": 3,
    "clips": 8,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "hammer_decoy",
    "package": "hammer_decoy",
    "bones": 42,
    "vertices": 2046,
    "materials": 2,
    "textures": 2,
    "clips": 6,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "hammer_goblin",
    "package": "hammer_goblin",
    "bones": 25,
    "vertices": 3189,
    "materials": 4,
    "textures": 4,
    "clips": 6,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "hammer_plant",
    "package": "hammer_plant",
    "bones": 26,
    "vertices": 3405,
    "materials": 3,
    "textures": 3,
    "clips": 5,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "hellhound",
    "package": "bonehound",
    "bones": 31,
    "vertices": 5334,
    "materials": 2,
    "textures": 2,
    "clips": 6,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "hellhound",
    "package": "hellhound",
    "bones": 31,
    "vertices": 5334,
    "materials": 2,
    "textures": 2,
    "clips": 6,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "hest",
    "package": "hest",
    "bones": 44,
    "vertices": 10038,
    "materials": 2,
    "textures": 2,
    "clips": 8,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "hobogolem",
    "package": "hobogolem",
    "bones": 38,
    "vertices": 12654,
    "materials": 18,
    "textures": 18,
    "clips": 6,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "hopy",
    "package": "hopy",
    "bones": 5,
    "vertices": 414,
    "materials": 1,
    "textures": 1,
    "clips": 5,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "hopy",
    "package": "mopy",
    "bones": 5,
    "vertices": 414,
    "materials": 1,
    "textures": 1,
    "clips": 5,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "hyper",
    "package": "hyper",
    "bones": 33,
    "vertices": 3366,
    "materials": 2,
    "textures": 2,
    "clips": 7,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "ibomber",
    "package": "ibomber",
    "bones": 35,
    "vertices": 7524,
    "materials": 1,
    "textures": 1,
    "clips": 7,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "icegoblin",
    "package": "icegoblin",
    "bones": 41,
    "vertices": 5379,
    "materials": 3,
    "textures": 3,
    "clips": 7,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "icegolem",
    "package": "icegolem",
    "bones": 35,
    "vertices": 3078,
    "materials": 3,
    "textures": 3,
    "clips": 5,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "iceserpent",
    "package": "iceserpent",
    "bones": 101,
    "vertices": 8592,
    "materials": 1,
    "textures": 1,
    "clips": 7,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "iceworm",
    "package": "iceworm",
    "bones": 27,
    "vertices": 5724,
    "materials": 2,
    "textures": 2,
    "clips": 4,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "igolation",
    "package": "igolation",
    "bones": 37,
    "vertices": 24600,
    "materials": 11,
    "textures": 11,
    "clips": 7,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "incubussummer",
    "package": "incubussummer",
    "bones": 50,
    "vertices": 2052,
    "materials": 3,
    "textures": 3,
    "clips": 7,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "ironfist",
    "package": "ironfist",
    "bones": 47,
    "vertices": 8484,
    "materials": 2,
    "textures": 2,
    "clips": 8,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "itechnician",
    "package": "itechnician",
    "bones": 35,
    "vertices": 6126,
    "materials": 1,
    "textures": 1,
    "clips": 7,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "kakoa",
    "package": "kakoa",
    "bones": 63,
    "vertices": 8622,
    "materials": 3,
    "textures": 3,
    "clips": 7,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "kelvezu",
    "package": "kelvezu",
    "bones": 65,
    "vertices": 10740,
    "materials": 5,
    "textures": 5,
    "clips": 7,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "kingbat",
    "package": "kingbat",
    "bones": 42,
    "vertices": 3510,
    "materials": 1,
    "textures": 1,
    "clips": 6,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "lizardfolk",
    "package": "lizardfolk",
    "bones": 55,
    "vertices": 4302,
    "materials": 3,
    "textures": 3,
    "clips": 6,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "m_lord",
    "package": "m_load",
    "bones": 63,
    "vertices": 3660,
    "materials": 4,
    "textures": 4,
    "clips": 6,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "metalgolem",
    "package": "metalgolem",
    "bones": 48,
    "vertices": 3942,
    "materials": 2,
    "textures": 2,
    "clips": 6,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "mimic",
    "package": "mimic",
    "bones": 54,
    "vertices": 2733,
    "materials": 1,
    "textures": 1,
    "clips": 6,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "minebat",
    "package": "minebat",
    "bones": 48,
    "vertices": 3744,
    "materials": 1,
    "textures": 1,
    "clips": 7,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "minegolem",
    "package": "minegolem",
    "bones": 29,
    "vertices": 3000,
    "materials": 1,
    "textures": 1,
    "clips": 7,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "mirekeeper",
    "package": "mirekeeper",
    "bones": 46,
    "vertices": 2565,
    "materials": 2,
    "textures": 2,
    "clips": 6,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "monavellriskbow",
    "package": "monavelriskbow",
    "bones": 55,
    "vertices": 4053,
    "materials": 4,
    "textures": 4,
    "clips": 7,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "monavellriskstf",
    "package": "monavelriskstf",
    "bones": 55,
    "vertices": 4113,
    "materials": 4,
    "textures": 4,
    "clips": 7,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "monavelrisk",
    "package": "monavelrisk-mass",
    "bones": 50,
    "vertices": 2988,
    "materials": 4,
    "textures": 4,
    "clips": 7,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "monavelrisk",
    "package": "monavelrisk-spear",
    "bones": 50,
    "vertices": 2790,
    "materials": 3,
    "textures": 3,
    "clips": 6,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "monavelrisk",
    "package": "monavelrisk-sword",
    "bones": 50,
    "vertices": 2778,
    "materials": 3,
    "textures": 3,
    "clips": 7,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "monbabyhulk",
    "package": "monbabyhulk",
    "bones": 36,
    "vertices": 2118,
    "materials": 1,
    "textures": 1,
    "clips": 5,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "monbagon",
    "package": "monbagon-a",
    "bones": 25,
    "vertices": 2040,
    "materials": 3,
    "textures": 3,
    "clips": 4,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "monbagon",
    "package": "monbagon-b",
    "bones": 25,
    "vertices": 1932,
    "materials": 3,
    "textures": 3,
    "clips": 4,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "monbagon",
    "package": "monbagon-boss",
    "bones": 25,
    "vertices": 1932,
    "materials": 3,
    "textures": 3,
    "clips": 4,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "monbeechief",
    "package": "monbeechief",
    "bones": 13,
    "vertices": 2112,
    "materials": 3,
    "textures": 2,
    "clips": 6,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "monbeedog",
    "package": "monbeedog",
    "bones": 39,
    "vertices": 3048,
    "materials": 3,
    "textures": 3,
    "clips": 5,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "monberserker",
    "package": "monberserker",
    "bones": 50,
    "vertices": 4647,
    "materials": 4,
    "textures": 4,
    "clips": 8,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "monburntree",
    "package": "monburntree",
    "bones": 33,
    "vertices": 1020,
    "materials": 1,
    "textures": 1,
    "clips": 5,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "moncavemummy",
    "package": "moncavemummy",
    "bones": 18,
    "vertices": 2334,
    "materials": 5,
    "textures": 4,
    "clips": 7,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "mondawlin",
    "package": "mondawlin",
    "bones": 29,
    "vertices": 2862,
    "materials": 3,
    "textures": 3,
    "clips": 6,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "mondirebee",
    "package": "mondirebee",
    "bones": 13,
    "vertices": 1992,
    "materials": 3,
    "textures": 2,
    "clips": 5,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "mondmachine",
    "package": "mondmachine",
    "bones": 20,
    "vertices": 2457,
    "materials": 2,
    "textures": 2,
    "clips": 6,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "monegan",
    "package": "monegan",
    "bones": 57,
    "vertices": 1893,
    "materials": 2,
    "textures": 1,
    "clips": 6,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "moneye",
    "package": "eye",
    "bones": 10,
    "vertices": 240,
    "materials": 2,
    "textures": 2,
    "clips": 5,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "monfury",
    "package": "monfury",
    "bones": 73,
    "vertices": 7233,
    "materials": 6,
    "textures": 6,
    "clips": 6,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "monhauntplant",
    "package": "monhauntmaple",
    "bones": 26,
    "vertices": 2505,
    "materials": 2,
    "textures": 2,
    "clips": 5,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "monhauntplant",
    "package": "monhauntplant",
    "bones": 26,
    "vertices": 2505,
    "materials": 2,
    "textures": 2,
    "clips": 5,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "monheavygoblin",
    "package": "monheavygoblin",
    "bones": 42,
    "vertices": 3252,
    "materials": 3,
    "textures": 3,
    "clips": 7,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "monhobsanta",
    "package": "monhobsanta",
    "bones": 30,
    "vertices": 1500,
    "materials": 3,
    "textures": 3,
    "clips": 6,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "monigad",
    "package": "monigad",
    "bones": 43,
    "vertices": 2523,
    "materials": 2,
    "textures": 2,
    "clips": 7,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "monkingspider",
    "package": "ks",
    "bones": 64,
    "vertices": 8922,
    "materials": 3,
    "textures": 3,
    "clips": 7,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "monmetron",
    "package": "monmetron",
    "bones": 34,
    "vertices": 2418,
    "materials": 2,
    "textures": 2,
    "clips": 6,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "monmightygoblin",
    "package": "monmightygoblin",
    "bones": 42,
    "vertices": 2745,
    "materials": 4,
    "textures": 3,
    "clips": 7,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "monmokova",
    "package": "mokova",
    "bones": 77,
    "vertices": 9162,
    "materials": 4,
    "textures": 4,
    "clips": 7,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "monmudy",
    "package": "monmudy",
    "bones": 57,
    "vertices": 1200,
    "materials": 2,
    "textures": 2,
    "clips": 5,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "monmudy",
    "package": "monmudyjel",
    "bones": 57,
    "vertices": 1200,
    "materials": 2,
    "textures": 2,
    "clips": 5,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "monmummy",
    "package": "monmummy",
    "bones": 50,
    "vertices": 2433,
    "materials": 2,
    "textures": 2,
    "clips": 5,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "monmushroom",
    "package": "monmushroom",
    "bones": 6,
    "vertices": 450,
    "materials": 1,
    "textures": 1,
    "clips": 4,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "monnazz",
    "package": "monnazz",
    "bones": 41,
    "vertices": 2406,
    "materials": 2,
    "textures": 2,
    "clips": 6,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "monnazz-1",
    "package": "monnazz-1",
    "bones": 41,
    "vertices": 2406,
    "materials": 2,
    "textures": 2,
    "clips": 6,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "monomicron",
    "package": "monomicron",
    "bones": 38,
    "vertices": 2736,
    "materials": 3,
    "textures": 3,
    "clips": 7,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "monomicron-1",
    "package": "monomicron-1",
    "bones": 38,
    "vertices": 2736,
    "materials": 3,
    "textures": 3,
    "clips": 7,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "monplant",
    "package": "mudygolem",
    "bones": 25,
    "vertices": 1509,
    "materials": 2,
    "textures": 2,
    "clips": 5,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "monrafra",
    "package": "monrafra",
    "bones": 29,
    "vertices": 1014,
    "materials": 2,
    "textures": 1,
    "clips": 5,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "monratoo-1",
    "package": "monratoo-1",
    "bones": 28,
    "vertices": 2808,
    "materials": 3,
    "textures": 3,
    "clips": 8,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "monrebi",
    "package": "monrebi",
    "bones": 14,
    "vertices": 594,
    "materials": 1,
    "textures": 1,
    "clips": 5,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": "3"
  },
  {
    "slug": "monrebi",
    "package": "monrebi-1",
    "bones": 14,
    "vertices": 594,
    "materials": 1,
    "textures": 1,
    "clips": 5,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": "3"
  },
  {
    "slug": "monrebion",
    "package": "monrebion",
    "bones": 25,
    "vertices": 1290,
    "materials": 1,
    "textures": 1,
    "clips": 6,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "monsarcher",
    "package": "monsarcher",
    "bones": 26,
    "vertices": 2295,
    "materials": 4,
    "textures": 2,
    "clips": 4,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "monsen",
    "package": "monsen",
    "bones": 21,
    "vertices": 1056,
    "materials": 2,
    "textures": 1,
    "clips": 6,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "monseto",
    "package": "seto",
    "bones": 30,
    "vertices": 7854,
    "materials": 2,
    "textures": 2,
    "clips": 7,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "monsguard",
    "package": "mondoomguard",
    "bones": 37,
    "vertices": 2799,
    "materials": 7,
    "textures": 4,
    "clips": 5,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "monsguard",
    "package": "monhauntguard",
    "bones": 28,
    "vertices": 2448,
    "materials": 5,
    "textures": 3,
    "clips": 5,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "monshadow",
    "package": "monshadow",
    "bones": 44,
    "vertices": 2517,
    "materials": 1,
    "textures": 1,
    "clips": 5,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "monshadow-1",
    "package": "monshadow-1",
    "bones": 54,
    "vertices": 2658,
    "materials": 2,
    "textures": 1,
    "clips": 6,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "monskeleton",
    "package": "monskeleton-a",
    "bones": 34,
    "vertices": 1956,
    "materials": 3,
    "textures": 2,
    "clips": 4,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "monskeleton",
    "package": "monskeleton-b",
    "bones": 34,
    "vertices": 1956,
    "materials": 3,
    "textures": 2,
    "clips": 4,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "monsknight",
    "package": "monsknight",
    "bones": 27,
    "vertices": 3081,
    "materials": 3,
    "textures": 2,
    "clips": 4,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": "4"
  },
  {
    "slug": "monsknight",
    "package": "monsknight-b",
    "bones": 27,
    "vertices": 3081,
    "materials": 3,
    "textures": 2,
    "clips": 4,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": "4"
  },
  {
    "slug": "monsliver",
    "package": "monsliver",
    "bones": 39,
    "vertices": 2298,
    "materials": 2,
    "textures": 2,
    "clips": 5,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "monsrazorarcher",
    "package": "monsrazorarcher",
    "bones": 26,
    "vertices": 2472,
    "materials": 4,
    "textures": 2,
    "clips": 4,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "monstonegolem",
    "package": "monstonegolem",
    "bones": 35,
    "vertices": 3078,
    "materials": 3,
    "textures": 3,
    "clips": 5,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "monstygianlord",
    "package": "monstygianlord",
    "bones": 33,
    "vertices": 2259,
    "materials": 3,
    "textures": 3,
    "clips": 7,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "monstygianlord-1",
    "package": "monstygianlord-1",
    "bones": 33,
    "vertices": 2259,
    "materials": 3,
    "textures": 3,
    "clips": 7,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "monswarrior",
    "package": "monswarrior",
    "bones": 28,
    "vertices": 2751,
    "materials": 5,
    "textures": 3,
    "clips": 4,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "montempleguard",
    "package": "templeguard",
    "bones": 35,
    "vertices": 9042,
    "materials": 3,
    "textures": 3,
    "clips": 7,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "monthorncrowler",
    "package": "monthorncrowler",
    "bones": 18,
    "vertices": 2172,
    "materials": 2,
    "textures": 1,
    "clips": 6,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "monwitch",
    "package": "monwitch",
    "bones": 50,
    "vertices": 2052,
    "materials": 3,
    "textures": 3,
    "clips": 7,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": "5"
  },
  {
    "slug": "monwitch",
    "package": "monwitch1",
    "bones": 50,
    "vertices": 2052,
    "materials": 3,
    "textures": 3,
    "clips": 7,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": "5"
  },
  {
    "slug": "monwitch",
    "package": "monwitch2",
    "bones": 50,
    "vertices": 2052,
    "materials": 3,
    "textures": 3,
    "clips": 7,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": "5"
  },
  {
    "slug": "morgon",
    "package": "morgon",
    "bones": 43,
    "vertices": 4572,
    "materials": 4,
    "textures": 4,
    "clips": 9,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "morgon",
    "package": "morgonia",
    "bones": 43,
    "vertices": 4572,
    "materials": 4,
    "textures": 4,
    "clips": 9,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "mountain",
    "package": "b_mountain",
    "bones": 36,
    "vertices": 4422,
    "materials": 3,
    "textures": 3,
    "clips": 8,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "mountain",
    "package": "mountain",
    "bones": 36,
    "vertices": 4422,
    "materials": 3,
    "textures": 3,
    "clips": 8,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "mouse",
    "package": "mouse",
    "bones": 16,
    "vertices": 588,
    "materials": 1,
    "textures": 1,
    "clips": 5,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "mystic",
    "package": "mystic",
    "bones": 3,
    "vertices": 1224,
    "materials": 2,
    "textures": 2,
    "clips": 5,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "nazsenior",
    "package": "nazsenior",
    "bones": 41,
    "vertices": 2406,
    "materials": 2,
    "textures": 2,
    "clips": 6,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "niken",
    "package": "niken",
    "bones": 59,
    "vertices": 6333,
    "materials": 1,
    "textures": 1,
    "clips": 6,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "omu",
    "package": "omu",
    "bones": 13,
    "vertices": 1728,
    "materials": 2,
    "textures": 2,
    "clips": 5,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "pumpkinghost",
    "package": "pumpkinghost",
    "bones": 38,
    "vertices": 8589,
    "materials": 1,
    "textures": 1,
    "clips": 7,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "rampage",
    "package": "rampage",
    "bones": 60,
    "vertices": 5466,
    "materials": 2,
    "textures": 2,
    "clips": 7,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "ruca",
    "package": "ruca",
    "bones": 35,
    "vertices": 3252,
    "materials": 1,
    "textures": 1,
    "clips": 8,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "runicguardian",
    "package": "gurdian",
    "bones": 31,
    "vertices": 6621,
    "materials": 4,
    "textures": 4,
    "clips": 8,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "sadness",
    "package": "sadness",
    "bones": 32,
    "vertices": 4272,
    "materials": 2,
    "textures": 2,
    "clips": 7,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "sealcrasher",
    "package": "sealcrasher",
    "bones": 13,
    "vertices": 792,
    "materials": 1,
    "textures": 1,
    "clips": 5,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "snowman",
    "package": "snowman",
    "bones": 41,
    "vertices": 1419,
    "materials": 1,
    "textures": 1,
    "clips": 7,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "soldier_a",
    "package": "soldier_a",
    "bones": 27,
    "vertices": 2838,
    "materials": 4,
    "textures": 4,
    "clips": 6,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "soldier_b",
    "package": "soldier_b",
    "bones": 30,
    "vertices": 2973,
    "materials": 3,
    "textures": 3,
    "clips": 6,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "soldier_c",
    "package": "soldier_c",
    "bones": 30,
    "vertices": 3921,
    "materials": 5,
    "textures": 5,
    "clips": 6,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "spider",
    "package": "spider",
    "bones": 67,
    "vertices": 4974,
    "materials": 4,
    "textures": 4,
    "clips": 7,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "sprin",
    "package": "sprin",
    "bones": 49,
    "vertices": 6312,
    "materials": 1,
    "textures": 1,
    "clips": 8,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "ssnail",
    "package": "ssnail",
    "bones": 78,
    "vertices": 2580,
    "materials": 2,
    "textures": 1,
    "clips": 6,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "stingray",
    "package": "stingray",
    "bones": 56,
    "vertices": 1668,
    "materials": 1,
    "textures": 1,
    "clips": 6,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "strider",
    "package": "strider",
    "bones": 53,
    "vertices": 3606,
    "materials": 4,
    "textures": 4,
    "clips": 6,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "t_crystal_b",
    "package": "t_crystal_b",
    "bones": 1,
    "vertices": 276,
    "materials": 1,
    "textures": 1,
    "clips": 3,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": "6"
  },
  {
    "slug": "t_crystal_g",
    "package": "t_crystal_g",
    "bones": 1,
    "vertices": 276,
    "materials": 1,
    "textures": 1,
    "clips": 3,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "t_crystal_n",
    "package": "t_crystal_n",
    "bones": 1,
    "vertices": 276,
    "materials": 1,
    "textures": 1,
    "clips": 3,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": "6"
  },
  {
    "slug": "t_crystal_r",
    "package": "t_crystal_r",
    "bones": 1,
    "vertices": 276,
    "materials": 1,
    "textures": 1,
    "clips": 3,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": "6"
  },
  {
    "slug": "tarantulika",
    "package": "tarantulika",
    "bones": 40,
    "vertices": 3558,
    "materials": 1,
    "textures": 1,
    "clips": 7,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "telite",
    "package": "telite",
    "bones": 39,
    "vertices": 7959,
    "materials": 2,
    "textures": 2,
    "clips": 7,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "towergolem",
    "package": "towergolem",
    "bones": 17,
    "vertices": 2448,
    "materials": 2,
    "textures": 2,
    "clips": 5,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "tulla",
    "package": "tulla",
    "bones": 63,
    "vertices": 11679,
    "materials": 3,
    "textures": 3,
    "clips": 8,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "turtlecannon",
    "package": "turtlecannon",
    "bones": 33,
    "vertices": 2724,
    "materials": 2,
    "textures": 2,
    "clips": 7,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": "7"
  },
  {
    "slug": "turtlecannon",
    "package": "turtledragon",
    "bones": 33,
    "vertices": 2724,
    "materials": 2,
    "textures": 2,
    "clips": 7,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": "7"
  },
  {
    "slug": "undeadmanager",
    "package": "undeadmanager",
    "bones": 32,
    "vertices": 2910,
    "materials": 1,
    "textures": 1,
    "clips": 7,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "undeadmaple",
    "package": "undeadmaple",
    "bones": 37,
    "vertices": 9024,
    "materials": 1,
    "textures": 1,
    "clips": 8,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "undeadminer",
    "package": "undeadminer",
    "bones": 32,
    "vertices": 3024,
    "materials": 2,
    "textures": 1,
    "clips": 7,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "v_bee",
    "package": "v_bee",
    "bones": 42,
    "vertices": 1554,
    "materials": 3,
    "textures": 2,
    "clips": 8,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "vampiric",
    "package": "vemp",
    "bones": 32,
    "vertices": 2103,
    "materials": 3,
    "textures": 3,
    "clips": 5,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "vampiricbat",
    "package": "vampiricbat",
    "bones": 45,
    "vertices": 1794,
    "materials": 2,
    "textures": 2,
    "clips": 5,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "wolverin",
    "package": "wolverin_a",
    "bones": 29,
    "vertices": 3102,
    "materials": 1,
    "textures": 1,
    "clips": 8,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  },
  {
    "slug": "xetan",
    "package": "xetan",
    "bones": 58,
    "vertices": 11154,
    "materials": 2,
    "textures": 2,
    "clips": 7,
    "runtimeStatus": "RUNTIME_PASS",
    "duplicateGroup": null
  }
] as const satisfies readonly PlayableMonsterPackage[];
const publicPackages = (publicAdditions.entries as readonly PlayableMonsterPackage[]).filter(item => !MONSTER_PACKAGES.some(row => row.slug === item.slug && row.package === item.package));
const ALL_MONSTER_PACKAGES: readonly PlayableMonsterPackage[] = [...MONSTER_PACKAGES, ...publicPackages];
const packageByIdentity = new Map<string, PlayableMonsterPackage>(ALL_MONSTER_PACKAGES.map(item => [item.slug + '\0' + item.package, item] as const));
for (const alias of publicAdditions.aliases) {
  const target = packageByIdentity.get(alias.targetSlug + '\0' + alias.targetPackage);
  if (!target) throw new Error('Public Monster alias target unavailable: ' + alias.targetPackage);
  packageByIdentity.set(alias.slug + '\0' + alias.package, target);
}

function matchesRange(value: number, filter: MonsterCatalogRange): boolean {
  if (typeof filter === 'number') return value === filter;
  return (filter.min === undefined || value >= filter.min) && (filter.max === undefined || value <= filter.max);
}

export function getPlayableMonsterPackages(filter: PlayableMonsterPackageFilter = {}): readonly PlayableMonsterPackage[] {
  return ALL_MONSTER_PACKAGES.filter(item =>
    (filter.bones === undefined || matchesRange(item.bones, filter.bones)) &&
    (filter.clips === undefined || matchesRange(item.clips, filter.clips)) &&
    (filter.materials === undefined || matchesRange(item.materials, filter.materials)) &&
    (filter.duplicateGroup === undefined || item.duplicateGroup === filter.duplicateGroup),
  );
}

export function filterPlayableMonsterPackages(filter: PlayableMonsterPackageFilter): readonly PlayableMonsterPackage[] {
  return getPlayableMonsterPackages(filter);
}

export function getPlayableMonsterPackage(slug: string, packageName: string): PlayableMonsterPackage | undefined {
  return packageByIdentity.get(slug + '\0' + packageName);
}

function requireCatalogIdentity(identity: PlayableMonsterIdentity): PlayableMonsterPackage {
  const entry = getPlayableMonsterPackage(identity.slug, identity.package);
  if (!entry) throw new Error('Golden Monster package is absent from the generated catalog: ' + identity.slug + '/' + identity.package);
  return entry;
}

export const V01_GOLDEN_MONSTERS = Object.freeze([
  {
    "slug": "bguardian",
    "package": "bguardian"
  },
  {
    "slug": "goblinchief",
    "package": "goblinchief"
  },
  {
    "slug": "iceserpent",
    "package": "iceserpent"
  }
].map(requireCatalogIdentity));
