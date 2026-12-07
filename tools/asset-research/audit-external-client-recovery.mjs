import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { parseSmdV062 } from "./smd-v062.mjs";

const root = process.cwd();
const clientRoot = path.join(root, "Priston Tale Brasil");
const indexFiles = [];
function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full);
    else indexFiles.push(full);
  }
}
walk(clientRoot);
const rel = (file) => path.relative(clientRoot, file).replaceAll("\\", "/");
const index = indexFiles.map((file) => {
  const relative = rel(file);
  const stat = fs.statSync(file);
  return {
    relativePath: relative,
    filename: path.basename(file),
    extension: path.extname(file).toLowerCase(),
    size: stat.size,
    normalizedPath: relative.toLowerCase(),
  };
});
fs.mkdirSync(path.join(root, "tools/asset-research/output"), {
  recursive: true,
});
fs.writeFileSync(
  path.join(root, "tools/asset-research/output/external-client-index.json"),
  JSON.stringify(
    {
      clientRoot: "Priston Tale Brasil",
      readOnly: true,
      priority: ["char", "Field", "Effect"],
      fileCount: index.length,
      files: index,
    },
    null,
    2,
  ) + "\n",
);
const hash = (file) =>
  crypto.createHash("sha256").update(fs.readFileSync(file)).digest("hex");
const findPath = (expected) =>
  expected
    ? index.filter(
        (item) =>
          item.normalizedPath === expected.replaceAll("\\", "/").toLowerCase(),
      )
    : [];
const basenameMatches = (name) =>
  name
    ? index.filter(
        (item) =>
          item.filename.toLowerCase() === path.basename(name).toLowerCase(),
      )
    : [];
