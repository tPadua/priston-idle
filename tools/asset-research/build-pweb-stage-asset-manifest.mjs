import {createHash} from 'node:crypto';
import {chmod, copyFile, mkdir, readFile, readdir, unlink, writeFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const corpusRoot = path.join(repoRoot, 'MAPS/RAW/PWEB_STAGE_CORPUS_V1');
const stageCatalogFile = path.join(repoRoot, 'idle-web/lib/pweb-stage/pweb-stage-catalog.ts');
const objectManifestFile = path.join(repoRoot, 'idle-web/lib/stage-session/stage-object-gpu-runtime-manifest.ts');
const outputFile = path.join(repoRoot, 'idle-web/lib/pweb-stage/pweb-stage-asset-manifest.json');
const generatedRoot = path.join(repoRoot, 'idle-web/.pweb-stage-assets');
const mode = process.argv.includes('--check') ? 'check' : process.argv.includes('--manifest-only') ? 'manifest-only' : 'generate';

function sha256(bytes) { return createHash('sha256').update(bytes).digest('hex'); }
function contentType(file) {
  const ext = path.extname(file).toLowerCase();
  return ({'.json': 'application/json; charset=utf-8', '.png': 'image/png', '.bin': 'application/octet-stream'})[ext] ?? 'application/octet-stream';
}
function parseObjectManifest(source) {
  const prefix = 'export const PWEB_STAGE_OBJECT_GPU_RUNTIME_MANIFEST = ';
  const start = source.indexOf(prefix);
  const end = source.lastIndexOf(' as const;');
  if (start < 0 || end < start) throw new Error('Stage Object runtime manifest export was not recognized.');
  return JSON.parse(source.slice(start + prefix.length, end));
}
function parseStageCatalog(source) {
  const matches = [...source.matchAll(/\{\s*id:\s*(\d+),\s*slug:\s*'([^']+)'\s*\}/g)];
  const stages = matches.map(([, id, slug]) => ({id: Number(id), slug}));
  if (stages.length !== 45) throw new Error(`Expected 45 catalog stages; found ${stages.length}.`);
  return stages;
}
function checkSafeRelative(relative) {
  if (typeof relative !== 'string' || !relative || relative.includes('\\') || path.posix.isAbsolute(relative) || relative.split('/').some(part => !part || part === '.' || part === '..')) {
    throw new Error(`Unsafe manifest-relative path: ${String(relative)}`);
  }
}

function setRoute(routePath, logicalAsset) {
  checkSafeRelative(routePath);
  if (routes[routePath] && routes[routePath] !== logicalAsset) throw new Error(`Conflicting route path: ${routePath}`);
  routes[routePath] = logicalAsset;
}

const stages = parseStageCatalog(await readFile(stageCatalogFile, 'utf8'));
const runtimeObjects = parseObjectManifest(await readFile(objectManifestFile, 'utf8'));
if (runtimeObjects.packages.length !== 316 || runtimeObjects.objects.length !== 316) throw new Error('Expected 316 available Stage Object packages with source URLs.');
const entries = {};
const routes = {};
const stageRecords = [];
const objectRecords = [];
const assetCopies = new Map();
const missingObjectRefs = [
  {stage: 'dcave', reference: 'field/cave/dcave_ani14'},
  {stage: 'forever-fall-01', reference: 'field/forever-fall/1ani-27'},
  {stage: 'pilai', reference: 'field/forever-fall/piani-41'},
  ...['ani_shop01', 'ani_shop02', 'ani_shop03', 'ani_shop04'].map(name => ({stage: 'lostisland', reference: `field/lost/${name}`})),
];
const provenTextureAliases = [
  {
    stage: 'dun-6',
    reference: 'field/dungeon/d-k001 .png',
    resolvedReference: 'field/dungeon/d-k001.png',
    originalBmp: 'Priston Tale Brasil Reloaded (Beta)/Field/dungeon/d-k001 .bmp',
    originalBmpSha256: '871506db9993a7e53f643c739b440b8133b4543438097638841ce354105e2767',
    resolvedPwebPngSha256: '8b7564a8a1ae7ab9dcc3e7f3bf7560a45baee2230176b29520b3c4b9faa4b9b2',
    decodedPixelSha256: '9b718e16c2952f12557e367b0573b32e45c975eedfec1b221f575f92b2768310',
    width: 128,
    height: 32,
  },
];
const textureAliasByStageAndRef = new Map(provenTextureAliases.map(alias => [`${alias.stage}/${alias.reference}`, alias]));
for (const alias of provenTextureAliases) {
  const originalBytes = await readFile(path.join(repoRoot, ...alias.originalBmp.split('/')));
  const pwebBytes = await readFile(path.join(corpusRoot, 'textures', ...alias.resolvedReference.split('/')));
  if (sha256(originalBytes) !== alias.originalBmpSha256) throw new Error(`Original source changed for verified texture alias ${alias.stage}/${alias.reference}.`);
  if (sha256(pwebBytes) !== alias.resolvedPwebPngSha256) throw new Error(`PWeb canonical texture changed for verified alias ${alias.stage}/${alias.reference}.`);
}

async function addLocal({logicalAsset, relativePath, sourcePath, consumer, stages: assignments = [], routePaths = [], allowMissing = false}) {
  checkSafeRelative(relativePath);
  const absolute = sourcePath ?? path.join(corpusRoot, ...relativePath.split('/'));
  let file;
  try { file = await readFile(absolute); }
  catch (error) {
    if (!allowMissing || error?.code !== 'ENOENT') throw error;
    const record = {logicalAsset, physicalPath: relativePath, sizeBytes: null, sha256: null, contentType: contentType(relativePath), consumer, stages: assignments, availability: 'MISSING_LITERAL'};
    entries[logicalAsset] = record;
    for (const routePath of routePaths) setRoute(routePath, logicalAsset);
    return record;
  }
  const record = {logicalAsset, physicalPath: relativePath, sizeBytes: file.byteLength, sha256: sha256(file), contentType: contentType(relativePath), consumer, stages: assignments, availability: 'LOCAL'};
  entries[logicalAsset] = record;
  assetCopies.set(relativePath, absolute);
  for (const routePath of routePaths) setRoute(routePath, logicalAsset);
  return record;
}

for (const stage of stages) {
  const dir = `stages/${String(stage.id).padStart(2, '0')}-${stage.slug}`;
  const mesh = JSON.parse(await readFile(path.join(corpusRoot, dir, `${stage.slug}.mesh.json`), 'utf8'));
  const textures = [...new Set((mesh.materials ?? []).flatMap(material => [material.texture, ...(material.layers ?? []).map(layer => layer.texture)].filter(ref => typeof ref === 'string' && ref)))].sort();
  const files = [];
  for (const [fileName, kind] of [
    [`${stage.slug}.map.json`, 'map'], [`${stage.slug}.mesh.json`, 'mesh'], [`${stage.slug}.mesh.bin`, 'geometry'], [`${stage.slug}.collide.bin`, 'collision'],
  ]) {
    const routePath = `${stage.slug}/meshes/${fileName}`;
    const record = await addLocal({logicalAsset: `stage:${stage.slug}:${kind}`, relativePath: `${dir}/${fileName}`, consumer: kind === 'collision' ? 'playable-stage-collision' : 'stage-runtime', stages: [stage.slug], routePaths: [routePath]});
    files.push(record.logicalAsset);
  }
  stageRecords.push({id: stage.id, slug: stage.slug, goldenV01: stage.slug === 'ricarten', coreAssets: files, textureRefs: textures, manifests: []});
  for (const reference of textures) {
    const alias = textureAliasByStageAndRef.get(`${stage.slug}/${reference}`);
    if (alias) {
      const resolvedLogicalAsset = `texture:${alias.resolvedReference}`;
      let resolvedEntry = entries[resolvedLogicalAsset];
      if (!resolvedEntry) {
        resolvedEntry = await addLocal({logicalAsset: resolvedLogicalAsset, relativePath: `textures/${alias.resolvedReference}`, consumer: 'stage-material-texture', stages: [stage.slug], routePaths: [], allowMissing: false});
      }
      if (resolvedEntry.availability !== 'LOCAL') throw new Error(`Dun-6 exact-pixel alias target is unavailable: ${alias.resolvedReference}`);
      if (!resolvedEntry.stages.includes(stage.slug)) resolvedEntry.stages.push(stage.slug);
      setRoute(`${stage.slug}/${reference}`, resolvedLogicalAsset);
      continue;
    }
    const logicalAsset = `texture:${reference}`;
    if (!entries[logicalAsset]) await addLocal({logicalAsset, relativePath: `textures/${reference}`, consumer: 'stage-material-texture', stages: [stage.slug], routePaths: [`${stage.slug}/${reference}`], allowMissing: true});
    else {
      const existing = entries[logicalAsset];
      if (!existing.stages.includes(stage.slug)) existing.stages.push(stage.slug);
      setRoute(`${stage.slug}/${reference}`, logicalAsset);
    }
  }
}

const packageByRef = new Map(runtimeObjects.packages.map(item => [item.reference, item]));
const urlsByRef = new Map(runtimeObjects.objects.map(item => [item.reference, item]));
const ricartenObjectManifest = JSON.parse(await readFile(path.join(repoRoot, 'tools/asset-research/pweb-public-goldens/stages/ricarten/manifests/RICARTEN_OBJECTS_MANIFEST.json'), 'utf8'));
const localRicartenObjects = new Map(ricartenObjectManifest.objects.map(item => [item.id, item]));
const ricartenTextureManifest = JSON.parse(await readFile(path.join(repoRoot, 'tools/asset-research/pweb-public-goldens/stages/ricarten/manifests/RICARTEN_PWEB_TEXTURE_MANIFEST.json'), 'utf8'));
const localRicartenTextures = new Map(ricartenTextureManifest.assets.filter(item => item.status === 200 && item.localPath).map(item => [item.texture, item]));
for (const item of runtimeObjects.packages) {
  const source = urlsByRef.get(item.reference);
  if (!source) throw new Error(`Missing public object source record: ${item.reference}`);
  const base = item.reference;
  const modelJsonLogical = `object:${base}:model-json`;
  const modelBinLogical = `object:${base}:model-bin`;
  const textureRefs = [...item.textureRefs].sort();
  const localPackage = localRicartenObjects.get(base);
  const modelJson = localPackage ? await addLocal({logicalAsset: modelJsonLogical, relativePath: `objects/${base}.model.json`, sourcePath: path.join(repoRoot, 'tools/asset-research/pweb-public-goldens/stages/ricarten', localPackage.metadata.localPath), consumer: 'ricarten-stage-object-runtime', stages: item.stages.map(stage => stage.slug), routePaths: [`ricarten/models/${base}.model.json`]}) : null;
  const modelBin = localPackage ? await addLocal({logicalAsset: modelBinLogical, relativePath: `objects/${base}.model.bin`, sourcePath: path.join(repoRoot, 'tools/asset-research/pweb-public-goldens/stages/ricarten', localPackage.binary.localPath), consumer: 'ricarten-stage-object-runtime', stages: item.stages.map(stage => stage.slug), routePaths: [`ricarten/models/${base}.model.bin`]}) : null;
  objectRecords.push({
    reference: base, stages: item.stages, packageAvailable: true, gpuStatus: item.gpuStatus,
    modelJson: modelJson ? {...modelJson, url: source.modelJsonUrl} : {logicalAsset: modelJsonLogical, physicalPath: null, sizeBytes: source.modelJsonBytes, sha256: source.modelJsonSha256, contentType: 'application/json; charset=utf-8', consumer: 'stage-object-runtime', url: source.modelJsonUrl, availability: 'PUBLIC_CDN'},
    modelBin: modelBin ? {...modelBin, url: source.modelBinUrl} : {logicalAsset: modelBinLogical, physicalPath: null, sizeBytes: source.modelBinBytes, sha256: source.modelBinSha256, contentType: 'application/octet-stream', consumer: 'stage-object-runtime', url: source.modelBinUrl, availability: 'PUBLIC_CDN'},
    textureRefs,
  });
  if (!modelJson) entries[modelJsonLogical] = objectRecords.at(-1).modelJson;
  if (!modelBin) entries[modelBinLogical] = objectRecords.at(-1).modelBin;
  for (const reference of textureRefs) {
    const texture = runtimeObjects.textures.find(candidate => candidate.reference === reference);
    if (!texture || texture.status !== 'HTTP_200_PNG') throw new Error(`Object texture not GPU-validated: ${reference}`);
    const textureUrl = `https://cdn.pweb.world/assets/${reference.split('/').map(encodeURIComponent).join('/')}`;
    if (!entries[`texture:${reference}`]) {
      const relativePath = `textures/${reference}`;
      const localTexture = localRicartenTextures.get(reference);
      let localRecord = null;
      try { localRecord = await addLocal({logicalAsset: `texture:${reference}`, relativePath, sourcePath: localTexture ? path.join(repoRoot, 'tools/asset-research/pweb-public-goldens/stages/ricarten', localTexture.localPath) : undefined, consumer: 'stage-object-material-texture', stages: item.stages.map(stage => stage.slug), routePaths: item.stages.map(stage => `${stage.slug}/${reference}`), allowMissing: true}); }
      catch (error) { if (error?.code !== 'ENOENT') throw error; }
      if (!localRecord || localRecord.availability === 'MISSING_LITERAL') {
        entries[`texture:${reference}`] = {logicalAsset: `texture:${reference}`, physicalPath: null, sizeBytes: texture.byteLength ?? null, sha256: texture.sha256 ?? null, contentType: texture.contentType ?? 'image/png', consumer: 'stage-object-material-texture', stages: item.stages.map(stage => stage.slug), availability: 'PUBLIC_CDN', url: textureUrl};
      }
    }
    const textureEntry = entries[`texture:${reference}`];
    textureEntry.publicUrl = textureUrl;
    textureEntry.publicSizeBytes = texture.byteLength ?? null;
    textureEntry.publicSha256 = texture.sha256 ?? null;
  }
}

for (const missing of missingObjectRefs) {
  if (packageByRef.has(missing.reference)) throw new Error(`Public missing object was unexpectedly added as an available package: ${missing.reference}`);
  objectRecords.push({reference: missing.reference, stages: [{slug: missing.stage}], packageAvailable: false, availability: 'PWEB_PUBLIC_ASSET_MISSING', modelJson: {url: `https://cdn.pweb.world/assets/models/${missing.reference.split('/').map(encodeURIComponent).join('/')}.model.json`, status: 404}, modelBin: {url: `https://cdn.pweb.world/assets/models/${missing.reference.split('/').map(encodeURIComponent).join('/')}.model.bin`, status: 404}, textureRefs: []});
}

const v01 = stageRecords.find(stage => stage.goldenV01);
const localEntries = Object.entries(entries).filter(([key, record]) => !key.startsWith('route:') && record.availability === 'LOCAL').map(([, record]) => record);
const v01Objects = objectRecords.filter(item => item.packageAvailable && item.stages.some(stage => stage.slug === v01.slug));
const v01Logical = new Set([...v01.coreAssets, ...v01.textureRefs.map(ref => `texture:${ref}`), ...v01Objects.flatMap(item => [item.modelJson.logicalAsset, item.modelBin.logicalAsset, ...item.textureRefs.map(ref => `texture:${ref}`)])]);
const objectPackageBytes = objectRecords.filter(item => item.packageAvailable).reduce((sum, item) => sum + (item.modelJson.sizeBytes ?? 0) + (item.modelBin.sizeBytes ?? 0), 0);
const objectTextureBytes = new Map(objectRecords.filter(item => item.packageAvailable).flatMap(item => item.textureRefs).map(ref => [ref, entries[`texture:${ref}`]?.publicSizeBytes ?? entries[`texture:${ref}`]?.sizeBytes ?? 0]));
const objectTextureExternalBytes = [...objectTextureBytes].reduce((sum, [ref, bytes]) => sum + (entries[`texture:${ref}`]?.availability === 'PUBLIC_CDN' ? bytes : 0), 0);
const entryCount = Object.keys(entries).length;
const manifest = {
  schema: 'PWEB_STAGE_ASSET_MANIFEST_V1',
  source: {stageCorpus: 'MAPS/RAW/PWEB_STAGE_CORPUS_V1', stageCatalog: 'idle-web/lib/pweb-stage/pweb-stage-catalog.ts', objectCatalog: 'idle-web/lib/stage-session/stage-object-gpu-runtime-manifest.ts'},
  rootContract: {env: 'PWEB_ASSET_ROOT', meaning: 'Absolute or cwd-relative path to the corpus root containing stages/ and textures/. Required in standalone production; dev fallback is resolved from the Next app cwd.'},
  summary: {
    stageCount: stageRecords.length, stageTextureRelations: stageRecords.reduce((n, stage) => n + stage.textureRefs.length, 0),
    uniqueStageTextures: new Set(stageRecords.flatMap(stage => stage.textureRefs)).size,
    objectRefs: objectRecords.length, availableObjectPackages: objectRecords.filter(item => item.packageAvailable).length,
    missingObjectRefs: objectRecords.filter(item => !item.packageAvailable).length,
    localLogicalAssets: localEntries.length,
    v01Golden: {stage: v01.slug, logicalAssets: [...v01Logical].length, files: localEntries.filter(item => v01Logical.has(item.logicalAsset)).length, bytes: localEntries.filter(item => v01Logical.has(item.logicalAsset)).reduce((n, item) => n + item.sizeBytes, 0), externalObjectPackageFiles: v01Objects.filter(item => item.modelJson.availability === 'PUBLIC_CDN').length * 2, externalObjectPackageBytes: v01Objects.reduce((sum, item) => sum + (item.modelJson.availability === 'PUBLIC_CDN' ? item.modelJson.sizeBytes + item.modelBin.sizeBytes : 0), 0)},
    all45Stages: {files: localEntries.filter(item => item.consumer === 'stage-runtime' || item.consumer === 'playable-stage-collision' || item.consumer === 'stage-material-texture').length, bytes: localEntries.filter(item => item.consumer === 'stage-runtime' || item.consumer === 'playable-stage-collision' || item.consumer === 'stage-material-texture').reduce((n, item) => n + item.sizeBytes, 0)},
    stageObjects: {availablePackages: runtimeObjects.packages.length, uniqueTextures: new Set(runtimeObjects.packages.flatMap(item => item.textureRefs)).size, localTextureFiles: [...new Set(runtimeObjects.packages.flatMap(item => item.textureRefs))].filter(ref => entries[`texture:${ref}`]?.availability === 'LOCAL').length, externalTextureFiles: [...new Set(runtimeObjects.packages.flatMap(item => item.textureRefs))].filter(ref => entries[`texture:${ref}`]?.availability === 'PUBLIC_CDN').length, localObjectPackages: objectRecords.filter(item => item.packageAvailable && item.modelJson.availability === 'LOCAL').length, objectPackageBytes, externalObjectPackageBytes: objectRecords.filter(item => item.packageAvailable && item.modelJson.availability === 'PUBLIC_CDN').reduce((sum, item) => sum + item.modelJson.sizeBytes + item.modelBin.sizeBytes, 0), externalObjectTextureBytes: objectTextureExternalBytes, totalObjectPayloadBytes: objectPackageBytes + [...objectTextureBytes.values()].reduce((sum, value) => sum + value, 0)},
  },
  stages: stageRecords,
  resolvedTextureAliases: provenTextureAliases,
  packages: runtimeObjects.packages,
  objects: objectRecords.sort((a, b) => a.reference.localeCompare(b.reference)),
  routes: Object.fromEntries(Object.entries(routes).sort(([a], [b]) => a.localeCompare(b))),
  entries: Object.fromEntries(Object.entries(entries).sort(([a], [b]) => a.localeCompare(b))),
};
const serialized = `${JSON.stringify(manifest)}\n`;
if (mode === 'check') {
  let existing;
  try { existing = await readFile(outputFile, 'utf8'); }
  catch { throw new Error('Manifest missing. Run the generator without --check.'); }
  if (existing !== serialized) throw new Error('PWeb stage asset manifest is stale. Run the generator without --check.');
} else {
  await writeFile(outputFile, serialized, 'utf8');
  if (mode === 'manifest-only') {
    console.log(JSON.stringify({mode, output: path.relative(repoRoot, outputFile), manifestBytes: Buffer.byteLength(serialized), entries: entryCount, resolvedTextureAliases: provenTextureAliases.length}, null, 2));
    process.exit(0);
  }
  await mkdir(generatedRoot, {recursive: true});
  const expectedPaths = new Set(assetCopies.keys());
  const existingFiles = [];
  const walk = async directory => {
    for (const item of await readdir(directory, {withFileTypes: true})) {
      const absolute = path.join(directory, item.name);
      if (item.isDirectory()) await walk(absolute);
      else existingFiles.push(absolute);
    }
  };
  await walk(generatedRoot);
  for (const absolute of existingFiles) {
    const relativePath = path.relative(generatedRoot, absolute).split(path.sep).join('/');
    if (!expectedPaths.has(relativePath)) await unlink(absolute);
  }
  for (const [relativePath, sourcePath] of assetCopies) {
    const target = path.join(generatedRoot, ...relativePath.split('/'));
    await mkdir(path.dirname(target), {recursive: true});
    try { await chmod(target, 0o666); } catch (error) { if (error?.code !== 'ENOENT') throw error; }
    await copyFile(sourcePath, target);
  }
}
console.log(JSON.stringify({mode, output: path.relative(repoRoot, outputFile), manifestBytes: Buffer.byteLength(serialized), generatedAssetRoot: path.relative(repoRoot, generatedRoot), copiedAssets: assetCopies.size, entries: entryCount, summary: manifest.summary}, null, 2));
