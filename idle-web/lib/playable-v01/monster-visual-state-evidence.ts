/** Generated from PWEB_MONSTER_VISUAL_STATE_COVERAGE_V1.json. Do not edit by hand. */
import type {PlayableMonsterIdentity} from './monster-catalog';
export type MonsterVisualStateEvidenceState = 'stand' | 'walk' | 'attack' | 'damage' | 'dead' | 'skill';
export type MonsterVisualStateEvidenceClassification = 'DIRECT_PACKAGE' | 'GENERIC_CONTRACT_COMPATIBLE' | 'INFERRED_METADATA' | 'UNKNOWN';
export type MonsterVisualStateEvidenceClip = {readonly clip: string; readonly loop: boolean; readonly samples: number; readonly step: number; readonly durationSeconds: number; readonly eventFrames: readonly number[]};
export type MonsterVisualStateEvidenceRecord = {readonly identity: PlayableMonsterIdentity; readonly state: MonsterVisualStateEvidenceState; readonly classification: MonsterVisualStateEvidenceClassification; readonly technicalClipPresent: boolean; readonly technicalLoop: boolean | null; readonly clips: readonly MonsterVisualStateEvidenceClip[]; readonly evidenceSource: 'PWEB_MONSTER_DUEL_RUNTIME' | 'PWEB_GENERIC_MONSTER_ACTION_CONSUMER' | 'PWEB_MODEL_JSON_METADATA' | 'PWEB_ORIGINAL_FRAME_PARITY' | 'NONE'};
const EVIDENCE_ROWS: readonly (Omit<MonsterVisualStateEvidenceRecord, 'identity'> & {readonly slug: string; readonly package: string})[] = [
  {
    "slug": "arhdyra",
    "package": "arhdyra",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 61,
        "step": 1,
        "durationSeconds": 1.7142857142857142,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "arhdyra",
    "package": "arhdyra",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "arhdyra",
    "package": "arhdyra",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 49,
        "step": 1,
        "durationSeconds": 1.3714285714285714,
        "eventFrames": [
          22
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "arhdyra",
    "package": "arhdyra",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 11,
        "step": 1,
        "durationSeconds": 0.2857142857142857,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "arhdyra",
    "package": "arhdyra",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "arhdyra",
    "package": "arhdyra",
    "state": "skill",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "skill",
        "loop": false,
        "samples": 52,
        "step": 1,
        "durationSeconds": 1.457142857142857,
        "eventFrames": [
          30
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "armbeetle",
    "package": "armbeetle",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 37,
        "step": 1,
        "durationSeconds": 1.0285714285714285,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "armbeetle",
    "package": "armbeetle",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "armbeetle",
    "package": "armbeetle",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 25,
        "step": 1,
        "durationSeconds": 0.6857142857142857,
        "eventFrames": [
          11
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "armbeetle",
    "package": "armbeetle",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 19,
        "step": 1,
        "durationSeconds": 0.5142857142857142,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "armbeetle",
    "package": "armbeetle",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "armbeetle",
    "package": "armbeetle",
    "state": "skill",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "bal_crystal",
    "package": "bal_crystal",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 2,
        "step": 1,
        "durationSeconds": 0.02857142857142857,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "bal_crystal",
    "package": "bal_crystal",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "bal_crystal",
    "package": "bal_crystal",
    "state": "attack",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "bal_crystal",
    "package": "bal_crystal",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 2,
        "step": 1,
        "durationSeconds": 0.02857142857142857,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "bal_crystal",
    "package": "bal_crystal",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "bal_crystal",
    "package": "bal_crystal",
    "state": "skill",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "beetle",
    "package": "beetle",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 51,
        "step": 1,
        "durationSeconds": 1.4285714285714286,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "beetle",
    "package": "beetle",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "beetle",
    "package": "beetle",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 51,
        "step": 1,
        "durationSeconds": 1.4285714285714286,
        "eventFrames": [
          24
        ]
      },
      {
        "clip": "attack2",
        "loop": false,
        "samples": 36,
        "step": 1,
        "durationSeconds": 1,
        "eventFrames": [
          26843241
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "beetle",
    "package": "beetle",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 36,
        "step": 1,
        "durationSeconds": 1,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "beetle",
    "package": "beetle",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "beetle",
    "package": "beetle",
    "state": "skill",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "skill",
        "loop": false,
        "samples": 61,
        "step": 1,
        "durationSeconds": 1.7142857142857142,
        "eventFrames": [
          16
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "bguardian",
    "package": "bguardian",
    "state": "stand",
    "classification": "DIRECT_PACKAGE",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MONSTER_DUEL_RUNTIME"
  },
  {
    "slug": "bguardian",
    "package": "bguardian",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "bguardian",
    "package": "bguardian",
    "state": "attack",
    "classification": "DIRECT_PACKAGE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 56,
        "step": 1,
        "durationSeconds": 1.5714285714285714,
        "eventFrames": [
          18,
          33
        ]
      },
      {
        "clip": "attack2",
        "loop": false,
        "samples": 51,
        "step": 1,
        "durationSeconds": 1.4285714285714286,
        "eventFrames": [
          18,
          33
        ]
      }
    ],
    "evidenceSource": "PWEB_MONSTER_DUEL_RUNTIME"
  },
  {
    "slug": "bguardian",
    "package": "bguardian",
    "state": "damage",
    "classification": "DIRECT_PACKAGE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 31,
        "step": 1,
        "durationSeconds": 0.8571428571428571,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MONSTER_DUEL_RUNTIME"
  },
  {
    "slug": "bguardian",
    "package": "bguardian",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "bguardian",
    "package": "bguardian",
    "state": "skill",
    "classification": "DIRECT_PACKAGE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "skill",
        "loop": false,
        "samples": 166,
        "step": 1,
        "durationSeconds": 4.714285714285714,
        "eventFrames": [
          10
        ]
      }
    ],
    "evidenceSource": "PWEB_MONSTER_DUEL_RUNTIME"
  },
  {
    "slug": "blizzardgiant",
    "package": "blizzardgiant",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 52,
        "step": 1,
        "durationSeconds": 1.457142857142857,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "blizzardgiant",
    "package": "blizzardgiant",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "blizzardgiant",
    "package": "blizzardgiant",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 51,
        "step": 1,
        "durationSeconds": 1.4285714285714286,
        "eventFrames": [
          28
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "blizzardgiant",
    "package": "blizzardgiant",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 21,
        "step": 1,
        "durationSeconds": 0.5714285714285714,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "blizzardgiant",
    "package": "blizzardgiant",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "blizzardgiant",
    "package": "blizzardgiant",
    "state": "skill",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "skill",
        "loop": false,
        "samples": 80,
        "step": 1,
        "durationSeconds": 2.257142857142857,
        "eventFrames": [
          54
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "bloodyknight",
    "package": "bknight",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 61,
        "step": 1,
        "durationSeconds": 1.7142857142857142,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "bloodyknight",
    "package": "bknight",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "bloodyknight",
    "package": "bknight",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 66,
        "step": 1,
        "durationSeconds": 1.8571428571428572,
        "eventFrames": [
          26
        ]
      },
      {
        "clip": "attack2",
        "loop": false,
        "samples": 62,
        "step": 1,
        "durationSeconds": 1.7428571428571429,
        "eventFrames": [
          33
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "bloodyknight",
    "package": "bknight",
    "state": "damage",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "bloodyknight",
    "package": "bknight",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "bloodyknight",
    "package": "bknight",
    "state": "skill",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "skill",
        "loop": false,
        "samples": 71,
        "step": 1,
        "durationSeconds": 2,
        "eventFrames": [
          30
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "castledoor",
    "package": "castledoor",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 1,
        "step": 1,
        "durationSeconds": 0,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "castledoor",
    "package": "castledoor",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "castledoor",
    "package": "castledoor",
    "state": "attack",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "castledoor",
    "package": "castledoor",
    "state": "damage",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "castledoor",
    "package": "castledoor",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "castledoor",
    "package": "castledoor",
    "state": "skill",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "cavemush",
    "package": "cmush",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 83,
        "step": 1,
        "durationSeconds": 2.342857142857143,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "cavemush",
    "package": "cmush",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "cavemush",
    "package": "cmush",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 46,
        "step": 1,
        "durationSeconds": 1.2857142857142858,
        "eventFrames": [
          17
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "cavemush",
    "package": "cmush",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 26,
        "step": 1,
        "durationSeconds": 0.7142857142857143,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "cavemush",
    "package": "cmush",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "cavemush",
    "package": "cmush",
    "state": "skill",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "chaingolem",
    "package": "chaingolem",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 51,
        "step": 1,
        "durationSeconds": 1.4285714285714286,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "chaingolem",
    "package": "chaingolem",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "chaingolem",
    "package": "chaingolem",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 46,
        "step": 1,
        "durationSeconds": 1.2857142857142858,
        "eventFrames": [
          13
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "chaingolem",
    "package": "chaingolem",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 23,
        "step": 1,
        "durationSeconds": 0.6285714285714286,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "chaingolem",
    "package": "chaingolem",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "chaingolem",
    "package": "chaingolem",
    "state": "skill",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "chaoscara",
    "package": "chaoscara",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 51,
        "step": 1,
        "durationSeconds": 1.4285714285714286,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "chaoscara",
    "package": "chaoscara",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "chaoscara",
    "package": "chaoscara",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": [
          5
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "chaoscara",
    "package": "chaoscara",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 26,
        "step": 1,
        "durationSeconds": 0.7142857142857143,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "chaoscara",
    "package": "chaoscara",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "chaoscara",
    "package": "chaoscara",
    "state": "skill",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "skill",
        "loop": false,
        "samples": 51,
        "step": 1,
        "durationSeconds": 1.4285714285714286,
        "eventFrames": [
          28
        ]
      },
      {
        "clip": "skill2",
        "loop": false,
        "samples": 51,
        "step": 1,
        "durationSeconds": 1.4285714285714286,
        "eventFrames": [
          20
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "chimera",
    "package": "kimera_a",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 86,
        "step": 1,
        "durationSeconds": 2.4285714285714284,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "chimera",
    "package": "kimera_a",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "chimera",
    "package": "kimera_a",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 61,
        "step": 1,
        "durationSeconds": 1.7142857142857142,
        "eventFrames": [
          27
        ]
      },
      {
        "clip": "attack2",
        "loop": false,
        "samples": 56,
        "step": 1,
        "durationSeconds": 1.5714285714285714,
        "eventFrames": [
          30
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "chimera",
    "package": "kimera_a",
    "state": "damage",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "chimera",
    "package": "kimera_a",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "chimera",
    "package": "kimera_a",
    "state": "skill",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "skill",
        "loop": false,
        "samples": 58,
        "step": 1,
        "durationSeconds": 1.6285714285714286,
        "eventFrames": [
          22
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "cokris",
    "package": "cokris",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 31,
        "step": 1,
        "durationSeconds": 0.8571428571428571,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "cokris",
    "package": "cokris",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "cokris",
    "package": "cokris",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": [
          23
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "cokris",
    "package": "cokris",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 21,
        "step": 1,
        "durationSeconds": 0.5714285714285714,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "cokris",
    "package": "cokris",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "cokris",
    "package": "cokris",
    "state": "skill",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "coldeye",
    "package": "coldeye",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 81,
        "step": 1,
        "durationSeconds": 2.2857142857142856,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "coldeye",
    "package": "coldeye",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "coldeye",
    "package": "coldeye",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 61,
        "step": 1,
        "durationSeconds": 1.7142857142857142,
        "eventFrames": [
          28
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "coldeye",
    "package": "coldeye",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "coldeye",
    "package": "coldeye",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "coldeye",
    "package": "coldeye",
    "state": "skill",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "skill",
        "loop": false,
        "samples": 101,
        "step": 1,
        "durationSeconds": 2.857142857142857,
        "eventFrames": [
          135,
          45,
          55,
          65
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "coldeye",
    "package": "redeye",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 81,
        "step": 1,
        "durationSeconds": 2.2857142857142856,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "coldeye",
    "package": "redeye",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "coldeye",
    "package": "redeye",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 61,
        "step": 1,
        "durationSeconds": 1.7142857142857142,
        "eventFrames": [
          28
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "coldeye",
    "package": "redeye",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "coldeye",
    "package": "redeye",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "coldeye",
    "package": "redeye",
    "state": "skill",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "skill",
        "loop": false,
        "samples": 101,
        "step": 1,
        "durationSeconds": 2.857142857142857,
        "eventFrames": [
          135,
          45,
          55,
          65
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "cstone",
    "package": "cstone",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 201,
        "step": 1,
        "durationSeconds": 5.714285714285714,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "cstone",
    "package": "cstone",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "cstone",
    "package": "cstone",
    "state": "attack",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "cstone",
    "package": "cstone",
    "state": "damage",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "cstone",
    "package": "cstone",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "cstone",
    "package": "cstone",
    "state": "skill",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "cyclopswarrior",
    "package": "cyclopswarrior",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 49,
        "step": 1,
        "durationSeconds": 1.3714285714285714,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "cyclopswarrior",
    "package": "cyclopswarrior",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "cyclopswarrior",
    "package": "cyclopswarrior",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": [
          18
        ]
      },
      {
        "clip": "attack2",
        "loop": false,
        "samples": 61,
        "step": 1,
        "durationSeconds": 1.7142857142857142,
        "eventFrames": [
          21
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "cyclopswarrior",
    "package": "cyclopswarrior",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 23,
        "step": 1,
        "durationSeconds": 0.6285714285714286,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "cyclopswarrior",
    "package": "cyclopswarrior",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "cyclopswarrior",
    "package": "cyclopswarrior",
    "state": "skill",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "d_ar",
    "package": "dar",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 33,
        "step": 1,
        "durationSeconds": 0.9142857142857143,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "d_ar",
    "package": "dar",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "d_ar",
    "package": "dar",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 43,
        "step": 1,
        "durationSeconds": 1.2,
        "eventFrames": [
          24
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "d_ar",
    "package": "dar",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 26,
        "step": 1,
        "durationSeconds": 0.7142857142857143,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "d_ar",
    "package": "dar",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "d_ar",
    "package": "dar",
    "state": "skill",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "skill",
        "loop": false,
        "samples": 63,
        "step": 1,
        "durationSeconds": 1.7714285714285714,
        "eventFrames": [
          43
        ]
      },
      {
        "clip": "skill2",
        "loop": false,
        "samples": 77,
        "step": 1,
        "durationSeconds": 2.1714285714285713,
        "eventFrames": [
          59
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "d_atal",
    "package": "datal",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 31,
        "step": 1,
        "durationSeconds": 0.8571428571428571,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "d_atal",
    "package": "datal",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "d_atal",
    "package": "datal",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 43,
        "step": 1,
        "durationSeconds": 1.2,
        "eventFrames": [
          22
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "d_atal",
    "package": "datal",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 25,
        "step": 1,
        "durationSeconds": 0.6857142857142857,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "d_atal",
    "package": "datal",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "d_atal",
    "package": "datal",
    "state": "skill",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "skill",
        "loop": false,
        "samples": 52,
        "step": 1,
        "durationSeconds": 1.457142857142857,
        "eventFrames": [
          27
        ]
      },
      {
        "clip": "skill2",
        "loop": false,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": [
          14,
          30
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "d_fi",
    "package": "dfi",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 33,
        "step": 1,
        "durationSeconds": 0.9142857142857143,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "d_fi",
    "package": "dfi",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "d_fi",
    "package": "dfi",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 53,
        "step": 1,
        "durationSeconds": 1.4857142857142858,
        "eventFrames": [
          29
        ]
      },
      {
        "clip": "attack2",
        "loop": false,
        "samples": 53,
        "step": 1,
        "durationSeconds": 1.4857142857142858,
        "eventFrames": [
          27
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "d_fi",
    "package": "dfi",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 25,
        "step": 1,
        "durationSeconds": 0.6857142857142857,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "d_fi",
    "package": "dfi",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "d_fi",
    "package": "dfi",
    "state": "skill",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "skill",
        "loop": false,
        "samples": 61,
        "step": 1,
        "durationSeconds": 1.7142857142857142,
        "eventFrames": [
          20,
          34
        ]
      },
      {
        "clip": "skill2",
        "loop": false,
        "samples": 97,
        "step": 1,
        "durationSeconds": 2.742857142857143,
        "eventFrames": [
          31,
          45,
          76
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "d_kn",
    "package": "dkn",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 31,
        "step": 1,
        "durationSeconds": 0.8571428571428571,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "d_kn",
    "package": "dkn",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "d_kn",
    "package": "dkn",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 51,
        "step": 1,
        "durationSeconds": 1.4285714285714286,
        "eventFrames": [
          27
        ]
      },
      {
        "clip": "attack2",
        "loop": false,
        "samples": 53,
        "step": 1,
        "durationSeconds": 1.4857142857142858,
        "eventFrames": [
          27
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "d_kn",
    "package": "dkn",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 24,
        "step": 1,
        "durationSeconds": 0.6571428571428571,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "d_kn",
    "package": "dkn",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "d_kn",
    "package": "dkn",
    "state": "skill",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "skill",
        "loop": false,
        "samples": 51,
        "step": 1,
        "durationSeconds": 1.4285714285714286,
        "eventFrames": [
          23
        ]
      },
      {
        "clip": "skill2",
        "loop": false,
        "samples": 67,
        "step": 1,
        "durationSeconds": 1.8857142857142857,
        "eventFrames": [
          18,
          50
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "d_meca",
    "package": "dmeca",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 31,
        "step": 1,
        "durationSeconds": 0.8571428571428571,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "d_meca",
    "package": "dmeca",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "d_meca",
    "package": "dmeca",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": [
          21
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "d_meca",
    "package": "dmeca",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 23,
        "step": 1,
        "durationSeconds": 0.6285714285714286,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "d_meca",
    "package": "dmeca",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "d_meca",
    "package": "dmeca",
    "state": "skill",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "skill",
        "loop": false,
        "samples": 51,
        "step": 1,
        "durationSeconds": 1.4285714285714286,
        "eventFrames": [
          38
        ]
      },
      {
        "clip": "skill2",
        "loop": false,
        "samples": 81,
        "step": 1,
        "durationSeconds": 2.2857142857142856,
        "eventFrames": [
          39,
          65
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "d_pa",
    "package": "dpike",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 33,
        "step": 1,
        "durationSeconds": 0.9142857142857143,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "d_pa",
    "package": "dpike",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "d_pa",
    "package": "dpike",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 52,
        "step": 1,
        "durationSeconds": 1.457142857142857,
        "eventFrames": [
          26
        ]
      },
      {
        "clip": "attack2",
        "loop": false,
        "samples": 53,
        "step": 1,
        "durationSeconds": 1.4857142857142858,
        "eventFrames": [
          25
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "d_pa",
    "package": "dpike",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 25,
        "step": 1,
        "durationSeconds": 0.6857142857142857,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "d_pa",
    "package": "dpike",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "d_pa",
    "package": "dpike",
    "state": "skill",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "skill",
        "loop": false,
        "samples": 55,
        "step": 1,
        "durationSeconds": 1.542857142857143,
        "eventFrames": [
          27
        ]
      },
      {
        "clip": "skill2",
        "loop": false,
        "samples": 74,
        "step": 1,
        "durationSeconds": 2.085714285714286,
        "eventFrames": [
          28,
          26843481,
          26843495
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "d_pr",
    "package": "dpr",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "d_pr",
    "package": "dpr",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "d_pr",
    "package": "dpr",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": [
          20
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "d_pr",
    "package": "dpr",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 21,
        "step": 1,
        "durationSeconds": 0.5714285714285714,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "d_pr",
    "package": "dpr",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "d_pr",
    "package": "dpr",
    "state": "skill",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "skill",
        "loop": false,
        "samples": 45,
        "step": 1,
        "durationSeconds": 1.2571428571428571,
        "eventFrames": [
          21
        ]
      },
      {
        "clip": "skill2",
        "loop": false,
        "samples": 61,
        "step": 1,
        "durationSeconds": 1.7142857142857142,
        "eventFrames": [
          29,
          44
        ]
      },
      {
        "clip": "skill3",
        "loop": false,
        "samples": 76,
        "step": 1,
        "durationSeconds": 2.142857142857143,
        "eventFrames": [
          45
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "darkguard",
    "package": "skullac",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 61,
        "step": 1,
        "durationSeconds": 1.7142857142857142,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "darkguard",
    "package": "skullac",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "darkguard",
    "package": "skullac",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 46,
        "step": 1,
        "durationSeconds": 1.2857142857142858,
        "eventFrames": [
          27
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "darkguard",
    "package": "skullac",
    "state": "damage",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "darkguard",
    "package": "skullac",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "darkguard",
    "package": "skullac",
    "state": "skill",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "skill",
        "loop": false,
        "samples": 66,
        "step": 1,
        "durationSeconds": 1.8571428571428572,
        "eventFrames": [
          25
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "darkmage",
    "package": "skullma",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 61,
        "step": 1,
        "durationSeconds": 1.7142857142857142,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "darkmage",
    "package": "skullma",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "darkmage",
    "package": "skullma",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": [
          17
        ]
      },
      {
        "clip": "attack2",
        "loop": false,
        "samples": 57,
        "step": 1,
        "durationSeconds": 1.6,
        "eventFrames": [
          23
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "darkmage",
    "package": "skullma",
    "state": "damage",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "darkmage",
    "package": "skullma",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "darkmage",
    "package": "skullma",
    "state": "skill",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "skill",
        "loop": false,
        "samples": 61,
        "step": 1,
        "durationSeconds": 1.7142857142857142,
        "eventFrames": [
          29
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "darkphalanx",
    "package": "darkphalanx",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 61,
        "step": 1,
        "durationSeconds": 1.7142857142857142,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "darkphalanx",
    "package": "darkphalanx",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "darkphalanx",
    "package": "darkphalanx",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 51,
        "step": 1,
        "durationSeconds": 1.4285714285714286,
        "eventFrames": [
          24
        ]
      },
      {
        "clip": "attack2",
        "loop": false,
        "samples": 51,
        "step": 1,
        "durationSeconds": 1.4285714285714286,
        "eventFrames": [
          22
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "darkphalanx",
    "package": "darkphalanx",
    "state": "damage",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "darkphalanx",
    "package": "darkphalanx",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "darkphalanx",
    "package": "darkphalanx",
    "state": "skill",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "skill",
        "loop": false,
        "samples": 81,
        "step": 1,
        "durationSeconds": 2.2857142857142856,
        "eventFrames": [
          42
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "deadhopy",
    "package": "deadhopy",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 91,
        "step": 1,
        "durationSeconds": 2.5714285714285716,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "deadhopy",
    "package": "deadhopy",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "deadhopy",
    "package": "deadhopy",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": [
          22
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "deadhopy",
    "package": "deadhopy",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 37,
        "step": 1,
        "durationSeconds": 1.0285714285714285,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "deadhopy",
    "package": "deadhopy",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "deadhopy",
    "package": "deadhopy",
    "state": "skill",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "deadkinghopy",
    "package": "deadkinghopy",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "deadkinghopy",
    "package": "deadkinghopy",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "deadkinghopy",
    "package": "deadkinghopy",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": [
          14
        ]
      },
      {
        "clip": "attack2",
        "loop": false,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": [
          27
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "deadkinghopy",
    "package": "deadkinghopy",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 31,
        "step": 1,
        "durationSeconds": 0.8571428571428571,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "deadkinghopy",
    "package": "deadkinghopy",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "deadkinghopy",
    "package": "deadkinghopy",
    "state": "skill",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "deadzone",
    "package": "deadzone",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 61,
        "step": 1,
        "durationSeconds": 1.7142857142857142,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "deadzone",
    "package": "deadzone",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "deadzone",
    "package": "deadzone",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": [
          19
        ]
      },
      {
        "clip": "attack2",
        "loop": false,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": [
          21
        ]
      },
      {
        "clip": "attack3",
        "loop": false,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": [
          20
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "deadzone",
    "package": "deadzone",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 21,
        "step": 1,
        "durationSeconds": 0.5714285714285714,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "deadzone",
    "package": "deadzone",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "deadzone",
    "package": "deadzone",
    "state": "skill",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "death_knight",
    "package": "death_knight",
    "state": "stand",
    "classification": "DIRECT_PACKAGE",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 61,
        "step": 1,
        "durationSeconds": 1.7142857142857142,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MONSTER_DUEL_RUNTIME"
  },
  {
    "slug": "death_knight",
    "package": "death_knight",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "death_knight",
    "package": "death_knight",
    "state": "attack",
    "classification": "DIRECT_PACKAGE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 45,
        "step": 1,
        "durationSeconds": 1.2571428571428571,
        "eventFrames": [
          20
        ]
      },
      {
        "clip": "attack2",
        "loop": false,
        "samples": 46,
        "step": 1,
        "durationSeconds": 1.2857142857142858,
        "eventFrames": [
          25
        ]
      },
      {
        "clip": "attack3",
        "loop": false,
        "samples": 46,
        "step": 1,
        "durationSeconds": 1.2857142857142858,
        "eventFrames": [
          27
        ]
      },
      {
        "clip": "attack4",
        "loop": false,
        "samples": 61,
        "step": 1,
        "durationSeconds": 1.7142857142857142,
        "eventFrames": [
          18,
          35
        ]
      },
      {
        "clip": "attack5",
        "loop": false,
        "samples": 61,
        "step": 1,
        "durationSeconds": 1.7142857142857142,
        "eventFrames": [
          19,
          38
        ]
      }
    ],
    "evidenceSource": "PWEB_MONSTER_DUEL_RUNTIME"
  },
  {
    "slug": "death_knight",
    "package": "death_knight",
    "state": "damage",
    "classification": "DIRECT_PACKAGE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 24,
        "step": 1,
        "durationSeconds": 0.6571428571428571,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MONSTER_DUEL_RUNTIME"
  },
  {
    "slug": "death_knight",
    "package": "death_knight",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "death_knight",
    "package": "death_knight",
    "state": "skill",
    "classification": "DIRECT_PACKAGE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "skill",
        "loop": false,
        "samples": 61,
        "step": 1,
        "durationSeconds": 1.7142857142857142,
        "eventFrames": [
          41
        ]
      }
    ],
    "evidenceSource": "PWEB_MONSTER_DUEL_RUNTIME"
  },
  {
    "slug": "devilbird",
    "package": "devilbird",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 50,
        "step": 1,
        "durationSeconds": 1.4,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "devilbird",
    "package": "devilbird",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "devilbird",
    "package": "devilbird",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 60,
        "step": 1,
        "durationSeconds": 1.6857142857142857,
        "eventFrames": [
          25
        ]
      },
      {
        "clip": "attack2",
        "loop": false,
        "samples": 50,
        "step": 1,
        "durationSeconds": 1.4,
        "eventFrames": [
          25
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "devilbird",
    "package": "devilbird",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 20,
        "step": 1,
        "durationSeconds": 0.5428571428571428,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "devilbird",
    "package": "devilbird",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "devilbird",
    "package": "devilbird",
    "state": "skill",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "skill",
        "loop": false,
        "samples": 51,
        "step": 1,
        "durationSeconds": 1.4285714285714286,
        "eventFrames": [
          26
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "esnail",
    "package": "esnail",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "esnail",
    "package": "esnail",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "esnail",
    "package": "esnail",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 40,
        "step": 1,
        "durationSeconds": 1.1142857142857143,
        "eventFrames": [
          23
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "esnail",
    "package": "esnail",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 26,
        "step": 1,
        "durationSeconds": 0.7142857142857143,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "esnail",
    "package": "esnail",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "esnail",
    "package": "esnail",
    "state": "skill",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "skill",
        "loop": false,
        "samples": 46,
        "step": 1,
        "durationSeconds": 1.2857142857142858,
        "eventFrames": [
          26
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "evilmaple",
    "package": "evilmaple",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 28,
        "step": 1,
        "durationSeconds": 0.7714285714285715,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "evilmaple",
    "package": "evilmaple",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "evilmaple",
    "package": "evilmaple",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 46,
        "step": 1,
        "durationSeconds": 1.2857142857142858,
        "eventFrames": [
          16,
          30
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "evilmaple",
    "package": "evilmaple",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 18,
        "step": 1,
        "durationSeconds": 0.4857142857142857,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "evilmaple",
    "package": "evilmaple",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "evilmaple",
    "package": "evilmaple",
    "state": "skill",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "skill",
        "loop": false,
        "samples": 45,
        "step": 1,
        "durationSeconds": 1.2571428571428571,
        "eventFrames": [
          31
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "evilplant",
    "package": "evilplant",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 28,
        "step": 1,
        "durationSeconds": 0.7714285714285715,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "evilplant",
    "package": "evilplant",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "evilplant",
    "package": "evilplant",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 46,
        "step": 1,
        "durationSeconds": 1.2857142857142858,
        "eventFrames": [
          16,
          30
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "evilplant",
    "package": "evilplant",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 18,
        "step": 1,
        "durationSeconds": 0.4857142857142857,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "evilplant",
    "package": "evilplant",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "evilplant",
    "package": "evilplant",
    "state": "skill",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "skill",
        "loop": false,
        "samples": 45,
        "step": 1,
        "durationSeconds": 1.2571428571428571,
        "eventFrames": [
          31
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "evilspirit",
    "package": "evilspirit",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 36,
        "step": 1,
        "durationSeconds": 1,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "evilspirit",
    "package": "evilspirit",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "evilspirit",
    "package": "evilspirit",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 51,
        "step": 1,
        "durationSeconds": 1.4285714285714286,
        "eventFrames": [
          17
        ]
      },
      {
        "clip": "attack2",
        "loop": false,
        "samples": 51,
        "step": 1,
        "durationSeconds": 1.4285714285714286,
        "eventFrames": [
          17
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "evilspirit",
    "package": "evilspirit",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 33,
        "step": 1,
        "durationSeconds": 0.9142857142857143,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "evilspirit",
    "package": "evilspirit",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "evilspirit",
    "package": "evilspirit",
    "state": "skill",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "skill",
        "loop": false,
        "samples": 51,
        "step": 1,
        "durationSeconds": 1.4285714285714286,
        "eventFrames": [
          14,
          23
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "figon",
    "package": "figon",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "figon",
    "package": "figon",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "figon",
    "package": "figon",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 51,
        "step": 1,
        "durationSeconds": 1.4285714285714286,
        "eventFrames": [
          23
        ]
      },
      {
        "clip": "attack2",
        "loop": false,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": [
          24
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "figon",
    "package": "figon",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 25,
        "step": 1,
        "durationSeconds": 0.6857142857142857,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "figon",
    "package": "figon",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "figon",
    "package": "figon",
    "state": "skill",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "firegolem",
    "package": "firegolem",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 36,
        "step": 1,
        "durationSeconds": 1,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "firegolem",
    "package": "firegolem",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "firegolem",
    "package": "firegolem",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 51,
        "step": 1,
        "durationSeconds": 1.4285714285714286,
        "eventFrames": [
          17
        ]
      },
      {
        "clip": "attack2",
        "loop": false,
        "samples": 51,
        "step": 1,
        "durationSeconds": 1.4285714285714286,
        "eventFrames": [
          17
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "firegolem",
    "package": "firegolem",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 33,
        "step": 1,
        "durationSeconds": 0.9142857142857143,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "firegolem",
    "package": "firegolem",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "firegolem",
    "package": "firegolem",
    "state": "skill",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "skill",
        "loop": false,
        "samples": 51,
        "step": 1,
        "durationSeconds": 1.4285714285714286,
        "eventFrames": [
          14,
          23
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "fireworm",
    "package": "fireworm",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 61,
        "step": 1,
        "durationSeconds": 1.7142857142857142,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "fireworm",
    "package": "fireworm",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "fireworm",
    "package": "fireworm",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 61,
        "step": 1,
        "durationSeconds": 1.7142857142857142,
        "eventFrames": [
          25
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "fireworm",
    "package": "fireworm",
    "state": "damage",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "fireworm",
    "package": "fireworm",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "fireworm",
    "package": "fireworm",
    "state": "skill",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "skill",
        "loop": false,
        "samples": 71,
        "step": 1,
        "durationSeconds": 2,
        "eventFrames": [
          29
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "frost",
    "package": "frost",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 121,
        "step": 1,
        "durationSeconds": 3.4285714285714284,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "frost",
    "package": "frost",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "frost",
    "package": "frost",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 61,
        "step": 1,
        "durationSeconds": 1.7142857142857142,
        "eventFrames": [
          34
        ]
      },
      {
        "clip": "attack2",
        "loop": false,
        "samples": 61,
        "step": 1,
        "durationSeconds": 1.7142857142857142,
        "eventFrames": [
          30
        ]
      },
      {
        "clip": "attack3",
        "loop": false,
        "samples": 61,
        "step": 1,
        "durationSeconds": 1.7142857142857142,
        "eventFrames": [
          30
        ]
      },
      {
        "clip": "attack4",
        "loop": false,
        "samples": 81,
        "step": 1,
        "durationSeconds": 2.2857142857142856,
        "eventFrames": [
          34,
          37,
          40
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "frost",
    "package": "frost",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "frost",
    "package": "frost",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "frost",
    "package": "frost",
    "state": "skill",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "skill",
        "loop": false,
        "samples": 81,
        "step": 1,
        "durationSeconds": 2.2857142857142856,
        "eventFrames": [
          55
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "frozen",
    "package": "frozen",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "frozen",
    "package": "frozen",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "frozen",
    "package": "frozen",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 51,
        "step": 1,
        "durationSeconds": 1.4285714285714286,
        "eventFrames": [
          24
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "frozen",
    "package": "frozen",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 26,
        "step": 1,
        "durationSeconds": 0.7142857142857143,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "frozen",
    "package": "frozen",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "frozen",
    "package": "frozen",
    "state": "skill",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "skill",
        "loop": false,
        "samples": 51,
        "step": 1,
        "durationSeconds": 1.4285714285714286,
        "eventFrames": [
          25
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "ghost",
    "package": "ghost",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 61,
        "step": 1,
        "durationSeconds": 1.7142857142857142,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "ghost",
    "package": "ghost",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "ghost",
    "package": "ghost",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": [
          17,
          34
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "ghost",
    "package": "ghost",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 26,
        "step": 1,
        "durationSeconds": 0.7142857142857143,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "ghost",
    "package": "ghost",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "ghost",
    "package": "ghost",
    "state": "skill",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "goblinchief",
    "package": "goblinchief",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 51,
        "step": 1,
        "durationSeconds": 1.4285714285714286,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "goblinchief",
    "package": "goblinchief",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "goblinchief",
    "package": "goblinchief",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": [
          19
        ]
      },
      {
        "clip": "attack2",
        "loop": false,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": [
          19
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "goblinchief",
    "package": "goblinchief",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 31,
        "step": 1,
        "durationSeconds": 0.8571428571428571,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "goblinchief",
    "package": "goblinchief",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "goblinchief",
    "package": "goblinchief",
    "state": "skill",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "goblinchief",
    "package": "noschief",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 51,
        "step": 1,
        "durationSeconds": 1.4285714285714286,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "goblinchief",
    "package": "noschief",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "goblinchief",
    "package": "noschief",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": [
          19
        ]
      },
      {
        "clip": "attack2",
        "loop": false,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": [
          19
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "goblinchief",
    "package": "noschief",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 31,
        "step": 1,
        "durationSeconds": 0.8571428571428571,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "goblinchief",
    "package": "noschief",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "goblinchief",
    "package": "noschief",
    "state": "skill",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "goblinshaman",
    "package": "goblinshaman",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 61,
        "step": 1,
        "durationSeconds": 1.7142857142857142,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "goblinshaman",
    "package": "goblinshaman",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "goblinshaman",
    "package": "goblinshaman",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 66,
        "step": 1,
        "durationSeconds": 1.8571428571428572,
        "eventFrames": [
          27
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "goblinshaman",
    "package": "goblinshaman",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "goblinshaman",
    "package": "goblinshaman",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "goblinshaman",
    "package": "goblinshaman",
    "state": "skill",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "skill",
        "loop": false,
        "samples": 56,
        "step": 1,
        "durationSeconds": 1.5714285714285714,
        "eventFrames": [
          25
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "gorgon",
    "package": "gorgon",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 51,
        "step": 1,
        "durationSeconds": 1.4285714285714286,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "gorgon",
    "package": "gorgon",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "gorgon",
    "package": "gorgon",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 51,
        "step": 1,
        "durationSeconds": 1.4285714285714286,
        "eventFrames": [
          19,
          35
        ]
      },
      {
        "clip": "attack2",
        "loop": false,
        "samples": 46,
        "step": 1,
        "durationSeconds": 1.2857142857142858,
        "eventFrames": [
          30
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "gorgon",
    "package": "gorgon",
    "state": "damage",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "gorgon",
    "package": "gorgon",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "gorgon",
    "package": "gorgon",
    "state": "skill",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "skill",
        "loop": false,
        "samples": 66,
        "step": 1,
        "durationSeconds": 1.8571428571428572,
        "eventFrames": [
          25
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "great_greven",
    "package": "great_greven",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 31,
        "step": 1,
        "durationSeconds": 0.8571428571428571,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "great_greven",
    "package": "great_greven",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "great_greven",
    "package": "great_greven",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": [
          22
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "great_greven",
    "package": "great_greven",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 16,
        "step": 1,
        "durationSeconds": 0.42857142857142855,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "great_greven",
    "package": "great_greven",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "great_greven",
    "package": "great_greven",
    "state": "skill",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "grotesque",
    "package": "grotesque",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 51,
        "step": 1,
        "durationSeconds": 1.4285714285714286,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "grotesque",
    "package": "grotesque",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "grotesque",
    "package": "grotesque",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 61,
        "step": 1,
        "durationSeconds": 1.7142857142857142,
        "eventFrames": [
          26
        ]
      },
      {
        "clip": "attack2",
        "loop": false,
        "samples": 46,
        "step": 1,
        "durationSeconds": 1.2857142857142858,
        "eventFrames": [
          20
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "grotesque",
    "package": "grotesque",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 22,
        "step": 1,
        "durationSeconds": 0.6,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "grotesque",
    "package": "grotesque",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "grotesque",
    "package": "grotesque",
    "state": "skill",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "skill",
        "loop": false,
        "samples": 53,
        "step": 1,
        "durationSeconds": 1.4857142857142858,
        "eventFrames": [
          29,
          32
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "guardian",
    "package": "guardian",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 37,
        "step": 1,
        "durationSeconds": 1.0285714285714285,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "guardian",
    "package": "guardian",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "guardian",
    "package": "guardian",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 54,
        "step": 1,
        "durationSeconds": 1.5142857142857142,
        "eventFrames": [
          25
        ]
      },
      {
        "clip": "attack2",
        "loop": false,
        "samples": 54,
        "step": 1,
        "durationSeconds": 1.5142857142857142,
        "eventFrames": [
          25
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "guardian",
    "package": "guardian",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 36,
        "step": 1,
        "durationSeconds": 1,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "guardian",
    "package": "guardian",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "guardian",
    "package": "guardian",
    "state": "skill",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "skill",
        "loop": false,
        "samples": 95,
        "step": 1,
        "durationSeconds": 2.6857142857142855,
        "eventFrames": [
          27
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "hammer_decoy",
    "package": "hammer_decoy",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "hammer_decoy",
    "package": "hammer_decoy",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "hammer_decoy",
    "package": "hammer_decoy",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 31,
        "step": 1,
        "durationSeconds": 0.8571428571428571,
        "eventFrames": [
          18
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "hammer_decoy",
    "package": "hammer_decoy",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 27,
        "step": 1,
        "durationSeconds": 0.7428571428571429,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "hammer_decoy",
    "package": "hammer_decoy",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "hammer_decoy",
    "package": "hammer_decoy",
    "state": "skill",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "hammer_goblin",
    "package": "hammer_goblin",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 51,
        "step": 1,
        "durationSeconds": 1.4285714285714286,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "hammer_goblin",
    "package": "hammer_goblin",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "hammer_goblin",
    "package": "hammer_goblin",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": [
          17
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "hammer_goblin",
    "package": "hammer_goblin",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 29,
        "step": 1,
        "durationSeconds": 0.8,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "hammer_goblin",
    "package": "hammer_goblin",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "hammer_goblin",
    "package": "hammer_goblin",
    "state": "skill",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "hammer_plant",
    "package": "hammer_plant",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "hammer_plant",
    "package": "hammer_plant",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "hammer_plant",
    "package": "hammer_plant",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": [
          20
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "hammer_plant",
    "package": "hammer_plant",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 31,
        "step": 1,
        "durationSeconds": 0.8571428571428571,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "hammer_plant",
    "package": "hammer_plant",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "hammer_plant",
    "package": "hammer_plant",
    "state": "skill",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "hellhound",
    "package": "bonehound",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 92,
        "step": 1,
        "durationSeconds": 2.6,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "hellhound",
    "package": "bonehound",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "hellhound",
    "package": "bonehound",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 52,
        "step": 1,
        "durationSeconds": 1.457142857142857,
        "eventFrames": [
          23
        ]
      },
      {
        "clip": "attack2",
        "loop": false,
        "samples": 51,
        "step": 1,
        "durationSeconds": 1.4285714285714286,
        "eventFrames": [
          23
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "hellhound",
    "package": "bonehound",
    "state": "damage",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "hellhound",
    "package": "bonehound",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "hellhound",
    "package": "bonehound",
    "state": "skill",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "skill",
        "loop": false,
        "samples": 61,
        "step": 1,
        "durationSeconds": 1.7142857142857142,
        "eventFrames": [
          27
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "hellhound",
    "package": "hellhound",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 92,
        "step": 1,
        "durationSeconds": 2.6,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "hellhound",
    "package": "hellhound",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "hellhound",
    "package": "hellhound",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 52,
        "step": 1,
        "durationSeconds": 1.457142857142857,
        "eventFrames": [
          23
        ]
      },
      {
        "clip": "attack2",
        "loop": false,
        "samples": 51,
        "step": 1,
        "durationSeconds": 1.4285714285714286,
        "eventFrames": [
          23
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "hellhound",
    "package": "hellhound",
    "state": "damage",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "hellhound",
    "package": "hellhound",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "hellhound",
    "package": "hellhound",
    "state": "skill",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "skill",
        "loop": false,
        "samples": 61,
        "step": 1,
        "durationSeconds": 1.7142857142857142,
        "eventFrames": [
          27
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "hest",
    "package": "hest",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 65,
        "step": 1,
        "durationSeconds": 1.8285714285714285,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "hest",
    "package": "hest",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "hest",
    "package": "hest",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 65,
        "step": 1,
        "durationSeconds": 1.8285714285714285,
        "eventFrames": [
          38
        ]
      },
      {
        "clip": "attack2",
        "loop": false,
        "samples": 65,
        "step": 1,
        "durationSeconds": 1.8285714285714285,
        "eventFrames": [
          33
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "hest",
    "package": "hest",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 55,
        "step": 1,
        "durationSeconds": 1.542857142857143,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "hest",
    "package": "hest",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "hest",
    "package": "hest",
    "state": "skill",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "skill",
        "loop": false,
        "samples": 70,
        "step": 1,
        "durationSeconds": 1.9714285714285715,
        "eventFrames": [
          39
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "hobogolem",
    "package": "hobogolem",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 61,
        "step": 1,
        "durationSeconds": 1.7142857142857142,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "hobogolem",
    "package": "hobogolem",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "hobogolem",
    "package": "hobogolem",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 54,
        "step": 1,
        "durationSeconds": 1.5142857142857142,
        "eventFrames": [
          20
        ]
      },
      {
        "clip": "attack2",
        "loop": false,
        "samples": 54,
        "step": 1,
        "durationSeconds": 1.5142857142857142,
        "eventFrames": [
          20
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "hobogolem",
    "package": "hobogolem",
    "state": "damage",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "hobogolem",
    "package": "hobogolem",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "hobogolem",
    "package": "hobogolem",
    "state": "skill",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "skill",
        "loop": false,
        "samples": 54,
        "step": 1,
        "durationSeconds": 1.5142857142857142,
        "eventFrames": [
          21,
          26,
          31,
          36
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "hopy",
    "package": "hopy",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 91,
        "step": 1,
        "durationSeconds": 2.5714285714285716,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "hopy",
    "package": "hopy",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "hopy",
    "package": "hopy",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": [
          22
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "hopy",
    "package": "hopy",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 37,
        "step": 1,
        "durationSeconds": 1.0285714285714285,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "hopy",
    "package": "hopy",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "hopy",
    "package": "hopy",
    "state": "skill",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "hopy",
    "package": "mopy",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 91,
        "step": 1,
        "durationSeconds": 2.5714285714285716,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "hopy",
    "package": "mopy",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "hopy",
    "package": "mopy",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": [
          22
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "hopy",
    "package": "mopy",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 37,
        "step": 1,
        "durationSeconds": 1.0285714285714285,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "hopy",
    "package": "mopy",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "hopy",
    "package": "mopy",
    "state": "skill",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "hyper",
    "package": "hyper",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 81,
        "step": 1,
        "durationSeconds": 2.2857142857142856,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "hyper",
    "package": "hyper",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "hyper",
    "package": "hyper",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 49,
        "step": 1,
        "durationSeconds": 1.3714285714285714,
        "eventFrames": [
          31
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "hyper",
    "package": "hyper",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 25,
        "step": 1,
        "durationSeconds": 0.6857142857142857,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "hyper",
    "package": "hyper",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "hyper",
    "package": "hyper",
    "state": "skill",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "skill",
        "loop": false,
        "samples": 49,
        "step": 1,
        "durationSeconds": 1.3714285714285714,
        "eventFrames": [
          5,
          15,
          25,
          35
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "ibomber",
    "package": "ibomber",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 56,
        "step": 1,
        "durationSeconds": 1.5714285714285714,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "ibomber",
    "package": "ibomber",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "ibomber",
    "package": "ibomber",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 56,
        "step": 1,
        "durationSeconds": 1.5714285714285714,
        "eventFrames": [
          20
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "ibomber",
    "package": "ibomber",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 21,
        "step": 1,
        "durationSeconds": 0.5714285714285714,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "ibomber",
    "package": "ibomber",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "ibomber",
    "package": "ibomber",
    "state": "skill",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "skill",
        "loop": false,
        "samples": 64,
        "step": 1,
        "durationSeconds": 1.8,
        "eventFrames": [
          17,
          31
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "icegoblin",
    "package": "icegoblin",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 121,
        "step": 1,
        "durationSeconds": 3.4285714285714284,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "icegoblin",
    "package": "icegoblin",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "icegoblin",
    "package": "icegoblin",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": [
          25
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "icegoblin",
    "package": "icegoblin",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 31,
        "step": 1,
        "durationSeconds": 0.8571428571428571,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "icegoblin",
    "package": "icegoblin",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "icegoblin",
    "package": "icegoblin",
    "state": "skill",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "skill",
        "loop": false,
        "samples": 66,
        "step": 1,
        "durationSeconds": 1.8571428571428572,
        "eventFrames": [
          39,
          40
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "icegolem",
    "package": "icegolem",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "icegolem",
    "package": "icegolem",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "icegolem",
    "package": "icegolem",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 51,
        "step": 1,
        "durationSeconds": 1.4285714285714286,
        "eventFrames": [
          15,
          35
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "icegolem",
    "package": "icegolem",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 21,
        "step": 1,
        "durationSeconds": 0.5714285714285714,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "icegolem",
    "package": "icegolem",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "icegolem",
    "package": "icegolem",
    "state": "skill",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "skill",
        "loop": false,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": [
          20
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "iceserpent",
    "package": "iceserpent",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 81,
        "step": 1,
        "durationSeconds": 2.2857142857142856,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_ORIGINAL_FRAME_PARITY"
  },
  {
    "slug": "iceserpent",
    "package": "iceserpent",
    "state": "walk",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "walk",
        "loop": true,
        "samples": 71,
        "step": 1,
        "durationSeconds": 2,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_ORIGINAL_FRAME_PARITY"
  },
  {
    "slug": "iceserpent",
    "package": "iceserpent",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 71,
        "step": 1,
        "durationSeconds": 2,
        "eventFrames": [
          43
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "iceserpent",
    "package": "iceserpent",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 36,
        "step": 1,
        "durationSeconds": 1,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_ORIGINAL_FRAME_PARITY"
  },
  {
    "slug": "iceserpent",
    "package": "iceserpent",
    "state": "dead",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "dead",
        "loop": false,
        "samples": 33,
        "step": 1,
        "durationSeconds": 0.9142857142857143,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_ORIGINAL_FRAME_PARITY"
  },
  {
    "slug": "iceserpent",
    "package": "iceserpent",
    "state": "skill",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "skill",
        "loop": false,
        "samples": 71,
        "step": 1,
        "durationSeconds": 2,
        "eventFrames": [
          26
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "iceworm",
    "package": "iceworm",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 61,
        "step": 1,
        "durationSeconds": 1.7142857142857142,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_ORIGINAL_FRAME_PARITY"
  },
  {
    "slug": "iceworm",
    "package": "iceworm",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "iceworm",
    "package": "iceworm",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 61,
        "step": 1,
        "durationSeconds": 1.7142857142857142,
        "eventFrames": [
          25
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "iceworm",
    "package": "iceworm",
    "state": "damage",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "iceworm",
    "package": "iceworm",
    "state": "dead",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "dead",
        "loop": false,
        "samples": 23,
        "step": 1,
        "durationSeconds": 0.6285714285714286,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_ORIGINAL_FRAME_PARITY"
  },
  {
    "slug": "iceworm",
    "package": "iceworm",
    "state": "skill",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "skill",
        "loop": false,
        "samples": 71,
        "step": 1,
        "durationSeconds": 2,
        "eventFrames": [
          29
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "igolation",
    "package": "igolation",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 101,
        "step": 1,
        "durationSeconds": 2.857142857142857,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "igolation",
    "package": "igolation",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "igolation",
    "package": "igolation",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 47,
        "step": 1,
        "durationSeconds": 1.3142857142857143,
        "eventFrames": [
          20
        ]
      },
      {
        "clip": "attack2",
        "loop": false,
        "samples": 47,
        "step": 1,
        "durationSeconds": 1.3142857142857143,
        "eventFrames": [
          25
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "igolation",
    "package": "igolation",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 26,
        "step": 1,
        "durationSeconds": 0.7142857142857143,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "igolation",
    "package": "igolation",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "igolation",
    "package": "igolation",
    "state": "skill",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "incubussummer",
    "package": "incubussummer",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 44,
        "step": 1,
        "durationSeconds": 1.2285714285714286,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "incubussummer",
    "package": "incubussummer",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "incubussummer",
    "package": "incubussummer",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 36,
        "step": 1,
        "durationSeconds": 1,
        "eventFrames": [
          18
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "incubussummer",
    "package": "incubussummer",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 23,
        "step": 1,
        "durationSeconds": 0.6285714285714286,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "incubussummer",
    "package": "incubussummer",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "incubussummer",
    "package": "incubussummer",
    "state": "skill",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "skill",
        "loop": false,
        "samples": 33,
        "step": 1,
        "durationSeconds": 0.9142857142857143,
        "eventFrames": [
          22
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "ironfist",
    "package": "ironfist",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 90,
        "step": 1,
        "durationSeconds": 2.5428571428571427,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "ironfist",
    "package": "ironfist",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "ironfist",
    "package": "ironfist",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 43,
        "step": 1,
        "durationSeconds": 1.2,
        "eventFrames": [
          19
        ]
      },
      {
        "clip": "attack2",
        "loop": false,
        "samples": 44,
        "step": 1,
        "durationSeconds": 1.2285714285714286,
        "eventFrames": [
          18
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "ironfist",
    "package": "ironfist",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 27,
        "step": 1,
        "durationSeconds": 0.7428571428571429,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "ironfist",
    "package": "ironfist",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "ironfist",
    "package": "ironfist",
    "state": "skill",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "skill",
        "loop": false,
        "samples": 51,
        "step": 1,
        "durationSeconds": 1.4285714285714286,
        "eventFrames": [
          13,
          25
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "itechnician",
    "package": "itechnician",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 51,
        "step": 1,
        "durationSeconds": 1.4285714285714286,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "itechnician",
    "package": "itechnician",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "itechnician",
    "package": "itechnician",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": [
          16
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "itechnician",
    "package": "itechnician",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 25,
        "step": 1,
        "durationSeconds": 0.6857142857142857,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "itechnician",
    "package": "itechnician",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "itechnician",
    "package": "itechnician",
    "state": "skill",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "skill",
        "loop": false,
        "samples": 53,
        "step": 1,
        "durationSeconds": 1.4857142857142858,
        "eventFrames": [
          24
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "kakoa",
    "package": "kakoa",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 161,
        "step": 1,
        "durationSeconds": 4.571428571428571,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "kakoa",
    "package": "kakoa",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "kakoa",
    "package": "kakoa",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 35,
        "step": 1,
        "durationSeconds": 0.9714285714285714,
        "eventFrames": [
          17
        ]
      },
      {
        "clip": "attack2",
        "loop": false,
        "samples": 43,
        "step": 1,
        "durationSeconds": 1.2,
        "eventFrames": [
          23
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "kakoa",
    "package": "kakoa",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 26,
        "step": 1,
        "durationSeconds": 0.7142857142857143,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "kakoa",
    "package": "kakoa",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "kakoa",
    "package": "kakoa",
    "state": "skill",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "kelvezu",
    "package": "kelvezu",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 90,
        "step": 1,
        "durationSeconds": 2.5428571428571427,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "kelvezu",
    "package": "kelvezu",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "kelvezu",
    "package": "kelvezu",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 101,
        "step": 1,
        "durationSeconds": 2.857142857142857,
        "eventFrames": [
          57
        ]
      },
      {
        "clip": "attack2",
        "loop": false,
        "samples": 51,
        "step": 1,
        "durationSeconds": 1.4285714285714286,
        "eventFrames": [
          20
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "kelvezu",
    "package": "kelvezu",
    "state": "damage",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "kelvezu",
    "package": "kelvezu",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "kelvezu",
    "package": "kelvezu",
    "state": "skill",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "skill",
        "loop": false,
        "samples": 141,
        "step": 1,
        "durationSeconds": 4,
        "eventFrames": [
          53
        ]
      },
      {
        "clip": "skill2",
        "loop": false,
        "samples": 71,
        "step": 1,
        "durationSeconds": 2,
        "eventFrames": [
          41
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "kingbat",
    "package": "kingbat",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 81,
        "step": 1,
        "durationSeconds": 2.2857142857142856,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "kingbat",
    "package": "kingbat",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "kingbat",
    "package": "kingbat",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": [
          15
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "kingbat",
    "package": "kingbat",
    "state": "damage",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "kingbat",
    "package": "kingbat",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "kingbat",
    "package": "kingbat",
    "state": "skill",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "skill",
        "loop": false,
        "samples": 91,
        "step": 1,
        "durationSeconds": 2.5714285714285716,
        "eventFrames": [
          35
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "lizardfolk",
    "package": "lizardfolk",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 51,
        "step": 1,
        "durationSeconds": 1.4285714285714286,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "lizardfolk",
    "package": "lizardfolk",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "lizardfolk",
    "package": "lizardfolk",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": [
          24
        ]
      },
      {
        "clip": "attack2",
        "loop": false,
        "samples": 30,
        "step": 1,
        "durationSeconds": 0.8285714285714286,
        "eventFrames": [
          13
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "lizardfolk",
    "package": "lizardfolk",
    "state": "damage",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "lizardfolk",
    "package": "lizardfolk",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "lizardfolk",
    "package": "lizardfolk",
    "state": "skill",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "m_lord",
    "package": "m_load",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 51,
        "step": 1,
        "durationSeconds": 1.4285714285714286,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "m_lord",
    "package": "m_load",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "m_lord",
    "package": "m_load",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 43,
        "step": 1,
        "durationSeconds": 1.2,
        "eventFrames": [
          19
        ]
      },
      {
        "clip": "attack2",
        "loop": false,
        "samples": 47,
        "step": 1,
        "durationSeconds": 1.3142857142857143,
        "eventFrames": [
          11
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "m_lord",
    "package": "m_load",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 21,
        "step": 1,
        "durationSeconds": 0.5714285714285714,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "m_lord",
    "package": "m_load",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "m_lord",
    "package": "m_load",
    "state": "skill",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "skill",
        "loop": false,
        "samples": 81,
        "step": 1,
        "durationSeconds": 2.2857142857142856,
        "eventFrames": [
          18
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "metalgolem",
    "package": "metalgolem",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 65,
        "step": 1,
        "durationSeconds": 1.8285714285714285,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "metalgolem",
    "package": "metalgolem",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "metalgolem",
    "package": "metalgolem",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": [
          17
        ]
      },
      {
        "clip": "attack2",
        "loop": false,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": [
          14
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "metalgolem",
    "package": "metalgolem",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 34,
        "step": 1,
        "durationSeconds": 0.9428571428571428,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "metalgolem",
    "package": "metalgolem",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "metalgolem",
    "package": "metalgolem",
    "state": "skill",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "skill",
        "loop": false,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": [
          15
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "mimic",
    "package": "mimic",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 162,
        "step": 1,
        "durationSeconds": 4.6,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "mimic",
    "package": "mimic",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "mimic",
    "package": "mimic",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 37,
        "step": 1,
        "durationSeconds": 1.0285714285714285,
        "eventFrames": []
      },
      {
        "clip": "attack2",
        "loop": false,
        "samples": 70,
        "step": 1,
        "durationSeconds": 1.9714285714285715,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "mimic",
    "package": "mimic",
    "state": "damage",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "mimic",
    "package": "mimic",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "mimic",
    "package": "mimic",
    "state": "skill",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "minebat",
    "package": "minebat",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 53,
        "step": 1,
        "durationSeconds": 1.4857142857142858,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_ORIGINAL_FRAME_PARITY"
  },
  {
    "slug": "minebat",
    "package": "minebat",
    "state": "walk",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "walk",
        "loop": true,
        "samples": 51,
        "step": 1,
        "durationSeconds": 1.4285714285714286,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_ORIGINAL_FRAME_PARITY"
  },
  {
    "slug": "minebat",
    "package": "minebat",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 40,
        "step": 1,
        "durationSeconds": 1.1142857142857143,
        "eventFrames": [
          18
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "minebat",
    "package": "minebat",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 36,
        "step": 1,
        "durationSeconds": 1,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_ORIGINAL_FRAME_PARITY"
  },
  {
    "slug": "minebat",
    "package": "minebat",
    "state": "dead",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "dead",
        "loop": false,
        "samples": 140,
        "step": 1,
        "durationSeconds": 3.9714285714285715,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_ORIGINAL_FRAME_PARITY"
  },
  {
    "slug": "minebat",
    "package": "minebat",
    "state": "skill",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "skill",
        "loop": false,
        "samples": 46,
        "step": 1,
        "durationSeconds": 1.2857142857142858,
        "eventFrames": [
          12
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "minegolem",
    "package": "minegolem",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 81,
        "step": 1,
        "durationSeconds": 2.2857142857142856,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_ORIGINAL_FRAME_PARITY"
  },
  {
    "slug": "minegolem",
    "package": "minegolem",
    "state": "walk",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "walk",
        "loop": true,
        "samples": 51,
        "step": 1,
        "durationSeconds": 1.4285714285714286,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_ORIGINAL_FRAME_PARITY"
  },
  {
    "slug": "minegolem",
    "package": "minegolem",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 71,
        "step": 1,
        "durationSeconds": 2,
        "eventFrames": [
          38
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "minegolem",
    "package": "minegolem",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 36,
        "step": 1,
        "durationSeconds": 1,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_ORIGINAL_FRAME_PARITY"
  },
  {
    "slug": "minegolem",
    "package": "minegolem",
    "state": "dead",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "dead",
        "loop": false,
        "samples": 50,
        "step": 1,
        "durationSeconds": 1.4,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_ORIGINAL_FRAME_PARITY"
  },
  {
    "slug": "minegolem",
    "package": "minegolem",
    "state": "skill",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "skill",
        "loop": false,
        "samples": 46,
        "step": 1,
        "durationSeconds": 1.2857142857142858,
        "eventFrames": [
          26
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "mirekeeper",
    "package": "mirekeeper",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 50,
        "step": 1,
        "durationSeconds": 1.4,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "mirekeeper",
    "package": "mirekeeper",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "mirekeeper",
    "package": "mirekeeper",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 34,
        "step": 1,
        "durationSeconds": 0.9428571428571428,
        "eventFrames": [
          15
        ]
      },
      {
        "clip": "attack2",
        "loop": false,
        "samples": 34,
        "step": 1,
        "durationSeconds": 0.9428571428571428,
        "eventFrames": [
          13
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "mirekeeper",
    "package": "mirekeeper",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 27,
        "step": 1,
        "durationSeconds": 0.7428571428571429,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "mirekeeper",
    "package": "mirekeeper",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "mirekeeper",
    "package": "mirekeeper",
    "state": "skill",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monavellriskbow",
    "package": "monavelriskbow",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "monavellriskbow",
    "package": "monavelriskbow",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monavellriskbow",
    "package": "monavelriskbow",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": [
          28
        ]
      },
      {
        "clip": "attack2",
        "loop": false,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": [
          22
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "monavellriskbow",
    "package": "monavelriskbow",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 21,
        "step": 1,
        "durationSeconds": 0.5714285714285714,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "monavellriskbow",
    "package": "monavelriskbow",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monavellriskbow",
    "package": "monavelriskbow",
    "state": "skill",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monavellriskstf",
    "package": "monavelriskstf",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "monavellriskstf",
    "package": "monavelriskstf",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monavellriskstf",
    "package": "monavelriskstf",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": [
          28
        ]
      },
      {
        "clip": "attack2",
        "loop": false,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": [
          22
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "monavellriskstf",
    "package": "monavelriskstf",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 21,
        "step": 1,
        "durationSeconds": 0.5714285714285714,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "monavellriskstf",
    "package": "monavelriskstf",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monavellriskstf",
    "package": "monavelriskstf",
    "state": "skill",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monavelrisk",
    "package": "monavelrisk-mass",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "monavelrisk",
    "package": "monavelrisk-mass",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monavelrisk",
    "package": "monavelrisk-mass",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": [
          25
        ]
      },
      {
        "clip": "attack2",
        "loop": false,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": [
          25
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "monavelrisk",
    "package": "monavelrisk-mass",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 27,
        "step": 1,
        "durationSeconds": 0.7428571428571429,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "monavelrisk",
    "package": "monavelrisk-mass",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monavelrisk",
    "package": "monavelrisk-mass",
    "state": "skill",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monavelrisk",
    "package": "monavelrisk-spear",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "monavelrisk",
    "package": "monavelrisk-spear",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monavelrisk",
    "package": "monavelrisk-spear",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": [
          25
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "monavelrisk",
    "package": "monavelrisk-spear",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 27,
        "step": 1,
        "durationSeconds": 0.7428571428571429,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "monavelrisk",
    "package": "monavelrisk-spear",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monavelrisk",
    "package": "monavelrisk-spear",
    "state": "skill",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monavelrisk",
    "package": "monavelrisk-sword",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "monavelrisk",
    "package": "monavelrisk-sword",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monavelrisk",
    "package": "monavelrisk-sword",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": [
          25
        ]
      },
      {
        "clip": "attack2",
        "loop": false,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": [
          25
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "monavelrisk",
    "package": "monavelrisk-sword",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 27,
        "step": 1,
        "durationSeconds": 0.7428571428571429,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "monavelrisk",
    "package": "monavelrisk-sword",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monavelrisk",
    "package": "monavelrisk-sword",
    "state": "skill",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monbabyhulk",
    "package": "monbabyhulk",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "monbabyhulk",
    "package": "monbabyhulk",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monbabyhulk",
    "package": "monbabyhulk",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": [
          15,
          27
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "monbabyhulk",
    "package": "monbabyhulk",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 21,
        "step": 1,
        "durationSeconds": 0.5714285714285714,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "monbabyhulk",
    "package": "monbabyhulk",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monbabyhulk",
    "package": "monbabyhulk",
    "state": "skill",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monbagon",
    "package": "monbagon-a",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 51,
        "step": 1,
        "durationSeconds": 1.4285714285714286,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "monbagon",
    "package": "monbagon-a",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monbagon",
    "package": "monbagon-a",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 51,
        "step": 1,
        "durationSeconds": 1.4285714285714286,
        "eventFrames": [
          19,
          29
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "monbagon",
    "package": "monbagon-a",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 17,
        "step": 1,
        "durationSeconds": 0.45714285714285713,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "monbagon",
    "package": "monbagon-a",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monbagon",
    "package": "monbagon-a",
    "state": "skill",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monbagon",
    "package": "monbagon-b",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 51,
        "step": 1,
        "durationSeconds": 1.4285714285714286,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "monbagon",
    "package": "monbagon-b",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monbagon",
    "package": "monbagon-b",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 51,
        "step": 1,
        "durationSeconds": 1.4285714285714286,
        "eventFrames": [
          19,
          29
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "monbagon",
    "package": "monbagon-b",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 17,
        "step": 1,
        "durationSeconds": 0.45714285714285713,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "monbagon",
    "package": "monbagon-b",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monbagon",
    "package": "monbagon-b",
    "state": "skill",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monbagon",
    "package": "monbagon-boss",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 51,
        "step": 1,
        "durationSeconds": 1.4285714285714286,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "monbagon",
    "package": "monbagon-boss",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monbagon",
    "package": "monbagon-boss",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 51,
        "step": 1,
        "durationSeconds": 1.4285714285714286,
        "eventFrames": [
          19,
          29
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "monbagon",
    "package": "monbagon-boss",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 17,
        "step": 1,
        "durationSeconds": 0.45714285714285713,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "monbagon",
    "package": "monbagon-boss",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monbagon",
    "package": "monbagon-boss",
    "state": "skill",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monbeechief",
    "package": "monbeechief",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 31,
        "step": 1,
        "durationSeconds": 0.8571428571428571,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "monbeechief",
    "package": "monbeechief",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monbeechief",
    "package": "monbeechief",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": [
          21
        ]
      },
      {
        "clip": "attack2",
        "loop": false,
        "samples": 51,
        "step": 1,
        "durationSeconds": 1.4285714285714286,
        "eventFrames": [
          15,
          37
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "monbeechief",
    "package": "monbeechief",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 21,
        "step": 1,
        "durationSeconds": 0.5714285714285714,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "monbeechief",
    "package": "monbeechief",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monbeechief",
    "package": "monbeechief",
    "state": "skill",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monbeedog",
    "package": "monbeedog",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 31,
        "step": 1,
        "durationSeconds": 0.8571428571428571,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "monbeedog",
    "package": "monbeedog",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monbeedog",
    "package": "monbeedog",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 51,
        "step": 1,
        "durationSeconds": 1.4285714285714286,
        "eventFrames": [
          20
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "monbeedog",
    "package": "monbeedog",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 21,
        "step": 1,
        "durationSeconds": 0.5714285714285714,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "monbeedog",
    "package": "monbeedog",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monbeedog",
    "package": "monbeedog",
    "state": "skill",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monberserker",
    "package": "monberserker",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 51,
        "step": 1,
        "durationSeconds": 1.4285714285714286,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "monberserker",
    "package": "monberserker",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monberserker",
    "package": "monberserker",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 38,
        "step": 1,
        "durationSeconds": 1.0571428571428572,
        "eventFrames": [
          20
        ]
      },
      {
        "clip": "attack2",
        "loop": false,
        "samples": 56,
        "step": 1,
        "durationSeconds": 1.5714285714285714,
        "eventFrames": [
          32
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "monberserker",
    "package": "monberserker",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 21,
        "step": 1,
        "durationSeconds": 0.5714285714285714,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "monberserker",
    "package": "monberserker",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monberserker",
    "package": "monberserker",
    "state": "skill",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monburntree",
    "package": "monburntree",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 31,
        "step": 1,
        "durationSeconds": 0.8571428571428571,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "monburntree",
    "package": "monburntree",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monburntree",
    "package": "monburntree",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 31,
        "step": 1,
        "durationSeconds": 0.8571428571428571,
        "eventFrames": [
          16
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "monburntree",
    "package": "monburntree",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 21,
        "step": 1,
        "durationSeconds": 0.5714285714285714,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "monburntree",
    "package": "monburntree",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monburntree",
    "package": "monburntree",
    "state": "skill",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "moncavemummy",
    "package": "moncavemummy",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "moncavemummy",
    "package": "moncavemummy",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "moncavemummy",
    "package": "moncavemummy",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": [
          16
        ]
      },
      {
        "clip": "attack2",
        "loop": false,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": [
          18
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "moncavemummy",
    "package": "moncavemummy",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 26,
        "step": 1,
        "durationSeconds": 0.7142857142857143,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "moncavemummy",
    "package": "moncavemummy",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "moncavemummy",
    "package": "moncavemummy",
    "state": "skill",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "skill",
        "loop": false,
        "samples": 51,
        "step": 1,
        "durationSeconds": 1.4285714285714286,
        "eventFrames": [
          15,
          20,
          25
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "mondawlin",
    "package": "mondawlin",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "mondawlin",
    "package": "mondawlin",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "mondawlin",
    "package": "mondawlin",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 45,
        "step": 1,
        "durationSeconds": 1.2571428571428571,
        "eventFrames": [
          16
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "mondawlin",
    "package": "mondawlin",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 27,
        "step": 1,
        "durationSeconds": 0.7428571428571429,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "mondawlin",
    "package": "mondawlin",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "mondawlin",
    "package": "mondawlin",
    "state": "skill",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "mondirebee",
    "package": "mondirebee",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 31,
        "step": 1,
        "durationSeconds": 0.8571428571428571,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "mondirebee",
    "package": "mondirebee",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "mondirebee",
    "package": "mondirebee",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": [
          21
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "mondirebee",
    "package": "mondirebee",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 21,
        "step": 1,
        "durationSeconds": 0.5714285714285714,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "mondirebee",
    "package": "mondirebee",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "mondirebee",
    "package": "mondirebee",
    "state": "skill",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "mondmachine",
    "package": "mondmachine",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 31,
        "step": 1,
        "durationSeconds": 0.8571428571428571,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "mondmachine",
    "package": "mondmachine",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "mondmachine",
    "package": "mondmachine",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": [
          20
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "mondmachine",
    "package": "mondmachine",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 21,
        "step": 1,
        "durationSeconds": 0.5714285714285714,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "mondmachine",
    "package": "mondmachine",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "mondmachine",
    "package": "mondmachine",
    "state": "skill",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "skill",
        "loop": false,
        "samples": 51,
        "step": 1,
        "durationSeconds": 1.4285714285714286,
        "eventFrames": [
          11,
          16,
          21,
          26
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "monegan",
    "package": "monegan",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 31,
        "step": 1,
        "durationSeconds": 0.8571428571428571,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "monegan",
    "package": "monegan",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monegan",
    "package": "monegan",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 31,
        "step": 1,
        "durationSeconds": 0.8571428571428571,
        "eventFrames": [
          19
        ]
      },
      {
        "clip": "attack2",
        "loop": false,
        "samples": 31,
        "step": 1,
        "durationSeconds": 0.8571428571428571,
        "eventFrames": [
          20
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "monegan",
    "package": "monegan",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 21,
        "step": 1,
        "durationSeconds": 0.5714285714285714,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "monegan",
    "package": "monegan",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monegan",
    "package": "monegan",
    "state": "skill",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "moneye",
    "package": "eye",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 31,
        "step": 1,
        "durationSeconds": 0.8571428571428571,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "moneye",
    "package": "eye",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "moneye",
    "package": "eye",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": [
          16
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "moneye",
    "package": "eye",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 23,
        "step": 1,
        "durationSeconds": 0.6285714285714286,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "moneye",
    "package": "eye",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "moneye",
    "package": "eye",
    "state": "skill",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monfury",
    "package": "monfury",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "monfury",
    "package": "monfury",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monfury",
    "package": "monfury",
    "state": "attack",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monfury",
    "package": "monfury",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 21,
        "step": 1,
        "durationSeconds": 0.5714285714285714,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "monfury",
    "package": "monfury",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monfury",
    "package": "monfury",
    "state": "skill",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monhauntplant",
    "package": "monhauntmaple",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "monhauntplant",
    "package": "monhauntmaple",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monhauntplant",
    "package": "monhauntmaple",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": [
          20
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "monhauntplant",
    "package": "monhauntmaple",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 31,
        "step": 1,
        "durationSeconds": 0.8571428571428571,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "monhauntplant",
    "package": "monhauntmaple",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monhauntplant",
    "package": "monhauntmaple",
    "state": "skill",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monhauntplant",
    "package": "monhauntplant",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "monhauntplant",
    "package": "monhauntplant",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monhauntplant",
    "package": "monhauntplant",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": [
          20
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "monhauntplant",
    "package": "monhauntplant",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 31,
        "step": 1,
        "durationSeconds": 0.8571428571428571,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "monhauntplant",
    "package": "monhauntplant",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monhauntplant",
    "package": "monhauntplant",
    "state": "skill",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monheavygoblin",
    "package": "monheavygoblin",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "monheavygoblin",
    "package": "monheavygoblin",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monheavygoblin",
    "package": "monheavygoblin",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 51,
        "step": 1,
        "durationSeconds": 1.4285714285714286,
        "eventFrames": [
          14,
          36
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "monheavygoblin",
    "package": "monheavygoblin",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 21,
        "step": 1,
        "durationSeconds": 0.5714285714285714,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "monheavygoblin",
    "package": "monheavygoblin",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monheavygoblin",
    "package": "monheavygoblin",
    "state": "skill",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "skill",
        "loop": false,
        "samples": 61,
        "step": 1,
        "durationSeconds": 1.7142857142857142,
        "eventFrames": [
          40
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "monhobsanta",
    "package": "monhobsanta",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "monhobsanta",
    "package": "monhobsanta",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monhobsanta",
    "package": "monhobsanta",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": [
          18
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "monhobsanta",
    "package": "monhobsanta",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 21,
        "step": 1,
        "durationSeconds": 0.5714285714285714,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "monhobsanta",
    "package": "monhobsanta",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monhobsanta",
    "package": "monhobsanta",
    "state": "skill",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monigad",
    "package": "monigad",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "monigad",
    "package": "monigad",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monigad",
    "package": "monigad",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": [
          25
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "monigad",
    "package": "monigad",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 21,
        "step": 1,
        "durationSeconds": 0.5714285714285714,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "monigad",
    "package": "monigad",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monigad",
    "package": "monigad",
    "state": "skill",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "skill",
        "loop": false,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": [
          18
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "monkingspider",
    "package": "ks",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 71,
        "step": 1,
        "durationSeconds": 2,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "monkingspider",
    "package": "ks",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monkingspider",
    "package": "ks",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 51,
        "step": 1,
        "durationSeconds": 1.4285714285714286,
        "eventFrames": [
          33
        ]
      },
      {
        "clip": "attack2",
        "loop": false,
        "samples": 51,
        "step": 1,
        "durationSeconds": 1.4285714285714286,
        "eventFrames": [
          19
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "monkingspider",
    "package": "ks",
    "state": "damage",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monkingspider",
    "package": "ks",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monkingspider",
    "package": "ks",
    "state": "skill",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "skill",
        "loop": false,
        "samples": 51,
        "step": 1,
        "durationSeconds": 1.4285714285714286,
        "eventFrames": [
          24
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "monmetron",
    "package": "monmetron",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 31,
        "step": 1,
        "durationSeconds": 0.8571428571428571,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "monmetron",
    "package": "monmetron",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monmetron",
    "package": "monmetron",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 51,
        "step": 1,
        "durationSeconds": 1.4285714285714286,
        "eventFrames": [
          16,
          34
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "monmetron",
    "package": "monmetron",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 21,
        "step": 1,
        "durationSeconds": 0.5714285714285714,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "monmetron",
    "package": "monmetron",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monmetron",
    "package": "monmetron",
    "state": "skill",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "skill",
        "loop": false,
        "samples": 51,
        "step": 1,
        "durationSeconds": 1.4285714285714286,
        "eventFrames": [
          20,
          30,
          40
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "monmightygoblin",
    "package": "monmightygoblin",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "monmightygoblin",
    "package": "monmightygoblin",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monmightygoblin",
    "package": "monmightygoblin",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": [
          18
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "monmightygoblin",
    "package": "monmightygoblin",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 21,
        "step": 1,
        "durationSeconds": 0.5714285714285714,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "monmightygoblin",
    "package": "monmightygoblin",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monmightygoblin",
    "package": "monmightygoblin",
    "state": "skill",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "skill",
        "loop": false,
        "samples": 51,
        "step": 1,
        "durationSeconds": 1.4285714285714286,
        "eventFrames": [
          14,
          36
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "monmokova",
    "package": "mokova",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 121,
        "step": 1,
        "durationSeconds": 3.4285714285714284,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "monmokova",
    "package": "mokova",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monmokova",
    "package": "mokova",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 44,
        "step": 1,
        "durationSeconds": 1.2285714285714286,
        "eventFrames": [
          16
        ]
      },
      {
        "clip": "attack2",
        "loop": false,
        "samples": 46,
        "step": 1,
        "durationSeconds": 1.2857142857142858,
        "eventFrames": [
          15
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "monmokova",
    "package": "mokova",
    "state": "damage",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monmokova",
    "package": "mokova",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monmokova",
    "package": "mokova",
    "state": "skill",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "skill",
        "loop": false,
        "samples": 56,
        "step": 1,
        "durationSeconds": 1.5714285714285714,
        "eventFrames": [
          16
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "monmudy",
    "package": "monmudy",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 44,
        "step": 1,
        "durationSeconds": 1.2285714285714286,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "monmudy",
    "package": "monmudy",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monmudy",
    "package": "monmudy",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 51,
        "step": 1,
        "durationSeconds": 1.4285714285714286,
        "eventFrames": [
          30
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "monmudy",
    "package": "monmudy",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 19,
        "step": 1,
        "durationSeconds": 0.5142857142857142,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "monmudy",
    "package": "monmudy",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monmudy",
    "package": "monmudy",
    "state": "skill",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monmudy",
    "package": "monmudyjel",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 44,
        "step": 1,
        "durationSeconds": 1.2285714285714286,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "monmudy",
    "package": "monmudyjel",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monmudy",
    "package": "monmudyjel",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 39,
        "step": 1,
        "durationSeconds": 1.0857142857142856,
        "eventFrames": [
          30
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "monmudy",
    "package": "monmudyjel",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 19,
        "step": 1,
        "durationSeconds": 0.5142857142857142,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "monmudy",
    "package": "monmudyjel",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monmudy",
    "package": "monmudyjel",
    "state": "skill",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monmummy",
    "package": "monmummy",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 51,
        "step": 1,
        "durationSeconds": 1.4285714285714286,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "monmummy",
    "package": "monmummy",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monmummy",
    "package": "monmummy",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 35,
        "step": 1,
        "durationSeconds": 0.9714285714285714,
        "eventFrames": [
          12
        ]
      },
      {
        "clip": "attack2",
        "loop": false,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": [
          19
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "monmummy",
    "package": "monmummy",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 20,
        "step": 1,
        "durationSeconds": 0.5428571428571428,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "monmummy",
    "package": "monmummy",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monmummy",
    "package": "monmummy",
    "state": "skill",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monnazz",
    "package": "monnazz",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "monnazz",
    "package": "monnazz",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monnazz",
    "package": "monnazz",
    "state": "attack",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monnazz",
    "package": "monnazz",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 21,
        "step": 1,
        "durationSeconds": 0.5714285714285714,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "monnazz",
    "package": "monnazz",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monnazz",
    "package": "monnazz",
    "state": "skill",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "skill",
        "loop": false,
        "samples": 35,
        "step": 1,
        "durationSeconds": 0.9714285714285714,
        "eventFrames": [
          18
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "monnazz-1",
    "package": "monnazz-1",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "monnazz-1",
    "package": "monnazz-1",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monnazz-1",
    "package": "monnazz-1",
    "state": "attack",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monnazz-1",
    "package": "monnazz-1",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 21,
        "step": 1,
        "durationSeconds": 0.5714285714285714,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "monnazz-1",
    "package": "monnazz-1",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monnazz-1",
    "package": "monnazz-1",
    "state": "skill",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "skill",
        "loop": false,
        "samples": 35,
        "step": 1,
        "durationSeconds": 0.9714285714285714,
        "eventFrames": [
          18
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "monomicron",
    "package": "monomicron",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "monomicron",
    "package": "monomicron",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monomicron",
    "package": "monomicron",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": [
          19
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "monomicron",
    "package": "monomicron",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 21,
        "step": 1,
        "durationSeconds": 0.5714285714285714,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "monomicron",
    "package": "monomicron",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monomicron",
    "package": "monomicron",
    "state": "skill",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "skill",
        "loop": false,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": [
          24
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "monomicron-1",
    "package": "monomicron-1",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "monomicron-1",
    "package": "monomicron-1",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monomicron-1",
    "package": "monomicron-1",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": [
          19
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "monomicron-1",
    "package": "monomicron-1",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 21,
        "step": 1,
        "durationSeconds": 0.5714285714285714,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "monomicron-1",
    "package": "monomicron-1",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monomicron-1",
    "package": "monomicron-1",
    "state": "skill",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "skill",
        "loop": false,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": [
          24
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "monplant",
    "package": "mudygolem",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 51,
        "step": 1,
        "durationSeconds": 1.4285714285714286,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "monplant",
    "package": "mudygolem",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monplant",
    "package": "mudygolem",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": [
          17
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "monplant",
    "package": "mudygolem",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 21,
        "step": 1,
        "durationSeconds": 0.5714285714285714,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "monplant",
    "package": "mudygolem",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monplant",
    "package": "mudygolem",
    "state": "skill",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monrafra",
    "package": "monrafra",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 31,
        "step": 1,
        "durationSeconds": 0.8571428571428571,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "monrafra",
    "package": "monrafra",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monrafra",
    "package": "monrafra",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 31,
        "step": 1,
        "durationSeconds": 0.8571428571428571,
        "eventFrames": [
          14
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "monrafra",
    "package": "monrafra",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 21,
        "step": 1,
        "durationSeconds": 0.5714285714285714,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "monrafra",
    "package": "monrafra",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monrafra",
    "package": "monrafra",
    "state": "skill",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monratoo-1",
    "package": "monratoo-1",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 31,
        "step": 1,
        "durationSeconds": 0.8571428571428571,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "monratoo-1",
    "package": "monratoo-1",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monratoo-1",
    "package": "monratoo-1",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": [
          22
        ]
      },
      {
        "clip": "attack2",
        "loop": false,
        "samples": 51,
        "step": 1,
        "durationSeconds": 1.4285714285714286,
        "eventFrames": [
          26
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "monratoo-1",
    "package": "monratoo-1",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 21,
        "step": 1,
        "durationSeconds": 0.5714285714285714,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "monratoo-1",
    "package": "monratoo-1",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monratoo-1",
    "package": "monratoo-1",
    "state": "skill",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "skill",
        "loop": false,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": [
          19
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "monrebi",
    "package": "monrebi",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 31,
        "step": 1,
        "durationSeconds": 0.8571428571428571,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "monrebi",
    "package": "monrebi",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monrebi",
    "package": "monrebi",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": [
          25
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "monrebi",
    "package": "monrebi",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 21,
        "step": 1,
        "durationSeconds": 0.5714285714285714,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "monrebi",
    "package": "monrebi",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monrebi",
    "package": "monrebi",
    "state": "skill",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monrebi",
    "package": "monrebi-1",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 31,
        "step": 1,
        "durationSeconds": 0.8571428571428571,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "monrebi",
    "package": "monrebi-1",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monrebi",
    "package": "monrebi-1",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": [
          25
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "monrebi",
    "package": "monrebi-1",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 21,
        "step": 1,
        "durationSeconds": 0.5714285714285714,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "monrebi",
    "package": "monrebi-1",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monrebi",
    "package": "monrebi-1",
    "state": "skill",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monrebion",
    "package": "monrebion",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 31,
        "step": 1,
        "durationSeconds": 0.8571428571428571,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "monrebion",
    "package": "monrebion",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monrebion",
    "package": "monrebion",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 31,
        "step": 1,
        "durationSeconds": 0.8571428571428571,
        "eventFrames": [
          18
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "monrebion",
    "package": "monrebion",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 21,
        "step": 1,
        "durationSeconds": 0.5714285714285714,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "monrebion",
    "package": "monrebion",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monrebion",
    "package": "monrebion",
    "state": "skill",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monsarcher",
    "package": "monsarcher",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "monsarcher",
    "package": "monsarcher",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monsarcher",
    "package": "monsarcher",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": [
          28
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "monsarcher",
    "package": "monsarcher",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 31,
        "step": 1,
        "durationSeconds": 0.8571428571428571,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "monsarcher",
    "package": "monsarcher",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monsarcher",
    "package": "monsarcher",
    "state": "skill",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monsen",
    "package": "monsen",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 31,
        "step": 1,
        "durationSeconds": 0.8571428571428571,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "monsen",
    "package": "monsen",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monsen",
    "package": "monsen",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 31,
        "step": 1,
        "durationSeconds": 0.8571428571428571,
        "eventFrames": [
          24
        ]
      },
      {
        "clip": "attack2",
        "loop": false,
        "samples": 31,
        "step": 1,
        "durationSeconds": 0.8571428571428571,
        "eventFrames": [
          19
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "monsen",
    "package": "monsen",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 21,
        "step": 1,
        "durationSeconds": 0.5714285714285714,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "monsen",
    "package": "monsen",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monsen",
    "package": "monsen",
    "state": "skill",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monseto",
    "package": "seto",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 81,
        "step": 1,
        "durationSeconds": 2.2857142857142856,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "monseto",
    "package": "seto",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monseto",
    "package": "seto",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 51,
        "step": 1,
        "durationSeconds": 1.4285714285714286,
        "eventFrames": [
          11
        ]
      },
      {
        "clip": "attack2",
        "loop": false,
        "samples": 51,
        "step": 1,
        "durationSeconds": 1.4285714285714286,
        "eventFrames": [
          14
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "monseto",
    "package": "seto",
    "state": "damage",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monseto",
    "package": "seto",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monseto",
    "package": "seto",
    "state": "skill",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "skill",
        "loop": false,
        "samples": 55,
        "step": 1,
        "durationSeconds": 1.542857142857143,
        "eventFrames": [
          16
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "monsguard",
    "package": "mondoomguard",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "monsguard",
    "package": "mondoomguard",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monsguard",
    "package": "mondoomguard",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": [
          17
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "monsguard",
    "package": "mondoomguard",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 31,
        "step": 1,
        "durationSeconds": 0.8571428571428571,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "monsguard",
    "package": "mondoomguard",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monsguard",
    "package": "mondoomguard",
    "state": "skill",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "skill",
        "loop": false,
        "samples": 61,
        "step": 1,
        "durationSeconds": 1.7142857142857142,
        "eventFrames": [
          16,
          39
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "monsguard",
    "package": "monhauntguard",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "monsguard",
    "package": "monhauntguard",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monsguard",
    "package": "monhauntguard",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": [
          21
        ]
      },
      {
        "clip": "attack2",
        "loop": false,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": [
          20
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "monsguard",
    "package": "monhauntguard",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 31,
        "step": 1,
        "durationSeconds": 0.8571428571428571,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "monsguard",
    "package": "monhauntguard",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monsguard",
    "package": "monhauntguard",
    "state": "skill",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monshadow",
    "package": "monshadow",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "monshadow",
    "package": "monshadow",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monshadow",
    "package": "monshadow",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": [
          16,
          29
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "monshadow",
    "package": "monshadow",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 23,
        "step": 1,
        "durationSeconds": 0.6285714285714286,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "monshadow",
    "package": "monshadow",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monshadow",
    "package": "monshadow",
    "state": "skill",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monshadow-1",
    "package": "monshadow-1",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "monshadow-1",
    "package": "monshadow-1",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monshadow-1",
    "package": "monshadow-1",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": [
          16,
          29
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "monshadow-1",
    "package": "monshadow-1",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 23,
        "step": 1,
        "durationSeconds": 0.6285714285714286,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "monshadow-1",
    "package": "monshadow-1",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monshadow-1",
    "package": "monshadow-1",
    "state": "skill",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "skill",
        "loop": false,
        "samples": 61,
        "step": 1,
        "durationSeconds": 1.7142857142857142,
        "eventFrames": [
          31
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "monskeleton",
    "package": "monskeleton-a",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "monskeleton",
    "package": "monskeleton-a",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monskeleton",
    "package": "monskeleton-a",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": [
          15
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "monskeleton",
    "package": "monskeleton-a",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 31,
        "step": 1,
        "durationSeconds": 0.8571428571428571,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "monskeleton",
    "package": "monskeleton-a",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monskeleton",
    "package": "monskeleton-a",
    "state": "skill",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monskeleton",
    "package": "monskeleton-b",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "monskeleton",
    "package": "monskeleton-b",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monskeleton",
    "package": "monskeleton-b",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": [
          15
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "monskeleton",
    "package": "monskeleton-b",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 31,
        "step": 1,
        "durationSeconds": 0.8571428571428571,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "monskeleton",
    "package": "monskeleton-b",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monskeleton",
    "package": "monskeleton-b",
    "state": "skill",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monsknight",
    "package": "monsknight",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "monsknight",
    "package": "monsknight",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monsknight",
    "package": "monsknight",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": [
          13,
          26
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "monsknight",
    "package": "monsknight",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 31,
        "step": 1,
        "durationSeconds": 0.8571428571428571,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "monsknight",
    "package": "monsknight",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monsknight",
    "package": "monsknight",
    "state": "skill",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monsknight",
    "package": "monsknight-b",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "monsknight",
    "package": "monsknight-b",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monsknight",
    "package": "monsknight-b",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": [
          13,
          26
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "monsknight",
    "package": "monsknight-b",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 31,
        "step": 1,
        "durationSeconds": 0.8571428571428571,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "monsknight",
    "package": "monsknight-b",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monsknight",
    "package": "monsknight-b",
    "state": "skill",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monsliver",
    "package": "monsliver",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 45,
        "step": 1,
        "durationSeconds": 1.2571428571428571,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "monsliver",
    "package": "monsliver",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monsliver",
    "package": "monsliver",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 37,
        "step": 1,
        "durationSeconds": 1.0285714285714285,
        "eventFrames": [
          18
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "monsliver",
    "package": "monsliver",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 21,
        "step": 1,
        "durationSeconds": 0.5714285714285714,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "monsliver",
    "package": "monsliver",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monsliver",
    "package": "monsliver",
    "state": "skill",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monsrazorarcher",
    "package": "monsrazorarcher",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "monsrazorarcher",
    "package": "monsrazorarcher",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monsrazorarcher",
    "package": "monsrazorarcher",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": [
          28
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "monsrazorarcher",
    "package": "monsrazorarcher",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 31,
        "step": 1,
        "durationSeconds": 0.8571428571428571,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "monsrazorarcher",
    "package": "monsrazorarcher",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monsrazorarcher",
    "package": "monsrazorarcher",
    "state": "skill",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monstonegolem",
    "package": "monstonegolem",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "monstonegolem",
    "package": "monstonegolem",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monstonegolem",
    "package": "monstonegolem",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 51,
        "step": 1,
        "durationSeconds": 1.4285714285714286,
        "eventFrames": [
          15,
          35
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "monstonegolem",
    "package": "monstonegolem",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 21,
        "step": 1,
        "durationSeconds": 0.5714285714285714,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "monstonegolem",
    "package": "monstonegolem",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monstonegolem",
    "package": "monstonegolem",
    "state": "skill",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "skill",
        "loop": false,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": [
          20
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "monstygianlord",
    "package": "monstygianlord",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "monstygianlord",
    "package": "monstygianlord",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monstygianlord",
    "package": "monstygianlord",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": [
          20
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "monstygianlord",
    "package": "monstygianlord",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 21,
        "step": 1,
        "durationSeconds": 0.5714285714285714,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "monstygianlord",
    "package": "monstygianlord",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monstygianlord",
    "package": "monstygianlord",
    "state": "skill",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "skill",
        "loop": false,
        "samples": 61,
        "step": 1,
        "durationSeconds": 1.7142857142857142,
        "eventFrames": [
          10,
          40
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "monstygianlord-1",
    "package": "monstygianlord-1",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "monstygianlord-1",
    "package": "monstygianlord-1",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monstygianlord-1",
    "package": "monstygianlord-1",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": [
          20
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "monstygianlord-1",
    "package": "monstygianlord-1",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 21,
        "step": 1,
        "durationSeconds": 0.5714285714285714,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "monstygianlord-1",
    "package": "monstygianlord-1",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monstygianlord-1",
    "package": "monstygianlord-1",
    "state": "skill",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "skill",
        "loop": false,
        "samples": 61,
        "step": 1,
        "durationSeconds": 1.7142857142857142,
        "eventFrames": [
          10,
          40
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "monswarrior",
    "package": "monswarrior",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "monswarrior",
    "package": "monswarrior",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monswarrior",
    "package": "monswarrior",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": [
          17
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "monswarrior",
    "package": "monswarrior",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 31,
        "step": 1,
        "durationSeconds": 0.8571428571428571,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "monswarrior",
    "package": "monswarrior",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monswarrior",
    "package": "monswarrior",
    "state": "skill",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "montempleguard",
    "package": "templeguard",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 61,
        "step": 1,
        "durationSeconds": 1.7142857142857142,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "montempleguard",
    "package": "templeguard",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "montempleguard",
    "package": "templeguard",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 51,
        "step": 1,
        "durationSeconds": 1.4285714285714286,
        "eventFrames": [
          18
        ]
      },
      {
        "clip": "attack2",
        "loop": false,
        "samples": 51,
        "step": 1,
        "durationSeconds": 1.4285714285714286,
        "eventFrames": [
          14
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "montempleguard",
    "package": "templeguard",
    "state": "damage",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "montempleguard",
    "package": "templeguard",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "montempleguard",
    "package": "templeguard",
    "state": "skill",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "skill",
        "loop": false,
        "samples": 51,
        "step": 1,
        "durationSeconds": 1.4285714285714286,
        "eventFrames": [
          16
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "monthorncrowler",
    "package": "monthorncrowler",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 31,
        "step": 1,
        "durationSeconds": 0.8571428571428571,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "monthorncrowler",
    "package": "monthorncrowler",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monthorncrowler",
    "package": "monthorncrowler",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": [
          13,
          27
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "monthorncrowler",
    "package": "monthorncrowler",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 21,
        "step": 1,
        "durationSeconds": 0.5714285714285714,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "monthorncrowler",
    "package": "monthorncrowler",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monthorncrowler",
    "package": "monthorncrowler",
    "state": "skill",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "skill",
        "loop": false,
        "samples": 31,
        "step": 1,
        "durationSeconds": 0.8571428571428571,
        "eventFrames": [
          14
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "monwitch",
    "package": "monwitch",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 44,
        "step": 1,
        "durationSeconds": 1.2285714285714286,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "monwitch",
    "package": "monwitch",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monwitch",
    "package": "monwitch",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 36,
        "step": 1,
        "durationSeconds": 1,
        "eventFrames": [
          18
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "monwitch",
    "package": "monwitch",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 23,
        "step": 1,
        "durationSeconds": 0.6285714285714286,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "monwitch",
    "package": "monwitch",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monwitch",
    "package": "monwitch",
    "state": "skill",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "skill",
        "loop": false,
        "samples": 33,
        "step": 1,
        "durationSeconds": 0.9142857142857143,
        "eventFrames": [
          22
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "monwitch",
    "package": "monwitch1",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 44,
        "step": 1,
        "durationSeconds": 1.2285714285714286,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "monwitch",
    "package": "monwitch1",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monwitch",
    "package": "monwitch1",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 36,
        "step": 1,
        "durationSeconds": 1,
        "eventFrames": [
          18
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "monwitch",
    "package": "monwitch1",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 23,
        "step": 1,
        "durationSeconds": 0.6285714285714286,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "monwitch",
    "package": "monwitch1",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monwitch",
    "package": "monwitch1",
    "state": "skill",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "skill",
        "loop": false,
        "samples": 33,
        "step": 1,
        "durationSeconds": 0.9142857142857143,
        "eventFrames": [
          22
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "monwitch",
    "package": "monwitch2",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 44,
        "step": 1,
        "durationSeconds": 1.2285714285714286,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "monwitch",
    "package": "monwitch2",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monwitch",
    "package": "monwitch2",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 36,
        "step": 1,
        "durationSeconds": 1,
        "eventFrames": [
          18
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "monwitch",
    "package": "monwitch2",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 23,
        "step": 1,
        "durationSeconds": 0.6285714285714286,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "monwitch",
    "package": "monwitch2",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monwitch",
    "package": "monwitch2",
    "state": "skill",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "skill",
        "loop": false,
        "samples": 33,
        "step": 1,
        "durationSeconds": 0.9142857142857143,
        "eventFrames": [
          22
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "morgon",
    "package": "morgon",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 31,
        "step": 1,
        "durationSeconds": 0.8571428571428571,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "morgon",
    "package": "morgon",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "morgon",
    "package": "morgon",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 51,
        "step": 1,
        "durationSeconds": 1.4285714285714286,
        "eventFrames": [
          24
        ]
      },
      {
        "clip": "attack2",
        "loop": false,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": [
          25
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "morgon",
    "package": "morgon",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 31,
        "step": 1,
        "durationSeconds": 0.8571428571428571,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "morgon",
    "package": "morgon",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "morgon",
    "package": "morgon",
    "state": "skill",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "skill",
        "loop": false,
        "samples": 66,
        "step": 1,
        "durationSeconds": 1.8571428571428572,
        "eventFrames": [
          40
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "morgon",
    "package": "morgonia",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 31,
        "step": 1,
        "durationSeconds": 0.8571428571428571,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "morgon",
    "package": "morgonia",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "morgon",
    "package": "morgonia",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 51,
        "step": 1,
        "durationSeconds": 1.4285714285714286,
        "eventFrames": [
          24
        ]
      },
      {
        "clip": "attack2",
        "loop": false,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": [
          25
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "morgon",
    "package": "morgonia",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 31,
        "step": 1,
        "durationSeconds": 0.8571428571428571,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "morgon",
    "package": "morgonia",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "morgon",
    "package": "morgonia",
    "state": "skill",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "skill",
        "loop": false,
        "samples": 66,
        "step": 1,
        "durationSeconds": 1.8571428571428572,
        "eventFrames": [
          40
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "mountain",
    "package": "b_mountain",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 51,
        "step": 1,
        "durationSeconds": 1.4285714285714286,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "mountain",
    "package": "b_mountain",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "mountain",
    "package": "b_mountain",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 46,
        "step": 1,
        "durationSeconds": 1.2857142857142858,
        "eventFrames": [
          30
        ]
      },
      {
        "clip": "attack2",
        "loop": false,
        "samples": 46,
        "step": 1,
        "durationSeconds": 1.2857142857142858,
        "eventFrames": [
          30
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "mountain",
    "package": "b_mountain",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 26,
        "step": 1,
        "durationSeconds": 0.7142857142857143,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "mountain",
    "package": "b_mountain",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "mountain",
    "package": "b_mountain",
    "state": "skill",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "skill",
        "loop": false,
        "samples": 46,
        "step": 1,
        "durationSeconds": 1.2857142857142858,
        "eventFrames": [
          31
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "mountain",
    "package": "mountain",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 51,
        "step": 1,
        "durationSeconds": 1.4285714285714286,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "mountain",
    "package": "mountain",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "mountain",
    "package": "mountain",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 46,
        "step": 1,
        "durationSeconds": 1.2857142857142858,
        "eventFrames": [
          30
        ]
      },
      {
        "clip": "attack2",
        "loop": false,
        "samples": 46,
        "step": 1,
        "durationSeconds": 1.2857142857142858,
        "eventFrames": [
          30
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "mountain",
    "package": "mountain",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 26,
        "step": 1,
        "durationSeconds": 0.7142857142857143,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "mountain",
    "package": "mountain",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "mountain",
    "package": "mountain",
    "state": "skill",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "skill",
        "loop": false,
        "samples": 46,
        "step": 1,
        "durationSeconds": 1.2857142857142858,
        "eventFrames": [
          31
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "mouse",
    "package": "mouse",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 31,
        "step": 1,
        "durationSeconds": 0.8571428571428571,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "mouse",
    "package": "mouse",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "mouse",
    "package": "mouse",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": [
          18
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "mouse",
    "package": "mouse",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 17,
        "step": 1,
        "durationSeconds": 0.45714285714285713,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "mouse",
    "package": "mouse",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "mouse",
    "package": "mouse",
    "state": "skill",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "mystic",
    "package": "mystic",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 31,
        "step": 1,
        "durationSeconds": 0.8571428571428571,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "mystic",
    "package": "mystic",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "mystic",
    "package": "mystic",
    "state": "attack",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "mystic",
    "package": "mystic",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 31,
        "step": 1,
        "durationSeconds": 0.8571428571428571,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "mystic",
    "package": "mystic",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "mystic",
    "package": "mystic",
    "state": "skill",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "skill",
        "loop": false,
        "samples": 49,
        "step": 1,
        "durationSeconds": 1.3714285714285714,
        "eventFrames": [
          10
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "nazsenior",
    "package": "nazsenior",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "nazsenior",
    "package": "nazsenior",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "nazsenior",
    "package": "nazsenior",
    "state": "attack",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "nazsenior",
    "package": "nazsenior",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 21,
        "step": 1,
        "durationSeconds": 0.5714285714285714,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "nazsenior",
    "package": "nazsenior",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "nazsenior",
    "package": "nazsenior",
    "state": "skill",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "skill",
        "loop": false,
        "samples": 35,
        "step": 1,
        "durationSeconds": 0.9714285714285714,
        "eventFrames": [
          18
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "niken",
    "package": "niken",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 51,
        "step": 1,
        "durationSeconds": 1.4285714285714286,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "niken",
    "package": "niken",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "niken",
    "package": "niken",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": [
          18
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "niken",
    "package": "niken",
    "state": "damage",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "niken",
    "package": "niken",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "niken",
    "package": "niken",
    "state": "skill",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "skill",
        "loop": false,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": [
          14
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "omu",
    "package": "omu",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 31,
        "step": 1,
        "durationSeconds": 0.8571428571428571,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "omu",
    "package": "omu",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "omu",
    "package": "omu",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 31,
        "step": 1,
        "durationSeconds": 0.8571428571428571,
        "eventFrames": [
          15
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "omu",
    "package": "omu",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 21,
        "step": 1,
        "durationSeconds": 0.5714285714285714,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "omu",
    "package": "omu",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "omu",
    "package": "omu",
    "state": "skill",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "pumpkinghost",
    "package": "pumpkinghost",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 61,
        "step": 1,
        "durationSeconds": 1.7142857142857142,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "pumpkinghost",
    "package": "pumpkinghost",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "pumpkinghost",
    "package": "pumpkinghost",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 36,
        "step": 1,
        "durationSeconds": 1,
        "eventFrames": [
          16
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "pumpkinghost",
    "package": "pumpkinghost",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 29,
        "step": 1,
        "durationSeconds": 0.8,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "pumpkinghost",
    "package": "pumpkinghost",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "pumpkinghost",
    "package": "pumpkinghost",
    "state": "skill",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "skill",
        "loop": false,
        "samples": 39,
        "step": 1,
        "durationSeconds": 1.0857142857142856,
        "eventFrames": [
          25
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "rampage",
    "package": "rampage",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 101,
        "step": 1,
        "durationSeconds": 2.857142857142857,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "rampage",
    "package": "rampage",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "rampage",
    "package": "rampage",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 39,
        "step": 1,
        "durationSeconds": 1.0857142857142856,
        "eventFrames": [
          17
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "rampage",
    "package": "rampage",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 25,
        "step": 1,
        "durationSeconds": 0.6857142857142857,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "rampage",
    "package": "rampage",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "rampage",
    "package": "rampage",
    "state": "skill",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "skill",
        "loop": false,
        "samples": 47,
        "step": 1,
        "durationSeconds": 1.3142857142857143,
        "eventFrames": [
          16
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "ruca",
    "package": "ruca",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 120,
        "step": 1,
        "durationSeconds": 3.4,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "ruca",
    "package": "ruca",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "ruca",
    "package": "ruca",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 52,
        "step": 1,
        "durationSeconds": 1.457142857142857,
        "eventFrames": [
          17
        ]
      },
      {
        "clip": "attack2",
        "loop": false,
        "samples": 51,
        "step": 1,
        "durationSeconds": 1.4285714285714286,
        "eventFrames": [
          17
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "ruca",
    "package": "ruca",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 43,
        "step": 1,
        "durationSeconds": 1.2,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "ruca",
    "package": "ruca",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "ruca",
    "package": "ruca",
    "state": "skill",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "skill",
        "loop": false,
        "samples": 50,
        "step": 1,
        "durationSeconds": 1.4,
        "eventFrames": [
          17
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "runicguardian",
    "package": "gurdian",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "runicguardian",
    "package": "gurdian",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "runicguardian",
    "package": "gurdian",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 51,
        "step": 1,
        "durationSeconds": 1.4285714285714286,
        "eventFrames": [
          24
        ]
      },
      {
        "clip": "attack2",
        "loop": false,
        "samples": 76,
        "step": 1,
        "durationSeconds": 2.142857142857143,
        "eventFrames": [
          50
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "runicguardian",
    "package": "gurdian",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 31,
        "step": 1,
        "durationSeconds": 0.8571428571428571,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "runicguardian",
    "package": "gurdian",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "runicguardian",
    "package": "gurdian",
    "state": "skill",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "skill",
        "loop": false,
        "samples": 166,
        "step": 1,
        "durationSeconds": 4.714285714285714,
        "eventFrames": [
          60
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "sadness",
    "package": "sadness",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "sadness",
    "package": "sadness",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "sadness",
    "package": "sadness",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 48,
        "step": 1,
        "durationSeconds": 1.3428571428571427,
        "eventFrames": [
          14
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "sadness",
    "package": "sadness",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 26,
        "step": 1,
        "durationSeconds": 0.7142857142857143,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "sadness",
    "package": "sadness",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "sadness",
    "package": "sadness",
    "state": "skill",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "skill",
        "loop": false,
        "samples": 71,
        "step": 1,
        "durationSeconds": 2,
        "eventFrames": [
          35
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "sealcrasher",
    "package": "sealcrasher",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 61,
        "step": 1,
        "durationSeconds": 1.7142857142857142,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_ORIGINAL_FRAME_PARITY"
  },
  {
    "slug": "sealcrasher",
    "package": "sealcrasher",
    "state": "walk",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "walk",
        "loop": true,
        "samples": 61,
        "step": 1,
        "durationSeconds": 1.7142857142857142,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_ORIGINAL_FRAME_PARITY"
  },
  {
    "slug": "sealcrasher",
    "package": "sealcrasher",
    "state": "attack",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "sealcrasher",
    "package": "sealcrasher",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 31,
        "step": 1,
        "durationSeconds": 0.8571428571428571,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_ORIGINAL_FRAME_PARITY"
  },
  {
    "slug": "sealcrasher",
    "package": "sealcrasher",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "sealcrasher",
    "package": "sealcrasher",
    "state": "skill",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "skill",
        "loop": false,
        "samples": 26,
        "step": 1,
        "durationSeconds": 0.7142857142857143,
        "eventFrames": [
          13
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "snowman",
    "package": "snowman",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 190,
        "step": 1,
        "durationSeconds": 5.4,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "snowman",
    "package": "snowman",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "snowman",
    "package": "snowman",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": [
          8
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "snowman",
    "package": "snowman",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 25,
        "step": 1,
        "durationSeconds": 0.6857142857142857,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "snowman",
    "package": "snowman",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "snowman",
    "package": "snowman",
    "state": "skill",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "skill",
        "loop": false,
        "samples": 53,
        "step": 1,
        "durationSeconds": 1.4857142857142858,
        "eventFrames": [
          16
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "soldier_a",
    "package": "soldier_a",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "soldier_a",
    "package": "soldier_a",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "soldier_a",
    "package": "soldier_a",
    "state": "attack",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "soldier_a",
    "package": "soldier_a",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 26,
        "step": 1,
        "durationSeconds": 0.7142857142857143,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "soldier_a",
    "package": "soldier_a",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "soldier_a",
    "package": "soldier_a",
    "state": "skill",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "soldier_b",
    "package": "soldier_b",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "soldier_b",
    "package": "soldier_b",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "soldier_b",
    "package": "soldier_b",
    "state": "attack",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "soldier_b",
    "package": "soldier_b",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 31,
        "step": 1,
        "durationSeconds": 0.8571428571428571,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "soldier_b",
    "package": "soldier_b",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "soldier_b",
    "package": "soldier_b",
    "state": "skill",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "soldier_c",
    "package": "soldier_c",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "soldier_c",
    "package": "soldier_c",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "soldier_c",
    "package": "soldier_c",
    "state": "attack",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "soldier_c",
    "package": "soldier_c",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 31,
        "step": 1,
        "durationSeconds": 0.8571428571428571,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "soldier_c",
    "package": "soldier_c",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "soldier_c",
    "package": "soldier_c",
    "state": "skill",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "spider",
    "package": "spider",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 61,
        "step": 1,
        "durationSeconds": 1.7142857142857142,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "spider",
    "package": "spider",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "spider",
    "package": "spider",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 39,
        "step": 1,
        "durationSeconds": 1.0857142857142856,
        "eventFrames": [
          13
        ]
      },
      {
        "clip": "attack2",
        "loop": false,
        "samples": 47,
        "step": 1,
        "durationSeconds": 1.3142857142857143,
        "eventFrames": [
          25
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "spider",
    "package": "spider",
    "state": "damage",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "spider",
    "package": "spider",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "spider",
    "package": "spider",
    "state": "skill",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "skill",
        "loop": false,
        "samples": 74,
        "step": 1,
        "durationSeconds": 2.085714285714286,
        "eventFrames": [
          23
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "sprin",
    "package": "sprin",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 61,
        "step": 1,
        "durationSeconds": 1.7142857142857142,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "sprin",
    "package": "sprin",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "sprin",
    "package": "sprin",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": [
          17
        ]
      },
      {
        "clip": "attack2",
        "loop": false,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": [
          23
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "sprin",
    "package": "sprin",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 20,
        "step": 1,
        "durationSeconds": 0.5428571428571428,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "sprin",
    "package": "sprin",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "sprin",
    "package": "sprin",
    "state": "skill",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "skill",
        "loop": false,
        "samples": 55,
        "step": 1,
        "durationSeconds": 1.542857142857143,
        "eventFrames": [
          29
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "ssnail",
    "package": "ssnail",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 51,
        "step": 1,
        "durationSeconds": 1.4285714285714286,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "ssnail",
    "package": "ssnail",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "ssnail",
    "package": "ssnail",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 51,
        "step": 1,
        "durationSeconds": 1.4285714285714286,
        "eventFrames": [
          20,
          30
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "ssnail",
    "package": "ssnail",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 31,
        "step": 1,
        "durationSeconds": 0.8571428571428571,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "ssnail",
    "package": "ssnail",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "ssnail",
    "package": "ssnail",
    "state": "skill",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "skill",
        "loop": false,
        "samples": 51,
        "step": 1,
        "durationSeconds": 1.4285714285714286,
        "eventFrames": [
          39
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "stingray",
    "package": "stingray",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 51,
        "step": 1,
        "durationSeconds": 1.4285714285714286,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "stingray",
    "package": "stingray",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "stingray",
    "package": "stingray",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 48,
        "step": 1,
        "durationSeconds": 1.3428571428571427,
        "eventFrames": [
          13
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "stingray",
    "package": "stingray",
    "state": "damage",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "stingray",
    "package": "stingray",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "stingray",
    "package": "stingray",
    "state": "skill",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "skill",
        "loop": false,
        "samples": 52,
        "step": 1,
        "durationSeconds": 1.457142857142857,
        "eventFrames": [
          16
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "strider",
    "package": "strider",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "strider",
    "package": "strider",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "strider",
    "package": "strider",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 43,
        "step": 1,
        "durationSeconds": 1.2,
        "eventFrames": [
          15
        ]
      },
      {
        "clip": "attack2",
        "loop": false,
        "samples": 46,
        "step": 1,
        "durationSeconds": 1.2857142857142858,
        "eventFrames": [
          27
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "strider",
    "package": "strider",
    "state": "damage",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "strider",
    "package": "strider",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "strider",
    "package": "strider",
    "state": "skill",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "t_crystal_b",
    "package": "t_crystal_b",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 21,
        "step": 1,
        "durationSeconds": 0.5714285714285714,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "t_crystal_b",
    "package": "t_crystal_b",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "t_crystal_b",
    "package": "t_crystal_b",
    "state": "attack",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "t_crystal_b",
    "package": "t_crystal_b",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 19,
        "step": 1,
        "durationSeconds": 0.5142857142857142,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "t_crystal_b",
    "package": "t_crystal_b",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "t_crystal_b",
    "package": "t_crystal_b",
    "state": "skill",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "t_crystal_g",
    "package": "t_crystal_g",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 21,
        "step": 1,
        "durationSeconds": 0.5714285714285714,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "t_crystal_g",
    "package": "t_crystal_g",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "t_crystal_g",
    "package": "t_crystal_g",
    "state": "attack",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "t_crystal_g",
    "package": "t_crystal_g",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 19,
        "step": 1,
        "durationSeconds": 0.5142857142857142,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "t_crystal_g",
    "package": "t_crystal_g",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "t_crystal_g",
    "package": "t_crystal_g",
    "state": "skill",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "t_crystal_n",
    "package": "t_crystal_n",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 21,
        "step": 1,
        "durationSeconds": 0.5714285714285714,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "t_crystal_n",
    "package": "t_crystal_n",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "t_crystal_n",
    "package": "t_crystal_n",
    "state": "attack",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "t_crystal_n",
    "package": "t_crystal_n",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 19,
        "step": 1,
        "durationSeconds": 0.5142857142857142,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "t_crystal_n",
    "package": "t_crystal_n",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "t_crystal_n",
    "package": "t_crystal_n",
    "state": "skill",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "t_crystal_r",
    "package": "t_crystal_r",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 21,
        "step": 1,
        "durationSeconds": 0.5714285714285714,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "t_crystal_r",
    "package": "t_crystal_r",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "t_crystal_r",
    "package": "t_crystal_r",
    "state": "attack",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "t_crystal_r",
    "package": "t_crystal_r",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 19,
        "step": 1,
        "durationSeconds": 0.5142857142857142,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "t_crystal_r",
    "package": "t_crystal_r",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "t_crystal_r",
    "package": "t_crystal_r",
    "state": "skill",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "tarantulika",
    "package": "tarantulika",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 61,
        "step": 1,
        "durationSeconds": 1.7142857142857142,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_ORIGINAL_FRAME_PARITY"
  },
  {
    "slug": "tarantulika",
    "package": "tarantulika",
    "state": "walk",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "walk",
        "loop": true,
        "samples": 26,
        "step": 1,
        "durationSeconds": 0.7142857142857143,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_ORIGINAL_FRAME_PARITY"
  },
  {
    "slug": "tarantulika",
    "package": "tarantulika",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 31,
        "step": 1,
        "durationSeconds": 0.8571428571428571,
        "eventFrames": [
          10
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "tarantulika",
    "package": "tarantulika",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 31,
        "step": 1,
        "durationSeconds": 0.8571428571428571,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_ORIGINAL_FRAME_PARITY"
  },
  {
    "slug": "tarantulika",
    "package": "tarantulika",
    "state": "dead",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "dead",
        "loop": false,
        "samples": 33,
        "step": 1,
        "durationSeconds": 0.9142857142857143,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_ORIGINAL_FRAME_PARITY"
  },
  {
    "slug": "tarantulika",
    "package": "tarantulika",
    "state": "skill",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "skill",
        "loop": false,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": [
          23
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "telite",
    "package": "telite",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 61,
        "step": 1,
        "durationSeconds": 1.7142857142857142,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "telite",
    "package": "telite",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "telite",
    "package": "telite",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 45,
        "step": 1,
        "durationSeconds": 1.2571428571428571,
        "eventFrames": [
          17
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "telite",
    "package": "telite",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 24,
        "step": 1,
        "durationSeconds": 0.6571428571428571,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "telite",
    "package": "telite",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "telite",
    "package": "telite",
    "state": "skill",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "skill",
        "loop": false,
        "samples": 61,
        "step": 1,
        "durationSeconds": 1.7142857142857142,
        "eventFrames": [
          13,
          23,
          36
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "towergolem",
    "package": "towergolem",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "towergolem",
    "package": "towergolem",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "towergolem",
    "package": "towergolem",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": [
          21
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "towergolem",
    "package": "towergolem",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 21,
        "step": 1,
        "durationSeconds": 0.5714285714285714,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "towergolem",
    "package": "towergolem",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "towergolem",
    "package": "towergolem",
    "state": "skill",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "skill",
        "loop": false,
        "samples": 51,
        "step": 1,
        "durationSeconds": 1.4285714285714286,
        "eventFrames": [
          23
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "tulla",
    "package": "tulla",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 71,
        "step": 1,
        "durationSeconds": 2,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "tulla",
    "package": "tulla",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "tulla",
    "package": "tulla",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": [
          14
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "tulla",
    "package": "tulla",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 21,
        "step": 1,
        "durationSeconds": 0.5714285714285714,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "tulla",
    "package": "tulla",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "tulla",
    "package": "tulla",
    "state": "skill",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "skill",
        "loop": false,
        "samples": 56,
        "step": 1,
        "durationSeconds": 1.5714285714285714,
        "eventFrames": [
          17
        ]
      },
      {
        "clip": "skill2",
        "loop": false,
        "samples": 69,
        "step": 1,
        "durationSeconds": 1.9428571428571428,
        "eventFrames": [
          45
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "turtlecannon",
    "package": "turtlecannon",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 60,
        "step": 1,
        "durationSeconds": 1.6857142857142857,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "turtlecannon",
    "package": "turtlecannon",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "turtlecannon",
    "package": "turtlecannon",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 65,
        "step": 1,
        "durationSeconds": 1.8285714285714285,
        "eventFrames": [
          42
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "turtlecannon",
    "package": "turtlecannon",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 20,
        "step": 1,
        "durationSeconds": 0.5428571428571428,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "turtlecannon",
    "package": "turtlecannon",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "turtlecannon",
    "package": "turtlecannon",
    "state": "skill",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "skill",
        "loop": false,
        "samples": 90,
        "step": 1,
        "durationSeconds": 2.5428571428571427,
        "eventFrames": [
          15
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "turtlecannon",
    "package": "turtledragon",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 60,
        "step": 1,
        "durationSeconds": 1.6857142857142857,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "turtlecannon",
    "package": "turtledragon",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "turtlecannon",
    "package": "turtledragon",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 65,
        "step": 1,
        "durationSeconds": 1.8285714285714285,
        "eventFrames": [
          42
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "turtlecannon",
    "package": "turtledragon",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 20,
        "step": 1,
        "durationSeconds": 0.5428571428571428,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "turtlecannon",
    "package": "turtledragon",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "turtlecannon",
    "package": "turtledragon",
    "state": "skill",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "skill",
        "loop": false,
        "samples": 90,
        "step": 1,
        "durationSeconds": 2.5428571428571427,
        "eventFrames": [
          15
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "undeadmanager",
    "package": "undeadmanager",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 81,
        "step": 1,
        "durationSeconds": 2.2857142857142856,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_ORIGINAL_FRAME_PARITY"
  },
  {
    "slug": "undeadmanager",
    "package": "undeadmanager",
    "state": "walk",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "walk",
        "loop": true,
        "samples": 56,
        "step": 1,
        "durationSeconds": 1.5714285714285714,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_ORIGINAL_FRAME_PARITY"
  },
  {
    "slug": "undeadmanager",
    "package": "undeadmanager",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 34,
        "step": 1,
        "durationSeconds": 0.9428571428571428,
        "eventFrames": [
          20
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "undeadmanager",
    "package": "undeadmanager",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 24,
        "step": 1,
        "durationSeconds": 0.6571428571428571,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_ORIGINAL_FRAME_PARITY"
  },
  {
    "slug": "undeadmanager",
    "package": "undeadmanager",
    "state": "dead",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "dead",
        "loop": false,
        "samples": 40,
        "step": 1,
        "durationSeconds": 1.1142857142857143,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_ORIGINAL_FRAME_PARITY"
  },
  {
    "slug": "undeadmanager",
    "package": "undeadmanager",
    "state": "skill",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "skill",
        "loop": false,
        "samples": 49,
        "step": 1,
        "durationSeconds": 1.3714285714285714,
        "eventFrames": [
          15
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "undeadmaple",
    "package": "undeadmaple",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 61,
        "step": 1,
        "durationSeconds": 1.7142857142857142,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "undeadmaple",
    "package": "undeadmaple",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "undeadmaple",
    "package": "undeadmaple",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 51,
        "step": 1,
        "durationSeconds": 1.4285714285714286,
        "eventFrames": [
          33
        ]
      },
      {
        "clip": "attack2",
        "loop": false,
        "samples": 56,
        "step": 1,
        "durationSeconds": 1.5714285714285714,
        "eventFrames": [
          28
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "undeadmaple",
    "package": "undeadmaple",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 26,
        "step": 1,
        "durationSeconds": 0.7142857142857143,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "undeadmaple",
    "package": "undeadmaple",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "undeadmaple",
    "package": "undeadmaple",
    "state": "skill",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "skill",
        "loop": false,
        "samples": 61,
        "step": 1,
        "durationSeconds": 1.7142857142857142,
        "eventFrames": [
          40
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "undeadminer",
    "package": "undeadminer",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 81,
        "step": 1,
        "durationSeconds": 2.2857142857142856,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_ORIGINAL_FRAME_PARITY"
  },
  {
    "slug": "undeadminer",
    "package": "undeadminer",
    "state": "walk",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "walk",
        "loop": true,
        "samples": 56,
        "step": 1,
        "durationSeconds": 1.5714285714285714,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_ORIGINAL_FRAME_PARITY"
  },
  {
    "slug": "undeadminer",
    "package": "undeadminer",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 34,
        "step": 1,
        "durationSeconds": 0.9428571428571428,
        "eventFrames": [
          20
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "undeadminer",
    "package": "undeadminer",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 24,
        "step": 1,
        "durationSeconds": 0.6571428571428571,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_ORIGINAL_FRAME_PARITY"
  },
  {
    "slug": "undeadminer",
    "package": "undeadminer",
    "state": "dead",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "dead",
        "loop": false,
        "samples": 40,
        "step": 1,
        "durationSeconds": 1.1142857142857143,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_ORIGINAL_FRAME_PARITY"
  },
  {
    "slug": "undeadminer",
    "package": "undeadminer",
    "state": "skill",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "skill",
        "loop": false,
        "samples": 49,
        "step": 1,
        "durationSeconds": 1.3714285714285714,
        "eventFrames": [
          15
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "v_bee",
    "package": "v_bee",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 49,
        "step": 1,
        "durationSeconds": 1.3714285714285714,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "v_bee",
    "package": "v_bee",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "v_bee",
    "package": "v_bee",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": [
          22
        ]
      },
      {
        "clip": "attack2",
        "loop": false,
        "samples": 44,
        "step": 1,
        "durationSeconds": 1.2285714285714286,
        "eventFrames": [
          15
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "v_bee",
    "package": "v_bee",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 31,
        "step": 1,
        "durationSeconds": 0.8571428571428571,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "v_bee",
    "package": "v_bee",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "v_bee",
    "package": "v_bee",
    "state": "skill",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "vampiric",
    "package": "vemp",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 101,
        "step": 1,
        "durationSeconds": 2.857142857142857,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "vampiric",
    "package": "vemp",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "vampiric",
    "package": "vemp",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 56,
        "step": 1,
        "durationSeconds": 1.5714285714285714,
        "eventFrames": [
          25
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "vampiric",
    "package": "vemp",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "vampiric",
    "package": "vemp",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "vampiric",
    "package": "vemp",
    "state": "skill",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "vampiricbat",
    "package": "vampiricbat",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 21,
        "step": 1,
        "durationSeconds": 0.5714285714285714,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "vampiricbat",
    "package": "vampiricbat",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "vampiricbat",
    "package": "vampiricbat",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 21,
        "step": 1,
        "durationSeconds": 0.5714285714285714,
        "eventFrames": [
          9
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "vampiricbat",
    "package": "vampiricbat",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 21,
        "step": 1,
        "durationSeconds": 0.5714285714285714,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "vampiricbat",
    "package": "vampiricbat",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "vampiricbat",
    "package": "vampiricbat",
    "state": "skill",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "wolverin",
    "package": "wolverin_a",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 101,
        "step": 1,
        "durationSeconds": 2.857142857142857,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "wolverin",
    "package": "wolverin_a",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "wolverin",
    "package": "wolverin_a",
    "state": "attack",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "wolverin",
    "package": "wolverin_a",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 26,
        "step": 1,
        "durationSeconds": 0.7142857142857143,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "wolverin",
    "package": "wolverin_a",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "wolverin",
    "package": "wolverin_a",
    "state": "skill",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "xetan",
    "package": "xetan",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 81,
        "step": 1,
        "durationSeconds": 2.2857142857142856,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "xetan",
    "package": "xetan",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "xetan",
    "package": "xetan",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 31,
        "step": 1,
        "durationSeconds": 0.8571428571428571,
        "eventFrames": [
          18
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "xetan",
    "package": "xetan",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 20,
        "step": 1,
        "durationSeconds": 0.5428571428571428,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "xetan",
    "package": "xetan",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "xetan",
    "package": "xetan",
    "state": "skill",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "skill",
        "loop": false,
        "samples": 31,
        "step": 1,
        "durationSeconds": 0.8571428571428571,
        "eventFrames": [
          16
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "monmushroom",
    "package": "monmushroom",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 31,
        "step": 1,
        "durationSeconds": 0.8571428571428571,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "monmushroom",
    "package": "monmushroom",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monmushroom",
    "package": "monmushroom",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": [
          29
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "monmushroom",
    "package": "monmushroom",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 21,
        "step": 1,
        "durationSeconds": 0.5714285714285714,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "monmushroom",
    "package": "monmushroom",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monmushroom",
    "package": "monmushroom",
    "state": "skill",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "doral",
    "package": "doral",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "doral",
    "package": "doral",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "doral",
    "package": "doral",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": [
          17
        ]
      },
      {
        "clip": "attack2",
        "loop": false,
        "samples": 61,
        "step": 1,
        "durationSeconds": 1.7142857142857142,
        "eventFrames": [
          28
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "doral",
    "package": "doral",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 26,
        "step": 1,
        "durationSeconds": 0.7142857142857143,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "doral",
    "package": "doral",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "doral",
    "package": "doral",
    "state": "skill",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monhobgoblin",
    "package": "monhobgoblin-a",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 51,
        "step": 1,
        "durationSeconds": 1.4285714285714286,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "monhobgoblin",
    "package": "monhobgoblin-a",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monhobgoblin",
    "package": "monhobgoblin-a",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": [
          19
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "monhobgoblin",
    "package": "monhobgoblin-a",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 29,
        "step": 1,
        "durationSeconds": 0.8,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "monhobgoblin",
    "package": "monhobgoblin-a",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monhobgoblin",
    "package": "monhobgoblin-a",
    "state": "skill",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monminig",
    "package": "monminig-a1",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 40,
        "step": 1,
        "durationSeconds": 1.1142857142857143,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "monminig",
    "package": "monminig-a1",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monminig",
    "package": "monminig-a1",
    "state": "attack",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monminig",
    "package": "monminig-a1",
    "state": "damage",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monminig",
    "package": "monminig-a1",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monminig",
    "package": "monminig-a1",
    "state": "skill",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monimp",
    "package": "monimp-a",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "monimp",
    "package": "monimp-a",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monimp",
    "package": "monimp-a",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": [
          16
        ]
      },
      {
        "clip": "attack2",
        "loop": false,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": [
          15
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "monimp",
    "package": "monimp-a",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 21,
        "step": 1,
        "durationSeconds": 0.5714285714285714,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "monimp",
    "package": "monimp-a",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monimp",
    "package": "monimp-a",
    "state": "skill",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monwolverin",
    "package": "monwolverin-01",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 46,
        "step": 1,
        "durationSeconds": 1.2857142857142858,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "monwolverin",
    "package": "monwolverin-01",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monwolverin",
    "package": "monwolverin-01",
    "state": "attack",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monwolverin",
    "package": "monwolverin-01",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 18,
        "step": 1,
        "durationSeconds": 0.4857142857142857,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "monwolverin",
    "package": "monwolverin-01",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monwolverin",
    "package": "monwolverin-01",
    "state": "skill",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "moncyclops",
    "package": "moncyclops-a",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 49,
        "step": 1,
        "durationSeconds": 1.3714285714285714,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "moncyclops",
    "package": "moncyclops-a",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "moncyclops",
    "package": "moncyclops-a",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": [
          18
        ]
      },
      {
        "clip": "attack2",
        "loop": false,
        "samples": 61,
        "step": 1,
        "durationSeconds": 1.7142857142857142,
        "eventFrames": [
          22
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "moncyclops",
    "package": "moncyclops-a",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 29,
        "step": 1,
        "durationSeconds": 0.8,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "moncyclops",
    "package": "moncyclops-a",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "moncyclops",
    "package": "moncyclops-a",
    "state": "skill",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monwolverin",
    "package": "monwolverin-03",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 46,
        "step": 1,
        "durationSeconds": 1.2857142857142858,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "monwolverin",
    "package": "monwolverin-03",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monwolverin",
    "package": "monwolverin-03",
    "state": "attack",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monwolverin",
    "package": "monwolverin-03",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 18,
        "step": 1,
        "durationSeconds": 0.4857142857142857,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "monwolverin",
    "package": "monwolverin-03",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monwolverin",
    "package": "monwolverin-03",
    "state": "skill",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monwolverin",
    "package": "monwolverin-02",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 46,
        "step": 1,
        "durationSeconds": 1.2857142857142858,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "monwolverin",
    "package": "monwolverin-02",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monwolverin",
    "package": "monwolverin-02",
    "state": "attack",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monwolverin",
    "package": "monwolverin-02",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 18,
        "step": 1,
        "durationSeconds": 0.4857142857142857,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "monwolverin",
    "package": "monwolverin-02",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monwolverin",
    "package": "monwolverin-02",
    "state": "skill",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monmushroom-mo",
    "package": "monmushroom",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 31,
        "step": 1,
        "durationSeconds": 0.8571428571428571,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "monmushroom-mo",
    "package": "monmushroom",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monmushroom-mo",
    "package": "monmushroom",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": [
          29
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "monmushroom-mo",
    "package": "monmushroom",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 21,
        "step": 1,
        "durationSeconds": 0.5714285714285714,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "monmushroom-mo",
    "package": "monmushroom",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monmushroom-mo",
    "package": "monmushroom",
    "state": "skill",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monhobgoblin",
    "package": "monhobgoblin-b",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 51,
        "step": 1,
        "durationSeconds": 1.4285714285714286,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "monhobgoblin",
    "package": "monhobgoblin-b",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monhobgoblin",
    "package": "monhobgoblin-b",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": [
          19
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "monhobgoblin",
    "package": "monhobgoblin-b",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 29,
        "step": 1,
        "durationSeconds": 0.8,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "monhobgoblin",
    "package": "monhobgoblin-b",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monhobgoblin",
    "package": "monhobgoblin-b",
    "state": "skill",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monplant",
    "package": "monplant-d",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 51,
        "step": 1,
        "durationSeconds": 1.4285714285714286,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "monplant",
    "package": "monplant-d",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monplant",
    "package": "monplant-d",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": [
          17
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "monplant",
    "package": "monplant-d",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 21,
        "step": 1,
        "durationSeconds": 0.5714285714285714,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "monplant",
    "package": "monplant-d",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monplant",
    "package": "monplant-d",
    "state": "skill",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monplant",
    "package": "monplant-b",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 51,
        "step": 1,
        "durationSeconds": 1.4285714285714286,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "monplant",
    "package": "monplant-b",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monplant",
    "package": "monplant-b",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": [
          17
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "monplant",
    "package": "monplant-b",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 21,
        "step": 1,
        "durationSeconds": 0.5714285714285714,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "monplant",
    "package": "monplant-b",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monplant",
    "package": "monplant-b",
    "state": "skill",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "scorpion",
    "package": "scorpion",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 40,
        "step": 1,
        "durationSeconds": 1.1142857142857143,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "scorpion",
    "package": "scorpion",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "scorpion",
    "package": "scorpion",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": [
          26
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "scorpion",
    "package": "scorpion",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 18,
        "step": 1,
        "durationSeconds": 0.4857142857142857,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "scorpion",
    "package": "scorpion",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "scorpion",
    "package": "scorpion",
    "state": "skill",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monzombi",
    "package": "monzombi-a",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 100,
        "step": 1,
        "durationSeconds": 2.8285714285714287,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "monzombi",
    "package": "monzombi-a",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monzombi",
    "package": "monzombi-a",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 51,
        "step": 1,
        "durationSeconds": 1.4285714285714286,
        "eventFrames": [
          29
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "monzombi",
    "package": "monzombi-a",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 31,
        "step": 1,
        "durationSeconds": 0.8571428571428571,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "monzombi",
    "package": "monzombi-a",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monzombi",
    "package": "monzombi-a",
    "state": "skill",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monimp",
    "package": "monimp-b",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "monimp",
    "package": "monimp-b",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monimp",
    "package": "monimp-b",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": [
          16
        ]
      },
      {
        "clip": "attack2",
        "loop": false,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": [
          15
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "monimp",
    "package": "monimp-b",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 21,
        "step": 1,
        "durationSeconds": 0.5714285714285714,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "monimp",
    "package": "monimp-b",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monimp",
    "package": "monimp-b",
    "state": "skill",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "decoy",
    "package": "decoy",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "decoy",
    "package": "decoy",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "decoy",
    "package": "decoy",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 51,
        "step": 1,
        "durationSeconds": 1.4285714285714286,
        "eventFrames": [
          16
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "decoy",
    "package": "decoy",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 27,
        "step": 1,
        "durationSeconds": 0.7428571428571429,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "decoy",
    "package": "decoy",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "decoy",
    "package": "decoy",
    "state": "skill",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "leech",
    "package": "leech",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "leech",
    "package": "leech",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "leech",
    "package": "leech",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": [
          17
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "leech",
    "package": "leech",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 23,
        "step": 1,
        "durationSeconds": 0.6285714285714286,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "leech",
    "package": "leech",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "leech",
    "package": "leech",
    "state": "skill",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monzombi",
    "package": "monzombi-b",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 100,
        "step": 1,
        "durationSeconds": 2.8285714285714287,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "monzombi",
    "package": "monzombi-b",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monzombi",
    "package": "monzombi-b",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 51,
        "step": 1,
        "durationSeconds": 1.4285714285714286,
        "eventFrames": [
          29
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "monzombi",
    "package": "monzombi-b",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 31,
        "step": 1,
        "durationSeconds": 0.8571428571428571,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "monzombi",
    "package": "monzombi-b",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monzombi",
    "package": "monzombi-b",
    "state": "skill",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "buma",
    "package": "buma",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "buma",
    "package": "buma",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "buma",
    "package": "buma",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 51,
        "step": 1,
        "durationSeconds": 1.4285714285714286,
        "eventFrames": [
          17
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "buma",
    "package": "buma",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 27,
        "step": 1,
        "durationSeconds": 0.7428571428571429,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "buma",
    "package": "buma",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "buma",
    "package": "buma",
    "state": "skill",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monclip",
    "package": "monclip",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "monclip",
    "package": "monclip",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monclip",
    "package": "monclip",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": [
          27
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "monclip",
    "package": "monclip",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 29,
        "step": 1,
        "durationSeconds": 0.8,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "monclip",
    "package": "monclip",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monclip",
    "package": "monclip",
    "state": "skill",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monminig",
    "package": "monminig-c1",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 40,
        "step": 1,
        "durationSeconds": 1.1142857142857143,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "monminig",
    "package": "monminig-c1",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monminig",
    "package": "monminig-c1",
    "state": "attack",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monminig",
    "package": "monminig-c1",
    "state": "damage",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monminig",
    "package": "monminig-c1",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monminig",
    "package": "monminig-c1",
    "state": "skill",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "moncyclops",
    "package": "moncyclops-d",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 49,
        "step": 1,
        "durationSeconds": 1.3714285714285714,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "moncyclops",
    "package": "moncyclops-d",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "moncyclops",
    "package": "moncyclops-d",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": [
          18
        ]
      },
      {
        "clip": "attack2",
        "loop": false,
        "samples": 61,
        "step": 1,
        "durationSeconds": 1.7142857142857142,
        "eventFrames": [
          22
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "moncyclops",
    "package": "moncyclops-d",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 29,
        "step": 1,
        "durationSeconds": 0.8,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "moncyclops",
    "package": "moncyclops-d",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "moncyclops",
    "package": "moncyclops-d",
    "state": "skill",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "headcut",
    "package": "headcut",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "headcut",
    "package": "headcut",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "headcut",
    "package": "headcut",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 61,
        "step": 1,
        "durationSeconds": 1.7142857142857142,
        "eventFrames": [
          20,
          36
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "headcut",
    "package": "headcut",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 21,
        "step": 1,
        "durationSeconds": 0.5714285714285714,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "headcut",
    "package": "headcut",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "headcut",
    "package": "headcut",
    "state": "skill",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "skill",
        "loop": false,
        "samples": 61,
        "step": 1,
        "durationSeconds": 1.7142857142857142,
        "eventFrames": [
          37
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "mongreven",
    "package": "mongreven",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 31,
        "step": 1,
        "durationSeconds": 0.8571428571428571,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "mongreven",
    "package": "mongreven",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "mongreven",
    "package": "mongreven",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": [
          24
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "mongreven",
    "package": "mongreven",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 16,
        "step": 1,
        "durationSeconds": 0.42857142857142855,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "mongreven",
    "package": "mongreven",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "mongreven",
    "package": "mongreven",
    "state": "skill",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "sandlem",
    "package": "sandlem",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 55,
        "step": 1,
        "durationSeconds": 1.542857142857143,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "sandlem",
    "package": "sandlem",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "sandlem",
    "package": "sandlem",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 51,
        "step": 1,
        "durationSeconds": 1.4285714285714286,
        "eventFrames": [
          17
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "sandlem",
    "package": "sandlem",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 27,
        "step": 1,
        "durationSeconds": 0.7428571428571429,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "sandlem",
    "package": "sandlem",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "sandlem",
    "package": "sandlem",
    "state": "skill",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "headcut",
    "package": "headcutaxe",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "headcut",
    "package": "headcutaxe",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "headcut",
    "package": "headcutaxe",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 61,
        "step": 1,
        "durationSeconds": 1.7142857142857142,
        "eventFrames": [
          20,
          36
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "headcut",
    "package": "headcutaxe",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 21,
        "step": 1,
        "durationSeconds": 0.5714285714285714,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "headcut",
    "package": "headcutaxe",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "headcut",
    "package": "headcutaxe",
    "state": "skill",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "skill",
        "loop": false,
        "samples": 61,
        "step": 1,
        "durationSeconds": 1.7142857142857142,
        "eventFrames": [
          37
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "mongknight",
    "package": "mongknight",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 31,
        "step": 1,
        "durationSeconds": 0.8571428571428571,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "mongknight",
    "package": "mongknight",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "mongknight",
    "package": "mongknight",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": [
          22
        ]
      },
      {
        "clip": "attack2",
        "loop": false,
        "samples": 51,
        "step": 1,
        "durationSeconds": 1.4285714285714286,
        "eventFrames": [
          25
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "mongknight",
    "package": "mongknight",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 17,
        "step": 1,
        "durationSeconds": 0.45714285714285713,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "mongknight",
    "package": "mongknight",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "mongknight",
    "package": "mongknight",
    "state": "skill",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "mongknight",
    "package": "mong2knight",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 31,
        "step": 1,
        "durationSeconds": 0.8571428571428571,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "mongknight",
    "package": "mong2knight",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "mongknight",
    "package": "mong2knight",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": [
          13,
          21
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "mongknight",
    "package": "mong2knight",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 17,
        "step": 1,
        "durationSeconds": 0.45714285714285713,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "mongknight",
    "package": "mong2knight",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "mongknight",
    "package": "mong2knight",
    "state": "skill",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "hopyking",
    "package": "hopyking",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "hopyking",
    "package": "hopyking",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "hopyking",
    "package": "hopyking",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": [
          14
        ]
      },
      {
        "clip": "attack2",
        "loop": false,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": [
          27
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "hopyking",
    "package": "hopyking",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 27,
        "step": 1,
        "durationSeconds": 0.7428571428571429,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "hopyking",
    "package": "hopyking",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "hopyking",
    "package": "hopyking",
    "state": "skill",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monhulk",
    "package": "monhulk",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "monhulk",
    "package": "monhulk",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monhulk",
    "package": "monhulk",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 39,
        "step": 1,
        "durationSeconds": 1.0857142857142856,
        "eventFrames": [
          17
        ]
      },
      {
        "clip": "attack2",
        "loop": false,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": [
          8,
          19,
          30
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "monhulk",
    "package": "monhulk",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 27,
        "step": 1,
        "durationSeconds": 0.7428571428571429,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "monhulk",
    "package": "monhulk",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monhulk",
    "package": "monhulk",
    "state": "skill",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monhulk-1",
    "package": "monhulk-1",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "monhulk-1",
    "package": "monhulk-1",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monhulk-1",
    "package": "monhulk-1",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 39,
        "step": 1,
        "durationSeconds": 1.0857142857142856,
        "eventFrames": [
          17
        ]
      },
      {
        "clip": "attack2",
        "loop": false,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": [
          8,
          19,
          30
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "monhulk-1",
    "package": "monhulk-1",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 27,
        "step": 1,
        "durationSeconds": 0.7428571428571429,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "monhulk-1",
    "package": "monhulk-1",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monhulk-1",
    "package": "monhulk-1",
    "state": "skill",
    "classification": "UNKNOWN",
    "technicalClipPresent": false,
    "technicalLoop": null,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monratoo",
    "package": "monaratoo",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 31,
        "step": 1,
        "durationSeconds": 0.8571428571428571,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "monratoo",
    "package": "monaratoo",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monratoo",
    "package": "monaratoo",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": [
          22
        ]
      },
      {
        "clip": "attack2",
        "loop": false,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": [
          19
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "monratoo",
    "package": "monaratoo",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 21,
        "step": 1,
        "durationSeconds": 0.5714285714285714,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "monratoo",
    "package": "monaratoo",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "monratoo",
    "package": "monaratoo",
    "state": "skill",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "skill",
        "loop": false,
        "samples": 51,
        "step": 1,
        "durationSeconds": 1.4285714285714286,
        "eventFrames": [
          26
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "gurdian",
    "package": "gurdian",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "gurdian",
    "package": "gurdian",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "gurdian",
    "package": "gurdian",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 51,
        "step": 1,
        "durationSeconds": 1.4285714285714286,
        "eventFrames": [
          24
        ]
      },
      {
        "clip": "attack2",
        "loop": false,
        "samples": 76,
        "step": 1,
        "durationSeconds": 2.142857142857143,
        "eventFrames": [
          50
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "gurdian",
    "package": "gurdian",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 31,
        "step": 1,
        "durationSeconds": 0.8571428571428571,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "gurdian",
    "package": "gurdian",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "gurdian",
    "package": "gurdian",
    "state": "skill",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "skill",
        "loop": false,
        "samples": 166,
        "step": 1,
        "durationSeconds": 4.714285714285714,
        "eventFrames": [
          60
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "d_magi",
    "package": "dmagi",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 31,
        "step": 1,
        "durationSeconds": 0.8571428571428571,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "d_magi",
    "package": "dmagi",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "d_magi",
    "package": "dmagi",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": [
          22
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "d_magi",
    "package": "dmagi",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 23,
        "step": 1,
        "durationSeconds": 0.6285714285714286,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "d_magi",
    "package": "dmagi",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "d_magi",
    "package": "dmagi",
    "state": "skill",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "skill",
        "loop": false,
        "samples": 52,
        "step": 1,
        "durationSeconds": 1.457142857142857,
        "eventFrames": [
          30
        ]
      },
      {
        "clip": "skill2",
        "loop": false,
        "samples": 79,
        "step": 1,
        "durationSeconds": 2.2285714285714286,
        "eventFrames": [
          38
        ]
      },
      {
        "clip": "skill3",
        "loop": false,
        "samples": 118,
        "step": 1,
        "durationSeconds": 3.342857142857143,
        "eventFrames": [
          17,
          83
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "spirithead",
    "package": "spirithead",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 71,
        "step": 1,
        "durationSeconds": 2,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "spirithead",
    "package": "spirithead",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "spirithead",
    "package": "spirithead",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 86,
        "step": 1,
        "durationSeconds": 2.4285714285714284,
        "eventFrames": [
          68
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "spirithead",
    "package": "spirithead",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 21,
        "step": 1,
        "durationSeconds": 0.5714285714285714,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "spirithead",
    "package": "spirithead",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "spirithead",
    "package": "spirithead",
    "state": "skill",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "skill",
        "loop": false,
        "samples": 101,
        "step": 1,
        "durationSeconds": 2.857142857142857,
        "eventFrames": [
          46
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "headless",
    "package": "headless",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 156,
        "step": 1,
        "durationSeconds": 4.428571428571429,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "headless",
    "package": "headless",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "headless",
    "package": "headless",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 96,
        "step": 1,
        "durationSeconds": 2.7142857142857144,
        "eventFrames": [
          48
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "headless",
    "package": "headless",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 21,
        "step": 1,
        "durationSeconds": 0.5714285714285714,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "headless",
    "package": "headless",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "headless",
    "package": "headless",
    "state": "skill",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "skill",
        "loop": false,
        "samples": 121,
        "step": 1,
        "durationSeconds": 3.4285714285714284,
        "eventFrames": [
          41
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "giggles",
    "package": "giggles",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 73,
        "step": 1,
        "durationSeconds": 2.057142857142857,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "giggles",
    "package": "giggles",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "giggles",
    "package": "giggles",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 96,
        "step": 1,
        "durationSeconds": 2.7142857142857144,
        "eventFrames": [
          55
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "giggles",
    "package": "giggles",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 26,
        "step": 1,
        "durationSeconds": 0.7142857142857143,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "giggles",
    "package": "giggles",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "giggles",
    "package": "giggles",
    "state": "skill",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "skill",
        "loop": false,
        "samples": 126,
        "step": 1,
        "durationSeconds": 3.5714285714285716,
        "eventFrames": [
          13
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "grimhorn",
    "package": "grimhorn",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 301,
        "step": 1,
        "durationSeconds": 8.571428571428571,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "grimhorn",
    "package": "grimhorn",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "grimhorn",
    "package": "grimhorn",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 121,
        "step": 1,
        "durationSeconds": 3.4285714285714284,
        "eventFrames": [
          40
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "grimhorn",
    "package": "grimhorn",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 31,
        "step": 1,
        "durationSeconds": 0.8571428571428571,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "grimhorn",
    "package": "grimhorn",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "grimhorn",
    "package": "grimhorn",
    "state": "skill",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "skill",
        "loop": false,
        "samples": 91,
        "step": 1,
        "durationSeconds": 2.5714285714285716,
        "eventFrames": [
          35
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "ebonhoof",
    "package": "ebonhoof",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 331,
        "step": 1,
        "durationSeconds": 9.428571428571429,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "ebonhoof",
    "package": "ebonhoof",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "ebonhoof",
    "package": "ebonhoof",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 71,
        "step": 1,
        "durationSeconds": 2,
        "eventFrames": [
          22
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "ebonhoof",
    "package": "ebonhoof",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 31,
        "step": 1,
        "durationSeconds": 0.8571428571428571,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "ebonhoof",
    "package": "ebonhoof",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "ebonhoof",
    "package": "ebonhoof",
    "state": "skill",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "skill",
        "loop": false,
        "samples": 86,
        "step": 1,
        "durationSeconds": 2.4285714285714284,
        "eventFrames": [
          42
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "d_sh",
    "package": "dsh",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 31,
        "step": 1,
        "durationSeconds": 0.8571428571428571,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "d_sh",
    "package": "dsh",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "d_sh",
    "package": "dsh",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": [
          21
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "d_sh",
    "package": "dsh",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 23,
        "step": 1,
        "durationSeconds": 0.6285714285714286,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "d_sh",
    "package": "dsh",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "d_sh",
    "package": "dsh",
    "state": "skill",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "skill",
        "loop": false,
        "samples": 46,
        "step": 1,
        "durationSeconds": 1.2857142857142858,
        "eventFrames": [
          19
        ]
      },
      {
        "clip": "skill2",
        "loop": false,
        "samples": 47,
        "step": 1,
        "durationSeconds": 1.3142857142857143,
        "eventFrames": [
          13
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "d_as",
    "package": "das",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "d_as",
    "package": "das",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "d_as",
    "package": "das",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": [
          10,
          21
        ]
      },
      {
        "clip": "attack2",
        "loop": false,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": [
          15,
          26
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "d_as",
    "package": "das",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 22,
        "step": 1,
        "durationSeconds": 0.6,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "d_as",
    "package": "das",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "d_as",
    "package": "das",
    "state": "skill",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "skill",
        "loop": false,
        "samples": 63,
        "step": 1,
        "durationSeconds": 1.7714285714285714,
        "eventFrames": [
          9,
          24
        ]
      },
      {
        "clip": "skill2",
        "loop": false,
        "samples": 64,
        "step": 1,
        "durationSeconds": 1.8,
        "eventFrames": [
          14,
          37
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "d_ma",
    "package": "dma",
    "state": "stand",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [
      {
        "clip": "stand",
        "loop": true,
        "samples": 49,
        "step": 1,
        "durationSeconds": 1.3714285714285714,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "d_ma",
    "package": "dma",
    "state": "walk",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": true,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "d_ma",
    "package": "dma",
    "state": "attack",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "attack",
        "loop": false,
        "samples": 41,
        "step": 1,
        "durationSeconds": 1.1428571428571428,
        "eventFrames": [
          21
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  },
  {
    "slug": "d_ma",
    "package": "dma",
    "state": "damage",
    "classification": "INFERRED_METADATA",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "damage",
        "loop": false,
        "samples": 23,
        "step": 1,
        "durationSeconds": 0.6285714285714286,
        "eventFrames": []
      }
    ],
    "evidenceSource": "PWEB_MODEL_JSON_METADATA"
  },
  {
    "slug": "d_ma",
    "package": "dma",
    "state": "dead",
    "classification": "UNKNOWN",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [],
    "evidenceSource": "NONE"
  },
  {
    "slug": "d_ma",
    "package": "dma",
    "state": "skill",
    "classification": "GENERIC_CONTRACT_COMPATIBLE",
    "technicalClipPresent": true,
    "technicalLoop": false,
    "clips": [
      {
        "clip": "skill",
        "loop": false,
        "samples": 65,
        "step": 1,
        "durationSeconds": 1.8285714285714285,
        "eventFrames": [
          26,
          43
        ]
      },
      {
        "clip": "skill2",
        "loop": false,
        "samples": 55,
        "step": 1,
        "durationSeconds": 1.542857142857143,
        "eventFrames": [
          6,
          12,
          29,
          43
        ]
      }
    ],
    "evidenceSource": "PWEB_GENERIC_MONSTER_ACTION_CONSUMER"
  }
];
const evidenceByIdentity = new Map(EVIDENCE_ROWS.map(row => [`${row.slug}\0${row.package}\0${row.state}`, row] as const));
export function getVisualStateEvidence(identity: PlayableMonsterIdentity, state: MonsterVisualStateEvidenceState): MonsterVisualStateEvidenceRecord {
  const row = evidenceByIdentity.get(`${identity.slug}\0${identity.package}\0${state}`);
  if (!row) return {identity: {...identity}, state, classification: 'UNKNOWN', technicalClipPresent: false, technicalLoop: null, clips: [], evidenceSource: 'NONE'};
  return {identity: {slug: row.slug, package: row.package}, state: row.state, classification: row.classification, technicalClipPresent: row.technicalClipPresent, technicalLoop: row.technicalLoop, clips: row.clips, evidenceSource: row.evidenceSource};
}
