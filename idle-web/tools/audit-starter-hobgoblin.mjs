import fs from 'node:fs';
import {loadCatalog, convertOne, resolveSource} from '../../tools/runtime-v2-monster-batch/export-monsters-v2.mjs';
const id = 'bin-client-char-monster-monhobgoblin-hobgoblin-a';
const entry = loadCatalog().entries.find(row => row.candidateId === id);
if (!entry) throw new Error('Missing original Hobgoblin source entry');
const converted = convertOne(entry, {write: false, sampleStep: 1, parity: false});
const source = resolveSource(entry);
const missing = source.textureFiles.filter(row => !row.file).map(row => ({reference: row.reference,
  affectedFaces: source.parsed.objects.flatMap(object => object.faces).filter(face => source.parsed.materials[face.materialIndex]?.textures.some(texture => texture.name === row.reference)).length,
}));
const report = {id, status: converted.status, blockers: converted.blockers, missing, sourceModel: entry.sourceModel,
  modelChanged: false, substituteTextureUsed: false};
fs.writeFileSync(new URL('../../docs/gameplay/starter-hobgoblin-audit.json', import.meta.url), JSON.stringify(report, null, 2) + '\n');
console.log(JSON.stringify(report, null, 2));
