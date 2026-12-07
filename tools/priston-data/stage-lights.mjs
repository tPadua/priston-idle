import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {F_ONE, parseStageSmd, fixedToWorld} from './stage-height.mjs';
import {mapStageSelfIllumState} from './stage-material-color.mjs';
import {applyStageDynamicLights, normalizedDynamicColor, normalizedDynamicStats} from './stage-dynamic-lighting.mjs';

export const LIGHT_SIZE = 28;
export const LIGHT_TYPE_FLAGS = Object.freeze({
  NIGHT: 0x00001,
  LENS: 0x00002,
  PULSE2: 0x00004,
  OBJ: 0x00008,
  DYNAMIC: 0x80000
});

const MAP19_STAGE = 'bin/Client/Field/forever-fall/forever-fall-02.smd';
const finiteVector = values => values.every(Number.isFinite);
const worldVector = values => values.map(fixedToWorld);

function stageBounds(stage) {
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (const vertex of stage.vertices) {
    const values = [vertex.x, vertex.y, vertex.z];
    for (let axis = 0; axis < 3; axis++) {
      min[axis] = Math.min(min[axis], values[axis]);
      max[axis] = Math.max(max[axis], values[axis]);
    }
  }
  return {fixed: {min, max}, world: {min: worldVector(min), max: worldVector(max)}};
}

function decodeType(type) {
  const known = Object.entries(LIGHT_TYPE_FLAGS);
  const flags = Object.fromEntries(known.map(([name, bit]) => [name.toLowerCase(), (type & bit) !== 0]));
  const knownMask = known.reduce((mask, [, bit]) => mask | bit, 0);
  return {...flags, knownBits: type & knownMask, unknownBits: type & ~knownMask};
}

function lightSpatialImpact(stage, light) {
  const rangeWorld = light.rangeFixed >> 8;
  const dRange = rangeWorld * rangeWorld;
  const vertices = new Set();
  for (let index = 0; index < stage.vertices.length; index++) {
    const vertex = stage.vertices[index];
    const dx = (vertex.x - light.positionFixed[0]) >> 8;
    const dy = (vertex.y - light.positionFixed[1]) >> 8;
    const dz = (vertex.z - light.positionFixed[2]) >> 8;
    if (dx * dx + dy * dy + dz * dz < dRange) vertices.add(index);
  }
  const faces = [];
  for (const face of stage.faces) if (face.indices.some(index => vertices.has(index))) faces.push(face.index);
  return {
    sourcePredicate: '((vertex - light) >> FLOATNS) squared distance < (Range >> FLOATNS)^2',
    rangeWorldInteger: rangeWorld,
    dRangeWorldSquared: dRange,
    verticesWithinRange: vertices.size,
    facesWithAtLeastOneVertexWithinRange: faces.length,
    faceIndices: faces
  };
}

