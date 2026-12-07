// Source-compatible Map 19 dynamic/night stage lighting.
// This mirrors smRENDER3D::SetDynamicLight over the serialized smLIGHT3D
// records.  Camera gates are deliberately not part of this bake: they only
// limit work for the current view in the original renderer.

export const DYNAMIC_LIGHTING_CONFIG = Object.freeze({
  floatShift: 8,
  fixedPointScale: 256,
  channelShift: 8,
  channelClamp: 540,
  nightBit: 0x00001,
  dynamicBit: 0x80000,
  cameraDistanceGate: 0x300000,
  cameraAxisGate: 0x2000,
  nightStateSource: 'src/playmain.cpp::NightDayTime',
  nightCondition: '(type & smLIGHT_TYPE_NIGHT) && NightDayTime',
  source: 'src/playmain.cpp::SetStageDynLight + src/smLib3d/smRend3d.cpp::SetDynamicLight'
});

const truncDiv = (value, divisor) => divisor === 0 ? 0 : Math.trunc(value / divisor);
const clampByte = value => Math.max(0, Math.min(255, Number.isFinite(value) ? Math.trunc(value) : 0));
const clampRgb = rgb => rgb.slice(0, 3).map(clampByte);
const sum3 = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const anyNonZero = values => values.some(value => value !== 0);
const equal3 = (a, b) => a.every((value, index) => value === b[index]);

/** Decode the source per-vertex dynamic contribution without early floats. */
export function calculateStageDynamicLightContribution(vertex, light, config = DYNAMIC_LIGHTING_CONFIG) {
  const shift = config.floatShift;
  const dx = (vertex.x - light.positionFixed[0]) >> shift;
  const dy = (vertex.y - light.positionFixed[1]) >> shift;
  const dz = (vertex.z - light.positionFixed[2]) >> shift;
  const distanceSquared = dx * dx + dy * dy + dz * dz;
  const rangeWorld = light.rangeFixed >> shift;
  const dRange = rangeWorld * rangeWorld;
  const affected = distanceSquared < dRange;
  if (!affected) return {affected: false, dx, dy, dz, distanceSquared, rangeWorld, dRange, drg: dRange >> shift || 1, power: 0, contribution: [0, 0, 0]};
  const drg = (dRange >> shift) || 1;
  const power = truncDiv(dRange - distanceSquared, drg);
  const contribution = light.colorRaw.slice(0, 3).map(channel => (channel * power) >> config.channelShift);
  return {affected: true, dx, dy, dz, distanceSquared, rangeWorld, dRange, drg, power, contribution};
}

/** Convert source sLight to D3D diffuse/specular bytes exactly as SetRendColor. */
export function convertStageDynamicColor(accumulated) {
  const diffuse = [], specular = [];
  for (const value of accumulated.slice(0, 3)) {
    let col = value, spe = 0;
    if (col < 0) { col = 0; spe = 0; }
    if (col > 255) { spe = col - 256; col = 255; }
    if (spe > 255) spe = 255;
    diffuse.push(col);
    specular.push(spe);
  }
  return {diffuse, specular};
}

function faceSetForVertices(faces, vertexSet) {
  const result = new Set();
  for (const face of faces) if (face.indices.some(index => vertexSet.has(index))) result.add(face.index);
  return result;
}

