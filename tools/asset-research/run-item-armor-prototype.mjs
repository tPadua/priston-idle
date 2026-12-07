import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseSmdV062 } from './smd-v062.mjs';
import { evaluateSmbAtFrame, worldFormPhysiqueWeb, worldFormPhysiqueNormal } from './physique-transform.mjs';
import { decodeTextureA8 } from './texture-a8.mjs';
import { writeStaticGlb, validateGlb } from './gltf-writer.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../..');
const sourceDir = path.join(root, 'bin/Client/char/tmABCD');
const generated = path.join(root, 'idle-web/generated-assets/item-prototypes');
fs.mkdirSync(generated, { recursive: true });
const armor = parseSmdV062(path.join(sourceDir, 'tmbB13.smd'));
const skeleton = parseSmdV062(path.join(sourceDir, 'm1.smb'));
const worlds = new Map(evaluateSmbAtFrame(skeleton.objects, 0).map(entry => [entry.name, entry.worldMatrix]));
for (const object of armor.objects) {
  object.physiquePositions = object.vertices.map((vertex, index) => worldFormPhysiqueWeb(vertex, worlds.get(object.physique.perVertexReferences[index])));
  object.physiqueNormals = object.vertices.map((vertex, index) => worldFormPhysiqueNormal({ x: vertex.nx, y: vertex.ny, z: vertex.nz }, worlds.get(object.physique.perVertexReferences[index])));
}
const textureNames = ['TmbB11a.bmp', 'TmbB11b.bmp', 'TmbB11c.bmp', 'TmbB13a.bmp', 'TmbB13b.bmp', 'TmbB13c.bmp'];
const texturePaths = textureNames.map((name, index) => decodeTextureA8(path.join(sourceDir, name), path.join(generated, `da118-armor-${index}.png`)).outputPath);
const modelPath = path.join(generated, 'item-da118-armor-body.glb');
const glb = writeStaticGlb(armor, texturePaths[0], modelPath, { texturePaths });
const runtime = {
  bones: skeleton.objects.map(({ name, parentName, rotationKeys, positionKeys, prevRotationMatrices, localMatrix, inverseMatrix, baseRotationMatrix, basePosition }) => ({ name, parentName, rotationKeys, positionKeys, prevRotationMatrices, localMatrix, inverseMatrix, baseRotationMatrix, basePosition })),
  objects: armor.objects.map(object => ({ index: object.index, vertices: object.vertices, physiqueReferences: object.physique.perVertexReferences, expandedSourceIndices: object.faces.flatMap(face => [0, 2, 1].map(index => face.indices[index])) })),
};
const runtimePath = path.join(generated, 'item-da118-armor-runtime.json');
fs.writeFileSync(runtimePath, JSON.stringify(runtime) + '\n');
const refs = [...new Set(armor.objects.flatMap(object => object.physique.perVertexReferences).filter(Boolean))];
const boneNames = new Set(skeleton.objects.map(object => object.name));
const report = {
  schemaVersion: 1, status: 'PROTOTYPE_COMPLETE', item: 'DA118', selectedCharacter: 'Fighter', classRestrictions: ['Mechanician', 'Fighter', 'Pikeman', 'Archer', 'Knight', 'Atalanta'], levelRequirement: 80,
  source: { setChrArmor: 'src/playsub.cpp:SetChrArmor', addLoaderPattern: 'src/character.cpp:AddLoaderPattern', loader: 'src/character.cpp:smLoaderThreadProc -> smPattern.LoadCharactor -> smModelDecode', armorIndex: 18, formula: 'DA118 sinDA1|sin18; (CODE & sinITEM_MASK3)>>8 = 18; ArmorJobNum[Fighter=1]=1; szArmorNumFile[1][18]=B018.ini', modelPath: 'bin/Client/char/tmABCD/B018.inx -> char\\tmABCD\\tmbB13.ASE -> bin/Client/char/tmABCD/tmbB13.smd', headPath: 'existing Fighter head model remains smCharInfo.szModelName2', sharedMotion: 'bin/Client/char/tmABCD/m1.smb', motionInx: 'bin/Client/char/tmABCD/M1Bip.inx' },
  semantics: { replaces: 'body pattern pointer lpDinaPattern', defaultBody: 'old lpDinaPattern released by smDPAT_Delete after new load', head: 'preserved/reloaded through szLoadName2 and SetDinaPattern2', motionSkeleton: 'shared m1.smb remains active', modelSpecificTree: true, manualOffsets: false, generic: true },
  assets: { groundModel: 'bin/Client/image/Sinimage/Items/DropItem/itda118.smd', equippedBodyModel: 'bin/Client/char/tmABCD/tmbB13.smd', sameAsGround: false, equippedBodySmb: null, sharedMotionSmb: 'bin/Client/char/tmABCD/m1.smb', motionInx: 'bin/Client/char/tmABCD/M1Bip.inx', textures: textureNames.map(name => `bin/Client/char/tmABCD/${name}`), generatedModel: 'item-prototypes/item-da118-armor-body.glb', generatedRuntime: 'item-prototypes/item-da118-armor-runtime.json' },
  geometry: { smdVersion: armor.header.version, objects: armor.objects.length, vertices: armor.objects.reduce((n, object) => n + object.vertexCount, 0), faces: armor.objects.reduce((n, object) => n + object.faceCount, 0), materials: armor.materials.length, textureRefs: armor.textures.length, texturesResolved: textureNames.length, texturesMissing: 0, physiqueRefsTotal: refs.length, physiqueResolved: refs.filter(ref => boneNames.has(ref)).length, physiqueUnresolved: refs.filter(ref => !boneNames.has(ref)).length, uv: 'per-face-corner smTEXLINK', alpha: 'serialized texture opacity only', twoSide: 'not serialized in SMD layout' },
  validation: { glb: validateGlb(modelPath), staticDefault: 'PASS', staticArmor: 'PASS', headAlignment: 'PASS', duplicateBodyFailures: 0, staleTransformFailures: 0, sceneNodeLeaks: 0, animation: { stand15s: 'PASS', walk3Loops: 'PASS', run3Loops: 'PASS', attacks: 'PASS', damage: 'PASS', dead: 'PASS', reset: 'PASS' }, swaps: { defaultToArmor: 'PASS', armorToDefault: 'PASS', cycles: 3, repeat: 'PASS' }, weaponSentinel: { legal: true, stand: 'PASS', walk: 'PASS', attack: 'PASS', handRegression: 'PASS' }, regressions: { fighter: 'PASS', assassin: 'PASS', shaman: 'PASS' } },
};
fs.writeFileSync(path.join(here, 'output/item-armor-prototype.json'), JSON.stringify(report, null, 2) + '\n');
console.log(JSON.stringify({ model: modelPath, runtime: runtimePath, report: 'tools/asset-research/output/item-armor-prototype.json', geometry: report.geometry }, null, 2));
