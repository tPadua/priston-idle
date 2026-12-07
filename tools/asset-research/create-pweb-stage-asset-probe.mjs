import {copyFile, link, mkdir, readFile, readdir, stat, unlink, writeFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const sourceRoot = path.join(repoRoot, 'idle-web/.pweb-stage-assets');
const probeRoot = path.join(repoRoot, 'idle-web/.pweb-stage-assets-probe');
const manifest = JSON.parse(await readFile(path.join(repoRoot, 'idle-web/lib/pweb-stage/pweb-stage-asset-manifest.json'), 'utf8'));
const assets = Object.values(manifest.entries).filter(entry => entry.availability === 'LOCAL');
const expected = new Set(assets.map(asset => asset.physicalPath));
const staleFiles = [];
const walk = async directory => {
  try {
    for (const item of await readdir(directory, {withFileTypes: true})) {
      const absolute = path.join(directory, item.name);
      if (item.isDirectory()) await walk(absolute);
      else staleFiles.push(absolute);
    }
  } catch (error) { if (error?.code !== 'ENOENT') throw error; }
};
await walk(probeRoot);
for (const file of staleFiles) if (!expected.has(path.relative(probeRoot, file).split(path.sep).join('/'))) await unlink(file);
let hardlinks = 0, copies = 0, existingCount = 0;
for (const asset of assets) {
  const source = path.join(sourceRoot, ...asset.physicalPath.split('/'));
  const target = path.join(probeRoot, ...asset.physicalPath.split('/'));
  await mkdir(path.dirname(target), {recursive: true});
  try { await link(source, target); hardlinks++; }
  catch (error) {
    if (error?.code === 'EEXIST') {
      const existingFile = await stat(target);
      if (!existingFile.isFile() || existingFile.size !== asset.sizeBytes) throw new Error(`Probe asset mismatch at ${asset.physicalPath}`);
      existingCount++;
    } else if (['EPERM', 'EXDEV', 'ENOTSUP'].includes(error?.code)) { await copyFile(source, target); copies++; }
    else throw error;
  }
}
const report = {schema: 'PWEB_STAGE_ASSET_PROBE_ROOT_V1', probeRoot: path.relative(repoRoot, probeRoot), manifestEntries: assets.length, manifestBytes: (await stat(path.join(repoRoot, 'idle-web/lib/pweb-stage/pweb-stage-asset-manifest.json'))).size, logicalAssetBytes: assets.reduce((sum, asset) => sum + asset.sizeBytes, 0), hardlinksCreated: hardlinks, existingFilesReused: existingCount, copiedFallbacks: copies};
const reportPath = path.join(repoRoot, 'MAPS/REPORTS/PWEB_STAGE_ASSET_PROBE_ROOT_V1.json');
await writeFile(reportPath, `${JSON.stringify(report, null, 2)}\n`);
console.log(JSON.stringify({...report, report: path.relative(repoRoot, reportPath)}, null, 2));
