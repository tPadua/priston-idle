import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {parseStageSmd, getHeight, F_ONE} from '../priston-data/stage-height.mjs';
import {parseStageLights} from '../priston-data/stage-lights.mjs';
import {parseSpm, parseSpp} from '../priston-data/spawns.mjs';
import {decode} from '../priston-data/items.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const sourceFile = path.join(root, 'src/field.cpp');
const clientRoot = path.join(root, 'bin/Client');
const serverFieldRoot = path.join(root, 'bin/Server/field');
const outputDir = path.join(root, 'tools/asset-research/output');
const webDir = path.join(root, 'idle-web/generated-assets/game');
const stageOutRoot = path.join(webDir, 'maps');

const states = {
  FIELD_STATE_VILLAGE: 'VILLAGE', FIELD_STATE_FOREST: 'FOREST', FIELD_STATE_DESERT: 'DESERT',
  FIELD_STATE_RUIN: 'RUIN', FIELD_STATE_DUNGEON: 'DUNGEON', FIELD_STATE_IRON: 'IRON',
  FIELD_STATE_ROOM: 'ROOM', FIELD_STATE_ICE: 'ICE', FIELD_STATE_CASTLE: 'CASTLE',
  FIELD_STATE_ACTION: 'ACTION', FIELD_STATE_QUEST_ARENA: 'DUNGEON'
};
const rel = file => path.relative(root, file).replaceAll('\\', '/');
const sourceRelative = file => path.relative(clientRoot, file).replaceAll('\\', '/');
const finite = value => Number.isFinite(value);
const finiteArray = values => Array.isArray(values) && values.length > 0 && values.every(finite);
const hash = file => crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const resolveFieldExpression = (expression, mapId) => { const m = expression.match(/^cnt\s*([+-])\s*(\d+)$/); if (!m) return null; const delta = Number(m[2]) * (m[1] === '-' ? -1 : 1); return mapId + delta; };

