import {createHash} from 'node:crypto';
import {mkdir, readFile, writeFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const reports = path.join(repo, 'MAPS/REPORTS');
const catalogPath = path.join(reports, 'PWEB_STAGE_OBJECT_CATALOG_V1.json');
const runtimePath = path.join(reports, 'PWEB_STAGE_RUNTIME_BATCH_V1.json');
const outPath = path.join(reports, 'PWEB_STAGE_OBJECT_MATERIAL_MATRIX_V1.csv');
const catalog = JSON.parse(await readFile(catalogPath, 'utf8'));
const runtime = JSON.parse(await readFile(runtimePath, 'utf8'));
const checks = new Map(runtime.objectChecks.map(record => [record.literalRef, record]));
const eligible = catalog.objects.filter(record => record.classification === 'STRUCTURAL_PASS' && record.textureStatus === 'COMPLETE');

async function mapLimit(items, limit, worker) {
  const output = new Array(items.length);
  let cursor = 0;
  await Promise.all(Array.from({length: Math.min(limit, items.length)}, async () => {
    while (true) {
      const index = cursor++;
      if (index >= items.length) return;
      output[index] = await worker(items[index]);
    }
  }));
  return output;
}

function stableNumber(value) { return Number.isFinite(value) ? String(Number(value.toPrecision(12))) : 'UNKNOWN'; }
function cell(value) {
  const text = value === null || value === undefined ? '' : Array.isArray(value) ? value.join(';') : String(value);
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}
function csv(rows) { return `${rows.map(row => row.map(cell).join(',')).join('\r\n')}\r\n`; }

const packageData = await mapLimit(eligible, 8, async record => {
  const check = checks.get(record.reference);
  if (!check || check.status !== 'OBJECTS_STRUCTURAL_PASS') throw new Error(`No structural report for ${record.reference}`);
  const response = await fetch(check.modelJsonUrl, {redirect: 'error', signal: AbortSignal.timeout(20000)});
  if (!response.ok) throw new Error(`${response.status} ${check.modelJsonUrl}`);
  const bytes = new Uint8Array(await response.arrayBuffer());
  const hash = createHash('sha256').update(bytes).digest('hex');
  if (hash !== check.modelJsonSha256) throw new Error(`model.json sha256 mismatch: ${record.reference}`);
  const model = JSON.parse(new TextDecoder().decode(bytes));
  if (!Array.isArray(model.materials) || !Array.isArray(model.groups)) throw new Error(`Missing materials/groups: ${record.reference}`);
  const materials = model.materials.map((material, index) => ({
    index,
    blend: Number.isFinite(material.blend) ? material.blend : null,
    opacity: Number.isFinite(material.opacity) ? material.opacity : null,
    twoSide: Boolean(material.twoSide),
    selfIllum: Number.isFinite(material.selfIllum) ? material.selfIllum : null,
    texture: typeof material.texture === 'string' ? material.texture : '',
    textureLayers: Array.isArray(material.layers) ? material.layers.length : 0,
    animatedTexture: Boolean(material.anim),
    renderLater: Boolean(material.renderLater),
  }));
  const variants = new Map();
  for (const material of materials) {
    const key = [material.blend, stableNumber(material.opacity), material.twoSide, stableNumber(material.selfIllum), material.textureLayers, material.animatedTexture, material.renderLater].join('|');
    const current = variants.get(key) ?? {...material, objectCount: 0, materialSlots: 0, references: new Set()};
    current.materialSlots++;
    current.references.add(record.reference);
    variants.set(key, current);
  }
  const clips = Object.entries(model.clips ?? {}).map(([name, clip]) => `${name}:${clip.samples ?? '?'}x${clip.step ?? '?'}:${clip.loop ? 'loop' : 'once'}`);
  const textureRefs = [...new Set(model.materials.map(material => material.texture).filter(Boolean))].sort();
  return {
    record, model, hash, materials, variants, textureRefs,
    animationPresent: clips.length > 0,
    clipSignature: clips.join(';'),
    materialSignature: [...variants.keys()].sort().join(' || '),
  };
});

const aggregate = new Map();
const objectRows = [];
for (const data of packageData) {
  const {record, model} = data;
  for (const [key, source] of data.variants) {
    const target = aggregate.get(key) ?? {...source, objectCount: 0, materialSlots: 0, references: new Set()};
    target.objectCount += source.references.size;
    target.materialSlots += source.materialSlots;
    for (const reference of source.references) target.references.add(reference);
    aggregate.set(key, target);
  }
  const check = checks.get(record.reference);
  objectRows.push({
    reference: record.reference,
    stages: record.stages.map(stage => `${stage.id}:${stage.slug}`).join(';'),
    runtimeStatus: check.status,
    jsonSha256: data.hash,
    vertexCount: model.vertexCount,
    vertexStride: model.vertexStride,
    bones: model.bones,
    clipSignature: data.clipSignature,
    animationPresent: data.animationPresent,
    materialSlots: model.materials.length,
    groups: model.groups.length,
    textureRefCount: data.textureRefs.length,
    textureRefs: data.textureRefs.join(';'),
    materialSignature: data.materialSignature,
  });
}
objectRows.sort((a, b) => a.reference.localeCompare(b.reference));

const variantRows = [...aggregate.values()].sort((a, b) =>
  String(a.blend).localeCompare(String(b.blend), undefined, {numeric: true}) ||
  stableNumber(a.opacity).localeCompare(stableNumber(b.opacity), undefined, {numeric: true}) ||
  String(a.twoSide).localeCompare(String(b.twoSide)) ||
  stableNumber(a.selfIllum).localeCompare(stableNumber(b.selfIllum), undefined, {numeric: true}) ||
  a.textureLayers - b.textureLayers || Number(a.animatedTexture) - Number(b.animatedTexture) || Number(a.renderLater) - Number(b.renderLater));

const header = ['blend', 'opacity', 'twoSide', 'selfIllum', 'textureLayers', 'animatedTexture', 'renderLater', 'objectCount', 'materialSlots', 'references'];
await mkdir(reports, {recursive: true});
await writeFile(outPath, csv([header, ...variantRows.map(row => [row.blend, row.opacity, row.twoSide, row.selfIllum, row.textureLayers, row.animatedTexture, row.renderLater, row.objectCount, row.materialSlots, [...row.references].sort()])]), 'utf8');

const distributions = {};
for (const field of ['bones', 'vertexCount', 'vertexStride', 'materialSlots', 'groups', 'textureRefCount', 'animationPresent', 'clipSignature', 'materialSignature']) {
  const counts = new Map();
  for (const row of objectRows) {
    const value = String(row[field]);
    counts.set(value, (counts.get(value) ?? 0) + 1);
  }
  distributions[field] = Object.fromEntries([...counts.entries()].sort(([a], [b]) => a.localeCompare(b, undefined, {numeric: true})));
}
const summary = {
  schema: 'PWEB_STAGE_OBJECT_FORMAT_CLUSTERS_V1',
  evidence: 'Public CDN model.json responses referenced by PWEB_STAGE_RUNTIME_BATCH_V1; all bytes checked against recorded SHA-256.',
  sourceCatalog: path.basename(catalogPath),
  sourceRuntimeReport: path.basename(runtimePath),
  availablePackages: packageData.length,
  matrixVariants: variantRows.length,
  matrixMaterialSlots: variantRows.reduce((sum, row) => sum + row.materialSlots, 0),
  clusters: distributions,
  objects: objectRows,
};
await writeFile(path.join(reports, 'PWEB_STAGE_OBJECT_FORMAT_CLUSTERS_V1.json'), `${JSON.stringify(summary, null, 2)}\n`, 'utf8');
console.log(JSON.stringify({availablePackages: packageData.length, matrixVariants: variantRows.length, materialSlots: summary.matrixMaterialSlots, distributions: Object.fromEntries(Object.entries(distributions).filter(([key]) => key !== 'materialSignature'))}, null, 2));
