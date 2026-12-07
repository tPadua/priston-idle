import {mkdir, readFile, writeFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const manifest = await readFile(path.join(root, 'MOBS/MANIFESTS/PWEB_MOBS_SLUG_PACKAGE_MAP.csv'), 'utf8');
const identities = manifest.replace(/^\uFEFF/, '').trim().split(/\r?\n/).slice(1).map(line => {
  const match = /^"([a-z0-9_-]+)","([a-z0-9_-]+)"$/.exec(line);
  if (!match) throw new Error(`Unexpected monster package identity row: ${line}`);
  return {slug: match[1], package: match[2]};
});
if (identities.length !== 184 || new Set(identities.map(row => row.slug)).size !== 165) throw new Error('Bounds report expects the fixed local 184 relation / 165 slug set');

const rows = [];
for (const identity of identities) {
  const directory = path.join(root, 'MOBS/RAW', identity.package);
  const [jsonBytes, modelBytes] = await Promise.all([
    readFile(path.join(directory, `${identity.package}.model.json`)),
    readFile(path.join(directory, `${identity.package}.model.bin`)),
  ]);
  const model = JSON.parse(jsonBytes.toString('utf8'));
  const stride = model.vertexStride;
  const count = model.vertexCount;
  let minX = Infinity, minY = Infinity, minZ = Infinity;
  let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
  let error = '';
  if (stride !== 24 || !Number.isSafeInteger(count) || count <= 0 || modelBytes.byteLength < count * stride) error = `invalid geometry boundary ${count} × ${stride} within ${modelBytes.byteLength} model bytes`;
  else {
    const view = new DataView(modelBytes.buffer, modelBytes.byteOffset, modelBytes.byteLength);
    for (let vertex = 0; vertex < count; vertex++) {
      const offset = vertex * stride;
      const x = view.getFloat32(offset, true), y = view.getFloat32(offset + 4, true), z = view.getFloat32(offset + 8, true);
      if (![x, y, z].every(Number.isFinite)) {error = `non-finite position at vertex ${vertex}`;break;}
      minX = Math.min(minX, x); minY = Math.min(minY, y); minZ = Math.min(minZ, z);
      maxX = Math.max(maxX, x); maxY = Math.max(maxY, y); maxZ = Math.max(maxZ, z);
    }
  }
  if (error) {
    rows.push({slug: identity.slug, package: identity.package, vertex_count: count ?? '', bound_source: 'model.bin geometry XYZ, bind pose', min_x: '', min_y: '', min_z: '', max_x: '', max_y: '', max_z: '', extent_x: '', extent_y: '', extent_z: '', height_y: '', center_x: '', center_y: '', center_z: '', status: 'FAIL', error});
    continue;
  }
  const extentX = maxX - minX, extentY = maxY - minY, extentZ = maxZ - minZ;
  rows.push({
    slug: identity.slug, package: identity.package, vertex_count: count, bound_source: 'model.bin geometry XYZ, bind pose',
    min_x: minX, min_y: minY, min_z: minZ, max_x: maxX, max_y: maxY, max_z: maxZ,
    extent_x: extentX, extent_y: extentY, extent_z: extentZ, height_y: extentY,
    center_x: (minX + maxX) / 2, center_y: (minY + maxY) / 2, center_z: (minZ + maxZ) / 2,
    status: 'PASS', error: '',
  });
}

const fields = ['slug', 'package', 'vertex_count', 'bound_source', 'min_x', 'min_y', 'min_z', 'max_x', 'max_y', 'max_z', 'extent_x', 'extent_y', 'extent_z', 'height_y', 'center_x', 'center_y', 'center_z', 'status', 'error'];
const csvCell = value => `"${String(value ?? '').replaceAll('"', '""')}"`;
const csv = [fields.join(','), ...rows.map(row => fields.map(field => csvCell(row[field])).join(','))].join('\r\n') + '\r\n';
const passed = rows.filter(row => row.status === 'PASS');
const sortedHeight = [...passed].sort((a, b) => a.height_y - b.height_y);
const summary = {
  relations: rows.length,
  passed: passed.length,
  failures: rows.filter(row => row.status !== 'PASS'),
  min: {height_y: sortedHeight[0]?.height_y ?? null, identity: sortedHeight[0] ? `${sortedHeight[0].slug}/${sortedHeight[0].package}` : null},
  max: {height_y: sortedHeight.at(-1)?.height_y ?? null, identity: sortedHeight.at(-1) ? `${sortedHeight.at(-1).slug}/${sortedHeight.at(-1).package}` : null},
  scope: 'Static bind-pose vertex bounds from model.bin. No animated extrema, camera scaling, or asset mutations are applied.',
};
const output = path.join(root, 'MOBS/REPORTS');
await mkdir(output, {recursive: true});
await Promise.all([
  writeFile(path.join(output, 'PWEB_MONSTER_BOUNDS_V1.csv'), csv, 'utf8'),
  writeFile(path.join(output, 'PWEB_MONSTER_BOUNDS_V1.json'), JSON.stringify({schema: 'pweb-monster-bounds-v1', generatedAt: new Date().toISOString(), summary, rows}, null, 2) + '\n', 'utf8'),
]);
console.log(JSON.stringify(summary, null, 2));
