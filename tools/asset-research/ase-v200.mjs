import fs from 'node:fs';

const num = value => Number(value);
const block = (text, start) => { let depth = 0; for (let i = start; i < text.length; i++) { if (text[i] === '{') depth++; else if (text[i] === '}' && --depth === 0) return text.slice(start, i + 1); } throw Error('ASE unbalanced block'); };
const values = (line, count) => line.trim().split(/\s+/).slice(-count).map(num);

export function parseAseV200(file) {
  const text = fs.readFileSync(file, 'utf8');
  if (!/^\*3DSMAX_ASCIIEXPORT\s+200/m.test(text)) throw Error('unsupported ASE header');
  const materialList = text.match(/\*MATERIAL_LIST\s*\{/); const materials = [];
  if (materialList) { const body = block(text, materialList.index); for (const match of body.matchAll(/\*MATERIAL\s+(\d+)\s*\{([\s\S]*?)\n\s*\}/g)) { const inner = match[2]; const bitmap = inner.match(/\*BITMAP\s+"([^"]+)"/i)?.[1] ?? null; materials.push({ index: Number(match[1]), textures: bitmap ? [{ name: bitmap.replaceAll('\\', '/'), materialIndex: Number(match[1]) }] : [] }); } }
  const objects = [];
  for (const match of text.matchAll(/\*GEOMOBJECT\s*\{/g)) {
    const body = block(text, match.index); const name = body.match(/\*NODE_NAME\s+"([^"]+)"/)?.[1] ?? `Object${objects.length}`; const parent = body.match(/\*NODE_PARENT\s+"([^"]+)"/)?.[1] ?? null;
    const row0 = body.match(/\*TM_ROW0\s+([^\r\n]+)/)?.[1].trim().split(/\s+/).map(num) ?? [1,0,0]; const row1 = body.match(/\*TM_ROW1\s+([^\r\n]+)/)?.[1].trim().split(/\s+/).map(num) ?? [0,1,0]; const row2 = body.match(/\*TM_ROW2\s+([^\r\n]+)/)?.[1].trim().split(/\s+/).map(num) ?? [0,0,1]; const pos = body.match(/\*TM_POS\s+([^\r\n]+)/)?.[1].trim().split(/\s+/).map(num) ?? [0,0,0];
    const vertices = [...body.matchAll(/\*MESH_VERTEX\s+(\d+)\s+([^\r\n]+)/g)].map(m => { const v = m[2].trim().split(/\s+/).map(num); return { x: Math.round(v[0] * 256), y: Math.round(v[1] * 256), z: Math.round(v[2] * 256), nx: 0, ny: 0, nz: 0 }; });
    const faces = [...body.matchAll(/\*MESH_FACE\s+\d+:\s+A:\s*(\d+)\s+B:\s*(\d+)\s+C:\s*(\d+)[^\r\n]*?\*MESH_MTLID\s+(\d+)/g)].map(m => ({ words: [Number(m[1]), Number(m[2]), Number(m[3]), Number(m[4])], indices: [Number(m[1]), Number(m[2]), Number(m[3])], materialIndex: Number(m[4]), textureLinkPointer: 0, uv: null }));
    const tv = [...body.matchAll(/\*MESH_TVERT\s+(\d+)\s+([^\r\n]+)/g)].map(m => m[2].trim().split(/\s+/).map(num)); const tf = [...body.matchAll(/\*MESH_TFACE\s+\d+\s+(\d+)\s+(\d+)\s+(\d+)/g)].map(m => [Number(m[1]), Number(m[2]), Number(m[3])]);
    for (let i = 0; i < faces.length; i++) { const tri = tf[i]; if (tri) faces[i].uv = tri.map(index => [tv[index]?.[0] ?? 0, tv[index]?.[1] ?? 0]); }
    const matrix = [row0[0],row0[1],row0[2],0,row1[0],row1[1],row1[2],0,row2[0],row2[1],row2[2],0,pos[0],pos[1],pos[2],1];
    objects.push({ index: objects.length, name, parentName: parent, vertexCount: vertices.length, faceCount: faces.length, textureLinkCount: 0, textureLinks: [], transformKeyCounts: { rotation: 0, position: 0, scale: 0 }, rotationKeys: [], positionKeys: [], scaleKeys: [], prevRotationMatrices: [], localMatrix: { fixed: matrix.map(v => Math.round(v * 256)), values: matrix, translation: pos, scale: [row0[0], row1[1], row2[2]] }, vertices, faces, hasPhysique: false, physique: { present: false, references: [] } });
  }
  if (!objects.length) throw Error('ASE contains no GEOMOBJECT');
  return { header: { magic: '3DSMAX_ASCIIEXPORT', version: '200', objectCount: objects.length, fileSize: fs.statSync(file).size }, objects, materials, textures: materials.flatMap(material => material.textures) };
}
