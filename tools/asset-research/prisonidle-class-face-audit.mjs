import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SOURCE_CLASSES } from '../../idle-web/lib/menu/local-menu-session.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const GENERATED = path.join(ROOT, 'idle-web/generated-assets/game');
const OUT = path.join(ROOT, 'tools/asset-research/output/prisonidle-brand-v1/character-face-availability.json');
const readJson = async (name) => JSON.parse(await fs.readFile(path.join(GENERATED, name), 'utf8'));
const exists = async (filename) => fs.access(filename).then(() => true, () => false);

const [headManifest, master, recovery] = await Promise.all([
  readJson('menu-character-head-variants.json'),
  readJson('playable-character-master-catalog.json'),
  readJson('playable-character-recovery-catalog.json')
]);
const masterById = new Map(master.entries.map((entry) => [entry.id, entry]));
const recoveryById = new Map(recovery.entries.map((entry) => [entry.id, entry]));

const classes = [];
for (const definition of SOURCE_CLASSES) {
  const id = definition.id;
  const base = recoveryById.get(id) ?? masterById.get(id);
  const faces = headManifest.classes[id]?.faces ?? [];
  if (!base) throw new Error(`No source model catalog entry for playable class ${id}`);
  const bodyFile = base.generated.body.filesystemPath
    ? path.resolve(ROOT, base.generated.body.filesystemPath)
    : path.join(GENERATED, 'characters', id, base.generated.body.model);
  const headFile = base.generated.head.filesystemPath
    ? path.resolve(ROOT, base.generated.head.filesystemPath)
    : path.join(GENERATED, 'characters', id, base.generated.head.model);
  const variantModels = await Promise.all(faces.map(async (face) => {
    const file = path.join(GENERATED, 'characters', id, face.model);
    return {
      face: face.face,
      sourceStatus: face.status,
      sourceInfPath: face.sourceInfPath,
      model: face.model,
      file: path.relative(ROOT, file).replaceAll('\\', '/'),
      exists: await exists(file),
      hash: face.hash
    };
  }));
  const headOptions = variantModels.length ? variantModels : [{
    face: null,
    sourceStatus: headManifest.classes[id]?.status ?? 'SOURCE_STATUS_MISSING',
    sourceInfPath: headManifest.classes[id]?.sourceInfPath ?? null,
    model: base.generated.head.model,
    file: path.relative(ROOT, headFile).replaceAll('\\', '/'),
    exists: await exists(headFile),
    hash: base.generated.head.hash
  }];
  const bodyExists = await exists(bodyFile);
  const baseHeadExists = await exists(headFile);
  const resolved = bodyExists && baseHeadExists && headOptions.every((option) => option.exists);
  classes.push({
    id,
    name: definition.name,
    catalog: recoveryById.has(id) ? 'playable-character-recovery-catalog' : 'playable-character-master-catalog',
    body: { model: base.generated.body.model, file: path.relative(ROOT, bodyFile).replaceAll('\\', '/'), exists: bodyExists, hash: base.generated.body.hash },
    baseHead: { model: base.generated.head.model, file: path.relative(ROOT, headFile).replaceAll('\\', '/'), exists: baseHeadExists, hash: base.generated.head.hash },
    faceCount: faces.length,
    faces: variantModels,
    creationHeadOptions: headOptions,
    validCreationOption: resolved,
    runtimeModelResolved: resolved
  });
}

const report = {
  schemaVersion: 1,
  generatedAt: new Date().toISOString(),
  sources: {
    playableClasses: 'idle-web/lib/menu/local-menu-session.mjs:SOURCE_CLASSES',
    sourceFaceVariants: 'idle-web/generated-assets/game/menu-character-head-variants.json',
    baseModels: ['idle-web/generated-assets/game/playable-character-master-catalog.json', 'idle-web/generated-assets/game/playable-character-recovery-catalog.json']
  },
  summary: {
    playableClasses: classes.length,
    sourceExactVariantClasses: classes.filter((entry) => entry.faceCount > 0).length,
    baseHeadOnlyClasses: classes.filter((entry) => entry.faceCount === 0).length,
    allRuntimeModelsResolved: classes.every((entry) => entry.runtimeModelResolved),
    fakeOptions: 0
  },
  classes: classes.sort((left, right) => ['fighter', 'mechanician', 'archer', 'pikeman', 'atalanta', 'knight', 'magician', 'priestess', 'assassin', 'shaman'].indexOf(left.id) - ['fighter', 'mechanician', 'archer', 'pikeman', 'atalanta', 'knight', 'magician', 'priestess', 'assassin', 'shaman'].indexOf(right.id))
};
await fs.mkdir(path.dirname(OUT), { recursive: true });
await fs.writeFile(OUT, `${JSON.stringify(report, null, 2)}\n`);
console.log(`${report.summary.allRuntimeModelsResolved ? 'PASS' : 'FAIL'} ${OUT}`);
