import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {parseStageSmd} from '../priston-data/stage-height.mjs';

const root = path.resolve(fileURLToPath(new URL('../..', import.meta.url)));
const rows = [];
for (const [mapId, stem] of [[0, 'fore-3'], [1, 'fore-2'], [2, 'fore-1']]) {
  const source = path.join(root, 'bin/Client/Field/forest', `${stem}.smd`);
  const stage = parseStageSmd(source);
  const materials = stage.materials.map((material, index) => {
    const faces = stage.faces.filter(face => face.materialIndex === index);
    if (!faces.length || material.textureNames.length) return null;
    return {
      sourceMaterialIndex: index,
      faceCount: faces.length,
      textureStages: [],
      lpTexLink: [...new Set(faces.map(face => face.textureLinkPointer))],
      sourceFaces: faces.slice(0, 8).map(face => ({index: face.index, indices: face.indices, normal: face.normal})),
      conclusion: 'SOURCE_FACE_HAS_NO_TEXTURE_STAGE; runtime white material is intentional source state',
    };
  }).filter(Boolean);
  rows.push({mapId, field: stem, whiteSurfaceMaterials: materials});
}
const output = path.join(root, 'tools/asset-research/output/map-white-surface-forensics.json');
fs.writeFileSync(output, JSON.stringify({maps: rows, generatedAt: new Date().toISOString()}, null, 2) + '\n');
console.log(JSON.stringify({maps: rows.length, materials: rows.reduce((n, row) => n + row.whiteSurfaceMaterials.length, 0)}, null, 2));
