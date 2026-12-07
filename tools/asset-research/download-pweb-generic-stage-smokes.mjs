import {createHash} from 'node:crypto';
import {mkdir, writeFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), 'pweb-public-goldens/stages');
const base = 'https://cdn.pweb.world/assets/meshes/';
const stages = ['fore-1', 'ruin-1', 'dun-4', 'mine-1'];
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');

for (const stage of stages) {
  const directory = path.join(root, stage, 'core');
  await mkdir(directory, {recursive: true});
  const assets = [];
  for (const suffix of ['.map.json', '.mesh.json', '.mesh.bin']) {
    const fileName = `${stage}${suffix}`;
    const url = `${base}${fileName}`;
    const response = await fetch(url, {headers: {'accept-encoding': 'identity'}});
    if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`);
    const body = Buffer.from(await response.arrayBuffer());
    const contentEncoding = response.headers.get('content-encoding');
    if (contentEncoding) throw new Error(`${url}: expected identity response, got content-encoding ${contentEncoding}`);
    await writeFile(path.join(directory, fileName), body);
    assets.push({fileName, url, status: response.status, contentType: response.headers.get('content-type'), contentEncoding, byteLength: body.byteLength, sha256: sha256(body)});
  }
  const meshJson = JSON.parse(await (await import('node:fs/promises')).readFile(path.join(directory, `${stage}.mesh.json`), 'utf8'));
  const meshBin = assets.find(asset => asset.fileName.endsWith('.mesh.bin'));
  if (meshBin.byteLength % meshJson.vertexStride !== 0) throw new Error(`${stage}: mesh byte count does not divide vertexStride`);
  if (!Array.isArray(meshJson.groups) || meshJson.groups.some(group => group.start + group.count > meshBin.byteLength / meshJson.vertexStride)) throw new Error(`${stage}: group exceeds mesh vertex count`);
  const manifest = {schema: 'PWEB_PUBLIC_STAGE_SMOKE_PACKAGE_V1', stage, source: 'Anonymous public CDN fetch; identity encoding requested and verified.', retrievedAt: new Date().toISOString(), vertexStride: meshJson.vertexStride, vertexCount: meshBin.byteLength / meshJson.vertexStride, materialCount: meshJson.materials?.length ?? 0, groupCount: meshJson.groups?.length ?? 0, textureReferences: [...new Set((meshJson.materials ?? []).flatMap(material => [material.texture, ...(material.layers ?? []).map(layer => layer.texture)].filter(value => typeof value === 'string')))], assets};
  await writeFile(path.join(root, stage, 'PWEB_STAGE_SMOKE_MANIFEST.json'), `${JSON.stringify(manifest, null, 2)}\n`);
  console.log(`${stage}: ${manifest.vertexCount} records, stride ${manifest.vertexStride}, ${manifest.materialCount} materials, ${manifest.groupCount} groups, ${meshBin.byteLength} mesh.bin bytes`);
}