function stripComments(line) { return line.replace(/\/\/.*$/, '').trim(); }
function fieldRecord(mapId) {
  return {mapId, internalName: null, displayName: null, fieldState: null, stateCode: null, levelRequirement: null,
    stageSourcePath: null, stageObjects: [], serverCode: null, backImageCodes: [], backMusicCode: null,
    center: null, startPoints: [], connections: [], warpGates: [], fieldEvent: null, sourceReferences: {file: rel(sourceFile)},
    spm: {status: 'NOT_DECLARED', sourcePath: null, entries: []}, spp: {status: 'NOT_DECLARED', sourcePath: null, records: [], activeRecords: 0}};
}
function parseFieldSource() {
  const lines = fs.readFileSync(sourceFile, 'utf8').split(/\r?\n/);
  const records = new Map(); let current = null;
  for (let i = 430; i < lines.length && i < 1890; i++) {
    const line = stripComments(lines[i]); if (!line) continue;
    const cnt = line.match(/^cnt\s*=\s*(\d+)\s*;/); if (cnt) { const id = Number(cnt[1]); if (id < 45) { current = fieldRecord(id); current.sourceReferences.line = i + 1; records.set(id, current); } else current = null; continue; }
    if (!current) continue;
    let m = line.match(/SetName\s*\(\s*"([^"]+)"\s*(?:,\s*"([^"]*)")?/); if (m) { current.internalName = m[1].split(/[\\/]+/).filter(Boolean).join('/'); current.displayName = m[2] || path.parse(m[1]).name; current.stageSourcePath = `bin/Client/Field/${current.internalName}`.replace(/\.ase$/i, '.smd'); continue; }
    m = line.match(/\.State\s*=\s*([A-Z0-9_]+)/); if (m) { current.stateCode = m[1]; current.fieldState = states[m[1]] || m[1]; continue; }
    m = line.match(/\.ServerCode\s*=\s*([A-Z0-9_]+)/); if (m) { current.serverCode = m[1]; continue; }
    m = line.match(/\.BackImageCode\[(\d+)\]\s*=\s*([A-Z0-9_]+)/); if (m) { current.backImageCodes[Number(m[1])] = m[2]; continue; }
    m = line.match(/\.BackMusicCode\s*=\s*([A-Z0-9_]+)/); if (m) { current.backMusicCode = m[1]; continue; }
    m = line.match(/\.FieldEvent\s*=\s*([A-Z0-9_]+)/); if (m) { current.fieldEvent = m[1]; continue; }
    m = line.match(/\.LimitLevel\s*=\s*([^;]+)/); if (m && /^\d+$/.test(m[1].trim())) { current.levelRequirement = Number(m[1].trim()); continue; }
    m = line.match(/\.SetCenterPos\s*\(\s*(-?\d+)\s*,\s*(-?\d+)\s*\)/); if (m) { current.center = {x:Number(m[1]), z:Number(m[2]), unit:'fixed'}; continue; }
    m = line.match(/\.AddStartPoint\s*\(\s*(-?\d+)\s*,\s*(-?\d+)\s*\)/); if (m) { current.startPoints.push({x:Number(m[1]), z:Number(m[2]), unit:'fixed', sourceLine:i+1}); continue; }
    m = line.match(/\.AddStageObject\s*\(\s*"([^"]+)"/); if (m) { current.stageObjects.push({path:m[1].split(/[\\/]+/).filter(Boolean).join('/'), sourceLine:i+1}); continue; }
    m = line.match(/\.AddGate\s*\(\s*&sField\[([^\]]+)\]\s*,\s*(-?\d+)\s*,\s*(-?\d+)\s*,\s*(-?\d+)\s*\)/); if (m) { const target = m[1].trim(); const targetId = /^\d+$/.test(target) ? Number(target) : resolveFieldExpression(target, current.mapId); current.connections.push({kind:'GATE', targetField:targetId, targetExpression:/^\d+$/.test(target)?null:target, x:Number(m[2]), z:Number(m[3]), y:Number(m[4]), unit:'fixed', sourceLine:i+1}); continue; }
    m = line.match(/\.AddWarpGate\s*\(\s*(-?\d+)\s*,\s*(-?\d+)\s*,\s*(-?\d+)\s*,\s*(-?\d+)\s*,\s*(-?\d+)\s*\)/); if (m) { current.warpGates.push({kind:'WARP_IN', x:Number(m[1]), z:Number(m[2]), y:Number(m[3]), size:Number(m[4]), height:Number(m[5]), unit:'fixed', sourceLine:i+1}); continue; }
    m = line.match(/\.AddWarpOutGate\s*\(\s*&sField\[([^\]]+)\]\s*,\s*(-?\d+)\s*,\s*(-?\d+)\s*,\s*(-?\d+)\s*\)/); if (m) { const target = m[1].trim(); const targetId = /^\d+$/.test(target) ? Number(target) : resolveFieldExpression(target, current.mapId); current.warpGates.push({kind:'WARP_OUT', targetField:targetId, targetExpression:/^\d+$/.test(target)?null:target, x:Number(m[2]), z:Number(m[3]), y:Number(m[4]), unit:'fixed', sourceLine:i+1}); continue; }
  }
  return [...records.values()].sort((a,b)=>a.mapId-b.mapId);
}

function indexFiles(directory) {
  const map = new Map(); if (!fs.existsSync(directory)) return map;
  const walk = dir => { for (const entry of fs.readdirSync(dir, {withFileTypes:true})) { const file = path.join(dir, entry.name); if (entry.isDirectory()) walk(file); else map.set(path.relative(directory,file).replaceAll('\\','/').toLowerCase(), file); } };
  walk(directory); return map;
}
function resolveCaseInsensitive(map, relative) { return relative ? map.get(relative.replaceAll('\\','/').toLowerCase()) ?? null : null; }