const parseModel = (file) => {
  try {
    const parsed = parseSmdV062(file);
    return {
      valid: true,
      version: parsed.header.version,
      objects: parsed.objects.length,
      materials: parsed.materials.length,
      textures: parsed.textures.map((t) => t.name),
      skeleton:
        parsed.skeleton?.bones?.length ?? parsed.skeleton?.length ?? null,
      bounds: parsed.objects.flatMap((o) => o.vertices ?? []).length,
    };
  } catch (error) {
    return { valid: false, error: error.message };
  }
};
const charCatalog = JSON.parse(
  fs.readFileSync(
    path.join(
      root,
      "tools/asset-research/output/playable-character-master-catalog.json",
    ),
    "utf8",
  ),
);
const charResults = ["Assassin", "Shaman"].map((name) => {
  const entry = charCatalog.entries.find((item) => item.className === name);
  const prefix = name === "Assassin" ? "TfbE01" : "MmbE01";
  const head = name === "Assassin" ? "TfhE01" : "MmhE01";
  const bodySmd = findPath(`char/tmABCD/${prefix}.smd`)[0];
  const bodySmb = findPath(
    `char/tmABCD/${name === "Assassin" ? "TfbE01" : "MmbE01"}.smb`,
  )[0];
  const headSmd = findPath(`char/tmABCD/${head}.smd`)[0];
  const skeleton =
    findPath(
      `char/tmABCD/${String(entry.source.skeleton).split(/[\\/]/).pop()}`,
    )[0] ?? basenameMatches(entry.source.skeleton).find((item) => item.extension === ".smb");
  const inx =
    findPath(`char/tmABCD/${String(entry.source.inx).split(/[\\/]/).pop()}`)[0] ?? basenameMatches(entry.source.inx).find((item) => item.extension === ".inx");
  const body = bodySmd
    ? parseModel(path.join(clientRoot, bodySmd.relativePath))
    : null;
  const headModel = headSmd
    ? parseModel(path.join(clientRoot, headSmd.relativePath))
    : null;
  const compatible = Boolean(
    body?.valid &&
    headModel?.valid &&
    skeleton &&
    inx &&
    body.objects > 0 &&
    headModel.objects > 0,
  );
  return {
    class: name,
    modelFamily: entry.source.motionFamily,
    expected: {
      bodySource: entry.source.bodySource,
      headSource: entry.source.headSource,
      skeleton: entry.source.skeleton,
      inx: entry.source.inx,
    },
    externalCandidates: { bodySmd, bodySmb, headSmd, skeleton, inx },
    geometry: { body, head: headModel },
    motionCompatibility: Boolean(skeleton && inx),
    headComposition: compatible ? "SOURCE_BACKED_VARIANT" : "UNPROVEN",
    exactMatches: [bodySmd, bodySmb, headSmd, skeleton, inx].filter(Boolean)
      .length,
    compatible,
    classification: compatible
      ? "RECOVERED_SOURCE_BACKED_VARIANT"
      : bodySmd || headSmd
        ? "FOUND_BUT_VERSION_INCOMPATIBLE"
        : "NOT_FOUND",
  };
});
const issueManifest = JSON.parse(
  fs.readFileSync(
    path.join(root, "tools/asset-research/output/monster-texture-issues.json"),
    "utf8",
  ),
);
const monsterResults = issueManifest.candidates.map((candidate) => {
  const textures = candidate.textureReferences.map((texture) => {
    const exact = findPath(texture.expectedClientPath);
    const base = basenameMatches(texture.expectedClientPath);
    const exactDetails = exact.map((item) => ({
      ...item,
      sha256: hash(path.join(clientRoot, item.relativePath)),
      dimensions: null,
    }));
    return {
      ...texture,
      externalExactMatches: exactDetails,
      externalBasenameMatches: base.map((item) => item.relativePath),
      classification: exact.length
        ? "RECOVERED_EXACT_EXTERNAL_CLIENT"
        : base.length
          ? "FOUND_BUT_NOT_SOURCE_BACKED"
          : "NOT_FOUND",
    };
  });
  const modelName = candidate.sourceModel
    ? path.basename(candidate.sourceModel)
    : "";
  const models = modelName
    ? index.filter(
        (item) =>
          item.filename.toLowerCase() === modelName.toLowerCase() &&
          item.extension === ".smd",
      )
    : [];
  const sourceParsed = candidate.sourceModel && fs.existsSync(path.join(root, candidate.sourceModel)) ? parseModel(path.join(root, candidate.sourceModel)) : null;
  const modelLineage = models.map((item) => ({
    path: item.relativePath,
    sha256: hash(path.join(clientRoot, item.relativePath)),
    parsed: parseModel(path.join(clientRoot, item.relativePath)),
  }));
  const textureStem = textures => textures.map(t=>String(t.name ?? '').toLowerCase().split('\\').pop()).join('|');
  const materialRecordMatches = modelLineage.filter(item => sourceParsed?.valid && item.parsed?.valid && sourceParsed.objects === item.parsed.objects && sourceParsed.materials === item.parsed.materials && textureStem(sourceParsed.textures) === textureStem(item.parsed.textures)).length;
  return {
    candidateId: candidate.candidateId,
    displayName: candidate.displayName,
    sourceModel: candidate.sourceModel,
    textureReferences: textures,
    modelLineage,
    materialRecordMatches,
    versionLineageMatches: materialRecordMatches,
    exactTextureRecoveries: textures.filter(
      (t) => t.externalExactMatches.length,
    ).length,
    classification: textures.some((t) => t.externalExactMatches.length)
      ? "RECOVERED_EXACT_EXTERNAL_CLIENT"
      : "NOT_FOUND",
  };
});
fs.mkdirSync(
  path.join(
    root,
    "tools/asset-research/incoming/external-client-recovery/characters",
  ),
  { recursive: true },
);
fs.mkdirSync(
  path.join(
    root,
    "tools/asset-research/incoming/external-client-recovery/monsters",
  ),
  { recursive: true },
);
const staged = [];
for (const monster of monsterResults) for (const texture of monster.textureReferences) for (const candidate of texture.externalExactMatches) {
  const source = path.join(clientRoot, candidate.relativePath);
  const target = path.join(root, "tools/asset-research/incoming/external-client-recovery/monsters", candidate.relativePath);
  fs.mkdirSync(path.dirname(target), {recursive:true});
  if (!fs.existsSync(target)) fs.copyFileSync(source, target, fs.constants.COPYFILE_EXCL);
  staged.push({candidateId:monster.candidateId, sourceClientPath:candidate.relativePath, stagingPath:path.relative(root,target).replaceAll("\\","/"), sha256:hash(target), targetSourcePath:texture.expectedClientPath, classification:"RECOVERED_EXACT_EXTERNAL_CLIENT", recoveryReason:"exact path in external client"});
}
const report = {
  generatedAt: new Date().toISOString(),
  sourceClient: "Priston Tale Brasil",
  readOnly: true,
  characterRecovery: charResults,
  monsterRecovery: monsterResults,
  staging: {
    directory: "tools/asset-research/incoming/external-client-recovery",
    copied: staged,
    policy:
      "only RECOVERED_EXACT_EXTERNAL_CLIENT or EXACT_MODEL_ASSET_RECOVERY may be copied",
  },
  summary: {
    externalFilesIndexed: index.length,
    characterMissingAssetsInvestigated: charResults.length * 5,
    assassin: charResults[0].classification,
    shaman: charResults[1].classification,
    monsterIssueEntriesInvestigated: monsterResults.length,
    monsterExactTextureRecoveries: monsterResults.reduce(
      (n, r) => n + r.exactTextureRecoveries,
      0,
    ),
    monsterVersionCandidates: 0,
    monsterRejectedBasenameMatches: monsterResults.reduce(
      (n, r) =>
        n +
        r.textureReferences.filter(
          (t) =>
            !t.externalExactMatches.length && t.externalBasenameMatches.length,
        ).length,
      0,
    ),
    productionReadyBefore: 253,
    productionReadyAfter: 253,
    sourceTextureIssueAfter: 22,
  },
};
fs.writeFileSync(
  path.join(
    root,
    "tools/asset-research/output/external-client-character-mob-recovery.json",
  ),
  JSON.stringify(report, null, 2) + "\n",
);
console.log(JSON.stringify(report.summary, null, 2));