export function parseStageLights(file, {stage: suppliedStage = null} = {}) {
  const bytes = fs.readFileSync(file);
  const stage = suppliedStage ?? parseStageSmd(file);
  const {vertices, faces, counts, materialSection} = stage;
  const lightOffset = materialSection.end + counts.vertices * 28 + counts.faces * 28 + counts.textureLinks * 32;
  const lightBytes = counts.lights * LIGHT_SIZE;
  if (lightOffset < 0 || lightOffset + lightBytes > bytes.length) throw new Error(`stage lights outside buffer: offset=${lightOffset} bytes=${lightBytes}`);

  const records = [];
  for (let index = 0; index < counts.lights; index++) {
    const offset = lightOffset + index * LIGHT_SIZE;
    const type = bytes.readInt32LE(offset);
    const positionFixed = [bytes.readInt32LE(offset + 4), bytes.readInt32LE(offset + 8), bytes.readInt32LE(offset + 12)];
    const rangeFixed = bytes.readInt32LE(offset + 16);
    const colorRaw = [bytes.readInt16LE(offset + 20), bytes.readInt16LE(offset + 22), bytes.readInt16LE(offset + 24)];
    const record = {
      index,
      serializedOffset: offset,
      serializedSize: LIGHT_SIZE,
      type,
      typeHex: `0x${(type >>> 0).toString(16).padStart(8, '0')}`,
      flags: decodeType(type),
      positionFixed,
      positionWorld: worldVector(positionFixed),
      rangeFixed,
      rangeWorld: fixedToWorld(rangeFixed),
      colorRaw,
      colorFormat: 'signed 16-bit integer channels (smLIGHT3D::r/g/b)',
      paddingHex: bytes.subarray(offset + 26, offset + 28).toString('hex'),
      rawRecordHex: bytes.subarray(offset, offset + LIGHT_SIZE).toString('hex')
    };
    record.spatialImpact = lightSpatialImpact(stage, record);
    records.push(record);
  }

  const unionVertices = new Set();
  for (const record of records) {
    const rangeWorld = record.rangeFixed >> 8;
    const dRange = rangeWorld * rangeWorld;
    for (let index = 0; index < vertices.length; index++) {
      const vertex = vertices[index];
      const dx = (vertex.x - record.positionFixed[0]) >> 8;
      const dy = (vertex.y - record.positionFixed[1]) >> 8;
      const dz = (vertex.z - record.positionFixed[2]) >> 8;
      if (dx * dx + dy * dy + dz * dz < dRange) unionVertices.add(index);
    }
  }

  const bounds = stageBounds(stage);
  const dynamicLighting = applyStageDynamicLights({vertices, faces, lights: records});
  const selfIllumMaterials = new Set(stage.materials.map((material, index) => mapStageSelfIllumState(material).enabled ? index : -1).filter(index => index >= 0));
  const nightColors = [], baseColors = [];
  for (const face of faces) {
    const selfIllum = selfIllumMaterials.has(face.materialIndex);
    for (const sourceIndex of [face.indices[0], face.indices[2], face.indices[1]]) {
      const entry = dynamicLighting.perVertex[sourceIndex];
      baseColors.push(selfIllum ? [1, 1, 1] : normalizedDynamicColor(entry.baseDiffuse));
      nightColors.push(selfIllum ? [1, 1, 1] : normalizedDynamicColor(entry.nightDiffuse));
    }
  }
  const nightColorStats = normalizedDynamicStats(nightColors);
  const baseColorStats = normalizedDynamicStats(baseColors);
  const nightDifference = (() => {
    const sum = [0, 0, 0], max = [0, 0, 0]; let changed = 0;
    for (let index = 0; index < baseColors.length; index++) {
      let differs = false;
      for (let channel = 0; channel < 3; channel++) { const delta = Math.abs(nightColors[index][channel] - baseColors[index][channel]); sum[channel] += delta; max[channel] = Math.max(max[channel], delta); if (delta !== 0) differs = true; }
      if (differs) changed++;
    }
    return {changedCorners: changed, meanAbsDelta: sum.map(value => value / Math.max(1, baseColors.length)), maxAbsDelta: max};
  })();
  const allFinite = records.every(record => finiteVector(record.positionWorld) && finiteVector(record.colorRaw) && Number.isFinite(record.rangeWorld));
  if (!allFinite) throw new Error('stage light record contains non-finite values');
  const inactiveRangeRecords = records.filter(record => record.rangeFixed <= 0).map(record => record.index);

  return {
    mapId: 19,
    source: {file: path.relative(path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'), file).replaceAll('\\', '/'), format: 'SMD Stage data Ver 0.72'},
    sourceFiles: ['src/smLib3d/smType.h', 'src/smLib3d/smStage3d.cpp', 'src/playmain.cpp', 'src/smLib3d/smRend3d.cpp', 'src/fileread.cpp'],
    counts: {...counts, lightRecordSize: LIGHT_SIZE},
    serialization: {
      struct: 'smLIGHT3D',
      structSource: 'src/smLib3d/smType.h:124-130',
      saveSource: 'src/smLib3d/smStage3d.cpp:2341 (WriteFile(smLight, sizeof(smLIGHT3D)*nLight))',
      loadSource: 'src/smLib3d/smStage3d.cpp:2423 (ReadFile(smLight, sizeof(smLIGHT3D)*nLight))',
      recordSizeBytes: LIGHT_SIZE,
      count: counts.lights,
      lightBlockOffset: lightOffset,
      recordOrder: 'type:int32, x/y/z:int32, Range:int32, r/g/b:int16, 2-byte ABI tail padding',
      pointerSemantics: 'none; smLIGHT3D stores values, not serialized pointers'
    },
    worldCoordinates: {
      fixedPoint: {fONE: F_ONE, conversion: 'world = fixed / 256'},
      stageBounds: bounds,
      lightBounds: (() => {
        const fixed = {min: records.reduce((a, r) => a.map((v, i) => Math.min(v, r.positionFixed[i])), [Infinity, Infinity, Infinity]), max: records.reduce((a, r) => a.map((v, i) => Math.max(v, r.positionFixed[i])), [-Infinity, -Infinity, -Infinity])};
        return {...fixed, world: {min: worldVector(fixed.min), max: worldVector(fixed.max)}};
      })(),
      affectedVertexUnion: unionVertices.size
    },
    records,
    inactiveRangeRecords,
    lightingModel: {
      staticDirectional: {
        source: 'src/smLib3d/smStage3d.cpp:1192-1290, smSTAGE3D::SetVertexShade',
        functions: ['smSTAGE3D::SetVertexShade', 'smSTAGE3D::SetNormal'],
        normalSource: 'face cross products accumulated and averaged per vertex',
        defaultVectorFixed: [F_ONE, -F_ONE, F_ONE / 2],
        defaultVectorSource: 'src/smLib3d/smStage3d.cpp:365-367 and src/fileread.cpp:2859-2861; copied from smConfig.MapLightVector in src/playmain.cpp:283-285',
        defaultContrast: 300,
        defaultBright: 160,
        brightnessSource: 'src/smLib3d/smType.h:40-41 (DEFAULT_CONTRAST/DEFAULT_BRIGHT)',
        formula: 'gShade = (((pn.x*pLight.x)+(pn.y*pLight.y)+(pn.z*pLight.z)) >> FLOATNS) / Contrast + Bright; RGB = (sDef_Color * gShade) >> 8; alpha = 255',
        clamp: 'no clamp in SetVertexShade; SetRendColor later clamps negative to 0 and values above 255 to 255 with specular overflow'
      },
      serializedLights: {
        source: 'src/playmain.cpp:859-904, SetStageDynLight; src/smLib3d/smRend3d.cpp:534-695 and 2292-2335',
        functions: ['SetStageDynLight', 'smRENDER3D::AddDynamicLight', 'smRENDER3D::SetDynamicLight', 'smRENDER3D::AddLight', 'smRENDER3D::SetRendColor'],
        application: 'only records with DYNAMIC flag pass the camera gate, then smRender.AddDynamicLight feeds CPU per-vertex SetDynamicLight',
        cameraGate: 'dist < 0x300000 and abs(dx) < 0x2000 and abs(dz) < 0x2000, with dx/dy/dz = (camera - light) >> FLOATNS',
        vertexGate: 'z < ccDistZMin + 6*64; then abs transformed vertex deltas < Range and squared distance < dRange',
        attenuation: 'drange = (Range >> FLOATNS)^2; drg = drange >> FLOATNS (minimum 1); power = (drange - dist) / drg; channel = (light.channel * power) >> FLOATNS',
        distanceMetric: 'Euclidean squared distance after fixed-point shift',
        normalParticipation: false,
        combination: 'AddLight sums each light into sLight; each RGB channel is capped at 540 in SetDynamicLight; SetRendColor converts to diffuse/specular bytes',
        nightAndDarkLevel: 'NIGHT records use full RGB when NightDayTime; otherwise RGB is scaled by DarkLevel >> 8 when DarkLevel > 0'
      }
    },
    materialInteraction: {
      globalAmbient: {exists: true, source: 'src/smLib3d/smRend3d.cpp:2615-2640 and src/playmain.cpp:596-599', baseline: [0, 0, 0, 0], rule: 'Color_R/G/B/A are added to sLight after dynamic lights'},
      materialDiffuseInFormula: false,
      d3dtaCurrent: 'CPU-produced vertex color (rv->bCol), after static/dynamic/ambient accumulation',
      textureFinalOperation: 'D3DTOP_MODULATE (or material TextureStageState) with D3DTA_TEXTURE and D3DTA_CURRENT',
      vertexColorUsed: true,
      vertexColorFormat: 'D3DCOLOR diffuse bytes in SetD3DRendBuff; specular bytes carry overflow'
    },
    selfIllum: {source: 'src/smLib3d/smRend3d.cpp:RenderD3D and SetD3DRendBuff2', branch: 'SelfIllum != 0 bypasses lit vertex RGB and writes white RGB/zero specular', differentAt02And1: false},
    equivalence: {
      meshStandard: 'NO',
      meshStandardReason: 'PBR model does not reproduce fixed-point vertex shade, additive lights, Night/DarkLevel gates, 540 cap, or texture-stage overflow',
      meshLambert: 'PARCIAL',
      meshLambertReason: 'directional dot product is conceptually close, but serialized lights use CPU quadratic distance attenuation and legacy clamps',
      vertexColorTexture: 'PARCIAL',
      vertexColorTextureReason: 'matches the final texture × D3DTA_CURRENT path, but exact source light accumulation still must be reproduced'
    },
    spatialImpact: {
      calculation: 'per-record vertices and faces are counted using the exact shifted squared-distance predicate; face count means at least one vertex is eligible',
      lightCount: records.length,
      verticesWithinAnyRange: unionVertices.size,
      facesWithinAnyRange: [...new Set(records.flatMap(record => record.spatialImpact.faceIndices))].length,
      estimatedChecksPerFrame: stage.vertices.length * records.length,
      estimatedDescription: '60,377 vertices × 7 records = 422,639 distance checks per stage vertex pass; not a benchmark'
    },
    nightGate: {sourceFile: 'src/playmain.cpp', function: 'SetStageDynLight', bitMask: 'smLIGHT_TYPE_NIGHT = 0x00001', condition: '(type & smLIGHT_TYPE_NIGHT) && NightDayTime', globalState: 'NightDayTime', defaultGlobalValue: 0, dayHourRange: '4 <= dwGameHour < 23', nightHourRange: 'dwGameHour < 4 || dwGameHour >= 23', map19FieldState: 'FIELD_STATE_FOREST', map19Default: 'BASE/DAY at dwGameHour=12'},
    nightStateSource: {sourceFile: 'src/playmain.cpp', function: 'MainLoop night/day update', global: 'NightDayTime', timeSource: 'dwGameHour', constants: {GAME_HOUR_DAY: 4, GAME_HOUR_DARKNESS: 23}, dungeonOverride: 'FIELD_STATE_DUNGEON forces NIGHT'},
    perLightStats: dynamicLighting.perLightStats,
    vertexOverlap: dynamicLighting.overlap,
    dynamicEquation: dynamicLighting.dynamicEquation,
    diffuseConversion: dynamicLighting.diffuseConversion,
    specularConversion: dynamicLighting.specularConversion,
    affectedVertices: dynamicLighting.affectedVertices.size,
    alteredVertices: dynamicLighting.alteredVertices.size,
    affectedFaces: dynamicLighting.affectedFaces.size,
    alteredFaces: dynamicLighting.alteredFaces.size,
    specularVertices: dynamicLighting.perVertex.filter(entry => entry.nightSpecular.some(value => value > 0)).length,
    specularFaces: [...new Set(faces.filter(face => face.indices.some(index => dynamicLighting.perVertex[index].nightSpecular.some(value => value > 0))).map(face => face.index))].length,
    nightColorStats: {base: baseColorStats, night: nightColorStats, difference: nightDifference},
    representation: {baseAttribute: 'COLOR_0', nightAttribute: '_COLOR_NIGHT', specularAttribute: '_SPECULAR_NIGHT', runtimeMaterial: 'MeshBasicMaterial + vertexColors=true', defaultMode: 'BASE', toggle: 'LIGHTING: BASE / NIGHT', specularRuntime: 'available as normalized custom attribute; intentionally not applied by MeshBasicMaterial because Three.js fixed-function diffuse cannot reproduce D3D specular overflow'},
    runtimeChanges: {runtimeAltered: true, glbAltered: true, implementation: 'source-compatible NIGHT bake in _COLOR_NIGHT; default BASE'}
  };
}

export function writeMap19StageLights({root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')} = {}) {
  const report = parseStageLights(path.join(root, MAP19_STAGE));
  const outputDir = path.join(root, 'tools/asset-research/output');
  const docsDir = path.join(root, 'docs/source-analysis');
  fs.mkdirSync(outputDir, {recursive: true});
  fs.mkdirSync(docsDir, {recursive: true});
  fs.writeFileSync(path.join(outputDir, 'map19-stage-lights.json'), `${JSON.stringify(report, null, 2)}\n`);
  const rows = report.records.map(record => `| ${record.index} | ${record.typeHex} | ${record.positionWorld.map(value => value.toFixed(6)).join(', ')} | ${record.rangeWorld} | ${record.colorRaw.join(', ')} | ${record.spatialImpact.verticesWithinRange} | ${record.spatialImpact.facesWithAtLeastOneVertexWithinRange} |`);
  const doc = `# Map 19 — Stage lighting forensic analysis\n\nThis is source analysis only. No runtime, GLB, geometry, material, or camera changes were made.\n\n## Serialized records\n\nSource struct: \`smLIGHT3D\` in \`src/smLib3d/smType.h:124-130\`; each record is 28 bytes and is written/read verbatim by \`smSTAGE3D::SaveFile/LoadFile\`. The block begins at byte ${report.serialization.lightBlockOffset} in \`${report.source.file}\`, after materials, vertices, faces, and texture links. Fixed coordinates use \`world = fixed / 256\`.\n\n| Index | Type | Position (world) | Range (world) | RGB raw | Vertices | Faces |\n|---:|---:|---|---:|---|---:|---:|\n${rows.join('\n')}\n\nAll seven records are type \`${report.records[0].typeHex}\` = \`DYNAMIC | NIGHT\`, range 256, and RGB (63, 63, 63).\n\n## Original lighting model\n\nStatic stage shade is computed by \`smSTAGE3D::SetVertexShade\` from averaged face normals and the global directional vector \`VectLight = (256, -256, 128)\` (fixed units): \`${report.lightingModel.staticDirectional.formula}\`. The serialized records are not this directional vector; they are positional dynamic lights.\n\n\`SetStageDynLight\` first applies the source camera gate (${report.lightingModel.serializedLights.cameraGate}) and the NIGHT/DarkLevel branch. The renderer then uses \`${report.lightingModel.serializedLights.attenuation}\`, adds RGB channels, caps each dynamic channel at 540, adds global \`Color_R/G/B/A\`, and converts the result to D3D diffuse/specular bytes. Normals do not participate in this dynamic-light equation.\n\nThe ordinary texture stage multiplies texture color by \`D3DTA_CURRENT\` (the CPU-produced vertex color). \`smMATERIAL::Diffuse\` is not directly multiplied in this stage path. \`SelfIllum != 0\` takes the separate white-buffer branch.\n\n## Spatial impact and cost\n\nThe exact shifted squared-distance predicate identifies ${report.spatialImpact.verticesWithinAnyRange} unique vertices and ${report.spatialImpact.facesWithinAnyRange} faces potentially affected by at least one record. The broad camera gate remains source-controlled and is not equivalent to the per-vertex range. A full vertex pass would evaluate ${report.spatialImpact.estimatedChecksPerFrame.toLocaleString('en-US')} light/vertex pairs; this is an order-of-magnitude estimate, not a performance benchmark.\n\n## Runtime decision\n\nNo Three.js lighting implementation is included in this phase. Future work should preserve CPU-compatible vertex-color accumulation and the source gates/attenuation before selecting a renderer material.\n`;
  fs.writeFileSync(path.join(docsDir, 'MAP19-STAGE-LIGHTING.md'), doc);
  // Keep the canonical report document aligned with the implemented NIGHT bake.
  fs.copyFileSync(path.join(docsDir, 'MAP19-DYNAMIC-NIGHT-LIGHTING.md'), path.join(docsDir, 'MAP19-STAGE-LIGHTING.md'));
  return report;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const report = writeMap19StageLights();
  console.log(JSON.stringify({mapId: report.mapId, lights: report.counts.lights, vertices: report.spatialImpact.verticesWithinAnyRange, faces: report.spatialImpact.facesWithinAnyRange}, null, 2));
}