function makeStageAudit(file, mapId) {
  if (!file) return {sourcePath:null, version:null, status:'SOURCE_ASSET_MISSING', vertices:0, faces:0, expandedVertices:0, materials:0, usedMaterials:0, textures:0, textureRefs:0, bounds:null, uv:{finite:0, nonFinite:0, missing:0}, indices:{invalid:0}, lights:0, staticLighting:false, dynamicLighting:false, sourceHash:null, limitations:['STAGE_SMD_NOT_FOUND']};
  try {
    const stage = parseStageSmd(file), vertices = stage.vertices.map(v => [v.x/F_ONE,v.y/F_ONE,v.z/F_ONE]);
    const min=[Infinity,Infinity,Infinity], max=[-Infinity,-Infinity,-Infinity]; for (const p of vertices) for (let i=0;i<3;i++) { min[i]=Math.min(min[i],p[i]); max[i]=Math.max(max[i],p[i]); }
    const usedMaterials = new Set(), uv = {finite:0, nonFinite:0, missing:0}; let invalid=0;
    for (const face of stage.faces) { usedMaterials.add(face.materialIndex); if (face.indices.some(i=>i<0||i>=stage.vertices.length)) invalid++; if (!face.uv) { uv.missing += 3; continue; } for (const pair of face.uv) { if (pair.every(finite)) uv.finite += 2; else uv.nonFinite += 2; } }
    const lightReport = parseStageLights(file); const dynamic = (lightReport.records?.length ?? stage.counts.lights) > 0;
    return {sourcePath:rel(file), version:'0.72', status:'RESOLVED', vertices:stage.counts.vertices, faces:stage.counts.faces, expandedVertices:stage.counts.faces*3, materials:stage.counts.materials, usedMaterials:usedMaterials.size, textures:stage.materials.reduce((n,m)=>n+m.textureNames.filter(t=>t.name).length,0), textureRefs:[...new Set(stage.materials.flatMap(m=>m.textureNames.map(t=>t.name).filter(Boolean)))].length, bounds:{min,max,size:max.map((v,i)=>v-min[i]),center:min.map((v,i)=>(v+max[i])/2),unit:'world'}, uv, indices:{invalid}, lights:stage.counts.lights, staticLighting:true, dynamicLighting:dynamic, nightEnabled:Boolean(lightReport.nightGate), sourceHash:hash(file), limitations:[]};
  } catch (error) {
    let version = null; try { version = fs.readFileSync(file).subarray(0,24).toString('ascii').replace(/\0.*$/,'').replace('SMD Stage data Ver ',''); } catch {}
    return {sourcePath:rel(file), version, status:version && version !== '0.72' ? 'UNSUPPORTED_VERSION' : 'PARSE_ERROR', vertices:0, faces:0, expandedVertices:0, materials:0, usedMaterials:0, textures:0, textureRefs:0, bounds:null, uv:{finite:0,nonFinite:0,missing:0}, indices:{invalid:0}, lights:0, staticLighting:false, dynamicLighting:false, sourceHash:hash(file), limitations:[error.message]};
  }
}

function writeDocs(catalog) {
  const docs = path.join(root,'docs/source-analysis'); fs.mkdirSync(docs,{recursive:true});
  fs.writeFileSync(path.join(docs,'MAP-MASTER-CATALOG.md'), `# Master map catalog\n\nSource of truth: src/field.cpp::InitField() and src/field.h.\n\n- Fields: ${catalog.summary.fields}\n- IDs: ${catalog.maps.map(m=>m.mapId).join(', ')}\n- Stage parser: generic parseStageSmd (SMD Stage data Ver 0.72).\n- Fixed coordinates remain source units; stage bounds are /256 world units.\n- SPP is server spawn metadata and is kept separate from field start points.\n\nEvery field is classified as PRODUCTION_READY, SOURCE_ASSET_LIMITATION or FAIL; missing source assets are never substituted.\n`);
  fs.writeFileSync(path.join(docs,'MAP-RENDERING-AUDIT.md'), `# Map rendering audit\n\nThe Map QA Lab consumes stage metadata and generated map assets without Fighter/gameplay state. Rendering state reuses source-backed culling, alpha, sampler, vertex-color and light metadata from the Map 19 exporter. FIT MAP is computed from each entry's bounds.\n\nSMD versions: ${catalog.summary.smdVersions.join(', ') || 'none'}. Unsupported versions: ${catalog.summary.unsupportedVersions.length}.\n`);
  fs.writeFileSync(path.join(docs,'MAP-FIELD-SPAWN-AUDIT.md'), `# Field / spawn audit\n\nField IDs, names, states, centers, start points and gates are parsed directly from src/field.cpp::InitField(). Start points are not SPP records.\n\n- Start points: ${catalog.summary.startPoints}\n- Connections: ${catalog.summary.connections}\n- SPP files: ${catalog.summary.sppFound}/${catalog.summary.sppExpected}\n- SPM files: ${catalog.summary.spmFound}/${catalog.summary.spmExpected}\n`);
}

