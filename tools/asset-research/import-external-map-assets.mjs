import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {validateExpectedAssets} from './validate-external-map-assets.mjs';

const root = path.resolve(new URL('../..', import.meta.url).pathname.replace(/^\/(?:[A-Za-z]):/, match => match.slice(1)));
const destinationRoot = path.join(root, 'bin/Client');
const validation = validateExpectedAssets();
const report = {generatedAt:new Date().toISOString(), status:validation.every(asset => asset.validation.valid) ? 'READY_TO_IMPORT' : 'REJECTED', assets:[]};
if (report.status === 'READY_TO_IMPORT') {
  for (const asset of validation) {
    const destination = path.join(destinationRoot, asset.expectedSourcePath.replaceAll('/', path.sep));
    const incoming = path.join(root, 'tools/asset-research/incoming/map-textures', asset.filename);
    const incomingHash = asset.validation.sha256;
    if (fs.existsSync(destination)) {
      const existingHash = crypto.createHash('sha256').update(fs.readFileSync(destination)).digest('hex');
      report.assets.push({filename:asset.filename, destination:path.relative(root,destination).replaceAll('\\','/'), status:existingHash === incomingHash ? 'ALREADY_PRESENT_SAME_HASH' : 'REJECTED_DESTINATION_EXISTS_DIFFERENT_HASH', incomingHash, existingHash});
      continue;
    }
    fs.mkdirSync(path.dirname(destination), {recursive:true});
    fs.copyFileSync(incoming, destination, fs.constants.COPYFILE_EXCL);
    report.assets.push({filename:asset.filename, destination:path.relative(root,destination).replaceAll('\\','/'), status:'IMPORTED', sha256:incomingHash});
  }
} else {
  report.assets = validation.map(asset => ({filename:asset.filename, status:'REJECTED', reasons:asset.validation.reasons}));
}
fs.writeFileSync(path.join(root, 'tools/asset-research/output/map-external-assets-import.json'), JSON.stringify(report, null, 2) + '\n');
console.log(JSON.stringify({status:report.status, assets:report.assets}, null, 2));
