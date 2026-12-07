import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {parseStageSmd} from './stage-height.mjs';
import {buildClientTextureFileIndex, exportStage} from './export-stage19.mjs';
import {normalizeSourceTextureReference} from '../asset-research/map-texture-parity-core.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const supported = {
  slab: {source: 'Field/Slab/Slab.smd', snapshot: 'idle-web/public/data/pweb/stages/slab.json'},
  ancientw: {source: 'Field/AncientW/ancientW.smd', snapshot: 'idle-web/public/data/pweb/stages/ancientw.json'},
  seaa: {source: 'Field/SeaA/SeaA.smd', snapshot: 'idle-web/public/data/pweb/stages/seaa.json'}
};

const slug = process.argv.slice(2).find(value => !value.startsWith('--'));
const rootArg = process.argv.slice(2).find(value => value.startsWith('--original-root='))?.slice('--original-root='.length);
const replaceExisting = process.argv.includes('--replace');
if (!Object.hasOwn(supported, slug)) throw new Error('Usage: node tools/priston-data/export-original-stage-by-slug.mjs <slab|ancientw|seaa> [--original-root=<Original installation directory>]');

const originalRoot = path.resolve(rootArg ?? path.join(root, '..', 'Priston Tale Brasil Reloaded (Beta)'));
const sourceFile = path.resolve(originalRoot, supported[slug].source);
const snapshotFile = path.join(root, supported[slug].snapshot);
const outputDir = path.join(root, 'idle-web/generated-assets/game/maps-by-slug', slug);
if (!fs.existsSync(sourceFile)) throw new Error(`Original stage source not found: ${sourceFile}`);
if (fs.existsSync(outputDir) && !replaceExisting) throw new Error(`Refusing to overwrite existing slug package without --replace: ${outputDir}`);
if (fs.existsSync(outputDir) && replaceExisting) {
  const audit = JSON.parse(fs.readFileSync(path.join(outputDir, 'source-audit.json'), 'utf8'));
  const metadata = JSON.parse(fs.readFileSync(path.join(outputDir, 'metadata.json'), 'utf8'));
  const oldGlb = fs.readFileSync(path.join(outputDir, 'stage.glb'));
  const jsonLength = oldGlb.readUInt32LE(12);
  const gltf = JSON.parse(oldGlb.toString('utf8', 20, 20 + jsonLength).trim());
  if (audit.identity?.slug !== slug || metadata.mapId !== slug || oldGlb.toString('ascii', 0, 4) !== 'glTF'
      || oldGlb.readUInt32LE(8) !== oldGlb.length || gltf.images.length !== metadata.textureCount
      || !gltf.images.every(image => Number.isInteger(image.bufferView) && !image.uri)) {
    throw new Error(`Existing ${slug} package failed the embedded-image safety check; refusing replacement`);
  }
  // Embedded GLB images are the runtime source. Remove only duplicate generated
  // PNG sidecars to leave enough space for an atomic staged replacement.
  fs.rmSync(path.join(outputDir, 'textures'), {recursive: true, force: true});
}

const stage = parseStageSmd(sourceFile, {rebuildAreaIndexOnInvalid: true});
const textureReferences = [...new Set(stage.materials.flatMap(material => material.textureNames.map(texture => texture.name).filter(Boolean)))];
const primaryIndex = buildClientTextureFileIndex();
const originalIndex = buildClientTextureFileIndex(originalRoot);
const clientFileIndex = new Map(primaryIndex);
for (const [key, file] of originalIndex) clientFileIndex.set(key, file);
const missing = textureReferences.filter(reference => {
  const normalized = normalizeSourceTextureReference(reference);
  return normalized.status !== 'NORMALIZED' || !originalIndex.has(normalized.key);
});
if (missing.length) throw new Error(`Original ${slug} texture references unresolved (${missing.length}/${textureReferences.length}): ${missing.slice(0, 12).join(', ')}`);

const snapshot = JSON.parse(fs.readFileSync(snapshotFile, 'utf8'));
const mapName = snapshot.field?.name ?? slug;
const stagingDir = path.join(path.dirname(outputDir), `.stage-export-${slug}-${process.pid}-${Date.now()}`);
fs.mkdirSync(path.dirname(outputDir), {recursive: true});
fs.mkdirSync(stagingDir, {recursive: false});
const directoryBytes = directory => fs.readdirSync(directory, {withFileTypes: true}).reduce((sum, entry) => {
  const entryPath = path.join(directory, entry.name);
  return sum + (entry.isDirectory() ? directoryBytes(entryPath) : fs.statSync(entryPath).size);
}, 0);
try {
  const metadata = exportStage({
    stage,
    sourceFile,
    outputDir: stagingDir,
    mapId: slug,
    mapName,
    clientFileIndex,
    textureRoot: originalRoot
  });
  if (metadata.missingTextures.length) throw new Error(`Export generated ${metadata.missingTextures.length} missing or undecodable texture references: ${JSON.stringify(metadata.missingTextures.slice(0, 20))}`);
  // GLB embeds the PNG image bufferViews; the intermediate PNG files only
  // duplicate the same payload and are unnecessary in the runtime package.
  fs.rmSync(path.join(stagingDir, 'textures'), {recursive: true, force: true});
  const glbPath = path.join(stagingDir, 'stage.glb');
  const glbBytes = fs.readFileSync(glbPath);
  const result = {
    schemaVersion: 1,
    identity: {slug, publicPwebId: snapshot.field?.id ?? null, name: mapName},
    source: path.relative(root, sourceFile).replaceAll('\\', '/'),
    originalRoot: path.relative(root, originalRoot).replaceAll('\\', '/'),
    cellIndexStatus: stage.layout.cellIndexStatus,
    cellIndexError: stage.layout.cellIndexError,
    textureReferences: textureReferences.length,
    texturesExported: metadata.textureCount,
    glbBytes: glbBytes.length,
    glbSha256: crypto.createHash('sha256').update(glbBytes).digest('hex'),
    totalOutputBytes: 0
  };
  const auditPath = path.join(stagingDir, 'source-audit.json');
  fs.writeFileSync(auditPath, JSON.stringify(result, null, 2) + '\n');
  result.totalOutputBytes = directoryBytes(stagingDir);
  fs.writeFileSync(auditPath, JSON.stringify(result, null, 2) + '\n');
  let backupDir = null;
  if (fs.existsSync(outputDir)) {
    backupDir = path.join(path.dirname(outputDir), `.stage-export-${slug}-previous-${process.pid}-${Date.now()}`);
    fs.renameSync(outputDir, backupDir);
  }
  try {
    fs.renameSync(stagingDir, outputDir);
  } catch (error) {
    if (backupDir && fs.existsSync(backupDir) && !fs.existsSync(outputDir)) fs.renameSync(backupDir, outputDir);
    throw error;
  }
  if (backupDir) fs.rmSync(backupDir, {recursive: true, force: true});
  console.log(JSON.stringify({...result, outputDir: path.relative(root, outputDir).replaceAll('\\', '/')}, null, 2));
} catch (error) {
  fs.rmSync(stagingDir, {recursive: true, force: true});
  throw error;
}
