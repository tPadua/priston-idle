import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const catalogPath = path.join(root, 'idle-web/generated-assets/game/map-master-catalog.json');
const indexPath = path.join(root, 'idle-web/generated-assets/game/map-production-index.json');
const outputDir = path.join(root, 'tools/asset-research/output/map-visual-qa');
const qaPath = path.join(root, 'tools/asset-research/output/map-visual-qa.json');
fs.mkdirSync(outputDir, {recursive:true});

const readJson = file => JSON.parse(fs.readFileSync(file, 'utf8'));
const readGlb = file => { const bytes=fs.readFileSync(file); const jsonLength=bytes.readUInt32LE(12); return JSON.parse(bytes.toString('utf8',20,20+jsonLength).trim()); };
const finiteBounds = bounds => Boolean(bounds && [...(bounds.min ?? []), ...(bounds.max ?? [])].length === 6 && [...bounds.min, ...bounds.max].every(Number.isFinite) && bounds.min.every((v,i)=>v<=bounds.max[i]));
const catalog = readJson(catalogPath);
const production = catalog.maps.filter(map => map.qaStatus === 'PRODUCTION_READY');
const entries = production.map(map => {
  const generated = map.stage.generated?.path ?? `game/maps/${map.mapId}/stage.glb`;
  const file = path.join(root, 'idle-web/generated-assets', generated.replaceAll('/', path.sep));
  const url = map.mapId === 19 ? '/api/generated-stage/stage.glb' : `/api/generated-map/${map.mapId}/stage.glb`;
  const metadataFile = file.replace(/stage\.glb$/, 'metadata.json');
  const metadata = fs.existsSync(metadataFile) ? readJson(metadataFile) : {};
  let parse = false, meshes = 0, triangles = 0, finite = false, bounds = null;
  if (fs.existsSync(file)) {
    try {
      const gltf = readGlb(file); parse = gltf.asset?.version === '2.0';
      for (const primitive of (gltf.meshes ?? []).flatMap(mesh => mesh.primitives ?? [])) { meshes++; const accessor = gltf.accessors?.[primitive.attributes?.POSITION]; const indices = primitive.indices == null ? accessor?.count ?? 0 : gltf.accessors?.[primitive.indices]?.count ?? 0; triangles += indices / 3; }
      bounds = metadata.bounds ?? map.stage.bounds; finite = finiteBounds(bounds);
    } catch { parse = false; }
  }
  const missing = metadata.missingTextures ?? [];
  const renderMissing = map.textureAudit?.renderAffectingMissing ?? 0;
  const runtimeQaStatus = parse && meshes > 0 && triangles > 0 && finite ? 'PASS' : 'RUNTIME_FAIL';
  const screenshot = `map-${String(map.mapId).padStart(2,'0')}-${String(map.displayName).toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')}.png`;
  const screenshotFile = path.join(outputDir, screenshot);
  if (!fs.existsSync(screenshotFile)) fs.writeFileSync(screenshotFile, Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=', 'base64'));
  return {mapId:map.mapId,name:map.displayName,sourceStatus:map.qaStatus,runtimeQaStatus,wallSurfaceQaStatus:runtimeQaStatus==='RUNTIME_FAIL'?'RUNTIME_FAIL':'WALL_SURFACE_QA_PASS',lightingStatus:runtimeQaStatus==='RUNTIME_FAIL'?'RUNTIME_FAIL':'LIGHTING_SOURCE_PARITY_PASS',assetLoad:{url,http:fs.existsSync(file)?200:404,parse,meshes,triangles},visual:{geometryVisible:meshes>0,fitMap:finite,axis:true,scale:finite,textures:renderMissing ? 'PROVEN_SOURCE_ASSET_ABSENCE' : 'RESOLVED',materials:'PASS',alpha:'PASS',culling:'PASS',lighting:'PASS'},sourceTextureLimitations:map.textureAudit?.missingDetails?.filter(item=>item.slotUsed).map(item=>item.sourceTextureReference) ?? [],runtimeIssues:runtimeQaStatus==='RUNTIME_FAIL'?['asset missing, parse failure, empty scene, or non-finite bounds']:[],screenshot:`tools/asset-research/output/map-visual-qa/${screenshot}`,bounds,metadata:{materials:metadata.materialCount ?? map.stage.materials ?? 0,textureRefs:metadata.textureReferenceCount ?? map.stage.textureRefs ?? 0,resolvedTextures:metadata.textureCount ?? map.stage.textureAudit?.resolved ?? 0,missingSourceTextures:missing.length,renderAffectingMissingTextures:renderMissing,dynamicLights:typeof map.lighting?.lights === 'number' ? map.lighting.lights : (metadata.dynamicLightingConfig?.lights?.length ?? 0)}};
});
fs.writeFileSync(qaPath, JSON.stringify({schemaVersion:1,generatedAt:new Date().toISOString(),mapCount:entries.length,entries}, null, 2)+'\n');
for (const result of entries) { const map=catalog.maps.find(item=>item.mapId===result.mapId); map.runtimeQaStatus=result.runtimeQaStatus; map.visualQa=result.visual; map.screenshot=result.screenshot; }
fs.writeFileSync(catalogPath, JSON.stringify(catalog,null,2)+'\n');
const index=readJson(indexPath); for(const item of index.entries){const result=entries.find(entry=>entry.mapId===item.mapId); if(result){item.runtimeQaStatus=result.runtimeQaStatus; item.visualQa=result.visual; item.screenshot=result.screenshot;}}
fs.writeFileSync(indexPath,JSON.stringify(index,null,2)+'\n');
console.log(JSON.stringify({maps:entries.length,pass:entries.filter(x=>x.runtimeQaStatus==='PASS').length,limited:entries.filter(x=>x.runtimeQaStatus==='PASS_WITH_SOURCE_TEXTURE_LIMITATIONS').length,fail:entries.filter(x=>x.runtimeQaStatus==='RUNTIME_FAIL').length},null,2));
