import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const root = path.resolve(import.meta.dirname, '../..');
const out = path.join(root, 'tools/asset-research/output');
const staging = path.join(root, 'tools/asset-research/incoming/external-client-recovery/item-icons-final');
const entries = [
  ['DA147', 'Priston Tale Brasil/image/Sinimage/Items/Defense/itda147.bmp', 'bin/Client/image/Sinimage/Items/Defense/itDA147.bmp'],
  ['DA152', 'Priston Tale Brasil/image/Sinimage/Items/Defense/itda152.BMP', 'bin/Client/image/Sinimage/Items/Defense/itDA152.bmp'],
  ['DA247', 'Priston Tale Brasil/image/Sinimage/Items/Defense/itda247.bmp', 'bin/Client/image/Sinimage/Items/Defense/itDA247.bmp'],
  ['DA252', 'Priston Tale Brasil/image/Sinimage/Items/Defense/itda252.BMP', 'bin/Client/image/Sinimage/Items/Defense/itDA252.bmp']
];
const sha = file => crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const dimensions = file => { const b = fs.readFileSync(file); return { width: b.readInt32LE(18), height: Math.abs(b.readInt32LE(22)), bitDepth: b.readUInt16LE(28) }; };
const records = [];
for (const [item, sourceRel, targetRel] of entries) {
  const source = path.join(root, sourceRel), target = path.join(root, targetRel), stage = path.join(staging, path.basename(source));
  if (!fs.existsSync(source)) throw Error(`SOURCE_ASSET_MISSING ${sourceRel}`);
  fs.mkdirSync(path.dirname(stage), { recursive: true }); fs.copyFileSync(source, stage);
  const sourceSha = sha(source), targetExists = fs.existsSync(target);
  if (targetExists && sha(target) !== sourceSha) throw Error(`ICON_OVERWRITE_CONFLICT ${targetRel}`);
  if (!targetExists) { fs.mkdirSync(path.dirname(target), { recursive: true }); fs.copyFileSync(stage, target); }
  records.push({ item, sourceClient: 'Priston Tale Brasil', source: sourceRel.replaceAll('\\','/'), staged: path.relative(root, stage).replaceAll('\\','/'), target: targetRel, sha256: sourceSha, dimensions: dimensions(source), reason: 'EXACT_EXTERNAL_RECOVERY', imported: !targetExists, reused: targetExists });
}
fs.writeFileSync(path.join(out, 'item-external-assets-required.json'), JSON.stringify({ schemaVersion: 1, status: 'EXACT_EXTERNAL_ASSETS_IMPORTED', scope: 'four proven item icons only', assets: records, missing: [{ item: 'DA123', path: 'bin/Client/char/tmABCD/03.PSD', type: 'TEXTURE', reason: 'SOURCE_ASSET_MISSING', runtimeImpact: 'blocks 3D', clientsSearched: ['local','Priston Tale Brasil','PristonOF'] }, { item: 'DA152', path: 'char/tmABCD/meca_WC.bmp', type: 'ARMOR_TEXTURE', reason: 'SOURCE_ASSET_MISSING', runtimeImpact: 'blocks armor variant', clientsSearched: ['local','Priston Tale Brasil','PristonOF'] }, { item: 'DA252', path: 'char/tmABCD/meca_WC.bmp', type: 'ARMOR_TEXTURE', reason: 'SOURCE_ASSET_MISSING', runtimeImpact: 'blocks armor variant', clientsSearched: ['local','Priston Tale Brasil','PristonOF'] }], overwriteConflicts: [] }, null, 2) + '\n');
console.log(JSON.stringify({ imported: records.filter(record => record.imported).length, reused: records.filter(record => record.reused).length, records }));
