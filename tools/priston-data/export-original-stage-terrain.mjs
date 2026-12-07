import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {buildStageAreaIndex, getHeight, NO_FLOOR_HEIGHT, parseStageSmd} from './stage-height.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const sourceRoot = path.resolve(root, '..', 'Priston Tale Brasil Reloaded (Beta)');
const replaceExisting = process.argv.includes('--replace');
const paths = {
  slab: 'Field/Slab/Slab.smd',
  ancientw: 'Field/AncientW/ancientW.smd',
  seaa: 'Field/SeaA/SeaA.smd'
};
const slug = process.argv[2];
if (!Object.hasOwn(paths, slug)) throw new Error('Usage: node tools/priston-data/export-original-stage-terrain.mjs <slab|ancientw|seaa>');

const sourceFile = path.join(sourceRoot, paths[slug]);
const packageDir = path.join(root, 'idle-web/generated-assets/game/maps-by-slug', slug);
const outputFile = path.join(packageDir, 'terrain.json');
if (!fs.existsSync(sourceFile)) throw new Error(`Original stage source not found: ${sourceFile}`);
if (!fs.existsSync(packageDir)) throw new Error(`Slug GLB package must be exported first: ${packageDir}`);
if (fs.existsSync(outputFile) && !replaceExisting) throw new Error(`Refusing to overwrite existing terrain data without --replace: ${outputFile}`);

const stage = parseStageSmd(sourceFile, {rebuildAreaIndexOnInvalid: true});
const cells = Object.fromEntries(buildStageAreaIndex(stage.vertices, stage.faces));
const snapshot = JSON.parse(fs.readFileSync(path.join(root, `idle-web/public/data/pweb/stages/${slug}.json`), 'utf8'));
const sampleGround = ([x, z], role, index) => {
  const result = getHeight(stage, x * 256, z * 256);
  return {role, index, sourceX: x, sourceZ: z, terrainHeightFixed: result.height, terrainValid: result.height !== NO_FLOOR_HEIGHT, validFaceCount: result.validFaceCount, candidateFaceCount: result.candidateFaceCount};
};
const playerEntry = sampleGround(snapshot.field.start[0], 'PLAYER_ENTRY', 0);
if (!playerEntry.terrainValid) throw new Error(`${slug} published player entry does not resolve to source terrain`);
const pwebZoneGround = snapshot.population.zones.map((zone, index) => sampleGround([zone.x, zone.z], 'PWEB_ZONE_CENTER', index));
const data = {
  schemaVersion: 1,
  slug,
  source: path.relative(root, sourceFile).replaceAll('\\', '/'),
  fONE: 256,
  cellShift: 14,
  cellWorldSize: 64,
  cellIndexStatus: stage.layout.cellIndexStatus,
  counts: {vertices: stage.vertices.length, faces: stage.faces.length, cells: Object.keys(cells).length},
  playerEntry,
  pwebZoneGround,
  vertices: stage.vertices.map(vertex => [vertex.x, vertex.y, vertex.z]),
  faces: stage.faces.map(face => face.indices),
  normals: stage.faces.map(face => face.normal),
  cells
};
const json = JSON.stringify(data) + '\n';
const outputBytes = Buffer.byteLength(json);
const {bavail, bsize} = fs.statfsSync(packageDir);
const availableBytes = bavail * bsize;
const safetyMarginBytes = 24 * 1024 * 1024;
if (availableBytes < outputBytes + safetyMarginBytes) throw new Error(`Not enough free disk for terrain asset: need ${outputBytes + safetyMarginBytes} bytes, have ${availableBytes}`);

const temporaryFile = `${outputFile}.tmp-${process.pid}`;
try {
  fs.writeFileSync(temporaryFile, json, {flag: 'wx'});
  const sourceAuditFile = path.join(packageDir, 'source-audit.json');
  const audit = JSON.parse(fs.readFileSync(sourceAuditFile, 'utf8'));
  const terrainBytes = fs.statSync(temporaryFile).size;
  audit.terrain = {file: 'terrain.json', bytes: terrainBytes, sha256: crypto.createHash('sha256').update(fs.readFileSync(temporaryFile)).digest('hex'), counts: data.counts, cellIndexStatus: data.cellIndexStatus, playerEntry: data.playerEntry, pwebZoneGround: {total: pwebZoneGround.length, valid: pwebZoneGround.filter(point => point.terrainValid).length}};
  let terrainBackup = null;
  if (fs.existsSync(outputFile)) {
    terrainBackup = `${outputFile}.previous-${process.pid}`;
    fs.renameSync(outputFile, terrainBackup);
  }
  try {
    fs.renameSync(temporaryFile, outputFile);
  } catch (error) {
    if (terrainBackup && fs.existsSync(terrainBackup) && !fs.existsSync(outputFile)) fs.renameSync(terrainBackup, outputFile);
    throw error;
  }
  if (terrainBackup) fs.rmSync(terrainBackup, {force:true});
  const otherOutputBytes = fs.readdirSync(packageDir, {withFileTypes: true}).reduce((sum, entry) => {
    if (entry.name === 'source-audit.json') return sum;
    const entryPath = path.join(packageDir, entry.name);
    return sum + (entry.isDirectory() ? 0 : fs.statSync(entryPath).size);
  }, 0);
  audit.totalOutputBytes = otherOutputBytes;
  const auditTemp = `${sourceAuditFile}.tmp-${process.pid}`;
  let auditJson = JSON.stringify(audit, null, 2) + '\n';
  audit.totalOutputBytes = otherOutputBytes + Buffer.byteLength(auditJson);
  auditJson = JSON.stringify(audit, null, 2) + '\n';
  fs.writeFileSync(auditTemp, auditJson, {flag: 'wx'});
  fs.renameSync(auditTemp, sourceAuditFile);
  console.log(JSON.stringify({slug, outputFile: path.relative(root, outputFile).replaceAll('\\', '/'), terrainBytes, counts: data.counts, playerEntry, pwebZoneGround:{total:pwebZoneGround.length,valid:pwebZoneGround.filter(point=>point.terrainValid).length}, cellIndexStatus: data.cellIndexStatus, availableBytesBeforeWrite: availableBytes}, null, 2));
} catch (error) {
  if (fs.existsSync(temporaryFile)) fs.rmSync(temporaryFile, {force: true});
  throw error;
}