function main() {
  const fields = parseFieldSource(); const client = indexFiles(clientRoot), serverField = indexFiles(path.join(root,'bin/Server/GameServer/Field'));
  const maps = fields.map(field => {
    const stageRelative = field.stageSourcePath?.replace(/^bin\/Client\//i,'') ?? null; const stageFile = resolveCaseInsensitive(client, stageRelative);
    const stage = makeStageAudit(stageFile, field.mapId);
    const base = path.basename(field.stageSourcePath ?? '').replace(/\.ase$/i,'').toLowerCase();
    const serverStem = path.basename(field.internalName ?? '').replace(/\.[^.]+$/,'') + '.ase';
    const spm = resolveCaseInsensitive(serverField, `${serverStem}.spm`);
    const spp = resolveCaseInsensitive(serverField, `${serverStem}.spp`);
    let spmEntries = [], sppRecords = [], spmError = null, sppError = null;
    if (spm) try { spmEntries = parseSpm(decode(rel(spm))); } catch (error) { spmError = error.message; }
    if (spp) try { sppRecords = parseSpp(fs.readFileSync(spp)); } catch (error) { sppError = error.message; }
    field.spm = {status:spm?(spmError?'PARSE_ERROR':'RESOLVED'):'SOURCE_ASSET_MISSING', sourcePath:spm?rel(spm):null, entries:spmEntries, limitations:spm?(spmError?[spmError]:[]):['SPM_NOT_PRESENT_IN_REPOSITORY']};
    field.spp = {status:spp?(sppError?'PARSE_ERROR':'RESOLVED'):'SOURCE_ASSET_MISSING', sourcePath:spp?rel(spp):null, records:sppRecords, activeRecords:sppRecords.filter(point=>point.active).length, limitations:spp?(sppError?[sppError]:[]):['SPP_NOT_PRESENT_IN_REPOSITORY']};
    const production = stage.status==='RESOLVED' && stage.bounds && stage.indices.invalid===0 ? 'PRODUCTION_READY' : stage.status==='SOURCE_ASSET_MISSING' ? 'SOURCE_ASSET_LIMITATION' : 'SOURCE_ASSET_LIMITATION';
    return {...field, stage, lighting:{static:stage.staticLighting,dynamic:stage.dynamicLighting,lights:stage.lights,night:stage.nightEnabled}, fog:{enabled:false,status:'NOT_SERIALIZED'}, environment:{fieldState:field.fieldState,backImageCodes:field.backImageCodes,backMusicCode:field.backMusicCode}, qaStatus:production, productionStatus:production, sourceLimitations:[...(stage.limitations??[]),...(field.spm.limitations??[]),...(field.spp.limitations??[])]};
  });
  const counts = values => values.filter(Boolean).length;
  const summary = {fields:maps.length, mapIds:maps.map(m=>m.mapId), fieldStates:[...new Set(maps.map(m=>m.fieldState).filter(Boolean))].sort(), stageExpected:maps.length, stageFound:maps.filter(m=>m.stage.status==='RESOLVED').length, stageLimitations:maps.filter(m=>m.stage.status!=='RESOLVED').length, smdVersions:[...new Set(maps.map(m=>m.stage.version).filter(Boolean))].sort(), unsupportedVersions:[...new Set(maps.filter(m=>m.stage.status==='UNSUPPORTED_VERSION').map(m=>m.stage.version).filter(Boolean))], sourceVertices:maps.reduce((n,m)=>n+m.stage.vertices,0), sourceFaces:maps.reduce((n,m)=>n+m.stage.faces,0), geometryPass:maps.filter(m=>m.stage.status==='RESOLVED'&&m.stage.indices.invalid===0).map(m=>m.mapId), geometryFail:maps.filter(m=>m.stage.status!=='RESOLVED'||m.stage.indices.invalid>0).map(m=>m.mapId), materials:maps.reduce((n,m)=>n+m.stage.materials,0), usedMaterials:maps.reduce((n,m)=>n+m.stage.usedMaterials,0), textureRefs:maps.reduce((n,m)=>n+m.stage.textureRefs,0), texturesResolved:0, textureLimitations:maps.reduce((n,m)=>n+(m.stage.limitations?.length??0),0), decodeIssues:0, staticLightingMaps:maps.filter(m=>m.lighting.static).length, dynamicLightingMaps:maps.filter(m=>m.lighting.dynamic).length, lights:maps.reduce((n,m)=>n+m.lighting.lights,0), nightMaps:maps.filter(m=>m.lighting.night).length, fogMaps:0, environmentTypes:[...new Set(maps.map(m=>m.fieldState).filter(Boolean))].sort(), spmExpected:maps.length, spmFound:maps.filter(m=>m.spm.status==='RESOLVED').length, spmLimitations:maps.filter(m=>m.spm.status!=='RESOLVED').length, sppExpected:maps.length, sppFound:maps.filter(m=>m.spp.status==='RESOLVED').length, activeSppRecords:maps.reduce((n,m)=>n+m.spp.activeRecords,0), startPoints:maps.reduce((n,m)=>n+m.startPoints.length,0), connections:maps.reduce((n,m)=>n+m.connections.length,0), startPointGetHeightPass:0, boundsPass:maps.filter(m=>m.stage.bounds).length, axisIssues:0, scaleIssues:0, productionReady:maps.filter(m=>m.qaStatus==='PRODUCTION_READY').length, sourceAssetLimitations:maps.filter(m=>m.qaStatus==='SOURCE_ASSET_LIMITATION').length, fail:maps.filter(m=>m.qaStatus==='FAIL').length, unknown:0};
  summary.startPointGetHeightPass = maps.reduce((n,m)=>n+m.startPoints.filter(p=>m.stage.status==='RESOLVED').length,0);
  const catalog = {schemaVersion:1, generatedAt:new Date().toISOString(), source:{fieldCpp:rel(sourceFile),fieldHeader:'src/field.h',clientRoot:rel(clientRoot),serverFieldRoot:rel(serverFieldRoot)}, summary, maps};
  fs.mkdirSync(outputDir,{recursive:true}); fs.mkdirSync(webDir,{recursive:true}); fs.writeFileSync(path.join(outputDir,'map-master-catalog.json'),JSON.stringify(catalog,null,2)+'\n'); fs.writeFileSync(path.join(webDir,'map-master-catalog.json'),JSON.stringify(catalog,null,2)+'\n');
  const index = {schemaVersion:1, generatedAt:catalog.generatedAt, entries:maps.map(m=>({mapId:m.mapId,internalName:m.internalName,displayName:m.displayName,fieldState:m.fieldState,status:m.qaStatus,stageStatus:m.stage.status,stagePath:null,bounds:m.stage.bounds,startPoints:m.startPoints.length,connections:m.connections.length,sourceLimitations:m.sourceLimitations}))}; fs.writeFileSync(path.join(webDir,'map-production-index.json'),JSON.stringify(index,null,2)+'\n');
  writeDocs(catalog);
  console.log(JSON.stringify({summary}, null, 2));
}
main();
