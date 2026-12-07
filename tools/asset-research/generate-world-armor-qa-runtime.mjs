import fs from 'node:fs';
import path from 'node:path';
import { parseSmdV062 } from './smd-v062.mjs';

const root = path.resolve(import.meta.dirname, '../..');
const production = JSON.parse(fs.readFileSync(path.join(root, 'tools/asset-research/output/item-runtime-production-manifest.json'), 'utf8'));
const characters = JSON.parse(fs.readFileSync(path.join(root, 'idle-web/generated-assets/game/playable-character-master-catalog.json'), 'utf8'));

// QA-only sidecars: these keep the already-produced armor GLBs unchanged while
// supplying their source Physique associations to the existing character rig.
const selections = [
  { className: 'Fighter', code: 'DA118' },
  { className: 'Mechanician', code: 'DA123' },
  { className: 'Archer', code: 'DA123' },
  { className: 'Atalanta', code: 'DA118' },
  { className: 'Magician', code: 'DA248' },
];

const getArmor = (code, className) => {
  const item = production.items.find(entry => entry.canonicalCode === code);
  const variant = item?.generated?.armor?.[className];
  if (!variant?.source || !variant?.generated) throw new Error(`${code}/${className}: armor source or GLB missing`);
  return variant;
};

const reports = [];
for (const { className, code } of selections) {
  const character = characters.entries.find(entry => (entry.className ?? entry.displayName) === className);
  if (!character) throw new Error(`${className}: playable character descriptor missing`);
  const characterRoot = path.join(root, 'idle-web/generated-assets/game/characters', character.runtimeAssetBase ?? character.id);
  const baseRuntimePath = path.join(characterRoot, character.generated.body.runtimeData);
  const baseRuntime = JSON.parse(fs.readFileSync(baseRuntimePath, 'utf8'));
  const boneNames = new Set((baseRuntime.bones ?? []).map(bone => bone.name));
  const variant = getArmor(code, className);
  const sourcePath = path.join(root, variant.source);
  const parsed = parseSmdV062(sourcePath);
  const missingBones = [...new Set(parsed.objects.flatMap(object => object.physique.perVertexReferences).filter(Boolean))]
    .filter(name => !boneNames.has(name));
  if (missingBones.length) throw new Error(`${code}/${className}: source Physique references missing bones: ${missingBones.join(', ')}`);

  const objects = parsed.objects.map(object => ({
    index: object.index,
    vertices: object.vertices,
    physiqueReferences: object.physique.perVertexReferences,
    expandedSourceIndices: object.faces.flatMap(face => [0, 2, 1].map(index => face.indices[index])),
    primitiveExpandedSourceIndices: [...object.faces.reduce((groups, face) => {
      const expanded = groups.get(face.materialIndex) ?? [];
      expanded.push(...[0, 2, 1].map(index => face.indices[index]));
      groups.set(face.materialIndex, expanded);
      return groups;
    }, new Map()).entries()].map(([materialIndex, expandedSourceIndices]) => ({materialIndex, expandedSourceIndices})),
  }));
  const runtime = {
    schemaVersion: 1,
    purpose: 'WORLD_ARMOR_QA_ONLY; production GLB unchanged',
    code,
    className,
    sourceModel: variant.source,
    rig: `idle-web/generated-assets/game/characters/${character.runtimeAssetBase ?? character.id}/${character.generated.body.runtimeData}`,
    objects,
  };
  const glbPath = path.join(root, variant.generated.replaceAll('/', path.sep));
  if (!fs.existsSync(glbPath)) throw new Error(`${code}/${className}: production GLB missing: ${variant.generated}`);
  const runtimePath = path.join(path.dirname(glbPath), 'body-runtime.json');
  fs.writeFileSync(runtimePath, `${JSON.stringify(runtime)}\n`);
  reports.push({ code, className, source: variant.source, glb: variant.generated, runtime: path.relative(root, runtimePath).replaceAll('\\', '/'), objects: objects.length, vertices: objects.reduce((sum, object) => sum + object.vertices.length, 0), triangles: objects.reduce((sum, object) => sum + object.expandedSourceIndices.length / 3, 0), missingBones: 0 });
}

console.log(JSON.stringify({ status: 'WORLD_ARMOR_QA_RUNTIME_READY', productionGlbsRegenerated: 0, variants: reports }, null, 2));
