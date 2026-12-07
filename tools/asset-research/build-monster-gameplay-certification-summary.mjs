import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const reportPath = path.join(projectRoot, 'MOBS/REPORTS/PWEB_MONSTER_GPU_CERTIFICATION_V4.json');
const outputPath = path.join(projectRoot, 'idle-web/lib/playable-v01/monster-gameplay-certification-summary.ts');
const report = JSON.parse(await fs.readFile(reportPath, 'utf8'));
if (report.schema !== 'PWEB_MONSTER_GPU_CERTIFICATION_V4' || report.runStatus !== 'COMPLETE') throw new Error('The current GPU V4 report is not complete');
const totals = report.totals;
const resource = report.resourceCleanup;
const summary = {
  schema:'PWEB_MONSTER_GAMEPLAY_CERTIFICATION_SUMMARY_V1',
  sourceRunId:report.runId,
  gpu:{pass:totals.gpuPass,total:totals.expectedRelations,fail:totals.gpuFail},
  semantic:{known:totals.semanticPass,unknown:totals.semanticUnknown,technicalFail:totals.semanticFail,cases:totals.semanticVisualCases},
  golden:report.rows.filter(row=>row.historical_visibility_case).map(row=>`${row.slug}/${row.package}`),
  hover:{packagesPass:totals.hoverPass,materials:report.rows.reduce((sum,row)=>sum+row.materials,0)},
  damage:{packagesPass:totals.damagePass,renderer:report.presentation.damage.playback},
  death:{packagesPass:totals.deathPass,retentionSeconds:2.4},
  resources:{
    disposedPackages:totals.disposed,
    assetReferencesAfterCleanup:resource.finalAfterDispose.assetLeases,
    textureReferencesAfterCleanup:resource.finalAfterDispose.textureLeases,
    boneAllocationsAfterCleanup:resource.finalAfterDispose.activeBoneAllocations,
  },
};
await fs.writeFile(outputPath, `/** Generated from PWEB Monster GPU V4. Run tools/asset-research/build-monster-gameplay-certification-summary.mjs. */\nexport const PWEB_MONSTER_GAMEPLAY_CERTIFICATION = ${JSON.stringify(summary,null,2)} as const;\n`,'utf8');
console.log(JSON.stringify({runId:report.runId,gpu:summary.gpu,semantic:summary.semantic,materials:summary.hover.materials,disposed:summary.resources.disposedPackages},null,2));