/** Apply all NIGHT lights in serialized order to the source vertex domain. */
export function applyStageDynamicLights({vertices, faces, lights, config = DYNAMIC_LIGHTING_CONFIG} = {}) {
  if (!Array.isArray(vertices) || !Array.isArray(faces) || !Array.isArray(lights)) throw new Error('dynamic stage lighting requires vertices, faces and lights');
  const perVertex = vertices.map((vertex, sourceIndex) => {
    const baseRaw = (vertex.sourceColor ?? [255, 255, 255, 255]).slice(0, 3).map(value => Number.isFinite(value) ? Math.trunc(value) : 0);
    const base = convertStageDynamicColor(baseRaw);
    let accumulated = [...baseRaw];
    const lightResults = lights.map(light => calculateStageDynamicLightContribution(vertex, light, config));
    for (const result of lightResults) {
      if (!result.affected) continue;
      accumulated = sum3(accumulated, result.contribution).map(value => Math.min(config.channelClamp, value));
    }
    const night = convertStageDynamicColor(accumulated);
    const altered = !equal3(base.diffuse, night.diffuse) || !equal3(base.specular, night.specular);
    return {sourceIndex, baseRaw, baseDiffuse: base.diffuse, baseSpecular: base.specular, lightResults, accumulated, nightDiffuse: night.diffuse, nightSpecular: night.specular, altered};
  });

  const perLightStats = lights.map((light, lightIndex) => {
    const results = perVertex.map(entry => entry.lightResults[lightIndex]);
    const affectedVertices = new Set(results.flatMap((result, index) => result.affected ? [index] : []));
    const contributing = results.filter(result => anyNonZero(result.contribution));
    const facesAffected = faceSetForVertices(faces, affectedVertices);
    const maxContribution = [0, 1, 2].map(channel => results.reduce((max, result) => Math.max(max, result.contribution[channel]), 0));
    const meanContribution = [0, 1, 2].map(channel => contributing.length ? contributing.reduce((sum, result) => sum + result.contribution[channel], 0) / contributing.length : 0);
    const specularProducingVertices = perVertex.reduce((count, entry, index) => count + (results[index].affected && anyNonZero(results[index].contribution) && anyNonZero(entry.nightSpecular) ? 1 : 0), 0);
    return {lightIndex, sourceVerticesAffected: affectedVertices.size, sourceVerticesWithNonZeroContribution: contributing.length, facesAffected: facesAffected.size, maxContribution, meanContribution, specularProducingVertices};
  });

  const overlap = {zero: 0, one: 0, two: 0, threePlus: 0};
  for (const entry of perVertex) {
    const count = entry.lightResults.filter(result => result.affected).length;
    if (count === 0) overlap.zero++;
    else if (count === 1) overlap.one++;
    else if (count === 2) overlap.two++;
    else overlap.threePlus++;
  }
  const alteredVertices = new Set(perVertex.filter(entry => entry.altered).map(entry => entry.sourceIndex));
  const affectedVertices = new Set(perVertex.flatMap(entry => entry.lightResults.some(result => result.affected) ? [entry.sourceIndex] : []));
  return {
    config,
    perVertex,
    perLightStats,
    overlap,
    affectedVertices,
    alteredVertices,
    affectedFaces: faceSetForVertices(faces, affectedVertices),
    alteredFaces: faceSetForVertices(faces, alteredVertices),
    dynamicEquation: 'dx=(vertex-fixedLight)>>8; dist=dx²+dy²+dz²; drange=(Range>>8)²; power=trunc((drange-dist)/(drange>>8)); contribution=(channel*power)>>8',
    diffuseConversion: 'SetRendColor: col<0 -> diffuse 0/specular 0; col>255 -> diffuse 255/specular min(255,col-256); otherwise diffuse=col/specular=0',
    specularConversion: 'SetRendColor overflow byte: specular=max(0,min(255,col-256))',
    cameraGates: {source: 'src/playmain.cpp::SetStageDynLight + src/smLib3d/smRend3d.cpp::SetDynamicLight', performanceOnly: true, ignoredForBake: true}
  };
}

export const normalizedDynamicColor = color => color.slice(0, 3).map(value => clampByte(value) / 255);
export const normalizedDynamicStats = colors => {
  const finite = colors.map(color => color.map(value => Number.isFinite(value) ? value : 0));
  const min = [0, 1, 2].map(channel => finite.reduce((value, color) => Math.min(value, color[channel]), Infinity));
  const max = [0, 1, 2].map(channel => finite.reduce((value, color) => Math.max(value, color[channel]), -Infinity));
  const mean = [0, 1, 2].map(channel => finite.reduce((sum, color) => sum + color[channel], 0) / Math.max(1, finite.length));
  const blackCount = finite.filter(color => color.every(value => value === 0)).length;
  const whiteCount = finite.filter(color => color.every(value => value === 1)).length;
  return {count: finite.length, min, max, mean, blackCount, whiteCount, intermediateCount: finite.length - blackCount - whiteCount};
};

