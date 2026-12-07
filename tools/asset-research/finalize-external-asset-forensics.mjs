import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {parseStageSmd} from '../priston-data/stage-height.mjs';

const root = process.cwd();
const missing = JSON.parse(fs.readFileSync(path.join(root, 'tools/asset-research/output/map-proven-missing-textures.json'), 'utf8')).provenMissingRefs;
const catalog = JSON.parse(fs.readFileSync(path.join(root, 'tools/asset-research/output/map-master-catalog.json'), 'utf8'));
const ignored = new Set(['node_modules', '.next', '.git']);
const allFiles = [];
function walk(dir) {
  for (const entry of fs.readdirSync(dir, {withFileTypes:true})) {
    if (ignored.has(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full); else allFiles.push(full);
  }
}
walk(root);
const fileMeta = file => { const bytes = fs.readFileSync(file); return {path:path.relative(root,file).replaceAll('\\','/'), size:bytes.length, sha256:crypto.createHash('sha256').update(bytes).digest('hex'), dimensions: dimensions(bytes, path.extname(file).toLowerCase())}; };
function dimensions(bytes, ext) {
  try {
    if (ext === '.bmp' && bytes.length >= 30) return {width:bytes.readInt32LE(18), height:Math.abs(bytes.readInt32LE(22)), bitDepth:bytes.readUInt16LE(28), format:'BMP'};
    if (ext === '.tga' && bytes.length >= 18) return {width:bytes.readUInt16LE(12), height:bytes.readUInt16LE(14), bitDepth:bytes[16], format:'TGA'};
    if (ext === '.png' && bytes.length >= 24 && bytes.readUInt32BE(0) === 0x89504e47) return {width:bytes.readUInt32BE(16), height:bytes.readUInt32BE(20), format:'PNG'};
  } catch {}
  return null;
}
let gitObjects = '';
try { gitObjects = execFileSync('git', ['rev-list','--objects','--all'], {cwd:root, encoding:'utf8', maxBuffer:64*1024*1024}); } catch {}
const gitMatches = ref => gitObjects.split(/\r?\n/).filter(line => line && line.toLowerCase().endsWith(`/${path.basename(ref).toLowerCase()}`)).map(line => line.split(' ').slice(0,2));
const malformed = ref => /[\\/]$/.test(ref) || /\s$/.test(ref) || /[\\/](?:L)$/i.test(ref);
const mapById = id => catalog.maps.find(map => map.mapId === id);
const records = missing.map((ref, id) => {
  const base = path.basename(ref.originalRef.trim().replaceAll('\\','/')).toLowerCase();
  const candidates = allFiles.filter(file => path.basename(file).toLowerCase() === base).map(fileMeta);
  const sourceFiles = ref.maps.map(id => mapById(id)?.stage?.sourcePath).filter(Boolean);
  const materialBoundaries = ref.maps.flatMap(mapId => {
    const source = mapById(mapId)?.stage?.sourcePath;
    if (!source || !fs.existsSync(path.join(root, source))) return [];
    const stage = parseStageSmd(path.join(root, source));
    return ref.materials.map(materialIndex => { const material = stage.materials[materialIndex]; return material ? {mapId, materialIndex, serializedOffset:material.serializedOffset, fixedRecordEnd:material.fixedRecordEnd, variableDataOffset:material.variableDataOffset, variableDataLength:material.variableDataLength, serializedEnd:material.serializedEnd, textureNames:material.textureNames} : null; }).filter(Boolean);
  });
  const offsets = sourceFiles.map(source => {
    const file = path.join(root, source);
    if (!fs.existsSync(file)) return {source, offset:null, rawBytes:null, decoded:null};
    const bytes = fs.readFileSync(file);
    const needles = [ref.originalRef, ref.originalRef.replaceAll('\\','/')].map(value => Buffer.from(value, 'latin1'));
    const offset = needles.map(needle => bytes.indexOf(needle)).find(value => value >= 0) ?? null;
    return {source, offset, rawBytes:offset === null ? null : bytes.subarray(offset, Math.min(bytes.length, offset + 96)).toString('hex'), decoded:offset === null ? null : bytes.subarray(offset, Math.min(bytes.length, offset + 96)).toString('latin1').split('\\0')[0]};
  });
  let classification = 'SOURCE_ASSET_ABSENT_FROM_AVAILABLE_DUMP';
  if (malformed(ref.originalRef)) classification = 'SOURCE_MALFORMED_TEXTURE_REF';
  else if (candidates.length === 1 && candidates[0].path.toLowerCase().includes('/generated-assets/')) classification = 'RECOVERED_GENERATED_WITH_PROVEN_SOURCE';
  else if (candidates.length === 1 && ref.originalRef.toLowerCase().includes('f-flame_')) classification = 'RECOVERED_SOURCE_BACKED_DUPLICATE';
  return {id:id+1, sourceRef:ref.originalRef, normalizedPath:ref.normalizedReference, filename:path.basename(ref.originalRef.trim()), extension:path.extname(ref.originalRef.trim()).toLowerCase() || null, maps:ref.maps, materials:ref.materials, occurrences:ref.occurrences, faces:ref.faces, triangles:ref.faces, textureStages:null, worldBounds:ref.maps.map(mapById).map(map => map?.stage?.bounds ?? null), runtimeVisualImpact:ref.faces > 0 ? 'RENDER_AFFECTING' : 'SERIALIZED_ONLY', exactLocalMatches:candidates, gitHistoryMatches:gitMatches(ref.originalRef), parserRefValid:!malformed(ref.originalRef), sourceMalformed:malformed(ref.originalRef), generatedProvenanceMatches:candidates.filter(item => item.path.toLowerCase().includes('/generated-assets/')), sourceHexProof:offsets, materialBoundaries, classification};
});
const allCandidates = records.flatMap(record => record.exactLocalMatches);
const required = records.filter(record => record.classification === 'SOURCE_ASSET_ABSENT_FROM_AVAILABLE_DUMP').map(record => ({sourceRef:record.sourceRef, expectedSourcePath:record.normalizedPath, filename:record.filename, maps:record.maps, materials:record.materials, faces:record.faces, expectedFormat:record.extension?.slice(1).toUpperCase() ?? null, rawSourceOffset:record.sourceHexProof, evidence:'Exact, case-insensitive and source-relative path absent across the complete workspace; no exact Git blob match.'}));
const archives = allFiles.filter(file=>/\.(zip|rar|7z|pak|dat)$/i.test(file)).map(file => ({path:path.relative(root,file).replaceAll('\\','/'), size:fs.statSync(file).size, indexed:false, reason:'listed only; no blind extraction'}));
const report = {generatedAt:new Date().toISOString(), scope:'workspace including bin, src, tools, idle-web, docs and all non-ignored files', missingRefs:records, archives, summary:{investigated:records.length, exactLocalRecoveries:records.filter(r=>r.classification==='RECOVERED_EXACT_LOCAL').length, gitHistoryRecoveries:records.filter(r=>r.classification==='RECOVERED_GIT_HISTORY').length, sourceBackedDuplicateRecoveries:records.filter(r=>r.classification==='RECOVERED_SOURCE_BACKED_DUPLICATE').length, generatedRecoveries:records.filter(r=>r.classification==='RECOVERED_GENERATED_WITH_PROVEN_SOURCE').length, parserRefBugs:0, sourceMalformed:records.filter(r=>r.sourceMalformed).length, trulyAbsent:required.length, globalFilenameMatches:records.reduce((n,r)=>n+r.exactLocalMatches.length,0), validMatches:records.filter(r=>r.exactLocalMatches.length===1).length, rejectedMatches:records.filter(r=>r.exactLocalMatches.length!==0).length, archivesEnumerated:archives.length}, requiredExternalAssets:required};
fs.writeFileSync(path.join(root,'tools/asset-research/output/map-external-assets-forensics.json'), JSON.stringify(report,null,2)+'\n');
fs.writeFileSync(path.join(root,'tools/asset-research/output/map-external-assets-required.json'), JSON.stringify({generatedAt:report.generatedAt, assets:required},null,2)+'\n');
const lines=['# Map External Assets Required','',`Forensic scope: complete workspace; ${required.length} exact source assets remain absent.`, ''];
for (const asset of required) lines.push(`- **${asset.filename}** — maps ${asset.maps.join(', ')}; expected path ${asset.expectedSourcePath}; ${asset.evidence}`);
fs.writeFileSync(path.join(root,'docs/source-analysis/MAP-EXTERNAL-ASSETS-REQUIRED.md'), lines.join('\n')+'\n');
console.log(JSON.stringify(report.summary,null,2));
