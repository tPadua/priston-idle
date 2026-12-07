import {createSourceStageTerrain} from '../source-stage-terrain.mjs';

export function resolveStageTerrainData({mapId, explicitData = null, map19Data = null, map2Data = null}) {
  if (explicitData) return explicitData;
  if (mapId === 19) return map19Data;
  if (mapId === 2) return map2Data;
  return null;
}

export function createStageTerrainBinding(options) {
  const data = resolveStageTerrainData(options);
  return {
    data,
    terrain: data ? createSourceStageTerrain(data) : undefined,
    source: data?.slug ?? data?.source ?? `unsupported map ${options.mapId}`
  };
}
