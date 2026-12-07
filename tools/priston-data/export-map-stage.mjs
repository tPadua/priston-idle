import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {parseStageSmd} from './stage-height.mjs';
import {exportStage} from './export-stage19.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const mapId = Number(process.argv[2]);
if (!Number.isInteger(mapId) || mapId < 0 || mapId > 44) throw new Error('Usage: node tools/priston-data/export-map-stage.mjs <mapId 0..44>');

const catalog = JSON.parse(fs.readFileSync(path.join(root, 'tools/asset-research/output/map-master-catalog.json'), 'utf8'));
const map = catalog.maps.find(row => row.mapId === mapId);
if (!map) throw new Error(`map ${mapId} is absent from the canonical map catalog`);

const sourceFile = path.join(root, map.stageSourcePath);
const stage = parseStageSmd(sourceFile);
const outputDir = path.join(root, 'idle-web/generated-assets/game/maps', String(mapId));
const metadata = exportStage({stage, sourceFile, outputDir, mapId, mapName: map.displayName});
console.log(JSON.stringify({mapId, mapName: map.displayName, sourceFile: path.relative(root, sourceFile).replaceAll('\\', '/'), outputDir: path.relative(root, outputDir).replaceAll('\\', '/'), glb: metadata.glb, materialStagesVersion: metadata.materialStagesVersion, missingTextures: metadata.missingTextures}, null, 2));
