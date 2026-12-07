/** Generated from the Monster technical/semantic coverage reports. Human votes remain pending. */
export const PWEB_MONSTER_MANUAL_REVIEW_CATALOG = [
  {
    "slug": "arhdyra",
    "package": "arhdyra",
    "identity": "arhdyra/arhdyra",
    "bones": 34,
    "vertices": 10500,
    "stride": 24,
    "materials": 1,
    "textures": 1,
    "clips": 7,
    "clipIds": [
      "attack",
      "damage",
      "dead",
      "run",
      "skill",
      "stand",
      "walk"
    ],
    "duplicateGroup": null,
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip01",
    "skeletonEvidence": "MOBS/RAW/arhdyra/arhdyra.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "run",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kinds attack and resolves declared model.json.motions state=attack entries; package-specific direct visuals remain limited to fixed Duel evidence.",
        "strictPwebAllowed": true
      },
      "skill": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "skill",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DAMAGE_CLIP",
        "selectedClip": "damage",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DEAD_CLIP_PLUS_WORLD_FADE",
        "selectedClip": "dead",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 0,
      "gridRow": 0,
      "gridColumn": 0,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "armbeetle",
    "package": "armbeetle",
    "identity": "armbeetle/armbeetle",
    "bones": 60,
    "vertices": 2172,
    "stride": 24,
    "materials": 1,
    "textures": 1,
    "clips": 6,
    "clipIds": [
      "attack",
      "damage",
      "dead",
      "run",
      "stand",
      "walk"
    ],
    "duplicateGroup": null,
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip01",
    "skeletonEvidence": "MOBS/RAW/armbeetle/armbeetle.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "run",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kinds attack and resolves declared model.json.motions state=attack entries; package-specific direct visuals remain limited to fixed Duel evidence.",
        "strictPwebAllowed": true
      },
      "skill": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DAMAGE_CLIP",
        "selectedClip": "damage",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DEAD_CLIP_PLUS_WORLD_FADE",
        "selectedClip": "dead",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 1,
      "gridRow": 0,
      "gridColumn": 1,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "bal_crystal",
    "package": "bal_crystal",
    "identity": "bal_crystal/bal_crystal",
    "bones": 1,
    "vertices": 336,
    "stride": 24,
    "materials": 2,
    "textures": 2,
    "clips": 3,
    "clipIds": [
      "attack",
      "damage",
      "stand"
    ],
    "duplicateGroup": null,
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": null,
    "skeletonEvidence": "MOBS/RAW/bal_crystal/bal_crystal.model.json:boneNames unavailable",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "STAND_FALLBACK",
        "selectedClip": "stand",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "UNKNOWN",
        "category": "UNKNOWN",
        "resolution": "NO_DECLARED_RUN_OR_WALK",
        "selectedClip": null,
        "technicalClipAvailable": false,
        "fallbackUsed": false,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "UNKNOWN",
        "category": "TECHNICAL_ONLY",
        "resolution": "TECHNICAL_CLIP_ONLY",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A same-named attack clip exists, but the generic event consumer has no selectable declared motion for this relation.",
        "strictPwebAllowed": false
      },
      "skill": {
        "status": "UNKNOWN",
        "category": "NO_CLIP",
        "resolution": "NO_ACTION_CLIP",
        "selectedClip": null,
        "technicalClipAvailable": false,
        "fallbackUsed": false,
        "evidenceBasis": "No skill action clip is reachable through the observed generic action lookup or attack fallback.",
        "strictPwebAllowed": false
      },
      "damage": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DAMAGE_CLIP",
        "selectedClip": "damage",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "STAND_CLIP_PLUS_WORLD_FALL",
        "selectedClip": "stand",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 2,
      "gridRow": 0,
      "gridColumn": 2,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "beetle",
    "package": "beetle",
    "identity": "beetle/beetle",
    "bones": 27,
    "vertices": 2820,
    "stride": 24,
    "materials": 1,
    "textures": 1,
    "clips": 8,
    "clipIds": [
      "attack",
      "attack2",
      "damage",
      "dead",
      "run",
      "skill",
      "stand",
      "walk"
    ],
    "duplicateGroup": null,
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip01 box01",
    "skeletonEvidence": "MOBS/RAW/beetle/beetle.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "run",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kinds attack and resolves declared model.json.motions state=attack entries; package-specific direct visuals remain limited to fixed Duel evidence.",
        "strictPwebAllowed": true
      },
      "skill": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "skill",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DAMAGE_CLIP",
        "selectedClip": "damage",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DEAD_CLIP_PLUS_WORLD_FADE",
        "selectedClip": "dead",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 3,
      "gridRow": 0,
      "gridColumn": 3,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "bguardian",
    "package": "bguardian",
    "identity": "bguardian/bguardian",
    "bones": 59,
    "vertices": 12219,
    "stride": 24,
    "materials": 5,
    "textures": 5,
    "clips": 8,
    "clipIds": [
      "attack",
      "attack2",
      "damage",
      "dead",
      "run",
      "skill",
      "stand",
      "walk"
    ],
    "duplicateGroup": null,
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip01",
    "skeletonEvidence": "MOBS/RAW/bguardian/bguardian.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "DIRECT",
        "category": "DIRECT_PACKAGE",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": true
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "run",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "DIRECT",
        "category": "DIRECT_PACKAGE",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kinds attack and resolves declared model.json.motions state=attack entries; package-specific direct visuals remain limited to fixed Duel evidence.",
        "strictPwebAllowed": true
      },
      "skill": {
        "status": "DIRECT",
        "category": "DIRECT_PACKAGE",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "skill",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "DIRECT",
        "category": "DIRECT_PACKAGE",
        "resolution": "DECLARED_DAMAGE_CLIP",
        "selectedClip": "damage",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": true
      },
      "dead": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DEAD_CLIP_PLUS_WORLD_FADE",
        "selectedClip": "dead",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 4,
      "gridRow": 0,
      "gridColumn": 4,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "blizzardgiant",
    "package": "blizzardgiant",
    "identity": "blizzardgiant/blizzardgiant",
    "bones": 30,
    "vertices": 2430,
    "stride": 24,
    "materials": 2,
    "textures": 2,
    "clips": 6,
    "clipIds": [
      "attack",
      "damage",
      "dead",
      "skill",
      "stand",
      "walk"
    ],
    "duplicateGroup": null,
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip01",
    "skeletonEvidence": "MOBS/RAW/blizzardgiant/blizzardgiant.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "WALK_FALLBACK",
        "selectedClip": "walk",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kinds attack and resolves declared model.json.motions state=attack entries; package-specific direct visuals remain limited to fixed Duel evidence.",
        "strictPwebAllowed": true
      },
      "skill": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "skill",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DAMAGE_CLIP",
        "selectedClip": "damage",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DEAD_CLIP_PLUS_WORLD_FADE",
        "selectedClip": "dead",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 5,
      "gridRow": 0,
      "gridColumn": 5,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "bloodyknight",
    "package": "bknight",
    "identity": "bloodyknight/bknight",
    "bones": 50,
    "vertices": 8538,
    "stride": 24,
    "materials": 3,
    "textures": 3,
    "clips": 6,
    "clipIds": [
      "attack",
      "attack2",
      "dead",
      "skill",
      "stand",
      "walk"
    ],
    "duplicateGroup": null,
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip01",
    "skeletonEvidence": "MOBS/RAW/bknight/bknight.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "WALK_FALLBACK",
        "selectedClip": "walk",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kinds attack and resolves declared model.json.motions state=attack entries; package-specific direct visuals remain limited to fixed Duel evidence.",
        "strictPwebAllowed": true
      },
      "skill": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "skill",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "STAND_FALLBACK",
        "selectedClip": "stand",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DEAD_CLIP_PLUS_WORLD_FADE",
        "selectedClip": "dead",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 6,
      "gridRow": 0,
      "gridColumn": 6,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "castledoor",
    "package": "castledoor",
    "identity": "castledoor/castledoor",
    "bones": 5,
    "vertices": 2652,
    "stride": 24,
    "materials": 2,
    "textures": 2,
    "clips": 2,
    "clipIds": [
      "dead",
      "stand"
    ],
    "duplicateGroup": null,
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": null,
    "skeletonEvidence": "MOBS/RAW/castledoor/castledoor.model.json:boneNames unavailable",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "STAND_FALLBACK",
        "selectedClip": "stand",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "UNKNOWN",
        "category": "UNKNOWN",
        "resolution": "NO_DECLARED_RUN_OR_WALK",
        "selectedClip": null,
        "technicalClipAvailable": false,
        "fallbackUsed": false,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "UNKNOWN",
        "category": "NO_CLIP",
        "resolution": "NO_ACTION_CLIP",
        "selectedClip": null,
        "technicalClipAvailable": false,
        "fallbackUsed": false,
        "evidenceBasis": "No attack action clip is reachable through the observed generic action lookup or attack fallback.",
        "strictPwebAllowed": false
      },
      "skill": {
        "status": "UNKNOWN",
        "category": "NO_CLIP",
        "resolution": "NO_ACTION_CLIP",
        "selectedClip": null,
        "technicalClipAvailable": false,
        "fallbackUsed": false,
        "evidenceBasis": "No skill action clip is reachable through the observed generic action lookup or attack fallback.",
        "strictPwebAllowed": false
      },
      "damage": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "STAND_FALLBACK",
        "selectedClip": "stand",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DEAD_CLIP_PLUS_WORLD_FADE",
        "selectedClip": "dead",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 7,
      "gridRow": 0,
      "gridColumn": 7,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "cavemush",
    "package": "cmush",
    "identity": "cavemush/cmush",
    "bones": 47,
    "vertices": 1782,
    "stride": 24,
    "materials": 1,
    "textures": 1,
    "clips": 5,
    "clipIds": [
      "attack",
      "damage",
      "dead",
      "stand",
      "walk"
    ],
    "duplicateGroup": null,
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip01",
    "skeletonEvidence": "MOBS/RAW/cmush/cmush.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "WALK_FALLBACK",
        "selectedClip": "walk",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kinds attack and resolves declared model.json.motions state=attack entries; package-specific direct visuals remain limited to fixed Duel evidence.",
        "strictPwebAllowed": true
      },
      "skill": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DAMAGE_CLIP",
        "selectedClip": "damage",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DEAD_CLIP_PLUS_WORLD_FADE",
        "selectedClip": "dead",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 8,
      "gridRow": 1,
      "gridColumn": 0,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "chaingolem",
    "package": "chaingolem",
    "identity": "chaingolem/chaingolem",
    "bones": 28,
    "vertices": 2229,
    "stride": 24,
    "materials": 3,
    "textures": 3,
    "clips": 6,
    "clipIds": [
      "attack",
      "damage",
      "dead",
      "run",
      "stand",
      "walk"
    ],
    "duplicateGroup": null,
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip01 chain26",
    "skeletonEvidence": "MOBS/RAW/chaingolem/chaingolem.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "run",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kinds attack and resolves declared model.json.motions state=attack entries; package-specific direct visuals remain limited to fixed Duel evidence.",
        "strictPwebAllowed": true
      },
      "skill": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DAMAGE_CLIP",
        "selectedClip": "damage",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DEAD_CLIP_PLUS_WORLD_FADE",
        "selectedClip": "dead",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 9,
      "gridRow": 1,
      "gridColumn": 1,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "chaoscara",
    "package": "chaoscara",
    "identity": "chaoscara/chaoscara",
    "bones": 55,
    "vertices": 7344,
    "stride": 24,
    "materials": 5,
    "textures": 5,
    "clips": 7,
    "clipIds": [
      "attack",
      "damage",
      "dead",
      "skill",
      "skill2",
      "stand",
      "walk"
    ],
    "duplicateGroup": null,
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip01",
    "skeletonEvidence": "MOBS/RAW/chaoscara/chaoscara.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "WALK_FALLBACK",
        "selectedClip": "walk",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kinds attack and resolves declared model.json.motions state=attack entries; package-specific direct visuals remain limited to fixed Duel evidence.",
        "strictPwebAllowed": true
      },
      "skill": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "skill",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DAMAGE_CLIP",
        "selectedClip": "damage",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DEAD_CLIP_PLUS_WORLD_FADE",
        "selectedClip": "dead",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 10,
      "gridRow": 1,
      "gridColumn": 2,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "chimera",
    "package": "kimera_a",
    "identity": "chimera/kimera_a",
    "bones": 43,
    "vertices": 7878,
    "stride": 24,
    "materials": 3,
    "textures": 3,
    "clips": 7,
    "clipIds": [
      "attack",
      "attack2",
      "dead",
      "run",
      "skill",
      "stand",
      "walk"
    ],
    "duplicateGroup": null,
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip01",
    "skeletonEvidence": "MOBS/RAW/kimera_a/kimera_a.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "run",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kinds attack and resolves declared model.json.motions state=attack entries; package-specific direct visuals remain limited to fixed Duel evidence.",
        "strictPwebAllowed": true
      },
      "skill": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "skill",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "STAND_FALLBACK",
        "selectedClip": "stand",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DEAD_CLIP_PLUS_WORLD_FADE",
        "selectedClip": "dead",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 11,
      "gridRow": 1,
      "gridColumn": 3,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "cokris",
    "package": "cokris",
    "identity": "cokris/cokris",
    "bones": 43,
    "vertices": 609,
    "stride": 24,
    "materials": 3,
    "textures": 2,
    "clips": 5,
    "clipIds": [
      "attack",
      "damage",
      "dead",
      "stand",
      "walk"
    ],
    "duplicateGroup": null,
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip01",
    "skeletonEvidence": "MOBS/RAW/cokris/cokris.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "WALK_FALLBACK",
        "selectedClip": "walk",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kinds attack and resolves declared model.json.motions state=attack entries; package-specific direct visuals remain limited to fixed Duel evidence.",
        "strictPwebAllowed": true
      },
      "skill": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DAMAGE_CLIP",
        "selectedClip": "damage",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DEAD_CLIP_PLUS_WORLD_FADE",
        "selectedClip": "dead",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 12,
      "gridRow": 1,
      "gridColumn": 4,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "coldeye",
    "package": "coldeye",
    "identity": "coldeye/coldeye",
    "bones": 15,
    "vertices": 3198,
    "stride": 24,
    "materials": 1,
    "textures": 1,
    "clips": 7,
    "clipIds": [
      "attack",
      "damage",
      "dead",
      "run",
      "skill",
      "stand",
      "walk"
    ],
    "duplicateGroup": "1",
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip01",
    "skeletonEvidence": "MOBS/RAW/coldeye/coldeye.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "run",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kinds attack and resolves declared model.json.motions state=attack entries; package-specific direct visuals remain limited to fixed Duel evidence.",
        "strictPwebAllowed": true
      },
      "skill": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "skill",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DAMAGE_CLIP",
        "selectedClip": "damage",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DEAD_CLIP_PLUS_WORLD_FADE",
        "selectedClip": "dead",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 13,
      "gridRow": 1,
      "gridColumn": 5,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "coldeye",
    "package": "redeye",
    "identity": "coldeye/redeye",
    "bones": 15,
    "vertices": 3198,
    "stride": 24,
    "materials": 1,
    "textures": 1,
    "clips": 7,
    "clipIds": [
      "attack",
      "damage",
      "dead",
      "run",
      "skill",
      "stand",
      "walk"
    ],
    "duplicateGroup": "1",
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip01",
    "skeletonEvidence": "MOBS/RAW/redeye/redeye.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "run",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kinds attack and resolves declared model.json.motions state=attack entries; package-specific direct visuals remain limited to fixed Duel evidence.",
        "strictPwebAllowed": true
      },
      "skill": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "skill",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DAMAGE_CLIP",
        "selectedClip": "damage",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DEAD_CLIP_PLUS_WORLD_FADE",
        "selectedClip": "dead",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 14,
      "gridRow": 1,
      "gridColumn": 6,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "cstone",
    "package": "cstone",
    "identity": "cstone/cstone",
    "bones": 12,
    "vertices": 144,
    "stride": 24,
    "materials": 1,
    "textures": 1,
    "clips": 1,
    "clipIds": [
      "stand"
    ],
    "duplicateGroup": null,
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip01 01",
    "skeletonEvidence": "MOBS/RAW/cstone/cstone.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "STAND_FALLBACK",
        "selectedClip": "stand",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "UNKNOWN",
        "category": "UNKNOWN",
        "resolution": "NO_DECLARED_RUN_OR_WALK",
        "selectedClip": null,
        "technicalClipAvailable": false,
        "fallbackUsed": false,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "UNKNOWN",
        "category": "NO_CLIP",
        "resolution": "NO_ACTION_CLIP",
        "selectedClip": null,
        "technicalClipAvailable": false,
        "fallbackUsed": false,
        "evidenceBasis": "No attack action clip is reachable through the observed generic action lookup or attack fallback.",
        "strictPwebAllowed": false
      },
      "skill": {
        "status": "UNKNOWN",
        "category": "NO_CLIP",
        "resolution": "NO_ACTION_CLIP",
        "selectedClip": null,
        "technicalClipAvailable": false,
        "fallbackUsed": false,
        "evidenceBasis": "No skill action clip is reachable through the observed generic action lookup or attack fallback.",
        "strictPwebAllowed": false
      },
      "damage": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "STAND_FALLBACK",
        "selectedClip": "stand",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "STAND_CLIP_PLUS_WORLD_FALL",
        "selectedClip": "stand",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 15,
      "gridRow": 1,
      "gridColumn": 7,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "cyclopswarrior",
    "package": "cyclopswarrior",
    "identity": "cyclopswarrior/cyclopswarrior",
    "bones": 26,
    "vertices": 3081,
    "stride": 24,
    "materials": 4,
    "textures": 4,
    "clips": 7,
    "clipIds": [
      "attack",
      "attack2",
      "damage",
      "dead",
      "run",
      "stand",
      "walk"
    ],
    "duplicateGroup": null,
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip01",
    "skeletonEvidence": "MOBS/RAW/cyclopswarrior/cyclopswarrior.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "run",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kinds attack and resolves declared model.json.motions state=attack entries; package-specific direct visuals remain limited to fixed Duel evidence.",
        "strictPwebAllowed": true
      },
      "skill": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DAMAGE_CLIP",
        "selectedClip": "damage",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DEAD_CLIP_PLUS_WORLD_FADE",
        "selectedClip": "dead",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 16,
      "gridRow": 2,
      "gridColumn": 0,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "d_ar",
    "package": "dar",
    "identity": "d_ar/dar",
    "bones": 46,
    "vertices": 8892,
    "stride": 24,
    "materials": 9,
    "textures": 9,
    "clips": 8,
    "clipIds": [
      "attack",
      "damage",
      "dead",
      "run",
      "skill",
      "skill2",
      "stand",
      "walk"
    ],
    "duplicateGroup": null,
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip01",
    "skeletonEvidence": "MOBS/RAW/dar/dar.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "run",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kinds attack and resolves declared model.json.motions state=attack entries; package-specific direct visuals remain limited to fixed Duel evidence.",
        "strictPwebAllowed": true
      },
      "skill": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "skill",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DAMAGE_CLIP",
        "selectedClip": "damage",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DEAD_CLIP_PLUS_WORLD_FADE",
        "selectedClip": "dead",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 17,
      "gridRow": 2,
      "gridColumn": 1,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "d_atal",
    "package": "datal",
    "identity": "d_atal/datal",
    "bones": 56,
    "vertices": 9777,
    "stride": 24,
    "materials": 7,
    "textures": 7,
    "clips": 8,
    "clipIds": [
      "attack",
      "damage",
      "dead",
      "run",
      "skill",
      "skill2",
      "stand",
      "walk"
    ],
    "duplicateGroup": null,
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip01",
    "skeletonEvidence": "MOBS/RAW/datal/datal.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "run",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kinds attack and resolves declared model.json.motions state=attack entries; package-specific direct visuals remain limited to fixed Duel evidence.",
        "strictPwebAllowed": true
      },
      "skill": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "skill",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DAMAGE_CLIP",
        "selectedClip": "damage",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DEAD_CLIP_PLUS_WORLD_FADE",
        "selectedClip": "dead",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 18,
      "gridRow": 2,
      "gridColumn": 2,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "d_fi",
    "package": "dfi",
    "identity": "d_fi/dfi",
    "bones": 58,
    "vertices": 9312,
    "stride": 24,
    "materials": 6,
    "textures": 6,
    "clips": 9,
    "clipIds": [
      "attack",
      "attack2",
      "damage",
      "dead",
      "run",
      "skill",
      "skill2",
      "stand",
      "walk"
    ],
    "duplicateGroup": null,
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip01",
    "skeletonEvidence": "MOBS/RAW/dfi/dfi.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "run",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kinds attack and resolves declared model.json.motions state=attack entries; package-specific direct visuals remain limited to fixed Duel evidence.",
        "strictPwebAllowed": true
      },
      "skill": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "skill",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DAMAGE_CLIP",
        "selectedClip": "damage",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DEAD_CLIP_PLUS_WORLD_FADE",
        "selectedClip": "dead",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 19,
      "gridRow": 2,
      "gridColumn": 3,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "d_kn",
    "package": "dkn",
    "identity": "d_kn/dkn",
    "bones": 58,
    "vertices": 9699,
    "stride": 24,
    "materials": 8,
    "textures": 8,
    "clips": 9,
    "clipIds": [
      "attack",
      "attack2",
      "damage",
      "dead",
      "run",
      "skill",
      "skill2",
      "stand",
      "walk"
    ],
    "duplicateGroup": null,
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip01",
    "skeletonEvidence": "MOBS/RAW/dkn/dkn.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "run",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kinds attack and resolves declared model.json.motions state=attack entries; package-specific direct visuals remain limited to fixed Duel evidence.",
        "strictPwebAllowed": true
      },
      "skill": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "skill",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DAMAGE_CLIP",
        "selectedClip": "damage",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DEAD_CLIP_PLUS_WORLD_FADE",
        "selectedClip": "dead",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 20,
      "gridRow": 2,
      "gridColumn": 4,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "d_meca",
    "package": "dmeca",
    "identity": "d_meca/dmeca",
    "bones": 58,
    "vertices": 12075,
    "stride": 24,
    "materials": 8,
    "textures": 8,
    "clips": 8,
    "clipIds": [
      "attack",
      "damage",
      "dead",
      "run",
      "skill",
      "skill2",
      "stand",
      "walk"
    ],
    "duplicateGroup": null,
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip01",
    "skeletonEvidence": "MOBS/RAW/dmeca/dmeca.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "run",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kinds attack and resolves declared model.json.motions state=attack entries; package-specific direct visuals remain limited to fixed Duel evidence.",
        "strictPwebAllowed": true
      },
      "skill": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "skill",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DAMAGE_CLIP",
        "selectedClip": "damage",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DEAD_CLIP_PLUS_WORLD_FADE",
        "selectedClip": "dead",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 21,
      "gridRow": 2,
      "gridColumn": 5,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "d_pa",
    "package": "dpike",
    "identity": "d_pa/dpike",
    "bones": 52,
    "vertices": 10062,
    "stride": 24,
    "materials": 8,
    "textures": 8,
    "clips": 9,
    "clipIds": [
      "attack",
      "attack2",
      "damage",
      "dead",
      "run",
      "skill",
      "skill2",
      "stand",
      "walk"
    ],
    "duplicateGroup": null,
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip01",
    "skeletonEvidence": "MOBS/RAW/dpike/dpike.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "run",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kinds attack and resolves declared model.json.motions state=attack entries; package-specific direct visuals remain limited to fixed Duel evidence.",
        "strictPwebAllowed": true
      },
      "skill": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "skill",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DAMAGE_CLIP",
        "selectedClip": "damage",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DEAD_CLIP_PLUS_WORLD_FADE",
        "selectedClip": "dead",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 22,
      "gridRow": 2,
      "gridColumn": 6,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "d_pr",
    "package": "dpr",
    "identity": "d_pr/dpr",
    "bones": 65,
    "vertices": 7140,
    "stride": 24,
    "materials": 7,
    "textures": 7,
    "clips": 9,
    "clipIds": [
      "attack",
      "damage",
      "dead",
      "run",
      "skill",
      "skill2",
      "skill3",
      "stand",
      "walk"
    ],
    "duplicateGroup": null,
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip01",
    "skeletonEvidence": "MOBS/RAW/dpr/dpr.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "run",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kinds attack and resolves declared model.json.motions state=attack entries; package-specific direct visuals remain limited to fixed Duel evidence.",
        "strictPwebAllowed": true
      },
      "skill": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "skill",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DAMAGE_CLIP",
        "selectedClip": "damage",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DEAD_CLIP_PLUS_WORLD_FADE",
        "selectedClip": "dead",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 23,
      "gridRow": 2,
      "gridColumn": 7,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "darkguard",
    "package": "skullac",
    "identity": "darkguard/skullac",
    "bones": 57,
    "vertices": 7824,
    "stride": 24,
    "materials": 5,
    "textures": 5,
    "clips": 4,
    "clipIds": [
      "attack",
      "dead",
      "skill",
      "stand"
    ],
    "duplicateGroup": null,
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip01",
    "skeletonEvidence": "MOBS/RAW/skullac/skullac.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "STAND_FALLBACK",
        "selectedClip": "stand",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "UNKNOWN",
        "category": "UNKNOWN",
        "resolution": "NO_DECLARED_RUN_OR_WALK",
        "selectedClip": null,
        "technicalClipAvailable": false,
        "fallbackUsed": false,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kinds attack and resolves declared model.json.motions state=attack entries; package-specific direct visuals remain limited to fixed Duel evidence.",
        "strictPwebAllowed": true
      },
      "skill": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "skill",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "STAND_FALLBACK",
        "selectedClip": "stand",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DEAD_CLIP_PLUS_WORLD_FADE",
        "selectedClip": "dead",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 24,
      "gridRow": 3,
      "gridColumn": 0,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "darkmage",
    "package": "skullma",
    "identity": "darkmage/skullma",
    "bones": 71,
    "vertices": 5508,
    "stride": 24,
    "materials": 3,
    "textures": 3,
    "clips": 5,
    "clipIds": [
      "attack",
      "attack2",
      "dead",
      "skill",
      "stand"
    ],
    "duplicateGroup": null,
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip01",
    "skeletonEvidence": "MOBS/RAW/skullma/skullma.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "STAND_FALLBACK",
        "selectedClip": "stand",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "UNKNOWN",
        "category": "UNKNOWN",
        "resolution": "NO_DECLARED_RUN_OR_WALK",
        "selectedClip": null,
        "technicalClipAvailable": false,
        "fallbackUsed": false,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kinds attack and resolves declared model.json.motions state=attack entries; package-specific direct visuals remain limited to fixed Duel evidence.",
        "strictPwebAllowed": true
      },
      "skill": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "skill",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "STAND_FALLBACK",
        "selectedClip": "stand",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DEAD_CLIP_PLUS_WORLD_FADE",
        "selectedClip": "dead",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 25,
      "gridRow": 3,
      "gridColumn": 1,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "darkphalanx",
    "package": "darkphalanx",
    "identity": "darkphalanx/darkphalanx",
    "bones": 46,
    "vertices": 9810,
    "stride": 24,
    "materials": 4,
    "textures": 4,
    "clips": 6,
    "clipIds": [
      "attack",
      "attack2",
      "dead",
      "skill",
      "stand",
      "walk"
    ],
    "duplicateGroup": null,
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip01",
    "skeletonEvidence": "MOBS/RAW/darkphalanx/darkphalanx.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "WALK_FALLBACK",
        "selectedClip": "walk",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kinds attack and resolves declared model.json.motions state=attack entries; package-specific direct visuals remain limited to fixed Duel evidence.",
        "strictPwebAllowed": true
      },
      "skill": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "skill",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "STAND_FALLBACK",
        "selectedClip": "stand",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DEAD_CLIP_PLUS_WORLD_FADE",
        "selectedClip": "dead",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 26,
      "gridRow": 3,
      "gridColumn": 2,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "deadhopy",
    "package": "deadhopy",
    "identity": "deadhopy/deadhopy",
    "bones": 5,
    "vertices": 2196,
    "stride": 24,
    "materials": 1,
    "textures": 1,
    "clips": 5,
    "clipIds": [
      "attack",
      "damage",
      "dead",
      "stand",
      "walk"
    ],
    "duplicateGroup": null,
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip01",
    "skeletonEvidence": "MOBS/RAW/deadhopy/deadhopy.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "WALK_FALLBACK",
        "selectedClip": "walk",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kinds attack and resolves declared model.json.motions state=attack entries; package-specific direct visuals remain limited to fixed Duel evidence.",
        "strictPwebAllowed": true
      },
      "skill": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DAMAGE_CLIP",
        "selectedClip": "damage",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DEAD_CLIP_PLUS_WORLD_FADE",
        "selectedClip": "dead",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 27,
      "gridRow": 3,
      "gridColumn": 3,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "deadkinghopy",
    "package": "deadkinghopy",
    "identity": "deadkinghopy/deadkinghopy",
    "bones": 19,
    "vertices": 4392,
    "stride": 24,
    "materials": 2,
    "textures": 2,
    "clips": 6,
    "clipIds": [
      "attack",
      "attack2",
      "damage",
      "dead",
      "stand",
      "walk"
    ],
    "duplicateGroup": null,
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip-01",
    "skeletonEvidence": "MOBS/RAW/deadkinghopy/deadkinghopy.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "WALK_FALLBACK",
        "selectedClip": "walk",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kinds attack and resolves declared model.json.motions state=attack entries; package-specific direct visuals remain limited to fixed Duel evidence.",
        "strictPwebAllowed": true
      },
      "skill": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DAMAGE_CLIP",
        "selectedClip": "damage",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DEAD_CLIP_PLUS_WORLD_FADE",
        "selectedClip": "dead",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 28,
      "gridRow": 3,
      "gridColumn": 4,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "deadzone",
    "package": "deadzone",
    "identity": "deadzone/deadzone",
    "bones": 56,
    "vertices": 3441,
    "stride": 24,
    "materials": 3,
    "textures": 2,
    "clips": 7,
    "clipIds": [
      "attack",
      "attack2",
      "attack3",
      "damage",
      "run",
      "stand",
      "walk"
    ],
    "duplicateGroup": null,
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip01",
    "skeletonEvidence": "MOBS/RAW/deadzone/deadzone.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "run",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kinds attack and resolves declared model.json.motions state=attack entries; package-specific direct visuals remain limited to fixed Duel evidence.",
        "strictPwebAllowed": true
      },
      "skill": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DAMAGE_CLIP",
        "selectedClip": "damage",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "STAND_CLIP_PLUS_WORLD_FALL",
        "selectedClip": "stand",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 29,
      "gridRow": 3,
      "gridColumn": 5,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "death_knight",
    "package": "death_knight",
    "identity": "death_knight/death_knight",
    "bones": 45,
    "vertices": 7404,
    "stride": 24,
    "materials": 6,
    "textures": 6,
    "clips": 11,
    "clipIds": [
      "attack",
      "attack2",
      "attack3",
      "attack4",
      "attack5",
      "damage",
      "dead",
      "run",
      "skill",
      "stand",
      "walk"
    ],
    "duplicateGroup": null,
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip01",
    "skeletonEvidence": "MOBS/RAW/death_knight/death_knight.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "DIRECT",
        "category": "DIRECT_PACKAGE",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": true
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "run",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "DIRECT",
        "category": "DIRECT_PACKAGE",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kinds attack and resolves declared model.json.motions state=attack entries; package-specific direct visuals remain limited to fixed Duel evidence.",
        "strictPwebAllowed": true
      },
      "skill": {
        "status": "DIRECT",
        "category": "DIRECT_PACKAGE",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "skill",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "DIRECT",
        "category": "DIRECT_PACKAGE",
        "resolution": "DECLARED_DAMAGE_CLIP",
        "selectedClip": "damage",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": true
      },
      "dead": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DEAD_CLIP_PLUS_WORLD_FADE",
        "selectedClip": "dead",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 30,
      "gridRow": 3,
      "gridColumn": 6,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "devilbird",
    "package": "devilbird",
    "identity": "devilbird/devilbird",
    "bones": 45,
    "vertices": 4578,
    "stride": 24,
    "materials": 2,
    "textures": 2,
    "clips": 7,
    "clipIds": [
      "attack",
      "attack2",
      "damage",
      "dead",
      "skill",
      "stand",
      "walk"
    ],
    "duplicateGroup": null,
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip01",
    "skeletonEvidence": "MOBS/RAW/devilbird/devilbird.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "WALK_FALLBACK",
        "selectedClip": "walk",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kinds attack and resolves declared model.json.motions state=attack entries; package-specific direct visuals remain limited to fixed Duel evidence.",
        "strictPwebAllowed": true
      },
      "skill": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "skill",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DAMAGE_CLIP",
        "selectedClip": "damage",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DEAD_CLIP_PLUS_WORLD_FADE",
        "selectedClip": "dead",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 31,
      "gridRow": 3,
      "gridColumn": 7,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "esnail",
    "package": "esnail",
    "identity": "esnail/esnail",
    "bones": 51,
    "vertices": 1836,
    "stride": 24,
    "materials": 1,
    "textures": 1,
    "clips": 7,
    "clipIds": [
      "attack",
      "damage",
      "dead",
      "run",
      "skill",
      "stand",
      "walk"
    ],
    "duplicateGroup": null,
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip01 box01",
    "skeletonEvidence": "MOBS/RAW/esnail/esnail.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "run",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kinds attack and resolves declared model.json.motions state=attack entries; package-specific direct visuals remain limited to fixed Duel evidence.",
        "strictPwebAllowed": true
      },
      "skill": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "skill",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DAMAGE_CLIP",
        "selectedClip": "damage",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DEAD_CLIP_PLUS_WORLD_FADE",
        "selectedClip": "dead",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 32,
      "gridRow": 4,
      "gridColumn": 0,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "evilmaple",
    "package": "evilmaple",
    "identity": "evilmaple/evilmaple",
    "bones": 27,
    "vertices": 2595,
    "stride": 24,
    "materials": 2,
    "textures": 2,
    "clips": 6,
    "clipIds": [
      "attack",
      "damage",
      "dead",
      "skill",
      "stand",
      "walk"
    ],
    "duplicateGroup": null,
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip01",
    "skeletonEvidence": "MOBS/RAW/evilmaple/evilmaple.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "WALK_FALLBACK",
        "selectedClip": "walk",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kinds attack and resolves declared model.json.motions state=attack entries; package-specific direct visuals remain limited to fixed Duel evidence.",
        "strictPwebAllowed": true
      },
      "skill": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "skill",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DAMAGE_CLIP",
        "selectedClip": "damage",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DEAD_CLIP_PLUS_WORLD_FADE",
        "selectedClip": "dead",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 33,
      "gridRow": 4,
      "gridColumn": 1,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "evilplant",
    "package": "evilplant",
    "identity": "evilplant/evilplant",
    "bones": 27,
    "vertices": 2580,
    "stride": 24,
    "materials": 2,
    "textures": 2,
    "clips": 6,
    "clipIds": [
      "attack",
      "damage",
      "dead",
      "skill",
      "stand",
      "walk"
    ],
    "duplicateGroup": null,
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip01",
    "skeletonEvidence": "MOBS/RAW/evilplant/evilplant.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "WALK_FALLBACK",
        "selectedClip": "walk",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kinds attack and resolves declared model.json.motions state=attack entries; package-specific direct visuals remain limited to fixed Duel evidence.",
        "strictPwebAllowed": true
      },
      "skill": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "skill",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DAMAGE_CLIP",
        "selectedClip": "damage",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DEAD_CLIP_PLUS_WORLD_FADE",
        "selectedClip": "dead",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 34,
      "gridRow": 4,
      "gridColumn": 2,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "evilspirit",
    "package": "evilspirit",
    "identity": "evilspirit/evilspirit",
    "bones": 29,
    "vertices": 1518,
    "stride": 24,
    "materials": 2,
    "textures": 2,
    "clips": 6,
    "clipIds": [
      "attack",
      "attack2",
      "damage",
      "skill",
      "stand",
      "walk"
    ],
    "duplicateGroup": null,
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip01",
    "skeletonEvidence": "MOBS/RAW/evilspirit/evilspirit.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "WALK_FALLBACK",
        "selectedClip": "walk",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kinds attack and resolves declared model.json.motions state=attack entries; package-specific direct visuals remain limited to fixed Duel evidence.",
        "strictPwebAllowed": true
      },
      "skill": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "skill",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DAMAGE_CLIP",
        "selectedClip": "damage",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "STAND_CLIP_PLUS_WORLD_FALL",
        "selectedClip": "stand",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 35,
      "gridRow": 4,
      "gridColumn": 3,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "figon",
    "package": "figon",
    "identity": "figon/figon",
    "bones": 29,
    "vertices": 1998,
    "stride": 24,
    "materials": 2,
    "textures": 2,
    "clips": 6,
    "clipIds": [
      "attack",
      "attack2",
      "damage",
      "run",
      "stand",
      "walk"
    ],
    "duplicateGroup": null,
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip01",
    "skeletonEvidence": "MOBS/RAW/figon/figon.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "run",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kinds attack and resolves declared model.json.motions state=attack entries; package-specific direct visuals remain limited to fixed Duel evidence.",
        "strictPwebAllowed": true
      },
      "skill": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DAMAGE_CLIP",
        "selectedClip": "damage",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "STAND_CLIP_PLUS_WORLD_FALL",
        "selectedClip": "stand",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 36,
      "gridRow": 4,
      "gridColumn": 4,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "firegolem",
    "package": "firegolem",
    "identity": "firegolem/firegolem",
    "bones": 29,
    "vertices": 1518,
    "stride": 24,
    "materials": 2,
    "textures": 2,
    "clips": 6,
    "clipIds": [
      "attack",
      "attack2",
      "damage",
      "skill",
      "stand",
      "walk"
    ],
    "duplicateGroup": null,
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip01",
    "skeletonEvidence": "MOBS/RAW/firegolem/firegolem.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "WALK_FALLBACK",
        "selectedClip": "walk",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kinds attack and resolves declared model.json.motions state=attack entries; package-specific direct visuals remain limited to fixed Duel evidence.",
        "strictPwebAllowed": true
      },
      "skill": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "skill",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DAMAGE_CLIP",
        "selectedClip": "damage",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "STAND_CLIP_PLUS_WORLD_FALL",
        "selectedClip": "stand",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 37,
      "gridRow": 4,
      "gridColumn": 5,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "fireworm",
    "package": "fireworm",
    "identity": "fireworm/fireworm",
    "bones": 27,
    "vertices": 4806,
    "stride": 24,
    "materials": 2,
    "textures": 2,
    "clips": 4,
    "clipIds": [
      "attack",
      "dead",
      "skill",
      "stand"
    ],
    "duplicateGroup": null,
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip01",
    "skeletonEvidence": "MOBS/RAW/fireworm/fireworm.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "STAND_FALLBACK",
        "selectedClip": "stand",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "UNKNOWN",
        "category": "UNKNOWN",
        "resolution": "NO_DECLARED_RUN_OR_WALK",
        "selectedClip": null,
        "technicalClipAvailable": false,
        "fallbackUsed": false,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kinds attack and resolves declared model.json.motions state=attack entries; package-specific direct visuals remain limited to fixed Duel evidence.",
        "strictPwebAllowed": true
      },
      "skill": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "skill",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "STAND_FALLBACK",
        "selectedClip": "stand",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DEAD_CLIP_PLUS_WORLD_FADE",
        "selectedClip": "dead",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 38,
      "gridRow": 4,
      "gridColumn": 6,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "frost",
    "package": "frost",
    "identity": "frost/frost",
    "bones": 39,
    "vertices": 4026,
    "stride": 24,
    "materials": 2,
    "textures": 2,
    "clips": 11,
    "clipIds": [
      "attack",
      "attack2",
      "attack3",
      "attack4",
      "damage",
      "dead",
      "run",
      "skill",
      "stand",
      "stand2",
      "walk"
    ],
    "duplicateGroup": null,
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip01",
    "skeletonEvidence": "MOBS/RAW/frost/frost.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "run",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kinds attack and resolves declared model.json.motions state=attack entries; package-specific direct visuals remain limited to fixed Duel evidence.",
        "strictPwebAllowed": true
      },
      "skill": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "skill",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DAMAGE_CLIP",
        "selectedClip": "damage",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DEAD_CLIP_PLUS_WORLD_FADE",
        "selectedClip": "dead",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 39,
      "gridRow": 4,
      "gridColumn": 7,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "frozen",
    "package": "frozen",
    "identity": "frozen/frozen",
    "bones": 39,
    "vertices": 3138,
    "stride": 24,
    "materials": 2,
    "textures": 2,
    "clips": 7,
    "clipIds": [
      "attack",
      "damage",
      "dead",
      "run",
      "skill",
      "stand",
      "walk"
    ],
    "duplicateGroup": null,
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip01",
    "skeletonEvidence": "MOBS/RAW/frozen/frozen.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "run",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kinds attack and resolves declared model.json.motions state=attack entries; package-specific direct visuals remain limited to fixed Duel evidence.",
        "strictPwebAllowed": true
      },
      "skill": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "skill",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DAMAGE_CLIP",
        "selectedClip": "damage",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DEAD_CLIP_PLUS_WORLD_FADE",
        "selectedClip": "dead",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 40,
      "gridRow": 5,
      "gridColumn": 0,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "ghost",
    "package": "ghost",
    "identity": "ghost/ghost",
    "bones": 57,
    "vertices": 1434,
    "stride": 24,
    "materials": 1,
    "textures": 1,
    "clips": 5,
    "clipIds": [
      "attack",
      "damage",
      "dead",
      "stand",
      "walk"
    ],
    "duplicateGroup": null,
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip01",
    "skeletonEvidence": "MOBS/RAW/ghost/ghost.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "WALK_FALLBACK",
        "selectedClip": "walk",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kinds attack and resolves declared model.json.motions state=attack entries; package-specific direct visuals remain limited to fixed Duel evidence.",
        "strictPwebAllowed": true
      },
      "skill": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DAMAGE_CLIP",
        "selectedClip": "damage",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DEAD_CLIP_PLUS_WORLD_FADE",
        "selectedClip": "dead",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 41,
      "gridRow": 5,
      "gridColumn": 1,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "goblinchief",
    "package": "goblinchief",
    "identity": "goblinchief/goblinchief",
    "bones": 41,
    "vertices": 3039,
    "stride": 24,
    "materials": 4,
    "textures": 4,
    "clips": 7,
    "clipIds": [
      "attack",
      "attack2",
      "damage",
      "dead",
      "run",
      "stand",
      "walk"
    ],
    "duplicateGroup": "2",
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip01",
    "skeletonEvidence": "MOBS/RAW/goblinchief/goblinchief.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "run",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kinds attack and resolves declared model.json.motions state=attack entries; package-specific direct visuals remain limited to fixed Duel evidence.",
        "strictPwebAllowed": true
      },
      "skill": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DAMAGE_CLIP",
        "selectedClip": "damage",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DEAD_CLIP_PLUS_WORLD_FADE",
        "selectedClip": "dead",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 42,
      "gridRow": 5,
      "gridColumn": 2,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "goblinchief",
    "package": "noschief",
    "identity": "goblinchief/noschief",
    "bones": 41,
    "vertices": 3039,
    "stride": 24,
    "materials": 4,
    "textures": 4,
    "clips": 7,
    "clipIds": [
      "attack",
      "attack2",
      "damage",
      "dead",
      "run",
      "stand",
      "walk"
    ],
    "duplicateGroup": "2",
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip01",
    "skeletonEvidence": "MOBS/RAW/noschief/noschief.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "run",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kinds attack and resolves declared model.json.motions state=attack entries; package-specific direct visuals remain limited to fixed Duel evidence.",
        "strictPwebAllowed": true
      },
      "skill": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DAMAGE_CLIP",
        "selectedClip": "damage",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DEAD_CLIP_PLUS_WORLD_FADE",
        "selectedClip": "dead",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 43,
      "gridRow": 5,
      "gridColumn": 3,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "goblinshaman",
    "package": "goblinshaman",
    "identity": "goblinshaman/goblinshaman",
    "bones": 35,
    "vertices": 10986,
    "stride": 24,
    "materials": 1,
    "textures": 1,
    "clips": 7,
    "clipIds": [
      "attack",
      "damage",
      "dead",
      "run",
      "skill",
      "stand",
      "walk"
    ],
    "duplicateGroup": null,
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip01",
    "skeletonEvidence": "MOBS/RAW/goblinshaman/goblinshaman.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "run",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kinds attack and resolves declared model.json.motions state=attack entries; package-specific direct visuals remain limited to fixed Duel evidence.",
        "strictPwebAllowed": true
      },
      "skill": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "skill",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DAMAGE_CLIP",
        "selectedClip": "damage",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DEAD_CLIP_PLUS_WORLD_FADE",
        "selectedClip": "dead",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 44,
      "gridRow": 5,
      "gridColumn": 4,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "gorgon",
    "package": "gorgon",
    "identity": "gorgon/gorgon",
    "bones": 48,
    "vertices": 9786,
    "stride": 24,
    "materials": 4,
    "textures": 4,
    "clips": 6,
    "clipIds": [
      "attack",
      "attack2",
      "dead",
      "skill",
      "stand",
      "walk"
    ],
    "duplicateGroup": null,
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip01",
    "skeletonEvidence": "MOBS/RAW/gorgon/gorgon.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "WALK_FALLBACK",
        "selectedClip": "walk",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kinds attack and resolves declared model.json.motions state=attack entries; package-specific direct visuals remain limited to fixed Duel evidence.",
        "strictPwebAllowed": true
      },
      "skill": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "skill",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "STAND_FALLBACK",
        "selectedClip": "stand",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DEAD_CLIP_PLUS_WORLD_FADE",
        "selectedClip": "dead",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 45,
      "gridRow": 5,
      "gridColumn": 5,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "great_greven",
    "package": "great_greven",
    "identity": "great_greven/great_greven",
    "bones": 40,
    "vertices": 2766,
    "stride": 24,
    "materials": 2,
    "textures": 2,
    "clips": 6,
    "clipIds": [
      "attack",
      "damage",
      "dead",
      "run",
      "stand",
      "walk"
    ],
    "duplicateGroup": null,
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip01",
    "skeletonEvidence": "MOBS/RAW/great_greven/great_greven.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "run",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kinds attack and resolves declared model.json.motions state=attack entries; package-specific direct visuals remain limited to fixed Duel evidence.",
        "strictPwebAllowed": true
      },
      "skill": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DAMAGE_CLIP",
        "selectedClip": "damage",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DEAD_CLIP_PLUS_WORLD_FADE",
        "selectedClip": "dead",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 46,
      "gridRow": 5,
      "gridColumn": 6,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "grotesque",
    "package": "grotesque",
    "identity": "grotesque/grotesque",
    "bones": 32,
    "vertices": 4092,
    "stride": 24,
    "materials": 3,
    "textures": 3,
    "clips": 8,
    "clipIds": [
      "attack",
      "attack2",
      "damage",
      "dead",
      "run",
      "skill",
      "stand",
      "walk"
    ],
    "duplicateGroup": null,
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip01",
    "skeletonEvidence": "MOBS/RAW/grotesque/grotesque.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "run",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kinds attack and resolves declared model.json.motions state=attack entries; package-specific direct visuals remain limited to fixed Duel evidence.",
        "strictPwebAllowed": true
      },
      "skill": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "skill",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DAMAGE_CLIP",
        "selectedClip": "damage",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DEAD_CLIP_PLUS_WORLD_FADE",
        "selectedClip": "dead",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 47,
      "gridRow": 5,
      "gridColumn": 7,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "guardian",
    "package": "guardian",
    "identity": "guardian/guardian",
    "bones": 63,
    "vertices": 5220,
    "stride": 24,
    "materials": 6,
    "textures": 3,
    "clips": 8,
    "clipIds": [
      "attack",
      "attack2",
      "damage",
      "dead",
      "run",
      "skill",
      "stand",
      "walk"
    ],
    "duplicateGroup": null,
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip01",
    "skeletonEvidence": "MOBS/RAW/guardian/guardian.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "run",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kinds attack and resolves declared model.json.motions state=attack entries; package-specific direct visuals remain limited to fixed Duel evidence.",
        "strictPwebAllowed": true
      },
      "skill": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "skill",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DAMAGE_CLIP",
        "selectedClip": "damage",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DEAD_CLIP_PLUS_WORLD_FADE",
        "selectedClip": "dead",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 48,
      "gridRow": 6,
      "gridColumn": 0,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "hammer_decoy",
    "package": "hammer_decoy",
    "identity": "hammer_decoy/hammer_decoy",
    "bones": 42,
    "vertices": 2046,
    "stride": 24,
    "materials": 2,
    "textures": 2,
    "clips": 6,
    "clipIds": [
      "attack",
      "damage",
      "dead",
      "run",
      "stand",
      "walk"
    ],
    "duplicateGroup": null,
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip-000",
    "skeletonEvidence": "MOBS/RAW/hammer_decoy/hammer_decoy.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "run",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kinds attack and resolves declared model.json.motions state=attack entries; package-specific direct visuals remain limited to fixed Duel evidence.",
        "strictPwebAllowed": true
      },
      "skill": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DAMAGE_CLIP",
        "selectedClip": "damage",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DEAD_CLIP_PLUS_WORLD_FADE",
        "selectedClip": "dead",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 49,
      "gridRow": 6,
      "gridColumn": 1,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "hammer_goblin",
    "package": "hammer_goblin",
    "identity": "hammer_goblin/hammer_goblin",
    "bones": 25,
    "vertices": 3189,
    "stride": 24,
    "materials": 4,
    "textures": 4,
    "clips": 6,
    "clipIds": [
      "attack",
      "damage",
      "dead",
      "run",
      "stand",
      "walk"
    ],
    "duplicateGroup": null,
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip01",
    "skeletonEvidence": "MOBS/RAW/hammer_goblin/hammer_goblin.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "run",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kinds attack and resolves declared model.json.motions state=attack entries; package-specific direct visuals remain limited to fixed Duel evidence.",
        "strictPwebAllowed": true
      },
      "skill": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DAMAGE_CLIP",
        "selectedClip": "damage",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DEAD_CLIP_PLUS_WORLD_FADE",
        "selectedClip": "dead",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 50,
      "gridRow": 6,
      "gridColumn": 2,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "hammer_plant",
    "package": "hammer_plant",
    "identity": "hammer_plant/hammer_plant",
    "bones": 26,
    "vertices": 3405,
    "stride": 24,
    "materials": 3,
    "textures": 3,
    "clips": 5,
    "clipIds": [
      "attack",
      "damage",
      "dead",
      "stand",
      "walk"
    ],
    "duplicateGroup": null,
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip-01",
    "skeletonEvidence": "MOBS/RAW/hammer_plant/hammer_plant.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "WALK_FALLBACK",
        "selectedClip": "walk",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kinds attack and resolves declared model.json.motions state=attack entries; package-specific direct visuals remain limited to fixed Duel evidence.",
        "strictPwebAllowed": true
      },
      "skill": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DAMAGE_CLIP",
        "selectedClip": "damage",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DEAD_CLIP_PLUS_WORLD_FADE",
        "selectedClip": "dead",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 51,
      "gridRow": 6,
      "gridColumn": 3,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "hellhound",
    "package": "bonehound",
    "identity": "hellhound/bonehound",
    "bones": 31,
    "vertices": 5334,
    "stride": 24,
    "materials": 2,
    "textures": 2,
    "clips": 6,
    "clipIds": [
      "attack",
      "attack2",
      "run",
      "skill",
      "stand",
      "walk"
    ],
    "duplicateGroup": null,
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip01",
    "skeletonEvidence": "MOBS/RAW/bonehound/bonehound.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "run",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kinds attack and resolves declared model.json.motions state=attack entries; package-specific direct visuals remain limited to fixed Duel evidence.",
        "strictPwebAllowed": true
      },
      "skill": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "skill",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "STAND_FALLBACK",
        "selectedClip": "stand",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "STAND_CLIP_PLUS_WORLD_FALL",
        "selectedClip": "stand",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 52,
      "gridRow": 6,
      "gridColumn": 4,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "hellhound",
    "package": "hellhound",
    "identity": "hellhound/hellhound",
    "bones": 31,
    "vertices": 5334,
    "stride": 24,
    "materials": 2,
    "textures": 2,
    "clips": 6,
    "clipIds": [
      "attack",
      "attack2",
      "run",
      "skill",
      "stand",
      "walk"
    ],
    "duplicateGroup": null,
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip01",
    "skeletonEvidence": "MOBS/RAW/hellhound/hellhound.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "run",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kinds attack and resolves declared model.json.motions state=attack entries; package-specific direct visuals remain limited to fixed Duel evidence.",
        "strictPwebAllowed": true
      },
      "skill": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "skill",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "STAND_FALLBACK",
        "selectedClip": "stand",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "STAND_CLIP_PLUS_WORLD_FALL",
        "selectedClip": "stand",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 53,
      "gridRow": 6,
      "gridColumn": 5,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "hest",
    "package": "hest",
    "identity": "hest/hest",
    "bones": 44,
    "vertices": 10038,
    "stride": 24,
    "materials": 2,
    "textures": 2,
    "clips": 8,
    "clipIds": [
      "attack",
      "attack2",
      "damage",
      "dead",
      "run",
      "skill",
      "stand",
      "walk"
    ],
    "duplicateGroup": null,
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip01",
    "skeletonEvidence": "MOBS/RAW/hest/hest.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "run",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kinds attack and resolves declared model.json.motions state=attack entries; package-specific direct visuals remain limited to fixed Duel evidence.",
        "strictPwebAllowed": true
      },
      "skill": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "skill",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DAMAGE_CLIP",
        "selectedClip": "damage",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DEAD_CLIP_PLUS_WORLD_FADE",
        "selectedClip": "dead",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 54,
      "gridRow": 6,
      "gridColumn": 6,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "hobogolem",
    "package": "hobogolem",
    "identity": "hobogolem/hobogolem",
    "bones": 38,
    "vertices": 12654,
    "stride": 24,
    "materials": 18,
    "textures": 18,
    "clips": 6,
    "clipIds": [
      "attack",
      "attack2",
      "run",
      "skill",
      "stand",
      "walk"
    ],
    "duplicateGroup": null,
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip01",
    "skeletonEvidence": "MOBS/RAW/hobogolem/hobogolem.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "run",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kinds attack and resolves declared model.json.motions state=attack entries; package-specific direct visuals remain limited to fixed Duel evidence.",
        "strictPwebAllowed": true
      },
      "skill": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "skill",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "STAND_FALLBACK",
        "selectedClip": "stand",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "STAND_CLIP_PLUS_WORLD_FALL",
        "selectedClip": "stand",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 55,
      "gridRow": 6,
      "gridColumn": 7,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "hopy",
    "package": "hopy",
    "identity": "hopy/hopy",
    "bones": 5,
    "vertices": 414,
    "stride": 24,
    "materials": 1,
    "textures": 1,
    "clips": 5,
    "clipIds": [
      "attack",
      "damage",
      "dead",
      "stand",
      "walk"
    ],
    "duplicateGroup": null,
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip01",
    "skeletonEvidence": "MOBS/RAW/hopy/hopy.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "WALK_FALLBACK",
        "selectedClip": "walk",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kinds attack and resolves declared model.json.motions state=attack entries; package-specific direct visuals remain limited to fixed Duel evidence.",
        "strictPwebAllowed": true
      },
      "skill": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DAMAGE_CLIP",
        "selectedClip": "damage",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DEAD_CLIP_PLUS_WORLD_FADE",
        "selectedClip": "dead",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 56,
      "gridRow": 7,
      "gridColumn": 0,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "hopy",
    "package": "mopy",
    "identity": "hopy/mopy",
    "bones": 5,
    "vertices": 414,
    "stride": 24,
    "materials": 1,
    "textures": 1,
    "clips": 5,
    "clipIds": [
      "attack",
      "damage",
      "dead",
      "stand",
      "walk"
    ],
    "duplicateGroup": null,
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip01",
    "skeletonEvidence": "MOBS/RAW/mopy/mopy.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "WALK_FALLBACK",
        "selectedClip": "walk",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kinds attack and resolves declared model.json.motions state=attack entries; package-specific direct visuals remain limited to fixed Duel evidence.",
        "strictPwebAllowed": true
      },
      "skill": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DAMAGE_CLIP",
        "selectedClip": "damage",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DEAD_CLIP_PLUS_WORLD_FADE",
        "selectedClip": "dead",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 57,
      "gridRow": 7,
      "gridColumn": 1,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "hyper",
    "package": "hyper",
    "identity": "hyper/hyper",
    "bones": 33,
    "vertices": 3366,
    "stride": 24,
    "materials": 2,
    "textures": 2,
    "clips": 7,
    "clipIds": [
      "attack",
      "damage",
      "dead",
      "run",
      "skill",
      "stand",
      "walk"
    ],
    "duplicateGroup": null,
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip01",
    "skeletonEvidence": "MOBS/RAW/hyper/hyper.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "run",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kinds attack and resolves declared model.json.motions state=attack entries; package-specific direct visuals remain limited to fixed Duel evidence.",
        "strictPwebAllowed": true
      },
      "skill": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "skill",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DAMAGE_CLIP",
        "selectedClip": "damage",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DEAD_CLIP_PLUS_WORLD_FADE",
        "selectedClip": "dead",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 58,
      "gridRow": 7,
      "gridColumn": 2,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "ibomber",
    "package": "ibomber",
    "identity": "ibomber/ibomber",
    "bones": 35,
    "vertices": 7524,
    "stride": 24,
    "materials": 1,
    "textures": 1,
    "clips": 7,
    "clipIds": [
      "attack",
      "damage",
      "dead",
      "run",
      "skill",
      "stand",
      "walk"
    ],
    "duplicateGroup": null,
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip01",
    "skeletonEvidence": "MOBS/RAW/ibomber/ibomber.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "run",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kinds attack and resolves declared model.json.motions state=attack entries; package-specific direct visuals remain limited to fixed Duel evidence.",
        "strictPwebAllowed": true
      },
      "skill": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "skill",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DAMAGE_CLIP",
        "selectedClip": "damage",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DEAD_CLIP_PLUS_WORLD_FADE",
        "selectedClip": "dead",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 59,
      "gridRow": 7,
      "gridColumn": 3,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "icegoblin",
    "package": "icegoblin",
    "identity": "icegoblin/icegoblin",
    "bones": 41,
    "vertices": 5379,
    "stride": 24,
    "materials": 3,
    "textures": 3,
    "clips": 7,
    "clipIds": [
      "attack",
      "damage",
      "dead",
      "run",
      "skill",
      "stand",
      "walk"
    ],
    "duplicateGroup": null,
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip01",
    "skeletonEvidence": "MOBS/RAW/icegoblin/icegoblin.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "run",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kinds attack and resolves declared model.json.motions state=attack entries; package-specific direct visuals remain limited to fixed Duel evidence.",
        "strictPwebAllowed": true
      },
      "skill": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "skill",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DAMAGE_CLIP",
        "selectedClip": "damage",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DEAD_CLIP_PLUS_WORLD_FADE",
        "selectedClip": "dead",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 60,
      "gridRow": 7,
      "gridColumn": 4,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "icegolem",
    "package": "icegolem",
    "identity": "icegolem/icegolem",
    "bones": 35,
    "vertices": 3078,
    "stride": 24,
    "materials": 3,
    "textures": 3,
    "clips": 5,
    "clipIds": [
      "attack",
      "damage",
      "skill",
      "stand",
      "walk"
    ],
    "duplicateGroup": null,
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip01",
    "skeletonEvidence": "MOBS/RAW/icegolem/icegolem.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "WALK_FALLBACK",
        "selectedClip": "walk",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kinds attack and resolves declared model.json.motions state=attack entries; package-specific direct visuals remain limited to fixed Duel evidence.",
        "strictPwebAllowed": true
      },
      "skill": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "skill",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DAMAGE_CLIP",
        "selectedClip": "damage",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "STAND_CLIP_PLUS_WORLD_FALL",
        "selectedClip": "stand",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 61,
      "gridRow": 7,
      "gridColumn": 5,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "iceserpent",
    "package": "iceserpent",
    "identity": "iceserpent/iceserpent",
    "bones": 101,
    "vertices": 8592,
    "stride": 24,
    "materials": 1,
    "textures": 1,
    "clips": 7,
    "clipIds": [
      "attack",
      "damage",
      "dead",
      "run",
      "skill",
      "stand",
      "walk"
    ],
    "duplicateGroup": null,
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip01",
    "skeletonEvidence": "MOBS/RAW/iceserpent/iceserpent.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "run",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kinds attack and resolves declared model.json.motions state=attack entries; package-specific direct visuals remain limited to fixed Duel evidence.",
        "strictPwebAllowed": true
      },
      "skill": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "skill",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DAMAGE_CLIP",
        "selectedClip": "damage",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DEAD_CLIP_PLUS_WORLD_FADE",
        "selectedClip": "dead",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 62,
      "gridRow": 7,
      "gridColumn": 6,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "iceworm",
    "package": "iceworm",
    "identity": "iceworm/iceworm",
    "bones": 27,
    "vertices": 5724,
    "stride": 24,
    "materials": 2,
    "textures": 2,
    "clips": 4,
    "clipIds": [
      "attack",
      "dead",
      "skill",
      "stand"
    ],
    "duplicateGroup": null,
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip01",
    "skeletonEvidence": "MOBS/RAW/iceworm/iceworm.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "STAND_FALLBACK",
        "selectedClip": "stand",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "UNKNOWN",
        "category": "UNKNOWN",
        "resolution": "NO_DECLARED_RUN_OR_WALK",
        "selectedClip": null,
        "technicalClipAvailable": false,
        "fallbackUsed": false,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kinds attack and resolves declared model.json.motions state=attack entries; package-specific direct visuals remain limited to fixed Duel evidence.",
        "strictPwebAllowed": true
      },
      "skill": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "skill",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "STAND_FALLBACK",
        "selectedClip": "stand",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DEAD_CLIP_PLUS_WORLD_FADE",
        "selectedClip": "dead",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 63,
      "gridRow": 7,
      "gridColumn": 7,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "igolation",
    "package": "igolation",
    "identity": "igolation/igolation",
    "bones": 37,
    "vertices": 24600,
    "stride": 24,
    "materials": 11,
    "textures": 11,
    "clips": 7,
    "clipIds": [
      "attack",
      "attack2",
      "damage",
      "dead",
      "run",
      "stand",
      "walk"
    ],
    "duplicateGroup": null,
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip01",
    "skeletonEvidence": "MOBS/RAW/igolation/igolation.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "run",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kinds attack and resolves declared model.json.motions state=attack entries; package-specific direct visuals remain limited to fixed Duel evidence.",
        "strictPwebAllowed": true
      },
      "skill": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DAMAGE_CLIP",
        "selectedClip": "damage",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DEAD_CLIP_PLUS_WORLD_FADE",
        "selectedClip": "dead",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 64,
      "gridRow": 8,
      "gridColumn": 0,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "incubussummer",
    "package": "incubussummer",
    "identity": "incubussummer/incubussummer",
    "bones": 50,
    "vertices": 2052,
    "stride": 24,
    "materials": 3,
    "textures": 3,
    "clips": 7,
    "clipIds": [
      "attack",
      "damage",
      "dead",
      "run",
      "skill",
      "stand",
      "walk"
    ],
    "duplicateGroup": null,
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip01",
    "skeletonEvidence": "MOBS/RAW/incubussummer/incubussummer.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "run",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kinds attack and resolves declared model.json.motions state=attack entries; package-specific direct visuals remain limited to fixed Duel evidence.",
        "strictPwebAllowed": true
      },
      "skill": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "skill",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DAMAGE_CLIP",
        "selectedClip": "damage",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DEAD_CLIP_PLUS_WORLD_FADE",
        "selectedClip": "dead",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 65,
      "gridRow": 8,
      "gridColumn": 1,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "ironfist",
    "package": "ironfist",
    "identity": "ironfist/ironfist",
    "bones": 47,
    "vertices": 8484,
    "stride": 24,
    "materials": 2,
    "textures": 2,
    "clips": 8,
    "clipIds": [
      "attack",
      "attack2",
      "damage",
      "dead",
      "run",
      "skill",
      "stand",
      "walk"
    ],
    "duplicateGroup": null,
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip01 sen",
    "skeletonEvidence": "MOBS/RAW/ironfist/ironfist.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "run",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kinds attack and resolves declared model.json.motions state=attack entries; package-specific direct visuals remain limited to fixed Duel evidence.",
        "strictPwebAllowed": true
      },
      "skill": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "skill",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DAMAGE_CLIP",
        "selectedClip": "damage",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DEAD_CLIP_PLUS_WORLD_FADE",
        "selectedClip": "dead",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 66,
      "gridRow": 8,
      "gridColumn": 2,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "itechnician",
    "package": "itechnician",
    "identity": "itechnician/itechnician",
    "bones": 35,
    "vertices": 6126,
    "stride": 24,
    "materials": 1,
    "textures": 1,
    "clips": 7,
    "clipIds": [
      "attack",
      "damage",
      "dead",
      "run",
      "skill",
      "stand",
      "walk"
    ],
    "duplicateGroup": null,
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip01",
    "skeletonEvidence": "MOBS/RAW/itechnician/itechnician.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "run",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kinds attack and resolves declared model.json.motions state=attack entries; package-specific direct visuals remain limited to fixed Duel evidence.",
        "strictPwebAllowed": true
      },
      "skill": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "skill",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DAMAGE_CLIP",
        "selectedClip": "damage",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DEAD_CLIP_PLUS_WORLD_FADE",
        "selectedClip": "dead",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 67,
      "gridRow": 8,
      "gridColumn": 3,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "kakoa",
    "package": "kakoa",
    "identity": "kakoa/kakoa",
    "bones": 63,
    "vertices": 8622,
    "stride": 24,
    "materials": 3,
    "textures": 3,
    "clips": 7,
    "clipIds": [
      "attack",
      "attack2",
      "damage",
      "dead",
      "run",
      "stand",
      "walk"
    ],
    "duplicateGroup": null,
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip01",
    "skeletonEvidence": "MOBS/RAW/kakoa/kakoa.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "run",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kinds attack and resolves declared model.json.motions state=attack entries; package-specific direct visuals remain limited to fixed Duel evidence.",
        "strictPwebAllowed": true
      },
      "skill": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DAMAGE_CLIP",
        "selectedClip": "damage",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DEAD_CLIP_PLUS_WORLD_FADE",
        "selectedClip": "dead",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 68,
      "gridRow": 8,
      "gridColumn": 4,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "kelvezu",
    "package": "kelvezu",
    "identity": "kelvezu/kelvezu",
    "bones": 65,
    "vertices": 10740,
    "stride": 24,
    "materials": 5,
    "textures": 5,
    "clips": 7,
    "clipIds": [
      "attack",
      "attack2",
      "dead",
      "skill",
      "skill2",
      "stand",
      "walk"
    ],
    "duplicateGroup": null,
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip01",
    "skeletonEvidence": "MOBS/RAW/kelvezu/kelvezu.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "WALK_FALLBACK",
        "selectedClip": "walk",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kinds attack and resolves declared model.json.motions state=attack entries; package-specific direct visuals remain limited to fixed Duel evidence.",
        "strictPwebAllowed": true
      },
      "skill": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "skill",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "STAND_FALLBACK",
        "selectedClip": "stand",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DEAD_CLIP_PLUS_WORLD_FADE",
        "selectedClip": "dead",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 69,
      "gridRow": 8,
      "gridColumn": 5,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "kingbat",
    "package": "kingbat",
    "identity": "kingbat/kingbat",
    "bones": 42,
    "vertices": 3510,
    "stride": 24,
    "materials": 1,
    "textures": 1,
    "clips": 6,
    "clipIds": [
      "attack",
      "dead",
      "run",
      "skill",
      "stand",
      "walk"
    ],
    "duplicateGroup": null,
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip01",
    "skeletonEvidence": "MOBS/RAW/kingbat/kingbat.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "run",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kinds attack and resolves declared model.json.motions state=attack entries; package-specific direct visuals remain limited to fixed Duel evidence.",
        "strictPwebAllowed": true
      },
      "skill": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "skill",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "STAND_FALLBACK",
        "selectedClip": "stand",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DEAD_CLIP_PLUS_WORLD_FADE",
        "selectedClip": "dead",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 70,
      "gridRow": 8,
      "gridColumn": 6,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "lizardfolk",
    "package": "lizardfolk",
    "identity": "lizardfolk/lizardfolk",
    "bones": 55,
    "vertices": 4302,
    "stride": 24,
    "materials": 3,
    "textures": 3,
    "clips": 6,
    "clipIds": [
      "attack",
      "attack2",
      "dead",
      "run",
      "stand",
      "walk"
    ],
    "duplicateGroup": null,
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip01",
    "skeletonEvidence": "MOBS/RAW/lizardfolk/lizardfolk.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "run",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kinds attack and resolves declared model.json.motions state=attack entries; package-specific direct visuals remain limited to fixed Duel evidence.",
        "strictPwebAllowed": true
      },
      "skill": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "STAND_FALLBACK",
        "selectedClip": "stand",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DEAD_CLIP_PLUS_WORLD_FADE",
        "selectedClip": "dead",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 71,
      "gridRow": 8,
      "gridColumn": 7,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "m_lord",
    "package": "m_load",
    "identity": "m_lord/m_load",
    "bones": 63,
    "vertices": 3660,
    "stride": 24,
    "materials": 4,
    "textures": 4,
    "clips": 6,
    "clipIds": [
      "attack",
      "attack2",
      "damage",
      "skill",
      "stand",
      "walk"
    ],
    "duplicateGroup": null,
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip01",
    "skeletonEvidence": "MOBS/RAW/m_load/m_load.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "WALK_FALLBACK",
        "selectedClip": "walk",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kinds attack and resolves declared model.json.motions state=attack entries; package-specific direct visuals remain limited to fixed Duel evidence.",
        "strictPwebAllowed": true
      },
      "skill": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "skill",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DAMAGE_CLIP",
        "selectedClip": "damage",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "STAND_CLIP_PLUS_WORLD_FALL",
        "selectedClip": "stand",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 72,
      "gridRow": 9,
      "gridColumn": 0,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "metalgolem",
    "package": "metalgolem",
    "identity": "metalgolem/metalgolem",
    "bones": 48,
    "vertices": 3942,
    "stride": 24,
    "materials": 2,
    "textures": 2,
    "clips": 6,
    "clipIds": [
      "attack",
      "attack2",
      "damage",
      "skill",
      "stand",
      "walk"
    ],
    "duplicateGroup": null,
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip01",
    "skeletonEvidence": "MOBS/RAW/metalgolem/metalgolem.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "WALK_FALLBACK",
        "selectedClip": "walk",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kinds attack and resolves declared model.json.motions state=attack entries; package-specific direct visuals remain limited to fixed Duel evidence.",
        "strictPwebAllowed": true
      },
      "skill": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "skill",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DAMAGE_CLIP",
        "selectedClip": "damage",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "STAND_CLIP_PLUS_WORLD_FALL",
        "selectedClip": "stand",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 73,
      "gridRow": 9,
      "gridColumn": 1,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "mimic",
    "package": "mimic",
    "identity": "mimic/mimic",
    "bones": 54,
    "vertices": 2733,
    "stride": 24,
    "materials": 1,
    "textures": 1,
    "clips": 6,
    "clipIds": [
      "attack",
      "attack2",
      "dead",
      "run",
      "stand",
      "walk"
    ],
    "duplicateGroup": null,
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip01",
    "skeletonEvidence": "MOBS/RAW/mimic/mimic.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "run",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kinds attack and resolves declared model.json.motions state=attack entries; package-specific direct visuals remain limited to fixed Duel evidence.",
        "strictPwebAllowed": true
      },
      "skill": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "STAND_FALLBACK",
        "selectedClip": "stand",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DEAD_CLIP_PLUS_WORLD_FADE",
        "selectedClip": "dead",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 74,
      "gridRow": 9,
      "gridColumn": 2,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "minebat",
    "package": "minebat",
    "identity": "minebat/minebat",
    "bones": 48,
    "vertices": 3744,
    "stride": 24,
    "materials": 1,
    "textures": 1,
    "clips": 7,
    "clipIds": [
      "attack",
      "damage",
      "dead",
      "run",
      "skill",
      "stand",
      "walk"
    ],
    "duplicateGroup": null,
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip01",
    "skeletonEvidence": "MOBS/RAW/minebat/minebat.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "run",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kinds attack and resolves declared model.json.motions state=attack entries; package-specific direct visuals remain limited to fixed Duel evidence.",
        "strictPwebAllowed": true
      },
      "skill": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "skill",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DAMAGE_CLIP",
        "selectedClip": "damage",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DEAD_CLIP_PLUS_WORLD_FADE",
        "selectedClip": "dead",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 75,
      "gridRow": 9,
      "gridColumn": 3,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "minegolem",
    "package": "minegolem",
    "identity": "minegolem/minegolem",
    "bones": 29,
    "vertices": 3000,
    "stride": 24,
    "materials": 1,
    "textures": 1,
    "clips": 7,
    "clipIds": [
      "attack",
      "damage",
      "dead",
      "run",
      "skill",
      "stand",
      "walk"
    ],
    "duplicateGroup": null,
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip01",
    "skeletonEvidence": "MOBS/RAW/minegolem/minegolem.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "run",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kinds attack and resolves declared model.json.motions state=attack entries; package-specific direct visuals remain limited to fixed Duel evidence.",
        "strictPwebAllowed": true
      },
      "skill": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "skill",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DAMAGE_CLIP",
        "selectedClip": "damage",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DEAD_CLIP_PLUS_WORLD_FADE",
        "selectedClip": "dead",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 76,
      "gridRow": 9,
      "gridColumn": 4,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "mirekeeper",
    "package": "mirekeeper",
    "identity": "mirekeeper/mirekeeper",
    "bones": 46,
    "vertices": 2565,
    "stride": 24,
    "materials": 2,
    "textures": 2,
    "clips": 6,
    "clipIds": [
      "attack",
      "attack2",
      "damage",
      "dead",
      "stand",
      "walk"
    ],
    "duplicateGroup": null,
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip01",
    "skeletonEvidence": "MOBS/RAW/mirekeeper/mirekeeper.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "WALK_FALLBACK",
        "selectedClip": "walk",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kinds attack and resolves declared model.json.motions state=attack entries; package-specific direct visuals remain limited to fixed Duel evidence.",
        "strictPwebAllowed": true
      },
      "skill": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DAMAGE_CLIP",
        "selectedClip": "damage",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DEAD_CLIP_PLUS_WORLD_FADE",
        "selectedClip": "dead",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 77,
      "gridRow": 9,
      "gridColumn": 5,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "monavellriskbow",
    "package": "monavelriskbow",
    "identity": "monavellriskbow/monavelriskbow",
    "bones": 55,
    "vertices": 4053,
    "stride": 24,
    "materials": 4,
    "textures": 4,
    "clips": 7,
    "clipIds": [
      "attack",
      "attack2",
      "damage",
      "dead",
      "run",
      "stand",
      "walk"
    ],
    "duplicateGroup": null,
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip01",
    "skeletonEvidence": "MOBS/RAW/monavelriskbow/monavelriskbow.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "run",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kinds attack and resolves declared model.json.motions state=attack entries; package-specific direct visuals remain limited to fixed Duel evidence.",
        "strictPwebAllowed": true
      },
      "skill": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DAMAGE_CLIP",
        "selectedClip": "damage",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DEAD_CLIP_PLUS_WORLD_FADE",
        "selectedClip": "dead",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 78,
      "gridRow": 9,
      "gridColumn": 6,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "monavellriskstf",
    "package": "monavelriskstf",
    "identity": "monavellriskstf/monavelriskstf",
    "bones": 55,
    "vertices": 4113,
    "stride": 24,
    "materials": 4,
    "textures": 4,
    "clips": 7,
    "clipIds": [
      "attack",
      "attack2",
      "damage",
      "dead",
      "run",
      "stand",
      "walk"
    ],
    "duplicateGroup": null,
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip01",
    "skeletonEvidence": "MOBS/RAW/monavelriskstf/monavelriskstf.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "run",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kinds attack and resolves declared model.json.motions state=attack entries; package-specific direct visuals remain limited to fixed Duel evidence.",
        "strictPwebAllowed": true
      },
      "skill": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DAMAGE_CLIP",
        "selectedClip": "damage",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DEAD_CLIP_PLUS_WORLD_FADE",
        "selectedClip": "dead",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 79,
      "gridRow": 9,
      "gridColumn": 7,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "monavelrisk",
    "package": "monavelrisk-mass",
    "identity": "monavelrisk/monavelrisk-mass",
    "bones": 50,
    "vertices": 2988,
    "stride": 24,
    "materials": 4,
    "textures": 4,
    "clips": 7,
    "clipIds": [
      "attack",
      "attack2",
      "damage",
      "dead",
      "run",
      "stand",
      "walk"
    ],
    "duplicateGroup": null,
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip01",
    "skeletonEvidence": "MOBS/RAW/monavelrisk-mass/monavelrisk-mass.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "run",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kinds attack and resolves declared model.json.motions state=attack entries; package-specific direct visuals remain limited to fixed Duel evidence.",
        "strictPwebAllowed": true
      },
      "skill": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DAMAGE_CLIP",
        "selectedClip": "damage",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DEAD_CLIP_PLUS_WORLD_FADE",
        "selectedClip": "dead",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 80,
      "gridRow": 10,
      "gridColumn": 0,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "monavelrisk",
    "package": "monavelrisk-spear",
    "identity": "monavelrisk/monavelrisk-spear",
    "bones": 50,
    "vertices": 2790,
    "stride": 24,
    "materials": 3,
    "textures": 3,
    "clips": 6,
    "clipIds": [
      "attack",
      "damage",
      "dead",
      "run",
      "stand",
      "walk"
    ],
    "duplicateGroup": null,
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip01",
    "skeletonEvidence": "MOBS/RAW/monavelrisk-spear/monavelrisk-spear.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "run",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kinds attack and resolves declared model.json.motions state=attack entries; package-specific direct visuals remain limited to fixed Duel evidence.",
        "strictPwebAllowed": true
      },
      "skill": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DAMAGE_CLIP",
        "selectedClip": "damage",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DEAD_CLIP_PLUS_WORLD_FADE",
        "selectedClip": "dead",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 81,
      "gridRow": 10,
      "gridColumn": 1,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "monavelrisk",
    "package": "monavelrisk-sword",
    "identity": "monavelrisk/monavelrisk-sword",
    "bones": 50,
    "vertices": 2778,
    "stride": 24,
    "materials": 3,
    "textures": 3,
    "clips": 7,
    "clipIds": [
      "attack",
      "attack2",
      "damage",
      "dead",
      "run",
      "stand",
      "walk"
    ],
    "duplicateGroup": null,
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip01",
    "skeletonEvidence": "MOBS/RAW/monavelrisk-sword/monavelrisk-sword.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "run",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kinds attack and resolves declared model.json.motions state=attack entries; package-specific direct visuals remain limited to fixed Duel evidence.",
        "strictPwebAllowed": true
      },
      "skill": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DAMAGE_CLIP",
        "selectedClip": "damage",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DEAD_CLIP_PLUS_WORLD_FADE",
        "selectedClip": "dead",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 82,
      "gridRow": 10,
      "gridColumn": 2,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "monbabyhulk",
    "package": "monbabyhulk",
    "identity": "monbabyhulk/monbabyhulk",
    "bones": 36,
    "vertices": 2118,
    "stride": 24,
    "materials": 1,
    "textures": 1,
    "clips": 5,
    "clipIds": [
      "attack",
      "damage",
      "dead",
      "stand",
      "walk"
    ],
    "duplicateGroup": null,
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip01",
    "skeletonEvidence": "MOBS/RAW/monbabyhulk/monbabyhulk.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "WALK_FALLBACK",
        "selectedClip": "walk",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kinds attack and resolves declared model.json.motions state=attack entries; package-specific direct visuals remain limited to fixed Duel evidence.",
        "strictPwebAllowed": true
      },
      "skill": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DAMAGE_CLIP",
        "selectedClip": "damage",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DEAD_CLIP_PLUS_WORLD_FADE",
        "selectedClip": "dead",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 83,
      "gridRow": 10,
      "gridColumn": 3,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "monbagon",
    "package": "monbagon-a",
    "identity": "monbagon/monbagon-a",
    "bones": 25,
    "vertices": 2040,
    "stride": 24,
    "materials": 3,
    "textures": 3,
    "clips": 4,
    "clipIds": [
      "attack",
      "damage",
      "stand",
      "walk"
    ],
    "duplicateGroup": null,
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip01",
    "skeletonEvidence": "MOBS/RAW/monbagon-a/monbagon-a.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "WALK_FALLBACK",
        "selectedClip": "walk",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kinds attack and resolves declared model.json.motions state=attack entries; package-specific direct visuals remain limited to fixed Duel evidence.",
        "strictPwebAllowed": true
      },
      "skill": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DAMAGE_CLIP",
        "selectedClip": "damage",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "STAND_CLIP_PLUS_WORLD_FALL",
        "selectedClip": "stand",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 84,
      "gridRow": 10,
      "gridColumn": 4,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "monbagon",
    "package": "monbagon-b",
    "identity": "monbagon/monbagon-b",
    "bones": 25,
    "vertices": 1932,
    "stride": 24,
    "materials": 3,
    "textures": 3,
    "clips": 4,
    "clipIds": [
      "attack",
      "damage",
      "stand",
      "walk"
    ],
    "duplicateGroup": null,
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip01",
    "skeletonEvidence": "MOBS/RAW/monbagon-b/monbagon-b.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "WALK_FALLBACK",
        "selectedClip": "walk",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kinds attack and resolves declared model.json.motions state=attack entries; package-specific direct visuals remain limited to fixed Duel evidence.",
        "strictPwebAllowed": true
      },
      "skill": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DAMAGE_CLIP",
        "selectedClip": "damage",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "STAND_CLIP_PLUS_WORLD_FALL",
        "selectedClip": "stand",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 85,
      "gridRow": 10,
      "gridColumn": 5,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "monbagon",
    "package": "monbagon-boss",
    "identity": "monbagon/monbagon-boss",
    "bones": 25,
    "vertices": 1932,
    "stride": 24,
    "materials": 3,
    "textures": 3,
    "clips": 4,
    "clipIds": [
      "attack",
      "damage",
      "stand",
      "walk"
    ],
    "duplicateGroup": null,
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip01",
    "skeletonEvidence": "MOBS/RAW/monbagon-boss/monbagon-boss.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "WALK_FALLBACK",
        "selectedClip": "walk",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kinds attack and resolves declared model.json.motions state=attack entries; package-specific direct visuals remain limited to fixed Duel evidence.",
        "strictPwebAllowed": true
      },
      "skill": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DAMAGE_CLIP",
        "selectedClip": "damage",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "STAND_CLIP_PLUS_WORLD_FALL",
        "selectedClip": "stand",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 86,
      "gridRow": 10,
      "gridColumn": 6,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "monbeechief",
    "package": "monbeechief",
    "identity": "monbeechief/monbeechief",
    "bones": 13,
    "vertices": 2112,
    "stride": 24,
    "materials": 3,
    "textures": 2,
    "clips": 6,
    "clipIds": [
      "attack",
      "attack2",
      "damage",
      "dead",
      "stand",
      "walk"
    ],
    "duplicateGroup": null,
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip-01",
    "skeletonEvidence": "MOBS/RAW/monbeechief/monbeechief.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "WALK_FALLBACK",
        "selectedClip": "walk",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kinds attack and resolves declared model.json.motions state=attack entries; package-specific direct visuals remain limited to fixed Duel evidence.",
        "strictPwebAllowed": true
      },
      "skill": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DAMAGE_CLIP",
        "selectedClip": "damage",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DEAD_CLIP_PLUS_WORLD_FADE",
        "selectedClip": "dead",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 87,
      "gridRow": 10,
      "gridColumn": 7,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "monbeedog",
    "package": "monbeedog",
    "identity": "monbeedog/monbeedog",
    "bones": 39,
    "vertices": 3048,
    "stride": 24,
    "materials": 3,
    "textures": 3,
    "clips": 5,
    "clipIds": [
      "attack",
      "damage",
      "dead",
      "stand",
      "walk"
    ],
    "duplicateGroup": null,
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip-01",
    "skeletonEvidence": "MOBS/RAW/monbeedog/monbeedog.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "WALK_FALLBACK",
        "selectedClip": "walk",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kinds attack and resolves declared model.json.motions state=attack entries; package-specific direct visuals remain limited to fixed Duel evidence.",
        "strictPwebAllowed": true
      },
      "skill": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DAMAGE_CLIP",
        "selectedClip": "damage",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DEAD_CLIP_PLUS_WORLD_FADE",
        "selectedClip": "dead",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 88,
      "gridRow": 11,
      "gridColumn": 0,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "monberserker",
    "package": "monberserker",
    "identity": "monberserker/monberserker",
    "bones": 50,
    "vertices": 4647,
    "stride": 24,
    "materials": 4,
    "textures": 4,
    "clips": 8,
    "clipIds": [
      "attack",
      "attack2",
      "damage",
      "dead",
      "run",
      "stand",
      "stand2",
      "walk"
    ],
    "duplicateGroup": null,
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip01",
    "skeletonEvidence": "MOBS/RAW/monberserker/monberserker.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "run",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kinds attack and resolves declared model.json.motions state=attack entries; package-specific direct visuals remain limited to fixed Duel evidence.",
        "strictPwebAllowed": true
      },
      "skill": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DAMAGE_CLIP",
        "selectedClip": "damage",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DEAD_CLIP_PLUS_WORLD_FADE",
        "selectedClip": "dead",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 89,
      "gridRow": 11,
      "gridColumn": 1,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "monburntree",
    "package": "monburntree",
    "identity": "monburntree/monburntree",
    "bones": 33,
    "vertices": 1020,
    "stride": 24,
    "materials": 1,
    "textures": 1,
    "clips": 5,
    "clipIds": [
      "attack",
      "damage",
      "dead",
      "stand",
      "walk"
    ],
    "duplicateGroup": null,
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip01",
    "skeletonEvidence": "MOBS/RAW/monburntree/monburntree.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "WALK_FALLBACK",
        "selectedClip": "walk",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kinds attack and resolves declared model.json.motions state=attack entries; package-specific direct visuals remain limited to fixed Duel evidence.",
        "strictPwebAllowed": true
      },
      "skill": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DAMAGE_CLIP",
        "selectedClip": "damage",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DEAD_CLIP_PLUS_WORLD_FADE",
        "selectedClip": "dead",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 90,
      "gridRow": 11,
      "gridColumn": 2,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "moncavemummy",
    "package": "moncavemummy",
    "identity": "moncavemummy/moncavemummy",
    "bones": 18,
    "vertices": 2334,
    "stride": 24,
    "materials": 5,
    "textures": 4,
    "clips": 7,
    "clipIds": [
      "attack",
      "attack2",
      "damage",
      "dead",
      "skill",
      "stand",
      "walk"
    ],
    "duplicateGroup": null,
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip01",
    "skeletonEvidence": "MOBS/RAW/moncavemummy/moncavemummy.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "WALK_FALLBACK",
        "selectedClip": "walk",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kinds attack and resolves declared model.json.motions state=attack entries; package-specific direct visuals remain limited to fixed Duel evidence.",
        "strictPwebAllowed": true
      },
      "skill": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "skill",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DAMAGE_CLIP",
        "selectedClip": "damage",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DEAD_CLIP_PLUS_WORLD_FADE",
        "selectedClip": "dead",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 91,
      "gridRow": 11,
      "gridColumn": 3,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "mondawlin",
    "package": "mondawlin",
    "identity": "mondawlin/mondawlin",
    "bones": 29,
    "vertices": 2862,
    "stride": 24,
    "materials": 3,
    "textures": 3,
    "clips": 6,
    "clipIds": [
      "attack",
      "damage",
      "dead",
      "run",
      "stand",
      "walk"
    ],
    "duplicateGroup": null,
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip01",
    "skeletonEvidence": "MOBS/RAW/mondawlin/mondawlin.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "run",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kinds attack and resolves declared model.json.motions state=attack entries; package-specific direct visuals remain limited to fixed Duel evidence.",
        "strictPwebAllowed": true
      },
      "skill": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DAMAGE_CLIP",
        "selectedClip": "damage",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DEAD_CLIP_PLUS_WORLD_FADE",
        "selectedClip": "dead",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 92,
      "gridRow": 11,
      "gridColumn": 4,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "mondirebee",
    "package": "mondirebee",
    "identity": "mondirebee/mondirebee",
    "bones": 13,
    "vertices": 1992,
    "stride": 24,
    "materials": 3,
    "textures": 2,
    "clips": 5,
    "clipIds": [
      "attack",
      "damage",
      "dead",
      "stand",
      "walk"
    ],
    "duplicateGroup": null,
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip-01",
    "skeletonEvidence": "MOBS/RAW/mondirebee/mondirebee.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "WALK_FALLBACK",
        "selectedClip": "walk",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kinds attack and resolves declared model.json.motions state=attack entries; package-specific direct visuals remain limited to fixed Duel evidence.",
        "strictPwebAllowed": true
      },
      "skill": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DAMAGE_CLIP",
        "selectedClip": "damage",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DEAD_CLIP_PLUS_WORLD_FADE",
        "selectedClip": "dead",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 93,
      "gridRow": 11,
      "gridColumn": 5,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "mondmachine",
    "package": "mondmachine",
    "identity": "mondmachine/mondmachine",
    "bones": 20,
    "vertices": 2457,
    "stride": 24,
    "materials": 2,
    "textures": 2,
    "clips": 6,
    "clipIds": [
      "attack",
      "damage",
      "dead",
      "skill",
      "stand",
      "walk"
    ],
    "duplicateGroup": null,
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip-01",
    "skeletonEvidence": "MOBS/RAW/mondmachine/mondmachine.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "WALK_FALLBACK",
        "selectedClip": "walk",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kinds attack and resolves declared model.json.motions state=attack entries; package-specific direct visuals remain limited to fixed Duel evidence.",
        "strictPwebAllowed": true
      },
      "skill": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "skill",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DAMAGE_CLIP",
        "selectedClip": "damage",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DEAD_CLIP_PLUS_WORLD_FADE",
        "selectedClip": "dead",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 94,
      "gridRow": 11,
      "gridColumn": 6,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "monegan",
    "package": "monegan",
    "identity": "monegan/monegan",
    "bones": 57,
    "vertices": 1893,
    "stride": 24,
    "materials": 2,
    "textures": 1,
    "clips": 6,
    "clipIds": [
      "attack",
      "attack2",
      "damage",
      "dead",
      "stand",
      "walk"
    ],
    "duplicateGroup": null,
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip01",
    "skeletonEvidence": "MOBS/RAW/monegan/monegan.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "WALK_FALLBACK",
        "selectedClip": "walk",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kinds attack and resolves declared model.json.motions state=attack entries; package-specific direct visuals remain limited to fixed Duel evidence.",
        "strictPwebAllowed": true
      },
      "skill": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DAMAGE_CLIP",
        "selectedClip": "damage",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DEAD_CLIP_PLUS_WORLD_FADE",
        "selectedClip": "dead",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 95,
      "gridRow": 11,
      "gridColumn": 7,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "moneye",
    "package": "eye",
    "identity": "moneye/eye",
    "bones": 10,
    "vertices": 240,
    "stride": 24,
    "materials": 2,
    "textures": 2,
    "clips": 5,
    "clipIds": [
      "attack",
      "damage",
      "dead",
      "stand",
      "walk"
    ],
    "duplicateGroup": null,
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip01",
    "skeletonEvidence": "MOBS/RAW/eye/eye.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "WALK_FALLBACK",
        "selectedClip": "walk",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kinds attack and resolves declared model.json.motions state=attack entries; package-specific direct visuals remain limited to fixed Duel evidence.",
        "strictPwebAllowed": true
      },
      "skill": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DAMAGE_CLIP",
        "selectedClip": "damage",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DEAD_CLIP_PLUS_WORLD_FADE",
        "selectedClip": "dead",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 96,
      "gridRow": 12,
      "gridColumn": 0,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "monfury",
    "package": "monfury",
    "identity": "monfury/monfury",
    "bones": 73,
    "vertices": 7233,
    "stride": 24,
    "materials": 6,
    "textures": 6,
    "clips": 6,
    "clipIds": [
      "attack",
      "damage",
      "dead",
      "run",
      "stand",
      "walk"
    ],
    "duplicateGroup": null,
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": null,
    "skeletonEvidence": "MOBS/RAW/monfury/monfury.model.json:boneNames unavailable",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "run",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "UNKNOWN",
        "category": "TECHNICAL_ONLY",
        "resolution": "TECHNICAL_CLIP_ONLY",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A same-named attack clip exists, but the generic event consumer has no selectable declared motion for this relation.",
        "strictPwebAllowed": false
      },
      "skill": {
        "status": "UNKNOWN",
        "category": "NO_CLIP",
        "resolution": "NO_ACTION_CLIP",
        "selectedClip": null,
        "technicalClipAvailable": false,
        "fallbackUsed": false,
        "evidenceBasis": "No skill action clip is reachable through the observed generic action lookup or attack fallback.",
        "strictPwebAllowed": false
      },
      "damage": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DAMAGE_CLIP",
        "selectedClip": "damage",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DEAD_CLIP_PLUS_WORLD_FADE",
        "selectedClip": "dead",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 97,
      "gridRow": 12,
      "gridColumn": 1,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "monhauntplant",
    "package": "monhauntmaple",
    "identity": "monhauntplant/monhauntmaple",
    "bones": 26,
    "vertices": 2505,
    "stride": 24,
    "materials": 2,
    "textures": 2,
    "clips": 5,
    "clipIds": [
      "attack",
      "damage",
      "dead",
      "stand",
      "walk"
    ],
    "duplicateGroup": null,
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip-01",
    "skeletonEvidence": "MOBS/RAW/monhauntmaple/monhauntmaple.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "WALK_FALLBACK",
        "selectedClip": "walk",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kinds attack and resolves declared model.json.motions state=attack entries; package-specific direct visuals remain limited to fixed Duel evidence.",
        "strictPwebAllowed": true
      },
      "skill": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DAMAGE_CLIP",
        "selectedClip": "damage",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DEAD_CLIP_PLUS_WORLD_FADE",
        "selectedClip": "dead",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 98,
      "gridRow": 12,
      "gridColumn": 2,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "monhauntplant",
    "package": "monhauntplant",
    "identity": "monhauntplant/monhauntplant",
    "bones": 26,
    "vertices": 2505,
    "stride": 24,
    "materials": 2,
    "textures": 2,
    "clips": 5,
    "clipIds": [
      "attack",
      "damage",
      "dead",
      "stand",
      "walk"
    ],
    "duplicateGroup": null,
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip-01",
    "skeletonEvidence": "MOBS/RAW/monhauntplant/monhauntplant.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "WALK_FALLBACK",
        "selectedClip": "walk",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kinds attack and resolves declared model.json.motions state=attack entries; package-specific direct visuals remain limited to fixed Duel evidence.",
        "strictPwebAllowed": true
      },
      "skill": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DAMAGE_CLIP",
        "selectedClip": "damage",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DEAD_CLIP_PLUS_WORLD_FADE",
        "selectedClip": "dead",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 99,
      "gridRow": 12,
      "gridColumn": 3,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "monheavygoblin",
    "package": "monheavygoblin",
    "identity": "monheavygoblin/monheavygoblin",
    "bones": 42,
    "vertices": 3252,
    "stride": 24,
    "materials": 3,
    "textures": 3,
    "clips": 7,
    "clipIds": [
      "attack",
      "damage",
      "dead",
      "run",
      "skill",
      "stand",
      "walk"
    ],
    "duplicateGroup": null,
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip01",
    "skeletonEvidence": "MOBS/RAW/monheavygoblin/monheavygoblin.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "run",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kinds attack and resolves declared model.json.motions state=attack entries; package-specific direct visuals remain limited to fixed Duel evidence.",
        "strictPwebAllowed": true
      },
      "skill": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "skill",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DAMAGE_CLIP",
        "selectedClip": "damage",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DEAD_CLIP_PLUS_WORLD_FADE",
        "selectedClip": "dead",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 100,
      "gridRow": 12,
      "gridColumn": 4,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "monhobsanta",
    "package": "monhobsanta",
    "identity": "monhobsanta/monhobsanta",
    "bones": 30,
    "vertices": 1500,
    "stride": 24,
    "materials": 3,
    "textures": 3,
    "clips": 6,
    "clipIds": [
      "attack",
      "damage",
      "dead",
      "run",
      "stand",
      "walk"
    ],
    "duplicateGroup": null,
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip01",
    "skeletonEvidence": "MOBS/RAW/monhobsanta/monhobsanta.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "run",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kinds attack and resolves declared model.json.motions state=attack entries; package-specific direct visuals remain limited to fixed Duel evidence.",
        "strictPwebAllowed": true
      },
      "skill": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DAMAGE_CLIP",
        "selectedClip": "damage",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DEAD_CLIP_PLUS_WORLD_FADE",
        "selectedClip": "dead",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 101,
      "gridRow": 12,
      "gridColumn": 5,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "monigad",
    "package": "monigad",
    "identity": "monigad/monigad",
    "bones": 43,
    "vertices": 2523,
    "stride": 24,
    "materials": 2,
    "textures": 2,
    "clips": 7,
    "clipIds": [
      "attack",
      "damage",
      "dead",
      "run",
      "skill",
      "stand",
      "walk"
    ],
    "duplicateGroup": null,
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip01",
    "skeletonEvidence": "MOBS/RAW/monigad/monigad.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "run",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kinds attack and resolves declared model.json.motions state=attack entries; package-specific direct visuals remain limited to fixed Duel evidence.",
        "strictPwebAllowed": true
      },
      "skill": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "skill",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DAMAGE_CLIP",
        "selectedClip": "damage",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DEAD_CLIP_PLUS_WORLD_FADE",
        "selectedClip": "dead",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 102,
      "gridRow": 12,
      "gridColumn": 6,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "monkingspider",
    "package": "ks",
    "identity": "monkingspider/ks",
    "bones": 64,
    "vertices": 8922,
    "stride": 24,
    "materials": 3,
    "textures": 3,
    "clips": 7,
    "clipIds": [
      "attack",
      "attack2",
      "dead",
      "run",
      "skill",
      "stand",
      "walk"
    ],
    "duplicateGroup": null,
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip01",
    "skeletonEvidence": "MOBS/RAW/ks/ks.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "run",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kinds attack and resolves declared model.json.motions state=attack entries; package-specific direct visuals remain limited to fixed Duel evidence.",
        "strictPwebAllowed": true
      },
      "skill": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "skill",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "STAND_FALLBACK",
        "selectedClip": "stand",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DEAD_CLIP_PLUS_WORLD_FADE",
        "selectedClip": "dead",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 103,
      "gridRow": 12,
      "gridColumn": 7,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "monmetron",
    "package": "monmetron",
    "identity": "monmetron/monmetron",
    "bones": 34,
    "vertices": 2418,
    "stride": 24,
    "materials": 2,
    "textures": 2,
    "clips": 6,
    "clipIds": [
      "attack",
      "damage",
      "dead",
      "skill",
      "stand",
      "walk"
    ],
    "duplicateGroup": null,
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip-01",
    "skeletonEvidence": "MOBS/RAW/monmetron/monmetron.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "WALK_FALLBACK",
        "selectedClip": "walk",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kinds attack and resolves declared model.json.motions state=attack entries; package-specific direct visuals remain limited to fixed Duel evidence.",
        "strictPwebAllowed": true
      },
      "skill": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "skill",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DAMAGE_CLIP",
        "selectedClip": "damage",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DEAD_CLIP_PLUS_WORLD_FADE",
        "selectedClip": "dead",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 104,
      "gridRow": 13,
      "gridColumn": 0,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "monmightygoblin",
    "package": "monmightygoblin",
    "identity": "monmightygoblin/monmightygoblin",
    "bones": 42,
    "vertices": 2745,
    "stride": 24,
    "materials": 4,
    "textures": 3,
    "clips": 7,
    "clipIds": [
      "attack",
      "damage",
      "dead",
      "run",
      "skill",
      "stand",
      "walk"
    ],
    "duplicateGroup": null,
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip01",
    "skeletonEvidence": "MOBS/RAW/monmightygoblin/monmightygoblin.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "run",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kinds attack and resolves declared model.json.motions state=attack entries; package-specific direct visuals remain limited to fixed Duel evidence.",
        "strictPwebAllowed": true
      },
      "skill": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "skill",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DAMAGE_CLIP",
        "selectedClip": "damage",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DEAD_CLIP_PLUS_WORLD_FADE",
        "selectedClip": "dead",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 105,
      "gridRow": 13,
      "gridColumn": 1,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "monmokova",
    "package": "mokova",
    "identity": "monmokova/mokova",
    "bones": 77,
    "vertices": 9162,
    "stride": 24,
    "materials": 4,
    "textures": 4,
    "clips": 7,
    "clipIds": [
      "attack",
      "attack2",
      "dead",
      "run",
      "skill",
      "stand",
      "walk"
    ],
    "duplicateGroup": null,
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip01",
    "skeletonEvidence": "MOBS/RAW/mokova/mokova.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "run",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kinds attack and resolves declared model.json.motions state=attack entries; package-specific direct visuals remain limited to fixed Duel evidence.",
        "strictPwebAllowed": true
      },
      "skill": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "skill",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "STAND_FALLBACK",
        "selectedClip": "stand",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DEAD_CLIP_PLUS_WORLD_FADE",
        "selectedClip": "dead",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 106,
      "gridRow": 13,
      "gridColumn": 2,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "monmudy",
    "package": "monmudy",
    "identity": "monmudy/monmudy",
    "bones": 57,
    "vertices": 1200,
    "stride": 24,
    "materials": 2,
    "textures": 2,
    "clips": 5,
    "clipIds": [
      "attack",
      "damage",
      "dead",
      "stand",
      "walk"
    ],
    "duplicateGroup": null,
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip01 mudy",
    "skeletonEvidence": "MOBS/RAW/monmudy/monmudy.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "WALK_FALLBACK",
        "selectedClip": "walk",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kinds attack and resolves declared model.json.motions state=attack entries; package-specific direct visuals remain limited to fixed Duel evidence.",
        "strictPwebAllowed": true
      },
      "skill": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DAMAGE_CLIP",
        "selectedClip": "damage",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DEAD_CLIP_PLUS_WORLD_FADE",
        "selectedClip": "dead",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 107,
      "gridRow": 13,
      "gridColumn": 3,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "monmudy",
    "package": "monmudyjel",
    "identity": "monmudy/monmudyjel",
    "bones": 57,
    "vertices": 1200,
    "stride": 24,
    "materials": 2,
    "textures": 2,
    "clips": 5,
    "clipIds": [
      "attack",
      "damage",
      "dead",
      "stand",
      "walk"
    ],
    "duplicateGroup": null,
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip01 mudy",
    "skeletonEvidence": "MOBS/RAW/monmudyjel/monmudyjel.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "WALK_FALLBACK",
        "selectedClip": "walk",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kinds attack and resolves declared model.json.motions state=attack entries; package-specific direct visuals remain limited to fixed Duel evidence.",
        "strictPwebAllowed": true
      },
      "skill": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DAMAGE_CLIP",
        "selectedClip": "damage",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DEAD_CLIP_PLUS_WORLD_FADE",
        "selectedClip": "dead",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 108,
      "gridRow": 13,
      "gridColumn": 4,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "monmummy",
    "package": "monmummy",
    "identity": "monmummy/monmummy",
    "bones": 50,
    "vertices": 2433,
    "stride": 24,
    "materials": 2,
    "textures": 2,
    "clips": 5,
    "clipIds": [
      "attack",
      "attack2",
      "damage",
      "stand",
      "walk"
    ],
    "duplicateGroup": null,
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip01",
    "skeletonEvidence": "MOBS/RAW/monmummy/monmummy.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "WALK_FALLBACK",
        "selectedClip": "walk",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kinds attack and resolves declared model.json.motions state=attack entries; package-specific direct visuals remain limited to fixed Duel evidence.",
        "strictPwebAllowed": true
      },
      "skill": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DAMAGE_CLIP",
        "selectedClip": "damage",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "STAND_CLIP_PLUS_WORLD_FALL",
        "selectedClip": "stand",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 109,
      "gridRow": 13,
      "gridColumn": 5,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "monnazz-1",
    "package": "monnazz-1",
    "identity": "monnazz-1/monnazz-1",
    "bones": 41,
    "vertices": 2406,
    "stride": 24,
    "materials": 2,
    "textures": 2,
    "clips": 6,
    "clipIds": [
      "damage",
      "dead",
      "run",
      "skill",
      "stand",
      "walk"
    ],
    "duplicateGroup": null,
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip01",
    "skeletonEvidence": "MOBS/RAW/monnazz-1/monnazz-1.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "run",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "UNKNOWN",
        "category": "NO_CLIP",
        "resolution": "NO_ACTION_CLIP",
        "selectedClip": null,
        "technicalClipAvailable": false,
        "fallbackUsed": false,
        "evidenceBasis": "No attack action clip is reachable through the observed generic action lookup or attack fallback.",
        "strictPwebAllowed": false
      },
      "skill": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "skill",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DAMAGE_CLIP",
        "selectedClip": "damage",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DEAD_CLIP_PLUS_WORLD_FADE",
        "selectedClip": "dead",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 110,
      "gridRow": 13,
      "gridColumn": 6,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "monnazz",
    "package": "monnazz",
    "identity": "monnazz/monnazz",
    "bones": 41,
    "vertices": 2406,
    "stride": 24,
    "materials": 2,
    "textures": 2,
    "clips": 6,
    "clipIds": [
      "damage",
      "dead",
      "run",
      "skill",
      "stand",
      "walk"
    ],
    "duplicateGroup": null,
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip01",
    "skeletonEvidence": "MOBS/RAW/monnazz/monnazz.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "run",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "UNKNOWN",
        "category": "NO_CLIP",
        "resolution": "NO_ACTION_CLIP",
        "selectedClip": null,
        "technicalClipAvailable": false,
        "fallbackUsed": false,
        "evidenceBasis": "No attack action clip is reachable through the observed generic action lookup or attack fallback.",
        "strictPwebAllowed": false
      },
      "skill": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "skill",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DAMAGE_CLIP",
        "selectedClip": "damage",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DEAD_CLIP_PLUS_WORLD_FADE",
        "selectedClip": "dead",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 111,
      "gridRow": 13,
      "gridColumn": 7,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "monomicron-1",
    "package": "monomicron-1",
    "identity": "monomicron-1/monomicron-1",
    "bones": 38,
    "vertices": 2736,
    "stride": 24,
    "materials": 3,
    "textures": 3,
    "clips": 7,
    "clipIds": [
      "attack",
      "damage",
      "dead",
      "run",
      "skill",
      "stand",
      "walk"
    ],
    "duplicateGroup": null,
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip01",
    "skeletonEvidence": "MOBS/RAW/monomicron-1/monomicron-1.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "run",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kinds attack and resolves declared model.json.motions state=attack entries; package-specific direct visuals remain limited to fixed Duel evidence.",
        "strictPwebAllowed": true
      },
      "skill": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "skill",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DAMAGE_CLIP",
        "selectedClip": "damage",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DEAD_CLIP_PLUS_WORLD_FADE",
        "selectedClip": "dead",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 112,
      "gridRow": 14,
      "gridColumn": 0,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "monomicron",
    "package": "monomicron",
    "identity": "monomicron/monomicron",
    "bones": 38,
    "vertices": 2736,
    "stride": 24,
    "materials": 3,
    "textures": 3,
    "clips": 7,
    "clipIds": [
      "attack",
      "damage",
      "dead",
      "run",
      "skill",
      "stand",
      "walk"
    ],
    "duplicateGroup": null,
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip01",
    "skeletonEvidence": "MOBS/RAW/monomicron/monomicron.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "run",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kinds attack and resolves declared model.json.motions state=attack entries; package-specific direct visuals remain limited to fixed Duel evidence.",
        "strictPwebAllowed": true
      },
      "skill": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "skill",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DAMAGE_CLIP",
        "selectedClip": "damage",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DEAD_CLIP_PLUS_WORLD_FADE",
        "selectedClip": "dead",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 113,
      "gridRow": 14,
      "gridColumn": 1,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "monplant",
    "package": "mudygolem",
    "identity": "monplant/mudygolem",
    "bones": 25,
    "vertices": 1509,
    "stride": 24,
    "materials": 2,
    "textures": 2,
    "clips": 5,
    "clipIds": [
      "attack",
      "damage",
      "dead",
      "stand",
      "walk"
    ],
    "duplicateGroup": null,
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip01",
    "skeletonEvidence": "MOBS/RAW/mudygolem/mudygolem.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "WALK_FALLBACK",
        "selectedClip": "walk",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kinds attack and resolves declared model.json.motions state=attack entries; package-specific direct visuals remain limited to fixed Duel evidence.",
        "strictPwebAllowed": true
      },
      "skill": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DAMAGE_CLIP",
        "selectedClip": "damage",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DEAD_CLIP_PLUS_WORLD_FADE",
        "selectedClip": "dead",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 114,
      "gridRow": 14,
      "gridColumn": 2,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "monrafra",
    "package": "monrafra",
    "identity": "monrafra/monrafra",
    "bones": 29,
    "vertices": 1014,
    "stride": 24,
    "materials": 2,
    "textures": 1,
    "clips": 5,
    "clipIds": [
      "attack",
      "damage",
      "dead",
      "stand",
      "walk"
    ],
    "duplicateGroup": null,
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip01",
    "skeletonEvidence": "MOBS/RAW/monrafra/monrafra.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "WALK_FALLBACK",
        "selectedClip": "walk",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kinds attack and resolves declared model.json.motions state=attack entries; package-specific direct visuals remain limited to fixed Duel evidence.",
        "strictPwebAllowed": true
      },
      "skill": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DAMAGE_CLIP",
        "selectedClip": "damage",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DEAD_CLIP_PLUS_WORLD_FADE",
        "selectedClip": "dead",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 115,
      "gridRow": 14,
      "gridColumn": 3,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "monratoo-1",
    "package": "monratoo-1",
    "identity": "monratoo-1/monratoo-1",
    "bones": 28,
    "vertices": 2808,
    "stride": 24,
    "materials": 3,
    "textures": 3,
    "clips": 8,
    "clipIds": [
      "attack",
      "attack2",
      "damage",
      "dead",
      "run",
      "skill",
      "stand",
      "walk"
    ],
    "duplicateGroup": null,
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip-01",
    "skeletonEvidence": "MOBS/RAW/monratoo-1/monratoo-1.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "run",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kinds attack and resolves declared model.json.motions state=attack entries; package-specific direct visuals remain limited to fixed Duel evidence.",
        "strictPwebAllowed": true
      },
      "skill": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "skill",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DAMAGE_CLIP",
        "selectedClip": "damage",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DEAD_CLIP_PLUS_WORLD_FADE",
        "selectedClip": "dead",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 116,
      "gridRow": 14,
      "gridColumn": 4,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "monrebi",
    "package": "monrebi",
    "identity": "monrebi/monrebi",
    "bones": 14,
    "vertices": 594,
    "stride": 24,
    "materials": 1,
    "textures": 1,
    "clips": 5,
    "clipIds": [
      "attack",
      "damage",
      "dead",
      "stand",
      "walk"
    ],
    "duplicateGroup": "3",
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip-01",
    "skeletonEvidence": "MOBS/RAW/monrebi/monrebi.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "WALK_FALLBACK",
        "selectedClip": "walk",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kinds attack and resolves declared model.json.motions state=attack entries; package-specific direct visuals remain limited to fixed Duel evidence.",
        "strictPwebAllowed": true
      },
      "skill": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DAMAGE_CLIP",
        "selectedClip": "damage",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DEAD_CLIP_PLUS_WORLD_FADE",
        "selectedClip": "dead",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 117,
      "gridRow": 14,
      "gridColumn": 5,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "monrebi",
    "package": "monrebi-1",
    "identity": "monrebi/monrebi-1",
    "bones": 14,
    "vertices": 594,
    "stride": 24,
    "materials": 1,
    "textures": 1,
    "clips": 5,
    "clipIds": [
      "attack",
      "damage",
      "dead",
      "stand",
      "walk"
    ],
    "duplicateGroup": "3",
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip-01",
    "skeletonEvidence": "MOBS/RAW/monrebi-1/monrebi-1.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "WALK_FALLBACK",
        "selectedClip": "walk",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kinds attack and resolves declared model.json.motions state=attack entries; package-specific direct visuals remain limited to fixed Duel evidence.",
        "strictPwebAllowed": true
      },
      "skill": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DAMAGE_CLIP",
        "selectedClip": "damage",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DEAD_CLIP_PLUS_WORLD_FADE",
        "selectedClip": "dead",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 118,
      "gridRow": 14,
      "gridColumn": 6,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "monrebion",
    "package": "monrebion",
    "identity": "monrebion/monrebion",
    "bones": 25,
    "vertices": 1290,
    "stride": 24,
    "materials": 1,
    "textures": 1,
    "clips": 6,
    "clipIds": [
      "attack",
      "damage",
      "dead",
      "run",
      "stand",
      "walk"
    ],
    "duplicateGroup": null,
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip-01",
    "skeletonEvidence": "MOBS/RAW/monrebion/monrebion.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "run",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kinds attack and resolves declared model.json.motions state=attack entries; package-specific direct visuals remain limited to fixed Duel evidence.",
        "strictPwebAllowed": true
      },
      "skill": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DAMAGE_CLIP",
        "selectedClip": "damage",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DEAD_CLIP_PLUS_WORLD_FADE",
        "selectedClip": "dead",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 119,
      "gridRow": 14,
      "gridColumn": 7,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "monsarcher",
    "package": "monsarcher",
    "identity": "monsarcher/monsarcher",
    "bones": 26,
    "vertices": 2295,
    "stride": 24,
    "materials": 4,
    "textures": 2,
    "clips": 4,
    "clipIds": [
      "attack",
      "damage",
      "stand",
      "walk"
    ],
    "duplicateGroup": null,
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip01",
    "skeletonEvidence": "MOBS/RAW/monsarcher/monsarcher.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "WALK_FALLBACK",
        "selectedClip": "walk",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kinds attack and resolves declared model.json.motions state=attack entries; package-specific direct visuals remain limited to fixed Duel evidence.",
        "strictPwebAllowed": true
      },
      "skill": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DAMAGE_CLIP",
        "selectedClip": "damage",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "STAND_CLIP_PLUS_WORLD_FALL",
        "selectedClip": "stand",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 120,
      "gridRow": 15,
      "gridColumn": 0,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "monsen",
    "package": "monsen",
    "identity": "monsen/monsen",
    "bones": 21,
    "vertices": 1056,
    "stride": 24,
    "materials": 2,
    "textures": 1,
    "clips": 6,
    "clipIds": [
      "attack",
      "attack2",
      "damage",
      "dead",
      "stand",
      "walk"
    ],
    "duplicateGroup": null,
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip01",
    "skeletonEvidence": "MOBS/RAW/monsen/monsen.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "WALK_FALLBACK",
        "selectedClip": "walk",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kinds attack and resolves declared model.json.motions state=attack entries; package-specific direct visuals remain limited to fixed Duel evidence.",
        "strictPwebAllowed": true
      },
      "skill": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DAMAGE_CLIP",
        "selectedClip": "damage",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DEAD_CLIP_PLUS_WORLD_FADE",
        "selectedClip": "dead",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 121,
      "gridRow": 15,
      "gridColumn": 1,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "monseto",
    "package": "seto",
    "identity": "monseto/seto",
    "bones": 30,
    "vertices": 7854,
    "stride": 24,
    "materials": 2,
    "textures": 2,
    "clips": 7,
    "clipIds": [
      "attack",
      "attack2",
      "dead",
      "run",
      "skill",
      "stand",
      "walk"
    ],
    "duplicateGroup": null,
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip01",
    "skeletonEvidence": "MOBS/RAW/seto/seto.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "run",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kinds attack and resolves declared model.json.motions state=attack entries; package-specific direct visuals remain limited to fixed Duel evidence.",
        "strictPwebAllowed": true
      },
      "skill": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "skill",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "STAND_FALLBACK",
        "selectedClip": "stand",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DEAD_CLIP_PLUS_WORLD_FADE",
        "selectedClip": "dead",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 122,
      "gridRow": 15,
      "gridColumn": 2,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "monsguard",
    "package": "mondoomguard",
    "identity": "monsguard/mondoomguard",
    "bones": 37,
    "vertices": 2799,
    "stride": 24,
    "materials": 7,
    "textures": 4,
    "clips": 5,
    "clipIds": [
      "attack",
      "damage",
      "skill",
      "stand",
      "walk"
    ],
    "duplicateGroup": null,
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip01",
    "skeletonEvidence": "MOBS/RAW/mondoomguard/mondoomguard.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "WALK_FALLBACK",
        "selectedClip": "walk",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kinds attack and resolves declared model.json.motions state=attack entries; package-specific direct visuals remain limited to fixed Duel evidence.",
        "strictPwebAllowed": true
      },
      "skill": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "skill",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DAMAGE_CLIP",
        "selectedClip": "damage",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "STAND_CLIP_PLUS_WORLD_FALL",
        "selectedClip": "stand",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 123,
      "gridRow": 15,
      "gridColumn": 3,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "monsguard",
    "package": "monhauntguard",
    "identity": "monsguard/monhauntguard",
    "bones": 28,
    "vertices": 2448,
    "stride": 24,
    "materials": 5,
    "textures": 3,
    "clips": 5,
    "clipIds": [
      "attack",
      "attack2",
      "damage",
      "stand",
      "walk"
    ],
    "duplicateGroup": null,
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip01",
    "skeletonEvidence": "MOBS/RAW/monhauntguard/monhauntguard.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "WALK_FALLBACK",
        "selectedClip": "walk",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kinds attack and resolves declared model.json.motions state=attack entries; package-specific direct visuals remain limited to fixed Duel evidence.",
        "strictPwebAllowed": true
      },
      "skill": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DAMAGE_CLIP",
        "selectedClip": "damage",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "STAND_CLIP_PLUS_WORLD_FALL",
        "selectedClip": "stand",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 124,
      "gridRow": 15,
      "gridColumn": 4,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "monshadow-1",
    "package": "monshadow-1",
    "identity": "monshadow-1/monshadow-1",
    "bones": 54,
    "vertices": 2658,
    "stride": 24,
    "materials": 2,
    "textures": 1,
    "clips": 6,
    "clipIds": [
      "attack",
      "damage",
      "run",
      "skill",
      "stand",
      "walk"
    ],
    "duplicateGroup": null,
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip01",
    "skeletonEvidence": "MOBS/RAW/monshadow-1/monshadow-1.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "run",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kinds attack and resolves declared model.json.motions state=attack entries; package-specific direct visuals remain limited to fixed Duel evidence.",
        "strictPwebAllowed": true
      },
      "skill": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "skill",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DAMAGE_CLIP",
        "selectedClip": "damage",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "STAND_CLIP_PLUS_WORLD_FALL",
        "selectedClip": "stand",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 125,
      "gridRow": 15,
      "gridColumn": 5,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "monshadow",
    "package": "monshadow",
    "identity": "monshadow/monshadow",
    "bones": 44,
    "vertices": 2517,
    "stride": 24,
    "materials": 1,
    "textures": 1,
    "clips": 5,
    "clipIds": [
      "attack",
      "damage",
      "run",
      "stand",
      "walk"
    ],
    "duplicateGroup": null,
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip01",
    "skeletonEvidence": "MOBS/RAW/monshadow/monshadow.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "run",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kinds attack and resolves declared model.json.motions state=attack entries; package-specific direct visuals remain limited to fixed Duel evidence.",
        "strictPwebAllowed": true
      },
      "skill": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DAMAGE_CLIP",
        "selectedClip": "damage",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "STAND_CLIP_PLUS_WORLD_FALL",
        "selectedClip": "stand",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 126,
      "gridRow": 15,
      "gridColumn": 6,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "monskeleton",
    "package": "monskeleton-a",
    "identity": "monskeleton/monskeleton-a",
    "bones": 34,
    "vertices": 1956,
    "stride": 24,
    "materials": 3,
    "textures": 2,
    "clips": 4,
    "clipIds": [
      "attack",
      "damage",
      "stand",
      "walk"
    ],
    "duplicateGroup": null,
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip01",
    "skeletonEvidence": "MOBS/RAW/monskeleton-a/monskeleton-a.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "WALK_FALLBACK",
        "selectedClip": "walk",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kinds attack and resolves declared model.json.motions state=attack entries; package-specific direct visuals remain limited to fixed Duel evidence.",
        "strictPwebAllowed": true
      },
      "skill": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DAMAGE_CLIP",
        "selectedClip": "damage",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "STAND_CLIP_PLUS_WORLD_FALL",
        "selectedClip": "stand",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 127,
      "gridRow": 15,
      "gridColumn": 7,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "monskeleton",
    "package": "monskeleton-b",
    "identity": "monskeleton/monskeleton-b",
    "bones": 34,
    "vertices": 1956,
    "stride": 24,
    "materials": 3,
    "textures": 2,
    "clips": 4,
    "clipIds": [
      "attack",
      "damage",
      "stand",
      "walk"
    ],
    "duplicateGroup": null,
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip01",
    "skeletonEvidence": "MOBS/RAW/monskeleton-b/monskeleton-b.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "WALK_FALLBACK",
        "selectedClip": "walk",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kinds attack and resolves declared model.json.motions state=attack entries; package-specific direct visuals remain limited to fixed Duel evidence.",
        "strictPwebAllowed": true
      },
      "skill": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DAMAGE_CLIP",
        "selectedClip": "damage",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "STAND_CLIP_PLUS_WORLD_FALL",
        "selectedClip": "stand",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 128,
      "gridRow": 16,
      "gridColumn": 0,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "monsknight",
    "package": "monsknight",
    "identity": "monsknight/monsknight",
    "bones": 27,
    "vertices": 3081,
    "stride": 24,
    "materials": 3,
    "textures": 2,
    "clips": 4,
    "clipIds": [
      "attack",
      "damage",
      "stand",
      "walk"
    ],
    "duplicateGroup": "4",
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip01",
    "skeletonEvidence": "MOBS/RAW/monsknight/monsknight.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "WALK_FALLBACK",
        "selectedClip": "walk",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kinds attack and resolves declared model.json.motions state=attack entries; package-specific direct visuals remain limited to fixed Duel evidence.",
        "strictPwebAllowed": true
      },
      "skill": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DAMAGE_CLIP",
        "selectedClip": "damage",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "STAND_CLIP_PLUS_WORLD_FALL",
        "selectedClip": "stand",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 129,
      "gridRow": 16,
      "gridColumn": 1,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "monsknight",
    "package": "monsknight-b",
    "identity": "monsknight/monsknight-b",
    "bones": 27,
    "vertices": 3081,
    "stride": 24,
    "materials": 3,
    "textures": 2,
    "clips": 4,
    "clipIds": [
      "attack",
      "damage",
      "stand",
      "walk"
    ],
    "duplicateGroup": "4",
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip01",
    "skeletonEvidence": "MOBS/RAW/monsknight-b/monsknight-b.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "WALK_FALLBACK",
        "selectedClip": "walk",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kinds attack and resolves declared model.json.motions state=attack entries; package-specific direct visuals remain limited to fixed Duel evidence.",
        "strictPwebAllowed": true
      },
      "skill": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DAMAGE_CLIP",
        "selectedClip": "damage",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "STAND_CLIP_PLUS_WORLD_FALL",
        "selectedClip": "stand",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 130,
      "gridRow": 16,
      "gridColumn": 2,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "monsliver",
    "package": "monsliver",
    "identity": "monsliver/monsliver",
    "bones": 39,
    "vertices": 2298,
    "stride": 24,
    "materials": 2,
    "textures": 2,
    "clips": 5,
    "clipIds": [
      "attack",
      "damage",
      "run",
      "stand",
      "walk"
    ],
    "duplicateGroup": null,
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip01",
    "skeletonEvidence": "MOBS/RAW/monsliver/monsliver.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "run",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kinds attack and resolves declared model.json.motions state=attack entries; package-specific direct visuals remain limited to fixed Duel evidence.",
        "strictPwebAllowed": true
      },
      "skill": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DAMAGE_CLIP",
        "selectedClip": "damage",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "STAND_CLIP_PLUS_WORLD_FALL",
        "selectedClip": "stand",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 131,
      "gridRow": 16,
      "gridColumn": 3,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "monsrazorarcher",
    "package": "monsrazorarcher",
    "identity": "monsrazorarcher/monsrazorarcher",
    "bones": 26,
    "vertices": 2472,
    "stride": 24,
    "materials": 4,
    "textures": 2,
    "clips": 4,
    "clipIds": [
      "attack",
      "damage",
      "stand",
      "walk"
    ],
    "duplicateGroup": null,
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip01",
    "skeletonEvidence": "MOBS/RAW/monsrazorarcher/monsrazorarcher.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "WALK_FALLBACK",
        "selectedClip": "walk",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kinds attack and resolves declared model.json.motions state=attack entries; package-specific direct visuals remain limited to fixed Duel evidence.",
        "strictPwebAllowed": true
      },
      "skill": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DAMAGE_CLIP",
        "selectedClip": "damage",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "STAND_CLIP_PLUS_WORLD_FALL",
        "selectedClip": "stand",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 132,
      "gridRow": 16,
      "gridColumn": 4,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "monstonegolem",
    "package": "monstonegolem",
    "identity": "monstonegolem/monstonegolem",
    "bones": 35,
    "vertices": 3078,
    "stride": 24,
    "materials": 3,
    "textures": 3,
    "clips": 5,
    "clipIds": [
      "attack",
      "damage",
      "skill",
      "stand",
      "walk"
    ],
    "duplicateGroup": null,
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip01",
    "skeletonEvidence": "MOBS/RAW/monstonegolem/monstonegolem.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "WALK_FALLBACK",
        "selectedClip": "walk",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kinds attack and resolves declared model.json.motions state=attack entries; package-specific direct visuals remain limited to fixed Duel evidence.",
        "strictPwebAllowed": true
      },
      "skill": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "skill",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DAMAGE_CLIP",
        "selectedClip": "damage",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "STAND_CLIP_PLUS_WORLD_FALL",
        "selectedClip": "stand",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 133,
      "gridRow": 16,
      "gridColumn": 5,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "monstygianlord-1",
    "package": "monstygianlord-1",
    "identity": "monstygianlord-1/monstygianlord-1",
    "bones": 33,
    "vertices": 2259,
    "stride": 24,
    "materials": 3,
    "textures": 3,
    "clips": 7,
    "clipIds": [
      "attack",
      "damage",
      "dead",
      "run",
      "skill",
      "stand",
      "walk"
    ],
    "duplicateGroup": null,
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip-01",
    "skeletonEvidence": "MOBS/RAW/monstygianlord-1/monstygianlord-1.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "run",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kinds attack and resolves declared model.json.motions state=attack entries; package-specific direct visuals remain limited to fixed Duel evidence.",
        "strictPwebAllowed": true
      },
      "skill": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "skill",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DAMAGE_CLIP",
        "selectedClip": "damage",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DEAD_CLIP_PLUS_WORLD_FADE",
        "selectedClip": "dead",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 134,
      "gridRow": 16,
      "gridColumn": 6,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "monstygianlord",
    "package": "monstygianlord",
    "identity": "monstygianlord/monstygianlord",
    "bones": 33,
    "vertices": 2259,
    "stride": 24,
    "materials": 3,
    "textures": 3,
    "clips": 7,
    "clipIds": [
      "attack",
      "damage",
      "dead",
      "run",
      "skill",
      "stand",
      "walk"
    ],
    "duplicateGroup": null,
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip-01",
    "skeletonEvidence": "MOBS/RAW/monstygianlord/monstygianlord.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "run",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kinds attack and resolves declared model.json.motions state=attack entries; package-specific direct visuals remain limited to fixed Duel evidence.",
        "strictPwebAllowed": true
      },
      "skill": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "skill",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DAMAGE_CLIP",
        "selectedClip": "damage",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DEAD_CLIP_PLUS_WORLD_FADE",
        "selectedClip": "dead",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 135,
      "gridRow": 16,
      "gridColumn": 7,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "monswarrior",
    "package": "monswarrior",
    "identity": "monswarrior/monswarrior",
    "bones": 28,
    "vertices": 2751,
    "stride": 24,
    "materials": 5,
    "textures": 3,
    "clips": 4,
    "clipIds": [
      "attack",
      "damage",
      "stand",
      "walk"
    ],
    "duplicateGroup": null,
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip01",
    "skeletonEvidence": "MOBS/RAW/monswarrior/monswarrior.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "WALK_FALLBACK",
        "selectedClip": "walk",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kinds attack and resolves declared model.json.motions state=attack entries; package-specific direct visuals remain limited to fixed Duel evidence.",
        "strictPwebAllowed": true
      },
      "skill": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DAMAGE_CLIP",
        "selectedClip": "damage",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "STAND_CLIP_PLUS_WORLD_FALL",
        "selectedClip": "stand",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 136,
      "gridRow": 17,
      "gridColumn": 0,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "montempleguard",
    "package": "templeguard",
    "identity": "montempleguard/templeguard",
    "bones": 35,
    "vertices": 9042,
    "stride": 24,
    "materials": 3,
    "textures": 3,
    "clips": 7,
    "clipIds": [
      "attack",
      "attack2",
      "dead",
      "run",
      "skill",
      "stand",
      "walk"
    ],
    "duplicateGroup": null,
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip01",
    "skeletonEvidence": "MOBS/RAW/templeguard/templeguard.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "run",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kinds attack and resolves declared model.json.motions state=attack entries; package-specific direct visuals remain limited to fixed Duel evidence.",
        "strictPwebAllowed": true
      },
      "skill": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "skill",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "STAND_FALLBACK",
        "selectedClip": "stand",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DEAD_CLIP_PLUS_WORLD_FADE",
        "selectedClip": "dead",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 137,
      "gridRow": 17,
      "gridColumn": 1,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "monthorncrowler",
    "package": "monthorncrowler",
    "identity": "monthorncrowler/monthorncrowler",
    "bones": 18,
    "vertices": 2172,
    "stride": 24,
    "materials": 2,
    "textures": 1,
    "clips": 6,
    "clipIds": [
      "attack",
      "damage",
      "dead",
      "skill",
      "stand",
      "walk"
    ],
    "duplicateGroup": null,
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip-02",
    "skeletonEvidence": "MOBS/RAW/monthorncrowler/monthorncrowler.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "WALK_FALLBACK",
        "selectedClip": "walk",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kinds attack and resolves declared model.json.motions state=attack entries; package-specific direct visuals remain limited to fixed Duel evidence.",
        "strictPwebAllowed": true
      },
      "skill": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "skill",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DAMAGE_CLIP",
        "selectedClip": "damage",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DEAD_CLIP_PLUS_WORLD_FADE",
        "selectedClip": "dead",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 138,
      "gridRow": 17,
      "gridColumn": 2,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "monwitch",
    "package": "monwitch",
    "identity": "monwitch/monwitch",
    "bones": 50,
    "vertices": 2052,
    "stride": 24,
    "materials": 3,
    "textures": 3,
    "clips": 7,
    "clipIds": [
      "attack",
      "damage",
      "dead",
      "run",
      "skill",
      "stand",
      "walk"
    ],
    "duplicateGroup": "5",
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip01",
    "skeletonEvidence": "MOBS/RAW/monwitch/monwitch.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "run",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kinds attack and resolves declared model.json.motions state=attack entries; package-specific direct visuals remain limited to fixed Duel evidence.",
        "strictPwebAllowed": true
      },
      "skill": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "skill",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DAMAGE_CLIP",
        "selectedClip": "damage",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DEAD_CLIP_PLUS_WORLD_FADE",
        "selectedClip": "dead",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 139,
      "gridRow": 17,
      "gridColumn": 3,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "monwitch",
    "package": "monwitch1",
    "identity": "monwitch/monwitch1",
    "bones": 50,
    "vertices": 2052,
    "stride": 24,
    "materials": 3,
    "textures": 3,
    "clips": 7,
    "clipIds": [
      "attack",
      "damage",
      "dead",
      "run",
      "skill",
      "stand",
      "walk"
    ],
    "duplicateGroup": "5",
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip01",
    "skeletonEvidence": "MOBS/RAW/monwitch1/monwitch1.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "run",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kinds attack and resolves declared model.json.motions state=attack entries; package-specific direct visuals remain limited to fixed Duel evidence.",
        "strictPwebAllowed": true
      },
      "skill": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "skill",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DAMAGE_CLIP",
        "selectedClip": "damage",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DEAD_CLIP_PLUS_WORLD_FADE",
        "selectedClip": "dead",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 140,
      "gridRow": 17,
      "gridColumn": 4,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "monwitch",
    "package": "monwitch2",
    "identity": "monwitch/monwitch2",
    "bones": 50,
    "vertices": 2052,
    "stride": 24,
    "materials": 3,
    "textures": 3,
    "clips": 7,
    "clipIds": [
      "attack",
      "damage",
      "dead",
      "run",
      "skill",
      "stand",
      "walk"
    ],
    "duplicateGroup": "5",
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip01",
    "skeletonEvidence": "MOBS/RAW/monwitch2/monwitch2.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "run",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kinds attack and resolves declared model.json.motions state=attack entries; package-specific direct visuals remain limited to fixed Duel evidence.",
        "strictPwebAllowed": true
      },
      "skill": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "skill",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DAMAGE_CLIP",
        "selectedClip": "damage",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DEAD_CLIP_PLUS_WORLD_FADE",
        "selectedClip": "dead",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 141,
      "gridRow": 17,
      "gridColumn": 5,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "morgon",
    "package": "morgon",
    "identity": "morgon/morgon",
    "bones": 43,
    "vertices": 4572,
    "stride": 24,
    "materials": 4,
    "textures": 4,
    "clips": 9,
    "clipIds": [
      "attack",
      "attack2",
      "damage",
      "dead",
      "run",
      "skill",
      "stand",
      "stand2",
      "walk"
    ],
    "duplicateGroup": null,
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip01",
    "skeletonEvidence": "MOBS/RAW/morgon/morgon.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "run",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kinds attack and resolves declared model.json.motions state=attack entries; package-specific direct visuals remain limited to fixed Duel evidence.",
        "strictPwebAllowed": true
      },
      "skill": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "skill",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DAMAGE_CLIP",
        "selectedClip": "damage",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DEAD_CLIP_PLUS_WORLD_FADE",
        "selectedClip": "dead",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 142,
      "gridRow": 17,
      "gridColumn": 6,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "morgon",
    "package": "morgonia",
    "identity": "morgon/morgonia",
    "bones": 43,
    "vertices": 4572,
    "stride": 24,
    "materials": 4,
    "textures": 4,
    "clips": 9,
    "clipIds": [
      "attack",
      "attack2",
      "damage",
      "dead",
      "run",
      "skill",
      "stand",
      "stand2",
      "walk"
    ],
    "duplicateGroup": null,
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip01",
    "skeletonEvidence": "MOBS/RAW/morgonia/morgonia.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "run",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kinds attack and resolves declared model.json.motions state=attack entries; package-specific direct visuals remain limited to fixed Duel evidence.",
        "strictPwebAllowed": true
      },
      "skill": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "skill",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DAMAGE_CLIP",
        "selectedClip": "damage",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DEAD_CLIP_PLUS_WORLD_FADE",
        "selectedClip": "dead",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 143,
      "gridRow": 17,
      "gridColumn": 7,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "mountain",
    "package": "b_mountain",
    "identity": "mountain/b_mountain",
    "bones": 36,
    "vertices": 4422,
    "stride": 24,
    "materials": 3,
    "textures": 3,
    "clips": 8,
    "clipIds": [
      "attack",
      "attack2",
      "damage",
      "dead",
      "run",
      "skill",
      "stand",
      "walk"
    ],
    "duplicateGroup": null,
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip01",
    "skeletonEvidence": "MOBS/RAW/b_mountain/b_mountain.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "run",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kinds attack and resolves declared model.json.motions state=attack entries; package-specific direct visuals remain limited to fixed Duel evidence.",
        "strictPwebAllowed": true
      },
      "skill": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "skill",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DAMAGE_CLIP",
        "selectedClip": "damage",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DEAD_CLIP_PLUS_WORLD_FADE",
        "selectedClip": "dead",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 144,
      "gridRow": 18,
      "gridColumn": 0,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "mountain",
    "package": "mountain",
    "identity": "mountain/mountain",
    "bones": 36,
    "vertices": 4422,
    "stride": 24,
    "materials": 3,
    "textures": 3,
    "clips": 8,
    "clipIds": [
      "attack",
      "attack2",
      "damage",
      "dead",
      "run",
      "skill",
      "stand",
      "walk"
    ],
    "duplicateGroup": null,
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip01",
    "skeletonEvidence": "MOBS/RAW/mountain/mountain.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "run",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kinds attack and resolves declared model.json.motions state=attack entries; package-specific direct visuals remain limited to fixed Duel evidence.",
        "strictPwebAllowed": true
      },
      "skill": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "skill",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DAMAGE_CLIP",
        "selectedClip": "damage",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DEAD_CLIP_PLUS_WORLD_FADE",
        "selectedClip": "dead",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 145,
      "gridRow": 18,
      "gridColumn": 1,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "mouse",
    "package": "mouse",
    "identity": "mouse/mouse",
    "bones": 16,
    "vertices": 588,
    "stride": 24,
    "materials": 1,
    "textures": 1,
    "clips": 5,
    "clipIds": [
      "attack",
      "damage",
      "dead",
      "stand",
      "walk"
    ],
    "duplicateGroup": null,
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip01",
    "skeletonEvidence": "MOBS/RAW/mouse/mouse.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "WALK_FALLBACK",
        "selectedClip": "walk",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kinds attack and resolves declared model.json.motions state=attack entries; package-specific direct visuals remain limited to fixed Duel evidence.",
        "strictPwebAllowed": true
      },
      "skill": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DAMAGE_CLIP",
        "selectedClip": "damage",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DEAD_CLIP_PLUS_WORLD_FADE",
        "selectedClip": "dead",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 146,
      "gridRow": 18,
      "gridColumn": 2,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "mystic",
    "package": "mystic",
    "identity": "mystic/mystic",
    "bones": 3,
    "vertices": 1224,
    "stride": 24,
    "materials": 2,
    "textures": 2,
    "clips": 5,
    "clipIds": [
      "damage",
      "run",
      "skill",
      "stand",
      "walk"
    ],
    "duplicateGroup": null,
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip01",
    "skeletonEvidence": "MOBS/RAW/mystic/mystic.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "run",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "UNKNOWN",
        "category": "NO_CLIP",
        "resolution": "NO_ACTION_CLIP",
        "selectedClip": null,
        "technicalClipAvailable": false,
        "fallbackUsed": false,
        "evidenceBasis": "No attack action clip is reachable through the observed generic action lookup or attack fallback.",
        "strictPwebAllowed": false
      },
      "skill": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "skill",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DAMAGE_CLIP",
        "selectedClip": "damage",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "STAND_CLIP_PLUS_WORLD_FALL",
        "selectedClip": "stand",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 147,
      "gridRow": 18,
      "gridColumn": 3,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "nazsenior",
    "package": "nazsenior",
    "identity": "nazsenior/nazsenior",
    "bones": 41,
    "vertices": 2406,
    "stride": 24,
    "materials": 2,
    "textures": 2,
    "clips": 6,
    "clipIds": [
      "damage",
      "dead",
      "run",
      "skill",
      "stand",
      "walk"
    ],
    "duplicateGroup": null,
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip01",
    "skeletonEvidence": "MOBS/RAW/nazsenior/nazsenior.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "run",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "UNKNOWN",
        "category": "NO_CLIP",
        "resolution": "NO_ACTION_CLIP",
        "selectedClip": null,
        "technicalClipAvailable": false,
        "fallbackUsed": false,
        "evidenceBasis": "No attack action clip is reachable through the observed generic action lookup or attack fallback.",
        "strictPwebAllowed": false
      },
      "skill": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "skill",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DAMAGE_CLIP",
        "selectedClip": "damage",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DEAD_CLIP_PLUS_WORLD_FADE",
        "selectedClip": "dead",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 148,
      "gridRow": 18,
      "gridColumn": 4,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "niken",
    "package": "niken",
    "identity": "niken/niken",
    "bones": 59,
    "vertices": 6333,
    "stride": 24,
    "materials": 1,
    "textures": 1,
    "clips": 6,
    "clipIds": [
      "attack",
      "dead",
      "run",
      "skill",
      "stand",
      "walk"
    ],
    "duplicateGroup": null,
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip01",
    "skeletonEvidence": "MOBS/RAW/niken/niken.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "run",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kinds attack and resolves declared model.json.motions state=attack entries; package-specific direct visuals remain limited to fixed Duel evidence.",
        "strictPwebAllowed": true
      },
      "skill": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "skill",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "STAND_FALLBACK",
        "selectedClip": "stand",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DEAD_CLIP_PLUS_WORLD_FADE",
        "selectedClip": "dead",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 149,
      "gridRow": 18,
      "gridColumn": 5,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "omu",
    "package": "omu",
    "identity": "omu/omu",
    "bones": 13,
    "vertices": 1728,
    "stride": 24,
    "materials": 2,
    "textures": 2,
    "clips": 5,
    "clipIds": [
      "attack",
      "damage",
      "dead",
      "stand",
      "walk"
    ],
    "duplicateGroup": null,
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip-00",
    "skeletonEvidence": "MOBS/RAW/omu/omu.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "WALK_FALLBACK",
        "selectedClip": "walk",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kinds attack and resolves declared model.json.motions state=attack entries; package-specific direct visuals remain limited to fixed Duel evidence.",
        "strictPwebAllowed": true
      },
      "skill": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DAMAGE_CLIP",
        "selectedClip": "damage",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DEAD_CLIP_PLUS_WORLD_FADE",
        "selectedClip": "dead",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 150,
      "gridRow": 18,
      "gridColumn": 6,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "pumpkinghost",
    "package": "pumpkinghost",
    "identity": "pumpkinghost/pumpkinghost",
    "bones": 38,
    "vertices": 8589,
    "stride": 24,
    "materials": 1,
    "textures": 1,
    "clips": 7,
    "clipIds": [
      "attack",
      "damage",
      "dead",
      "run",
      "skill",
      "stand",
      "walk"
    ],
    "duplicateGroup": null,
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip01",
    "skeletonEvidence": "MOBS/RAW/pumpkinghost/pumpkinghost.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "run",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kinds attack and resolves declared model.json.motions state=attack entries; package-specific direct visuals remain limited to fixed Duel evidence.",
        "strictPwebAllowed": true
      },
      "skill": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "skill",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DAMAGE_CLIP",
        "selectedClip": "damage",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DEAD_CLIP_PLUS_WORLD_FADE",
        "selectedClip": "dead",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 151,
      "gridRow": 18,
      "gridColumn": 7,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "rampage",
    "package": "rampage",
    "identity": "rampage/rampage",
    "bones": 60,
    "vertices": 5466,
    "stride": 24,
    "materials": 2,
    "textures": 2,
    "clips": 7,
    "clipIds": [
      "attack",
      "damage",
      "dead",
      "run",
      "skill",
      "stand",
      "walk"
    ],
    "duplicateGroup": null,
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip01",
    "skeletonEvidence": "MOBS/RAW/rampage/rampage.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "run",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kinds attack and resolves declared model.json.motions state=attack entries; package-specific direct visuals remain limited to fixed Duel evidence.",
        "strictPwebAllowed": true
      },
      "skill": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "skill",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DAMAGE_CLIP",
        "selectedClip": "damage",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DEAD_CLIP_PLUS_WORLD_FADE",
        "selectedClip": "dead",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 152,
      "gridRow": 19,
      "gridColumn": 0,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "ruca",
    "package": "ruca",
    "identity": "ruca/ruca",
    "bones": 35,
    "vertices": 3252,
    "stride": 24,
    "materials": 1,
    "textures": 1,
    "clips": 8,
    "clipIds": [
      "attack",
      "attack2",
      "damage",
      "dead",
      "run",
      "skill",
      "stand",
      "walk"
    ],
    "duplicateGroup": null,
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip01 head",
    "skeletonEvidence": "MOBS/RAW/ruca/ruca.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "run",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kinds attack and resolves declared model.json.motions state=attack entries; package-specific direct visuals remain limited to fixed Duel evidence.",
        "strictPwebAllowed": true
      },
      "skill": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "skill",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DAMAGE_CLIP",
        "selectedClip": "damage",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DEAD_CLIP_PLUS_WORLD_FADE",
        "selectedClip": "dead",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 153,
      "gridRow": 19,
      "gridColumn": 1,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "runicguardian",
    "package": "gurdian",
    "identity": "runicguardian/gurdian",
    "bones": 31,
    "vertices": 6621,
    "stride": 24,
    "materials": 4,
    "textures": 4,
    "clips": 8,
    "clipIds": [
      "attack",
      "attack2",
      "damage",
      "dead",
      "run",
      "skill",
      "stand",
      "walk"
    ],
    "duplicateGroup": null,
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip01",
    "skeletonEvidence": "MOBS/RAW/gurdian/gurdian.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "run",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kinds attack and resolves declared model.json.motions state=attack entries; package-specific direct visuals remain limited to fixed Duel evidence.",
        "strictPwebAllowed": true
      },
      "skill": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "skill",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DAMAGE_CLIP",
        "selectedClip": "damage",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DEAD_CLIP_PLUS_WORLD_FADE",
        "selectedClip": "dead",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 154,
      "gridRow": 19,
      "gridColumn": 2,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "sadness",
    "package": "sadness",
    "identity": "sadness/sadness",
    "bones": 32,
    "vertices": 4272,
    "stride": 24,
    "materials": 2,
    "textures": 2,
    "clips": 7,
    "clipIds": [
      "attack",
      "damage",
      "dead",
      "run",
      "skill",
      "stand",
      "walk"
    ],
    "duplicateGroup": null,
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip01",
    "skeletonEvidence": "MOBS/RAW/sadness/sadness.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "run",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kinds attack and resolves declared model.json.motions state=attack entries; package-specific direct visuals remain limited to fixed Duel evidence.",
        "strictPwebAllowed": true
      },
      "skill": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "skill",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DAMAGE_CLIP",
        "selectedClip": "damage",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DEAD_CLIP_PLUS_WORLD_FADE",
        "selectedClip": "dead",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 155,
      "gridRow": 19,
      "gridColumn": 3,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "sealcrasher",
    "package": "sealcrasher",
    "identity": "sealcrasher/sealcrasher",
    "bones": 13,
    "vertices": 792,
    "stride": 24,
    "materials": 1,
    "textures": 1,
    "clips": 5,
    "clipIds": [
      "damage",
      "run",
      "skill",
      "stand",
      "walk"
    ],
    "duplicateGroup": null,
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip01 bone01",
    "skeletonEvidence": "MOBS/RAW/sealcrasher/sealcrasher.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "run",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "UNKNOWN",
        "category": "NO_CLIP",
        "resolution": "NO_ACTION_CLIP",
        "selectedClip": null,
        "technicalClipAvailable": false,
        "fallbackUsed": false,
        "evidenceBasis": "No attack action clip is reachable through the observed generic action lookup or attack fallback.",
        "strictPwebAllowed": false
      },
      "skill": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "skill",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DAMAGE_CLIP",
        "selectedClip": "damage",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "STAND_CLIP_PLUS_WORLD_FALL",
        "selectedClip": "stand",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 156,
      "gridRow": 19,
      "gridColumn": 4,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "snowman",
    "package": "snowman",
    "identity": "snowman/snowman",
    "bones": 41,
    "vertices": 1419,
    "stride": 24,
    "materials": 1,
    "textures": 1,
    "clips": 7,
    "clipIds": [
      "attack",
      "damage",
      "dead",
      "run",
      "skill",
      "stand",
      "walk"
    ],
    "duplicateGroup": null,
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip01",
    "skeletonEvidence": "MOBS/RAW/snowman/snowman.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "run",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kinds attack and resolves declared model.json.motions state=attack entries; package-specific direct visuals remain limited to fixed Duel evidence.",
        "strictPwebAllowed": true
      },
      "skill": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "skill",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DAMAGE_CLIP",
        "selectedClip": "damage",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DEAD_CLIP_PLUS_WORLD_FADE",
        "selectedClip": "dead",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 157,
      "gridRow": 19,
      "gridColumn": 5,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "soldier_a",
    "package": "soldier_a",
    "identity": "soldier_a/soldier_a",
    "bones": 27,
    "vertices": 2838,
    "stride": 24,
    "materials": 4,
    "textures": 4,
    "clips": 6,
    "clipIds": [
      "attack",
      "damage",
      "dead",
      "run",
      "stand",
      "walk"
    ],
    "duplicateGroup": null,
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": null,
    "skeletonEvidence": "MOBS/RAW/soldier_a/soldier_a.model.json:boneNames unavailable",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "run",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "UNKNOWN",
        "category": "TECHNICAL_ONLY",
        "resolution": "TECHNICAL_CLIP_ONLY",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A same-named attack clip exists, but the generic event consumer has no selectable declared motion for this relation.",
        "strictPwebAllowed": false
      },
      "skill": {
        "status": "UNKNOWN",
        "category": "NO_CLIP",
        "resolution": "NO_ACTION_CLIP",
        "selectedClip": null,
        "technicalClipAvailable": false,
        "fallbackUsed": false,
        "evidenceBasis": "No skill action clip is reachable through the observed generic action lookup or attack fallback.",
        "strictPwebAllowed": false
      },
      "damage": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DAMAGE_CLIP",
        "selectedClip": "damage",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DEAD_CLIP_PLUS_WORLD_FADE",
        "selectedClip": "dead",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 158,
      "gridRow": 19,
      "gridColumn": 6,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "soldier_b",
    "package": "soldier_b",
    "identity": "soldier_b/soldier_b",
    "bones": 30,
    "vertices": 2973,
    "stride": 24,
    "materials": 3,
    "textures": 3,
    "clips": 6,
    "clipIds": [
      "attack",
      "damage",
      "dead",
      "run",
      "stand",
      "walk"
    ],
    "duplicateGroup": null,
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": null,
    "skeletonEvidence": "MOBS/RAW/soldier_b/soldier_b.model.json:boneNames unavailable",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "run",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "UNKNOWN",
        "category": "TECHNICAL_ONLY",
        "resolution": "TECHNICAL_CLIP_ONLY",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A same-named attack clip exists, but the generic event consumer has no selectable declared motion for this relation.",
        "strictPwebAllowed": false
      },
      "skill": {
        "status": "UNKNOWN",
        "category": "NO_CLIP",
        "resolution": "NO_ACTION_CLIP",
        "selectedClip": null,
        "technicalClipAvailable": false,
        "fallbackUsed": false,
        "evidenceBasis": "No skill action clip is reachable through the observed generic action lookup or attack fallback.",
        "strictPwebAllowed": false
      },
      "damage": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DAMAGE_CLIP",
        "selectedClip": "damage",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DEAD_CLIP_PLUS_WORLD_FADE",
        "selectedClip": "dead",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 159,
      "gridRow": 19,
      "gridColumn": 7,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "soldier_c",
    "package": "soldier_c",
    "identity": "soldier_c/soldier_c",
    "bones": 30,
    "vertices": 3921,
    "stride": 24,
    "materials": 5,
    "textures": 5,
    "clips": 6,
    "clipIds": [
      "attack",
      "damage",
      "dead",
      "run",
      "stand",
      "walk"
    ],
    "duplicateGroup": null,
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": null,
    "skeletonEvidence": "MOBS/RAW/soldier_c/soldier_c.model.json:boneNames unavailable",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "run",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "UNKNOWN",
        "category": "TECHNICAL_ONLY",
        "resolution": "TECHNICAL_CLIP_ONLY",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A same-named attack clip exists, but the generic event consumer has no selectable declared motion for this relation.",
        "strictPwebAllowed": false
      },
      "skill": {
        "status": "UNKNOWN",
        "category": "NO_CLIP",
        "resolution": "NO_ACTION_CLIP",
        "selectedClip": null,
        "technicalClipAvailable": false,
        "fallbackUsed": false,
        "evidenceBasis": "No skill action clip is reachable through the observed generic action lookup or attack fallback.",
        "strictPwebAllowed": false
      },
      "damage": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DAMAGE_CLIP",
        "selectedClip": "damage",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DEAD_CLIP_PLUS_WORLD_FADE",
        "selectedClip": "dead",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 160,
      "gridRow": 20,
      "gridColumn": 0,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "spider",
    "package": "spider",
    "identity": "spider/spider",
    "bones": 67,
    "vertices": 4974,
    "stride": 24,
    "materials": 4,
    "textures": 4,
    "clips": 7,
    "clipIds": [
      "attack",
      "attack2",
      "dead",
      "run",
      "skill",
      "stand",
      "walk"
    ],
    "duplicateGroup": null,
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip01",
    "skeletonEvidence": "MOBS/RAW/spider/spider.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "run",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kinds attack and resolves declared model.json.motions state=attack entries; package-specific direct visuals remain limited to fixed Duel evidence.",
        "strictPwebAllowed": true
      },
      "skill": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "skill",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "STAND_FALLBACK",
        "selectedClip": "stand",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DEAD_CLIP_PLUS_WORLD_FADE",
        "selectedClip": "dead",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 161,
      "gridRow": 20,
      "gridColumn": 1,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "sprin",
    "package": "sprin",
    "identity": "sprin/sprin",
    "bones": 49,
    "vertices": 6312,
    "stride": 24,
    "materials": 1,
    "textures": 1,
    "clips": 8,
    "clipIds": [
      "attack",
      "attack2",
      "damage",
      "dead",
      "run",
      "skill",
      "stand",
      "walk"
    ],
    "duplicateGroup": null,
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip01",
    "skeletonEvidence": "MOBS/RAW/sprin/sprin.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "run",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kinds attack and resolves declared model.json.motions state=attack entries; package-specific direct visuals remain limited to fixed Duel evidence.",
        "strictPwebAllowed": true
      },
      "skill": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "skill",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DAMAGE_CLIP",
        "selectedClip": "damage",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DEAD_CLIP_PLUS_WORLD_FADE",
        "selectedClip": "dead",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 162,
      "gridRow": 20,
      "gridColumn": 2,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "ssnail",
    "package": "ssnail",
    "identity": "ssnail/ssnail",
    "bones": 78,
    "vertices": 2580,
    "stride": 24,
    "materials": 2,
    "textures": 1,
    "clips": 6,
    "clipIds": [
      "attack",
      "damage",
      "dead",
      "skill",
      "stand",
      "walk"
    ],
    "duplicateGroup": null,
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip01 box02",
    "skeletonEvidence": "MOBS/RAW/ssnail/ssnail.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "WALK_FALLBACK",
        "selectedClip": "walk",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kinds attack and resolves declared model.json.motions state=attack entries; package-specific direct visuals remain limited to fixed Duel evidence.",
        "strictPwebAllowed": true
      },
      "skill": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "skill",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DAMAGE_CLIP",
        "selectedClip": "damage",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DEAD_CLIP_PLUS_WORLD_FADE",
        "selectedClip": "dead",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 163,
      "gridRow": 20,
      "gridColumn": 3,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "stingray",
    "package": "stingray",
    "identity": "stingray/stingray",
    "bones": 56,
    "vertices": 1668,
    "stride": 24,
    "materials": 1,
    "textures": 1,
    "clips": 6,
    "clipIds": [
      "attack",
      "dead",
      "run",
      "skill",
      "stand",
      "walk"
    ],
    "duplicateGroup": null,
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip01",
    "skeletonEvidence": "MOBS/RAW/stingray/stingray.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "run",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kinds attack and resolves declared model.json.motions state=attack entries; package-specific direct visuals remain limited to fixed Duel evidence.",
        "strictPwebAllowed": true
      },
      "skill": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "skill",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "STAND_FALLBACK",
        "selectedClip": "stand",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DEAD_CLIP_PLUS_WORLD_FADE",
        "selectedClip": "dead",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 164,
      "gridRow": 20,
      "gridColumn": 4,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "strider",
    "package": "strider",
    "identity": "strider/strider",
    "bones": 53,
    "vertices": 3606,
    "stride": 24,
    "materials": 4,
    "textures": 4,
    "clips": 6,
    "clipIds": [
      "attack",
      "attack2",
      "dead",
      "stand",
      "stand2",
      "walk"
    ],
    "duplicateGroup": null,
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip01",
    "skeletonEvidence": "MOBS/RAW/strider/strider.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "WALK_FALLBACK",
        "selectedClip": "walk",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kinds attack and resolves declared model.json.motions state=attack entries; package-specific direct visuals remain limited to fixed Duel evidence.",
        "strictPwebAllowed": true
      },
      "skill": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "STAND_FALLBACK",
        "selectedClip": "stand",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DEAD_CLIP_PLUS_WORLD_FADE",
        "selectedClip": "dead",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 165,
      "gridRow": 20,
      "gridColumn": 5,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "t_crystal_b",
    "package": "t_crystal_b",
    "identity": "t_crystal_b/t_crystal_b",
    "bones": 1,
    "vertices": 276,
    "stride": 24,
    "materials": 1,
    "textures": 1,
    "clips": 3,
    "clipIds": [
      "attack",
      "damage",
      "stand"
    ],
    "duplicateGroup": "6",
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": null,
    "skeletonEvidence": "MOBS/RAW/t_crystal_b/t_crystal_b.model.json:boneNames unavailable",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "STAND_FALLBACK",
        "selectedClip": "stand",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "UNKNOWN",
        "category": "UNKNOWN",
        "resolution": "NO_DECLARED_RUN_OR_WALK",
        "selectedClip": null,
        "technicalClipAvailable": false,
        "fallbackUsed": false,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "UNKNOWN",
        "category": "TECHNICAL_ONLY",
        "resolution": "TECHNICAL_CLIP_ONLY",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A same-named attack clip exists, but the generic event consumer has no selectable declared motion for this relation.",
        "strictPwebAllowed": false
      },
      "skill": {
        "status": "UNKNOWN",
        "category": "NO_CLIP",
        "resolution": "NO_ACTION_CLIP",
        "selectedClip": null,
        "technicalClipAvailable": false,
        "fallbackUsed": false,
        "evidenceBasis": "No skill action clip is reachable through the observed generic action lookup or attack fallback.",
        "strictPwebAllowed": false
      },
      "damage": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DAMAGE_CLIP",
        "selectedClip": "damage",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "STAND_CLIP_PLUS_WORLD_FALL",
        "selectedClip": "stand",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 166,
      "gridRow": 20,
      "gridColumn": 6,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "t_crystal_g",
    "package": "t_crystal_g",
    "identity": "t_crystal_g/t_crystal_g",
    "bones": 1,
    "vertices": 276,
    "stride": 24,
    "materials": 1,
    "textures": 1,
    "clips": 3,
    "clipIds": [
      "attack",
      "damage",
      "stand"
    ],
    "duplicateGroup": null,
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": null,
    "skeletonEvidence": "MOBS/RAW/t_crystal_g/t_crystal_g.model.json:boneNames unavailable",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "STAND_FALLBACK",
        "selectedClip": "stand",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "UNKNOWN",
        "category": "UNKNOWN",
        "resolution": "NO_DECLARED_RUN_OR_WALK",
        "selectedClip": null,
        "technicalClipAvailable": false,
        "fallbackUsed": false,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "UNKNOWN",
        "category": "TECHNICAL_ONLY",
        "resolution": "TECHNICAL_CLIP_ONLY",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A same-named attack clip exists, but the generic event consumer has no selectable declared motion for this relation.",
        "strictPwebAllowed": false
      },
      "skill": {
        "status": "UNKNOWN",
        "category": "NO_CLIP",
        "resolution": "NO_ACTION_CLIP",
        "selectedClip": null,
        "technicalClipAvailable": false,
        "fallbackUsed": false,
        "evidenceBasis": "No skill action clip is reachable through the observed generic action lookup or attack fallback.",
        "strictPwebAllowed": false
      },
      "damage": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DAMAGE_CLIP",
        "selectedClip": "damage",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "STAND_CLIP_PLUS_WORLD_FALL",
        "selectedClip": "stand",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 167,
      "gridRow": 20,
      "gridColumn": 7,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "t_crystal_n",
    "package": "t_crystal_n",
    "identity": "t_crystal_n/t_crystal_n",
    "bones": 1,
    "vertices": 276,
    "stride": 24,
    "materials": 1,
    "textures": 1,
    "clips": 3,
    "clipIds": [
      "attack",
      "damage",
      "stand"
    ],
    "duplicateGroup": "6",
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": null,
    "skeletonEvidence": "MOBS/RAW/t_crystal_n/t_crystal_n.model.json:boneNames unavailable",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "STAND_FALLBACK",
        "selectedClip": "stand",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "UNKNOWN",
        "category": "UNKNOWN",
        "resolution": "NO_DECLARED_RUN_OR_WALK",
        "selectedClip": null,
        "technicalClipAvailable": false,
        "fallbackUsed": false,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "UNKNOWN",
        "category": "TECHNICAL_ONLY",
        "resolution": "TECHNICAL_CLIP_ONLY",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A same-named attack clip exists, but the generic event consumer has no selectable declared motion for this relation.",
        "strictPwebAllowed": false
      },
      "skill": {
        "status": "UNKNOWN",
        "category": "NO_CLIP",
        "resolution": "NO_ACTION_CLIP",
        "selectedClip": null,
        "technicalClipAvailable": false,
        "fallbackUsed": false,
        "evidenceBasis": "No skill action clip is reachable through the observed generic action lookup or attack fallback.",
        "strictPwebAllowed": false
      },
      "damage": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DAMAGE_CLIP",
        "selectedClip": "damage",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "STAND_CLIP_PLUS_WORLD_FALL",
        "selectedClip": "stand",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 168,
      "gridRow": 21,
      "gridColumn": 0,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "t_crystal_r",
    "package": "t_crystal_r",
    "identity": "t_crystal_r/t_crystal_r",
    "bones": 1,
    "vertices": 276,
    "stride": 24,
    "materials": 1,
    "textures": 1,
    "clips": 3,
    "clipIds": [
      "attack",
      "damage",
      "stand"
    ],
    "duplicateGroup": "6",
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": null,
    "skeletonEvidence": "MOBS/RAW/t_crystal_r/t_crystal_r.model.json:boneNames unavailable",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "STAND_FALLBACK",
        "selectedClip": "stand",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "UNKNOWN",
        "category": "UNKNOWN",
        "resolution": "NO_DECLARED_RUN_OR_WALK",
        "selectedClip": null,
        "technicalClipAvailable": false,
        "fallbackUsed": false,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "UNKNOWN",
        "category": "TECHNICAL_ONLY",
        "resolution": "TECHNICAL_CLIP_ONLY",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A same-named attack clip exists, but the generic event consumer has no selectable declared motion for this relation.",
        "strictPwebAllowed": false
      },
      "skill": {
        "status": "UNKNOWN",
        "category": "NO_CLIP",
        "resolution": "NO_ACTION_CLIP",
        "selectedClip": null,
        "technicalClipAvailable": false,
        "fallbackUsed": false,
        "evidenceBasis": "No skill action clip is reachable through the observed generic action lookup or attack fallback.",
        "strictPwebAllowed": false
      },
      "damage": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DAMAGE_CLIP",
        "selectedClip": "damage",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "STAND_CLIP_PLUS_WORLD_FALL",
        "selectedClip": "stand",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 169,
      "gridRow": 21,
      "gridColumn": 1,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "tarantulika",
    "package": "tarantulika",
    "identity": "tarantulika/tarantulika",
    "bones": 40,
    "vertices": 3558,
    "stride": 24,
    "materials": 1,
    "textures": 1,
    "clips": 7,
    "clipIds": [
      "attack",
      "damage",
      "dead",
      "run",
      "skill",
      "stand",
      "walk"
    ],
    "duplicateGroup": null,
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip01 bone01",
    "skeletonEvidence": "MOBS/RAW/tarantulika/tarantulika.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "run",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kinds attack and resolves declared model.json.motions state=attack entries; package-specific direct visuals remain limited to fixed Duel evidence.",
        "strictPwebAllowed": true
      },
      "skill": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "skill",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DAMAGE_CLIP",
        "selectedClip": "damage",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DEAD_CLIP_PLUS_WORLD_FADE",
        "selectedClip": "dead",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 170,
      "gridRow": 21,
      "gridColumn": 2,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "telite",
    "package": "telite",
    "identity": "telite/telite",
    "bones": 39,
    "vertices": 7959,
    "stride": 24,
    "materials": 2,
    "textures": 2,
    "clips": 7,
    "clipIds": [
      "attack",
      "damage",
      "dead",
      "run",
      "skill",
      "stand",
      "walk"
    ],
    "duplicateGroup": null,
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip01",
    "skeletonEvidence": "MOBS/RAW/telite/telite.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "run",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kinds attack and resolves declared model.json.motions state=attack entries; package-specific direct visuals remain limited to fixed Duel evidence.",
        "strictPwebAllowed": true
      },
      "skill": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "skill",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DAMAGE_CLIP",
        "selectedClip": "damage",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DEAD_CLIP_PLUS_WORLD_FADE",
        "selectedClip": "dead",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 171,
      "gridRow": 21,
      "gridColumn": 3,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "towergolem",
    "package": "towergolem",
    "identity": "towergolem/towergolem",
    "bones": 17,
    "vertices": 2448,
    "stride": 24,
    "materials": 2,
    "textures": 2,
    "clips": 5,
    "clipIds": [
      "attack",
      "damage",
      "skill",
      "stand",
      "walk"
    ],
    "duplicateGroup": null,
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip-01",
    "skeletonEvidence": "MOBS/RAW/towergolem/towergolem.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "WALK_FALLBACK",
        "selectedClip": "walk",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kinds attack and resolves declared model.json.motions state=attack entries; package-specific direct visuals remain limited to fixed Duel evidence.",
        "strictPwebAllowed": true
      },
      "skill": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "skill",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DAMAGE_CLIP",
        "selectedClip": "damage",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "STAND_CLIP_PLUS_WORLD_FALL",
        "selectedClip": "stand",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 172,
      "gridRow": 21,
      "gridColumn": 4,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "tulla",
    "package": "tulla",
    "identity": "tulla/tulla",
    "bones": 63,
    "vertices": 11679,
    "stride": 24,
    "materials": 3,
    "textures": 3,
    "clips": 8,
    "clipIds": [
      "attack",
      "damage",
      "dead",
      "run",
      "skill",
      "skill2",
      "stand",
      "walk"
    ],
    "duplicateGroup": null,
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip01",
    "skeletonEvidence": "MOBS/RAW/tulla/tulla.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "run",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kinds attack and resolves declared model.json.motions state=attack entries; package-specific direct visuals remain limited to fixed Duel evidence.",
        "strictPwebAllowed": true
      },
      "skill": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "skill",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DAMAGE_CLIP",
        "selectedClip": "damage",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DEAD_CLIP_PLUS_WORLD_FADE",
        "selectedClip": "dead",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 173,
      "gridRow": 21,
      "gridColumn": 5,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "turtlecannon",
    "package": "turtlecannon",
    "identity": "turtlecannon/turtlecannon",
    "bones": 33,
    "vertices": 2724,
    "stride": 24,
    "materials": 2,
    "textures": 2,
    "clips": 7,
    "clipIds": [
      "attack",
      "damage",
      "dead",
      "run",
      "skill",
      "stand",
      "walk"
    ],
    "duplicateGroup": "7",
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip01",
    "skeletonEvidence": "MOBS/RAW/turtlecannon/turtlecannon.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "run",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kinds attack and resolves declared model.json.motions state=attack entries; package-specific direct visuals remain limited to fixed Duel evidence.",
        "strictPwebAllowed": true
      },
      "skill": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "skill",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DAMAGE_CLIP",
        "selectedClip": "damage",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DEAD_CLIP_PLUS_WORLD_FADE",
        "selectedClip": "dead",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 174,
      "gridRow": 21,
      "gridColumn": 6,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "turtlecannon",
    "package": "turtledragon",
    "identity": "turtlecannon/turtledragon",
    "bones": 33,
    "vertices": 2724,
    "stride": 24,
    "materials": 2,
    "textures": 2,
    "clips": 7,
    "clipIds": [
      "attack",
      "damage",
      "dead",
      "run",
      "skill",
      "stand",
      "walk"
    ],
    "duplicateGroup": "7",
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip01",
    "skeletonEvidence": "MOBS/RAW/turtledragon/turtledragon.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "run",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kinds attack and resolves declared model.json.motions state=attack entries; package-specific direct visuals remain limited to fixed Duel evidence.",
        "strictPwebAllowed": true
      },
      "skill": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "skill",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DAMAGE_CLIP",
        "selectedClip": "damage",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DEAD_CLIP_PLUS_WORLD_FADE",
        "selectedClip": "dead",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 175,
      "gridRow": 21,
      "gridColumn": 7,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "undeadmanager",
    "package": "undeadmanager",
    "identity": "undeadmanager/undeadmanager",
    "bones": 32,
    "vertices": 2910,
    "stride": 24,
    "materials": 1,
    "textures": 1,
    "clips": 7,
    "clipIds": [
      "attack",
      "damage",
      "dead",
      "run",
      "skill",
      "stand",
      "walk"
    ],
    "duplicateGroup": null,
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip01",
    "skeletonEvidence": "MOBS/RAW/undeadmanager/undeadmanager.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "run",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kinds attack and resolves declared model.json.motions state=attack entries; package-specific direct visuals remain limited to fixed Duel evidence.",
        "strictPwebAllowed": true
      },
      "skill": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "skill",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DAMAGE_CLIP",
        "selectedClip": "damage",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DEAD_CLIP_PLUS_WORLD_FADE",
        "selectedClip": "dead",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 176,
      "gridRow": 22,
      "gridColumn": 0,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "undeadmaple",
    "package": "undeadmaple",
    "identity": "undeadmaple/undeadmaple",
    "bones": 37,
    "vertices": 9024,
    "stride": 24,
    "materials": 1,
    "textures": 1,
    "clips": 8,
    "clipIds": [
      "attack",
      "attack2",
      "damage",
      "dead",
      "run",
      "skill",
      "stand",
      "walk"
    ],
    "duplicateGroup": null,
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip01",
    "skeletonEvidence": "MOBS/RAW/undeadmaple/undeadmaple.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "run",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kinds attack and resolves declared model.json.motions state=attack entries; package-specific direct visuals remain limited to fixed Duel evidence.",
        "strictPwebAllowed": true
      },
      "skill": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "skill",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DAMAGE_CLIP",
        "selectedClip": "damage",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DEAD_CLIP_PLUS_WORLD_FADE",
        "selectedClip": "dead",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 177,
      "gridRow": 22,
      "gridColumn": 1,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "undeadminer",
    "package": "undeadminer",
    "identity": "undeadminer/undeadminer",
    "bones": 32,
    "vertices": 3024,
    "stride": 24,
    "materials": 2,
    "textures": 1,
    "clips": 7,
    "clipIds": [
      "attack",
      "damage",
      "dead",
      "run",
      "skill",
      "stand",
      "walk"
    ],
    "duplicateGroup": null,
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip01",
    "skeletonEvidence": "MOBS/RAW/undeadminer/undeadminer.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "run",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kinds attack and resolves declared model.json.motions state=attack entries; package-specific direct visuals remain limited to fixed Duel evidence.",
        "strictPwebAllowed": true
      },
      "skill": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "skill",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DAMAGE_CLIP",
        "selectedClip": "damage",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DEAD_CLIP_PLUS_WORLD_FADE",
        "selectedClip": "dead",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 178,
      "gridRow": 22,
      "gridColumn": 2,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "v_bee",
    "package": "v_bee",
    "identity": "v_bee/v_bee",
    "bones": 42,
    "vertices": 1554,
    "stride": 24,
    "materials": 3,
    "textures": 2,
    "clips": 8,
    "clipIds": [
      "attack",
      "attack2",
      "damage",
      "dead",
      "run",
      "stand",
      "stand2",
      "walk"
    ],
    "duplicateGroup": null,
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip01",
    "skeletonEvidence": "MOBS/RAW/v_bee/v_bee.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "run",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kinds attack and resolves declared model.json.motions state=attack entries; package-specific direct visuals remain limited to fixed Duel evidence.",
        "strictPwebAllowed": true
      },
      "skill": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DAMAGE_CLIP",
        "selectedClip": "damage",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DEAD_CLIP_PLUS_WORLD_FADE",
        "selectedClip": "dead",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 179,
      "gridRow": 22,
      "gridColumn": 3,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "vampiricbat",
    "package": "vampiricbat",
    "identity": "vampiricbat/vampiricbat",
    "bones": 45,
    "vertices": 1794,
    "stride": 24,
    "materials": 2,
    "textures": 2,
    "clips": 5,
    "clipIds": [
      "attack",
      "damage",
      "dead",
      "stand",
      "walk"
    ],
    "duplicateGroup": null,
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip01",
    "skeletonEvidence": "MOBS/RAW/vampiricbat/vampiricbat.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "WALK_FALLBACK",
        "selectedClip": "walk",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kinds attack and resolves declared model.json.motions state=attack entries; package-specific direct visuals remain limited to fixed Duel evidence.",
        "strictPwebAllowed": true
      },
      "skill": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DAMAGE_CLIP",
        "selectedClip": "damage",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DEAD_CLIP_PLUS_WORLD_FADE",
        "selectedClip": "dead",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 180,
      "gridRow": 22,
      "gridColumn": 4,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "vampiric",
    "package": "vemp",
    "identity": "vampiric/vemp",
    "bones": 32,
    "vertices": 2103,
    "stride": 24,
    "materials": 3,
    "textures": 3,
    "clips": 5,
    "clipIds": [
      "attack",
      "damage",
      "dead",
      "stand",
      "walk"
    ],
    "duplicateGroup": null,
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip01",
    "skeletonEvidence": "MOBS/RAW/vemp/vemp.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "WALK_FALLBACK",
        "selectedClip": "walk",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kinds attack and resolves declared model.json.motions state=attack entries; package-specific direct visuals remain limited to fixed Duel evidence.",
        "strictPwebAllowed": true
      },
      "skill": {
        "status": "FALLBACK",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": false,
        "fallbackUsed": true,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DAMAGE_CLIP",
        "selectedClip": "damage",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DEAD_CLIP_PLUS_WORLD_FADE",
        "selectedClip": "dead",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 181,
      "gridRow": 22,
      "gridColumn": 5,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "wolverin",
    "package": "wolverin_a",
    "identity": "wolverin/wolverin_a",
    "bones": 29,
    "vertices": 3102,
    "stride": 24,
    "materials": 1,
    "textures": 1,
    "clips": 8,
    "clipIds": [
      "attack",
      "damage",
      "dead",
      "run",
      "stand",
      "stand2",
      "stand3",
      "walk"
    ],
    "duplicateGroup": null,
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": null,
    "skeletonEvidence": "MOBS/RAW/wolverin_a/wolverin_a.model.json:boneNames unavailable",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "run",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "UNKNOWN",
        "category": "TECHNICAL_ONLY",
        "resolution": "TECHNICAL_CLIP_ONLY",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A same-named attack clip exists, but the generic event consumer has no selectable declared motion for this relation.",
        "strictPwebAllowed": false
      },
      "skill": {
        "status": "UNKNOWN",
        "category": "NO_CLIP",
        "resolution": "NO_ACTION_CLIP",
        "selectedClip": null,
        "technicalClipAvailable": false,
        "fallbackUsed": false,
        "evidenceBasis": "No skill action clip is reachable through the observed generic action lookup or attack fallback.",
        "strictPwebAllowed": false
      },
      "damage": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DAMAGE_CLIP",
        "selectedClip": "damage",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DEAD_CLIP_PLUS_WORLD_FADE",
        "selectedClip": "dead",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 182,
      "gridRow": 22,
      "gridColumn": 6,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  },
  {
    "slug": "xetan",
    "package": "xetan",
    "identity": "xetan/xetan",
    "bones": 58,
    "vertices": 11154,
    "stride": 24,
    "materials": 2,
    "textures": 2,
    "clips": 7,
    "clipIds": [
      "attack",
      "damage",
      "dead",
      "run",
      "skill",
      "stand",
      "walk"
    ],
    "duplicateGroup": null,
    "runtimeStatus": "RUNTIME_PASS",
    "skeletonRoot": "bip01_baked",
    "skeletonEvidence": "MOBS/RAW/xetan/xetan.model.json:boneNames[0]",
    "motions": {
      "stand": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "stand",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world Monster renderer calls playMotion with the world motion and selects the exact declared clip; stand is also its default fallback. Package-specific fixed Duel evidence remains DIRECT_PACKAGE.",
        "strictPwebAllowed": false
      },
      "walk": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "walk",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The world renderer passes the world motion to playMotion. It selects the matching declared clip; a non-run state with no matching clip resolves to stand.",
        "strictPwebAllowed": false
      },
      "run": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_CLIP",
        "selectedClip": "run",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "The public world renderer resolves motion=run to run when declared, otherwise it requests walk. The 11 relations with neither declared clip remain unknown at the package playback boundary.",
        "strictPwebAllowed": false
      },
      "attack": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "attack",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kinds attack and resolves declared model.json.motions state=attack entries; package-specific direct visuals remain limited to fixed Duel evidence.",
        "strictPwebAllowed": true
      },
      "skill": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "MOTIONS_CONSUMER",
        "selectedClip": "skill",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "PWeb MonsterEffect.start consumes event kind skill, then retries state=attack when no skill motion resolves. This fallback does not prove skill semantics for the selected attack clip.",
        "strictPwebAllowed": true
      },
      "damage": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DAMAGE_CLIP",
        "selectedClip": "damage",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "A new mseq with positive HP triggers the world damage motion. playMotion selects damage when declared and otherwise resolves to stand; current HP and amount remain event-supplied.",
        "strictPwebAllowed": false
      },
      "dead": {
        "status": "GENERIC",
        "category": "GENERIC_CONTRACT",
        "resolution": "DECLARED_DEAD_CLIP_PLUS_WORLD_FADE",
        "selectedClip": "dead",
        "technicalClipAvailable": true,
        "fallbackUsed": false,
        "evidenceBasis": "motion=dead makes the entity non-live. The world renderer plays a declared dead clip when present; otherwise it requests stand and applies the observed fall transform. Removal retains the corpse for 2.4s with optional dissolve.",
        "strictPwebAllowed": false
      }
    },
    "thumbnail": {
      "status": "GENERATED_UNREVIEWED",
      "file": "MOBS/REPORTS/PWEB_MONSTER_CONTACT_SHEET_V1.png",
      "tileIndex": 183,
      "gridRow": 22,
      "gridColumn": 7,
      "humanVote": "PENDING"
    },
    "humanVote": "PENDING"
  }
] as const;
export const PWEB_MONSTER_PRESENTATION_GOLDEN_SET = [
  {
    "id": "direct-semantics",
    "slug": "bguardian",
    "package": "bguardian",
    "coverage": "DIRECT semantics",
    "states": [
      "attack",
      "skill",
      "damage"
    ],
    "evidence": "PWEB Monster Duel fixed-package evidence selects the declared attack, skill, and damage clips for this exact relation.",
    "relation": "bguardian/bguardian",
    "humanVote": "PENDING"
  },
  {
    "id": "generic-semantics-and-fallback",
    "slug": "goblinchief",
    "package": "goblinchief",
    "coverage": "GENERIC semantics",
    "states": [
      "attack",
      "skill",
      "damage"
    ],
    "evidence": "Generic Monster action consumer evidence; its skill relation is resolved through the declared attack motion fallback, recorded as FALLBACK.",
    "relation": "goblinchief/goblinchief",
    "humanVote": "PENDING"
  },
  {
    "id": "missing-run",
    "slug": "bal_crystal",
    "package": "bal_crystal",
    "coverage": "UNKNOWN run",
    "states": [
      "run"
    ],
    "evidence": "Semantic coverage records NO_DECLARED_RUN_OR_WALK. The human review must record the visible fallback/absence without promoting a run mapping.",
    "relation": "bal_crystal/bal_crystal",
    "humanVote": "PENDING"
  },
  {
    "id": "missing-attack",
    "slug": "monnazz",
    "package": "monnazz",
    "coverage": "UNKNOWN attack",
    "states": [
      "attack"
    ],
    "evidence": "Action coverage records NO_ACTION_CLIP for this slug/package relation.",
    "relation": "monnazz/monnazz",
    "humanVote": "PENDING"
  },
  {
    "id": "missing-skill",
    "slug": "bal_crystal",
    "package": "bal_crystal",
    "coverage": "UNKNOWN skill",
    "states": [
      "skill"
    ],
    "evidence": "Action coverage records NO_ACTION_CLIP for this relation.",
    "relation": "bal_crystal/bal_crystal",
    "humanVote": "PENDING"
  },
  {
    "id": "generic-damage",
    "slug": "iceserpent",
    "package": "iceserpent",
    "coverage": "GENERIC damage",
    "states": [
      "damage"
    ],
    "evidence": "Semantic coverage records a generic compatible declared damage clip for this existing V0.1 visual golden.",
    "relation": "iceserpent/iceserpent",
    "humanVote": "PENDING"
  },
  {
    "id": "death-clip",
    "slug": "death_knight",
    "package": "death_knight",
    "coverage": "GENERIC declared dead clip",
    "states": [
      "dead"
    ],
    "evidence": "Semantic coverage records DECLARED_DEAD_CLIP_PLUS_WORLD_FADE; this is an evidence-backed package sample, not a newly inferred dead semantic.",
    "relation": "death_knight/death_knight",
    "humanVote": "PENDING"
  },
  {
    "id": "death-fallback",
    "slug": "bal_crystal",
    "package": "bal_crystal",
    "coverage": "FALLBACK dead",
    "states": [
      "dead"
    ],
    "evidence": "Semantic coverage records STAND_CLIP_PLUS_WORLD_FALL when dead is not declared.",
    "relation": "bal_crystal/bal_crystal",
    "humanVote": "PENDING"
  }
] as const;
export const PWEB_MONSTER_DAMAGE_REVIEW_CASES = [
  {
    "id": "damage-single",
    "label": "Single damage",
    "steps": [
      "Stand on one target.",
      "Apply one positive damage event with a new mseq.",
      "Inspect label projection, clipping, depth visibility, color, and expiry (~1.1 s)."
    ],
    "humanVote": "PENDING"
  },
  {
    "id": "damage-rapid",
    "label": "Rapid damage",
    "steps": [
      "Apply repeated damage events with increasing mseq.",
      "Inspect overlap/order and verify each label expires without leaving DOM state."
    ],
    "humanVote": "PENDING"
  },
  {
    "id": "damage-two-targets",
    "label": "Two Monsters",
    "steps": [
      "Spawn a second instance of the same package.",
      "Apply one event to each runtime ID and verify labels remain attached to their own target."
    ],
    "humanVote": "PENDING"
  },
  {
    "id": "damage-moving-camera",
    "label": "Moving camera",
    "steps": [
      "Apply damage, then orbit/zoom before expiry.",
      "Inspect whether projection/depth behavior tracks the moving camera."
    ],
    "humanVote": "PENDING"
  },
  {
    "id": "damage-resize",
    "label": "Resize",
    "steps": [
      "Apply damage, resize the review viewport before expiry.",
      "Inspect projection after resize and confirm expired labels are removed."
    ],
    "humanVote": "PENDING"
  },
  {
    "id": "damage-death",
    "label": "Death during label",
    "steps": [
      "Apply damage and immediately begin death presentation.",
      "Inspect existing label lifetime and target/death state; do not infer extra death FX."
    ],
    "humanVote": "PENDING"
  },
  {
    "id": "damage-stage-cleanup",
    "label": "Stage change cleanup",
    "steps": [
      "Apply damage, then use Stage clear / dispose.",
      "Confirm the review view is empty and no label remains after scene cleanup."
    ],
    "humanVote": "PENDING"
  }
] as const;
export const PWEB_MONSTER_TARGET_REVIEW_CASES = [
  {
    "id": "target-hover",
    "label": "Hover",
    "behavior": "Move the pointer onto/off the model; inspect the observed hover tint and restoration.",
    "mobileRing": "only-if-applicable; no desktop marker",
    "humanVote": "PENDING"
  },
  {
    "id": "target-selection",
    "label": "Selection",
    "behavior": "Toggle selected identity and confirm the root/runtime ID association; do not expect a desktop ring.",
    "mobileRing": "only-if-applicable; no desktop marker",
    "humanVote": "PENDING"
  },
  {
    "id": "target-remove",
    "label": "Remove",
    "behavior": "Remove the instance and confirm it is no longer targetable.",
    "mobileRing": "only-if-applicable; no desktop marker",
    "humanVote": "PENDING"
  },
  {
    "id": "target-death",
    "label": "Death",
    "behavior": "Begin death and inspect deselection/target removal during retention.",
    "mobileRing": "only-if-applicable; no desktop marker",
    "humanVote": "PENDING"
  },
  {
    "id": "target-stage-clear",
    "label": "Stage clear",
    "behavior": "Clear/dispose the review scene and confirm stale target identity is gone.",
    "mobileRing": "only-if-applicable; no desktop marker",
    "humanVote": "PENDING"
  }
] as const;
export const PWEB_MONSTER_VISUAL_MODE_REVIEW_CASES = [
  {
    "id": "mode-strict",
    "label": "Strict",
    "mode": "pweb-strict",
    "preset": null,
    "evidence": "Global renderer baseline; no Monster-specific saturation/tint.",
    "humanVote": "PENDING"
  },
  {
    "id": "mode-neutral",
    "label": "Enhanced Neutral",
    "mode": "enhanced",
    "preset": "NEUTRAL",
    "evidence": "Shared Stage compositor, neutral profile; no Monster-specific saturation/tint.",
    "humanVote": "PENDING"
  },
  {
    "id": "mode-vivid",
    "label": "Vivid",
    "mode": "enhanced",
    "preset": "VIVID",
    "evidence": "Shared Stage compositor profile; inspect accidental Monster-only tint/hover/death changes.",
    "humanVote": "PENDING"
  },
  {
    "id": "mode-crisp",
    "label": "Crisp",
    "mode": "enhanced",
    "preset": "CRISP",
    "evidence": "Shared Stage compositor profile; inspect accidental Monster-only tint/hover/death changes.",
    "humanVote": "PENDING"
  }
] as const;
