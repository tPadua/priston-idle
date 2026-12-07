import {readFile, writeFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createPWebGroundHeightQuery} from '../../idle-web/lib/playable-v01/stage-adapter.ts';

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const golden = path.join(repo, 'tools/asset-research/pweb-public-goldens/stages/ricarten');
const world = JSON.parse(await readFile(path.join(golden, 'manifests/world.json'), 'utf8'));
const ricarten = world.find(stage => stage.id === 3 && stage.stage === 'ricarten');
if (!ricarten || ricarten.objects.length !== 14) throw new Error('expected 14 Ricarten world object references');
const stageRoot = path.join(repo, 'MAPS/RAW/PWEB_STAGE_CORPUS_V1/stages/03-ricarten');
const collision = await readFile(path.join(stageRoot, 'ricarten.collide.bin'));
const ground = createPWebGroundHeightQuery(new Uint8Array(collision.buffer, collision.byteOffset, collision.byteLength));
const mesh = JSON.parse(await readFile(path.join(stageRoot, 'ricarten.mesh.json'), 'utf8'));
const packages = [];
for (const reference of ricarten.objects) {
  const name = reference.split('/').at(-1);
  const dir = path.join(golden, 'objects', name);
  const metadata = JSON.parse(await readFile(path.join(dir, `${name}.model.json`), 'utf8'));
  const bytes = await readFile(path.join(dir, `${name}.model.bin`));
  const clip = metadata.clips.timeline;
  const x = bytes.readInt16LE(clip.offset + 6) * metadata.tScale;
  const y = bytes.readInt16LE(clip.offset + 14) * metadata.tScale;
  const z = bytes.readInt16LE(clip.offset + 22) * metadata.tScale;
  const groundY = ground.getGroundHeight(x, z);
  packages.push({reference, rootBoneSample0: {x, y, z}, groundY, rootMinusGroundY: groundY === null ? null : y - groundY, insideRicartenMeshBounds: x >= mesh.bounds.min[0] && x <= mesh.bounds.max[0] && y >= mesh.bounds.min[1] && y <= mesh.bounds.max[1] && z >= mesh.bounds.min[2] && z <= mesh.bounds.max[2]});
}
const output = {schema: 'PWEB_STAGE_OBJECT_GROUND_ANCHOR_VALIDATION_V1', source: 'Local hash-verified Ricarten PWeb public model packages and captured ricarten.collide.bin; heightAt implementation is the existing deterministic PWeb ground query. No runtime or account state.', stage: {id: 3, slug: 'ricarten'}, summary: {objects: packages.length, insideMeshBounds: packages.filter(row => row.insideRicartenMeshBounds).length, groundQueryHit: packages.filter(row => row.groundY !== null).length, groundQueryMiss: packages.filter(row => row.groundY === null).length}, packages};
await writeFile(path.join(repo, 'MAPS/REPORTS/PWEB_STAGE_OBJECT_GROUND_ANCHOR_VALIDATION_V1.json'), JSON.stringify(output, null, 2) + '\n', 'utf8');
console.log(JSON.stringify(output.summary, null, 2));
