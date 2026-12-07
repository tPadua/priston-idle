/** Generated from PWEB Monster GPU V4. Run tools/asset-research/build-monster-gameplay-certification-summary.mjs. */
export const PWEB_MONSTER_GAMEPLAY_CERTIFICATION = {
  "schema": "PWEB_MONSTER_GAMEPLAY_CERTIFICATION_SUMMARY_V1",
  "sourceRunId": "e625a93d-2504-42f2-8e57-e6f6448bfed1",
  "gpu": {
    "pass": 227,
    "total": 227,
    "fail": 0
  },
  "semantic": {
    "known": 1221,
    "unknown": 368,
    "technicalFail": 0,
    "cases": 1589
  },
  "golden": [
    "kingbat/kingbat",
    "moneye/eye",
    "ruca/ruca",
    "t_crystal_b/t_crystal_b",
    "t_crystal_g/t_crystal_g",
    "t_crystal_n/t_crystal_n",
    "t_crystal_r/t_crystal_r"
  ],
  "hover": {
    "packagesPass": 227,
    "materials": 629
  },
  "damage": {
    "packagesPass": 227,
    "renderer": "DOM_HELPER_CONTRACT_ONLY"
  },
  "death": {
    "packagesPass": 227,
    "retentionSeconds": 2.4
  },
  "resources": {
    "disposedPackages": 227,
    "assetReferencesAfterCleanup": 0,
    "textureReferencesAfterCleanup": 0,
    "boneAllocationsAfterCleanup": 0
  }
} as const;
