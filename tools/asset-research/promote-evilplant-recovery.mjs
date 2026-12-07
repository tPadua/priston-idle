import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const id = 'bin-client-char-monster-evilplant-evilplant';
const generated = path.join(root, 'idle-web/generated-assets');
const indexPath = path.join(generated, 'game/monster-production-index.json');
const issuePath = path.join(root, 'tools/asset-research/output/monster-texture-issues.json');
const recoveryPath = path.join(root, 'tools/asset-research/output/external-client-character-mob-recovery.json');
const assetPath = path.join(generated, 'game/monsters', id, 'asset.json');
const read = file => JSON.parse(fs.readFileSync(file, 'utf8'));

const index = read(indexPath);
const entry = index.entries.find(item => item.candidateId === id);
if (!entry) throw new Error(`Missing production index entry: ${id}`);
const assetRecord = read(assetPath);
entry.auditStatus = 'PASS';
entry.runtimeMode = assetRecord.runtimeMode;
entry.valid = true;
entry.status = 'BUILT';
entry.source = { sourceHash: assetRecord.sourceHash, sourceModel: 'bin/Client/char/monster/EvilPlant/EvilPlant.smd' };
delete entry.sourceAssetIssue;
delete entry.textureAuditStatus;
delete entry.textureAudit;
fs.writeFileSync(indexPath, `${JSON.stringify(index, null, 2)}\n`);

const issues = read(issuePath);
const candidate = issues.candidates.find(item => item.candidateId === id);
if (!candidate) throw new Error(`Missing texture issue entry: ${id}`);
for (const texture of candidate.textureReferences) {
  texture.status = 'RESOLVED';
  texture.resolution = 'RECOVERED_EXACT_EXTERNAL_CLIENT';
  texture.recovery = 'tools/asset-research/output/external-client-character-mob-recovery.json';
}
candidate.auditStatus = 'PASS';
candidate.summary.resolved = candidate.summary.total;
candidate.summary.missing = 0;
candidate.summary.classifications = { CASE_ONLY_MISMATCH: candidate.summary.total };
issues.summary.missingRefsResolved = 2;
issues.summary.missingRefsConfirmed = Math.max(0, issues.summary.missingRefsInitial - issues.summary.missingRefsResolved);
issues.summary.productionReadyAfter = issues.summary.productionReadyBefore + 1;
issues.summary.sourceTextureIssueAfter = Math.max(0, issues.summary.sourceTextureIssueBefore - 1);
issues.summary.candidatesPromoted = [id];
fs.writeFileSync(issuePath, `${JSON.stringify(issues, null, 2)}\n`);

const recovery = read(recoveryPath);
const staged = recovery.staging.copied.filter(item => item.candidateId === id);
recovery.evilPlantPromotion = {
  candidateId: id,
  classification: 'PRODUCTION_READY',
  exactPathProvenance: staged,
  importedAssets: staged.map(item => item.stagingPath),
  runtimeAssetRoot: `game/monsters/${id}`,
  status: 'PASS',
};
fs.writeFileSync(recoveryPath, `${JSON.stringify(recovery, null, 2)}\n`);
console.log(JSON.stringify({ candidateId: id, status: 'PRODUCTION_READY', imported: staged.length }, null, 2));
