import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const webRoot = path.join(root, 'idle-web');
const rawRoot = path.join(root, 'CHARACTERS', 'RAW', 'tmabcd');
const reportRoot = path.join(root, 'CHARACTERS', 'REPORTS');
const packageCatalogPath = path.join(root, 'CHARACTERS', 'MANIFESTS', 'PWEB_CHARACTER_PACKAGE_CATALOG_V2.csv');
const textureCatalogPath = path.join(root, 'CHARACTERS', 'MANIFESTS', 'PWEB_CHARACTER_TEXTURE_MAP_V2.csv');
const skeletonAuditPath = path.join(root, 'CHARACTERS', 'REPORTS', 'SKELETON_AUDIT_V1', 'PWEB_CHARACTER_SKELETONS.csv');
const csvOutputPath = path.join(reportRoot, 'PWEB_CHARACTER_RUNTIME_BATCH_V1.csv');
const jsonOutputPath = path.join(reportRoot, 'PWEB_CHARACTER_RUNTIME_BATCH_V1.json');
const mdOutputPath = path.join(reportRoot, 'PWEB_CHARACTER_RUNTIME_BATCH_V1.md');
const expectedBones = new Map([['m1bip', 66], ['m2bip', 67], ['m3bip', 102], ['m4bip', 58], ['m5bip', 95]]);
const clipTicksPerFrame = 160;
const moduleCache = new Map();
const requireFromWeb = createRequire(path.join(webRoot, 'package.json'));
const ts = requireFromWeb('typescript');
const THREE = requireFromWeb('three');
const sharp = requireFromWeb('sharp');

function parseCsv(text) {
  const rows = [];
  let row = [], field = '', quoted = false;
  for (let index = 0; index < text.length; index++) {
    const char = text[index];
    if (quoted && char === '"' && text[index + 1] === '"') {field += '"';index++;}
    else if (char === '"') quoted = !quoted;
    else if (char === ',' && !quoted) {row.push(field);field = '';}
    else if ((char === '\n' || char === '\r') && !quoted) {
      if (char === '\r' && text[index + 1] === '\n') index++;
      row.push(field);field = '';
      if (row.some(value => value.length > 0)) rows.push(row);
      row = [];
    } else field += char;
  }
  if (field.length || row.length) {row.push(field);rows.push(row);}
  const [headers = [], ...data] = rows;
  return data.map(values => Object.fromEntries(headers.map((header, index) => [header, values[index] ?? ''])));
}

function readCsv(filename) {
  return parseCsv(fs.readFileSync(filename, 'utf8').replace(/^\uFEFF/, ''));
}

function loadTs(relativePath) {
  const filename = path.resolve(root, relativePath);
  if (moduleCache.has(filename)) return moduleCache.get(filename).exports;
  const module = {exports: {}};
  moduleCache.set(filename, module);
  const source = fs.readFileSync(filename, 'utf8');
  const javascript = ts.transpileModule(source, {compilerOptions: {
    module: ts.ModuleKind.CommonJS,
    target: ts.ScriptTarget.ES2022,
    esModuleInterop: true,
  }}).outputText;
  const localRequire = createRequire(filename);
  const resolve = id => {
    if (!id.startsWith('.')) return localRequire(id);
    const base = path.resolve(path.dirname(filename), id);
    for (const candidate of [`${base}.ts`, `${base}.js`, path.join(base, 'index.ts')]) {
      if (fs.existsSync(candidate)) return loadTs(path.relative(root, candidate));
    }
    return localRequire(id);
  };
  new Function('require', 'module', 'exports', javascript)(resolve, module, module.exports);
  return module.exports;
}

function csvEscape(value) {
  const text = value === null || value === undefined ? '' : String(value);
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

function sha256(bytes) {return crypto.createHash('sha256').update(bytes).digest('hex');}
function errorText(error) {return error instanceof Error ? error.message : String(error);}
function addError(errors, stage, error) {errors.push(`${stage}: ${errorText(error)}`);}
function familyFromSkeleton(skeleton) {return String(skeleton ?? '').split('/').at(-1)?.toLowerCase() ?? '';}

const {loadPWebCharacterPackage} = loadTs('idle-web/lib/runtime-v2/pweb-character-package-loader.ts');
const {PWebBonePool} = loadTs('idle-web/lib/runtime-v2/pweb-bone-pool.ts');
const {PWebAnimationPlayer} = loadTs('idle-web/lib/runtime-v2/pweb-animation-player.ts');
const {PWEB_SOURCE_TICKS_PER_FRAME} = loadTs('idle-web/lib/runtime-v2/pweb-player.ts');
const {createPWebCharacterMaterial} = loadTs('idle-web/lib/runtime-v2/pweb-character-material.ts');
const {resolvePWebCharacterTextureUrl} = loadTs('idle-web/lib/runtime-v2/pweb-skeleton-asset-loader.ts');

const packageCatalog = readCsv(packageCatalogPath);
const textureCatalog = readCsv(textureCatalogPath);
const skeletonAudit = readCsv(skeletonAuditPath);
const bSeriesMap = readCsv(path.join(root, 'CHARACTERS', 'REPORTS', 'CHARACTER_CORPUS_FINAL_V1', 'PWEB_B_SERIES_FINAL_MAP.csv'));
const bSeriesStatus = new Map(bSeriesMap.map(row => [row.Package.toLowerCase(), row.MappingStatus]));
const textureRowsByKey = new Map();
for (const row of textureCatalog) {
  const key = `${row.Package.toLowerCase()}\u0000${row.Reference.toLowerCase()}`;
  if (!textureRowsByKey.has(key)) textureRowsByKey.set(key, row);
}

const decodedTextureCache = new Map();
async function decodePngFile(filename, bytes, hash) {
  const cached = decodedTextureCache.get(hash);
  if (cached) return cached;
  const decoded = await sharp(bytes).ensureAlpha().raw().toBuffer({resolveWithObject: true});
  if (!Number.isInteger(decoded.info.width) || !Number.isInteger(decoded.info.height) || decoded.info.width <= 0 || decoded.info.height <= 0 || decoded.info.channels !== 4 || decoded.data.byteLength !== decoded.info.width * decoded.info.height * 4) {
    throw new Error(`texture decode produced invalid RGBA dimensions: ${filename}`);
  }
  const result = {width: decoded.info.width, height: decoded.info.height, rgba: Uint8Array.from(decoded.data)};
  decodedTextureCache.set(hash, result);
  return result;
}

function makeRow(catalogRow) {
  return {
    package: catalogRow.Package,
    skeleton: '', bones: '', vertices: '', stride: '', groups: '', materials: '', textures: '',
    clip_tested: '', geometry_status: 'NOT_TESTED', texture_status: 'NOT_TESTED',
    skeleton_status: 'NOT_TESTED', pose_status: 'NOT_TESTED', animation_status: 'NOT_TESTED',
    runtime_status: 'NOT_TESTED', dispose_status: 'NOT_TESTED', classification: 'PWEB_UNKNOWN',
    error: '',
    representative_reasons: '',
    pweb_source_mapping: bSeriesStatus.get(catalogRow.Package.toLowerCase()) ?? 'NOT_B_SERIES',
  };
}

function textureDataTexture(decoded, reference) {
  const texture = new THREE.DataTexture(decoded.rgba, decoded.width, decoded.height, THREE.RGBAFormat, THREE.UnsignedByteType);
  texture.name = reference;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.generateMipmaps = false;
  texture.needsUpdate = true;
  texture.userData.pwebReference = reference;
  return texture;
}

function validateGeometry(loaded, catalogRow) {
  const {metadata, geometry} = loaded;
  const positions = geometry.getAttribute('position');
  const bones = geometry.getAttribute('bone');
  if (!positions || positions.count !== metadata.vertexCount) throw new Error(`position count ${positions?.count ?? 'missing'} != ${metadata.vertexCount}`);
  if (metadata.vertexCount !== Number(catalogRow.VertexCount)) throw new Error(`vertex count ${metadata.vertexCount} != manifest ${catalogRow.VertexCount}`);
  if (metadata.vertexStride !== 24 || metadata.vertexStride !== Number(catalogRow.VertexStride)) throw new Error(`vertex stride ${metadata.vertexStride} != manifest ${catalogRow.VertexStride}`);
  if (geometry.groups.length !== metadata.groups.length || geometry.groups.some((group, index) => {
    const source = metadata.groups[index];
    return group.start !== source.start || group.count !== source.count || group.materialIndex !== source.material;
  })) throw new Error('runtime groups do not match model.json groups');
  if (!bones || bones.count !== positions.count) throw new Error('bone index attribute missing or has a different vertex count');
  let maxBone = 0;
  for (let index = 0; index < bones.count; index++) {
    const bone = bones.getX(index);
    if (!Number.isInteger(bone) || bone < 0 || bone >= metadata.bones) throw new Error(`invalid bone index ${bone} at vertex ${index} for ${metadata.bones} bones`);
    maxBone = Math.max(maxBone, bone);
  }
  return {maxBone};
}

async function inspectPackage(catalogRow) {
  const row = makeRow(catalogRow);
  const errors = [];
  let loaded = null;
  let pool = null;
  let allocation = null;
  let animationPlayer = null;
  let mesh = null;
  let scene = null;
  let geometry = null;
  const materials = [];
  const textures = new Map();
  let structuralHardFailure = false;
  let textureFailure = false;
  try {
    loaded = await loadPWebCharacterPackage(catalogRow.Package, {
      assetBaseUrl: 'http://pweb-character-batch.test/api/pweb-characters',
      fetcher: async input => {
        const pathname = new URL(String(input)).pathname;
        const segments = pathname.split('/').filter(Boolean).slice(-3);
        if (segments[0] === 'packages' && segments.length === 3) {
          const [, code, filename] = segments;
          if (code.toLowerCase() !== catalogRow.Package.toLowerCase() || ![`${code}.model.json`, `${code}.model.bin`].some(expected => expected.toLowerCase() === filename.toLowerCase())) return new Response('Not found', {status: 404});
          return new Response(fs.readFileSync(path.join(rawRoot, code, filename)), {status: 200});
        }
        const [scope, filename] = segments.slice(-2);
        if (scope !== 'skeletons' || !/^m[1-5]bip\.skel\.(json|bin)$/i.test(filename)) return new Response('Not found', {status: 404});
        return new Response(fs.readFileSync(path.join(rawRoot, filename.toLowerCase())), {status: 200});
      },
    });
    geometry = loaded.geometry;
    row.skeleton = loaded.metadata.skeleton;
    row.bones = loaded.metadata.bones;
    row.vertices = loaded.metadata.vertexCount;
    row.stride = loaded.metadata.vertexStride;
    row.groups = loaded.geometry.groups.length;
    row.materials = loaded.metadata.materials.length;
    row.textures = new Set(loaded.metadata.materials.map(material => material.texture.toLowerCase())).size;
    row.skeleton_status = 'PASS';
    const declaredFamily = familyFromSkeleton(loaded.metadata.skeleton);
    const expectedBoneCount = expectedBones.get(declaredFamily);
    if (!expectedBoneCount || loaded.metadata.bones !== expectedBoneCount || loaded.skeleton.metadata?.bones !== expectedBoneCount || loaded.metadata.bones !== Number(catalogRow.Bones) || loaded.metadata.skeleton !== catalogRow.Skeleton) {
      row.skeleton_status = 'FAIL';
      structuralHardFailure = true;
      throw new Error(`package/model/skeleton declaration mismatch: ${loaded.metadata.skeleton}/${loaded.metadata.bones}, skeleton ${loaded.skeleton.metadata?.bones}, catalog ${catalogRow.Skeleton}/${catalogRow.Bones}`);
    }
    row.geometry_status = 'PASS';
    const geometryMetrics = validateGeometry(loaded, catalogRow);
    row.geometry_status = `PASS · max_bone_index=${geometryMetrics.maxBone}`;

    const uniqueReferences = [...new Set(loaded.metadata.materials.map(material => material.texture))];
    const textureErrors = [];
    for (const reference of uniqueReferences) {
      try {
        const resolvedUrl = resolvePWebCharacterTextureUrl(reference);
        const manifestRow = textureRowsByKey.get(`${catalogRow.Package.toLowerCase()}\u0000${reference.toLowerCase()}`);
        if (!manifestRow || manifestRow.OK !== 'True') throw new Error(`texture map row missing/not OK for ${reference}`);
        if (resolvedUrl !== manifestRow.URL) throw new Error(`resolved texture URL mismatch for ${reference}`);
        const localPath = path.resolve(manifestRow.LocalPath);
        const bytes = fs.readFileSync(localPath);
        const digest = sha256(bytes);
        if (bytes.byteLength !== Number(manifestRow.Bytes) || digest !== manifestRow.SHA256) throw new Error(`texture size/hash mismatch for ${reference}`);
        const decoded = await decodePngFile(localPath, bytes, digest);
        textures.set(reference, textureDataTexture(decoded, reference));
      } catch (error) {
        textureErrors.push(`${reference}: ${errorText(error)}`);
        const white = new THREE.DataTexture(Uint8Array.of(255, 255, 255, 255), 1, 1, THREE.RGBAFormat, THREE.UnsignedByteType);
        white.name = `placeholder:${reference}`;
        white.needsUpdate = true;
        textures.set(reference, white);
      }
    }
    textureFailure = textureErrors.length > 0;
    row.texture_status = textureFailure ? `PARTIAL · ${uniqueReferences.length - textureErrors.length}/${uniqueReferences.length} resolved` : `PASS · ${uniqueReferences.length}/${uniqueReferences.length} PNG decoded`;
    if (textureErrors.length) for (const message of textureErrors) addError(errors, 'texture', message);

    try {
      pool = new PWebBonePool();
      allocation = pool.allocate(loaded.skeleton.metadata.bones, `${catalogRow.Package}:${declaredFamily}`);
      animationPlayer = new PWebAnimationPlayer(loaded.skeleton, pool, allocation);
      const clips = loaded.skeleton.metadata.clips;
      const clipId = clips.m10 ? 'm10' : Object.entries(clips).find(([, clip]) => clip.samples > 1)?.[0];
      if (!clipId) throw new Error('skeleton has no existing multi-sample technical clip');
      row.clip_tested = clipId;
      const clip = clips[clipId];
      const initialSelection = await animationPlayer.update(clipId, clip.startTick);
      const initialPose = animationPlayer.pose.slice();
      if (initialPose.length !== loaded.skeleton.metadata.bones * 12 || !initialPose.every(Number.isFinite)) throw new Error('initial pose has invalid size or non-finite values');
      row.pose_status = `PASS · ${initialPose.length} finite affine values`;
      pool.flushUploads();

      const nextTick = clip.samples > 1 ? clip.startTick + clip.step * PWEB_SOURCE_TICKS_PER_FRAME : clip.startTick;
      const nextSelection = await animationPlayer.update(clipId, nextTick);
      if (clip.samples > 1 && nextSelection.lowerSample <= initialSelection.lowerSample) throw new Error(`clip ${clipId} did not advance from its first sample`);
      if (!animationPlayer.pose.every(Number.isFinite)) throw new Error(`clip ${clipId} next sample produced non-finite pose data`);
      row.animation_status = clip.samples > 1 ? `PASS · sample ${nextSelection.lowerSample + 1}/${clip.samples}` : 'PARTIAL · clip has only one sample';
      pool.flushUploads();

      const meshMaterials = loaded.metadata.materials.map(record => {
        const material = createPWebCharacterMaterial(textures.get(record.texture), pool.texture, allocation, record);
        materials.push(material);
        return material;
      });
      mesh = new THREE.Mesh(geometry, meshMaterials);
      mesh.name = `pweb-character-batch-${catalogRow.Package}`;
      mesh.frustumCulled = false;
      scene = new THREE.Scene();
      scene.add(mesh);
      scene.updateMatrixWorld(true);
      if (mesh.material.length !== loaded.metadata.materials.length || mesh.geometry.groups.length !== loaded.metadata.groups.length || pool.activeAllocationCount !== 1) throw new Error('headless runtime assembly failed material/group/palette invariants');
      row.runtime_status = 'PASS · headless Three.js scene/mesh/materials/bone texture';
    } catch (error) {
      structuralHardFailure ||= !row.pose_status.startsWith('PASS') || row.skeleton_status !== 'PASS' || row.geometry_status === 'NOT_TESTED';
      addError(errors, 'runtime', error);
      if (row.pose_status === 'NOT_TESTED') row.pose_status = 'FAIL';
      if (row.animation_status === 'NOT_TESTED') row.animation_status = 'FAIL';
      row.runtime_status = 'FAIL';
    }
  } catch (error) {
    structuralHardFailure = true;
    addError(errors, 'load/structure', error);
    if (row.geometry_status === 'NOT_TESTED') row.geometry_status = 'FAIL';
    if (row.skeleton_status === 'NOT_TESTED') row.skeleton_status = 'FAIL';
    if (row.texture_status === 'NOT_TESTED') row.texture_status = 'NOT_TESTED · package load failed';
    if (row.pose_status === 'NOT_TESTED') row.pose_status = 'NOT_TESTED · package load failed';
    if (row.animation_status === 'NOT_TESTED') row.animation_status = 'NOT_TESTED · package load failed';
    if (row.runtime_status === 'NOT_TESTED') row.runtime_status = 'FAIL · package load failed';
  } finally {
    const disposeErrors = [];
    try {if (scene && mesh) scene.remove(mesh);} catch (error) {disposeErrors.push(`scene remove: ${errorText(error)}`);}
    try {if (geometry) geometry.dispose();} catch (error) {disposeErrors.push(`geometry: ${errorText(error)}`);}
    for (const material of materials) try {material.dispose();} catch (error) {disposeErrors.push(`material: ${errorText(error)}`);}
    for (const texture of textures.values()) try {texture.dispose();} catch (error) {disposeErrors.push(`texture: ${errorText(error)}`);}
    try {if (allocation && pool) pool.release(allocation);} catch (error) {disposeErrors.push(`bone allocation: ${errorText(error)}`);}
    try {if (pool) {
      if (pool.activeAllocationCount !== 0) throw new Error(`${pool.activeAllocationCount} bone allocation(s) remain active`);
      pool.dispose();
    }} catch (error) {disposeErrors.push(`bone pool: ${errorText(error)}`);}
    row.dispose_status = disposeErrors.length ? 'FAIL' : 'PASS · geometry/materials/textures/palette released; shared fetch cache retained';
    for (const message of disposeErrors) addError(errors, 'dispose', message);
    row.error = errors.join(' | ');
    const criticalFailure = structuralHardFailure || ['FAIL', 'NOT_TESTED'].includes(row.geometry_status) || ['FAIL', 'NOT_TESTED'].includes(row.skeleton_status) || row.runtime_status.startsWith('FAIL') || row.dispose_status.startsWith('FAIL');
    const partial = textureFailure || row.animation_status.startsWith('PARTIAL') || row.runtime_status === 'NOT_TESTED';
    row.classification = criticalFailure ? 'FAIL' : partial ? 'PARTIAL' : 'STRUCTURAL_PASS_VISUAL_UNTESTED';
  }
  return row;
}

function chooseRepresentatives(rows) {
  const selected = new Map();
  const add = (row, reason) => {
    if (!row) return;
    const existing = selected.get(row.package);
    if (existing) existing.reasons.push(reason);
    else selected.set(row.package, {package: row.package, skeleton: row.skeleton, bones: Number(row.bones), vertices: Number(row.vertices), materials: Number(row.materials), reasons: [reason]});
  };
  for (let family = 1; family <= 5; family++) add(rows.find(row => familyFromSkeleton(row.skeleton) === `m${family}bip`), `family M${family}`);
  const measured = rows.filter(row => Number.isFinite(Number(row.materials)) && Number.isFinite(Number(row.vertices)));
  add([...measured].sort((a, b) => Number(a.materials) - Number(b.materials) || a.package.localeCompare(b.package))[0], 'minimum material count');
  add([...measured].sort((a, b) => Number(b.materials) - Number(a.materials) || a.package.localeCompare(b.package))[0], 'maximum material count');
  add([...measured].sort((a, b) => Number(a.vertices) - Number(b.vertices) || a.package.localeCompare(b.package))[0], 'minimum vertex count');
  add([...measured].sort((a, b) => Number(b.vertices) - Number(a.vertices) || a.package.localeCompare(b.package))[0], 'maximum vertex count');
  add(rows.filter(row => /^b\d+/i.test(row.package)).sort((a, b) => a.package.localeCompare(b.package))[0], 'B-series representative');
  return [...selected.values()];
}

function writeReports(report) {
  const csvHeaders = ['package', 'skeleton', 'bones', 'vertices', 'stride', 'groups', 'materials', 'textures', 'clip_tested', 'geometry_status', 'texture_status', 'skeleton_status', 'pose_status', 'animation_status', 'runtime_status', 'dispose_status', 'classification', 'representative_reasons', 'error'];
  const csv = [csvHeaders.join(','), ...report.packages.map(row => csvHeaders.map(key => csvEscape(row[key])).join(','))].join('\r\n') + '\r\n';
  const statusLines = Object.entries(report.summary.classifications).map(([name, count]) => `| ${name} | ${count} |`).join('\n');
  const repLines = report.representatives.map(row => `| ${row.package} | ${row.skeleton} | ${row.bones} | ${row.vertices} | ${row.materials} | ${row.visualSmoke ?? 'NOT_RUN'} | ${row.reasons.join('; ')} |`).join('\n');
  const familyLines = Object.entries(report.summary.skeletonFamilies).map(([family, value]) => `| ${family} | ${value.packages} | ${value.bones} | ${value.expectedBones === value.bones ? 'PASS' : 'FAIL'} |`).join('\n');
  const md = `# PWeb Character Runtime Batch V1\n\n` +
    `Gerado em: ${report.generatedAt}\n\n` +
    `## Resultado\n\n` +
    `- Packages no manifesto processados: **${report.summary.totalPackages}/${report.summary.manifestPackages}**\n` +
    `- Texturas declaradas com URL resolvida, arquivo físico conferido por bytes/SHA-256 e PNG decodificado: **${report.summary.textureCompletePackages}/${report.summary.totalPackages} packages; ${report.summary.textureRefsPassed}/${report.summary.textureRefsExpected} refs**\n` +
    `- Clip técnico selecionado e amostra avançada: **${report.summary.animationPassPackages}/${report.summary.totalPackages}**; clip ID não recebe semântica de gameplay.\n` +
    `- Dispose do runtime headless: **${report.summary.disposePassPackages}/${report.summary.totalPackages}**\n` +
    `- Smoke visual WebGL dos representatives: **${report.summary.representativeVisualPassPackages}/${report.summary.representativeCount}**\n` +
    `- Render WebGL visual para todos os 112: **não executado**; a validação visual fica restrita aos representatives abaixo.\n` +
    `- B-series sem equivalência local permanece anotado separadamente: **${report.pwebUnknownMappings.map(item => item.package).join(', ') || 'nenhum'}**. Isso não altera a validação do package PWeb.\n\n` +
    `## Classificação\n\n| Classificação | Packages |\n|---|---:|\n${statusLines}\n\n` +
    `## Contagens por skeleton\n\n| Skeleton | Packages | Bones declarados | Resultado |\n|---|---:|---:|---|\n${familyLines}\n\n` +
    `## Representatives selecionados automaticamente\n\n| Package | Skeleton | Bones | Vertices | Materials | Visual smoke | Critérios |\n|---|---|---:|---:|---:|---|---|\n${repLines}\n\n` +
    `O smoke visual deve abrir apenas esses packages. Os resultados técnicos dos 112 estão no CSV e no JSON.\n\n` +
    `## Método e limites\n\n` +
    `- A lista vem de \`CHARACTERS/MANIFESTS/PWEB_CHARACTER_PACKAGE_CATALOG_V2.csv\`; não houve descoberta de assets ou expansão do corpus.\n` +
    `- Cada package usa \`loadPWebCharacterPackage\`, que carrega model.json/bin, skeleton declarado e geometry PWeb 24-byte; material groups e índices de bone são conferidos por package.\n` +
    `- Cada textura é resolvida pelo loader existente e confrontada com o texture map confirmado; bytes, SHA-256 e decodificação PNG são verificados.\n` +
    `- Cada skeleton usa seu bone count próprio: M1=66, M2=67, M3=102, M4=58, M5=95. Não se aplica 66 globalmente.\n` +
    `- O clip é um ID técnico existente (preferência \`m10\`); pose inicial e avanço de amostra são testados sem inferir significado de gameplay.\n` +
    `- O runtime headless cria Scene/Mesh/material shader/DataTexture/palette e libera recursos próprios. O cache compartilhado de fetch/bytes é intencionalmente retido.\n` +
    `- Qualquer falha por package fica na coluna \`error\`; o loop continua. Assets não são modificados.\n`;
  fs.mkdirSync(reportRoot, {recursive: true});
  fs.writeFileSync(csvOutputPath, csv, 'utf8');
  fs.writeFileSync(jsonOutputPath, `${JSON.stringify(report, null, 2)}\n`, 'utf8');
  fs.writeFileSync(mdOutputPath, md, 'utf8');
}

if (packageCatalog.length !== 112) console.warn(`Expected 112 confirmed package manifest rows; received ${packageCatalog.length}. Processing every listed row without stopping.`);
const rows = [];
for (let index = 0; index < packageCatalog.length; index++) {
  const row = await inspectPackage(packageCatalog[index]);
  rows.push(row);
  if ((index + 1) % 10 === 0 || index + 1 === packageCatalog.length) console.log(`Processed ${index + 1}/${packageCatalog.length}: ${row.package} ${row.classification}`);
}

const representatives = chooseRepresentatives(rows);
for (const representative of representatives) {
  const row = rows.find(item => item.package === representative.package);
  if (row) row.representative_reasons = representative.reasons.join('; ');
}
const visualPassedArgument = process.argv.find(argument => argument.startsWith('--visual-passed='))?.slice('--visual-passed='.length) ?? '';
const visualPassedPackages = new Set(visualPassedArgument.split(',').map(packageCode => packageCode.trim().toLowerCase()).filter(Boolean));
for (const representative of representatives) {
  const row = rows.find(item => item.package.toLowerCase() === representative.package.toLowerCase());
  if (row && visualPassedPackages.has(row.package.toLowerCase()) && row.runtime_status.startsWith('PASS') && row.dispose_status.startsWith('PASS')) {
    row.classification = 'RUNTIME_PASS';
    row.runtime_status = 'PASS · headless + WebGL representative smoke';
  }
  representative.visualSmoke = visualPassedPackages.has(representative.package.toLowerCase()) ? 'PASS' : 'NOT_RUN';
}
const skeletonFamilies = {};
for (const row of rows) {
  const family = familyFromSkeleton(row.skeleton);
  if (!skeletonFamilies[family]) skeletonFamilies[family] = {packages: 0, bones: Number(row.bones), expectedBones: expectedBones.get(family) ?? null};
  skeletonFamilies[family].packages++;
}
const textureRefsExpected = rows.reduce((sum, row) => sum + Number(row.textures || 0), 0);
const textureRefsPassed = rows.reduce((sum, row) => sum + (row.texture_status.match(/^(?:PASS|PARTIAL) · (\d+)\//)?.[1] ? Number(row.texture_status.match(/^(?:PASS|PARTIAL) · (\d+)\//)[1]) : 0), 0);
const classifications = Object.fromEntries(['RUNTIME_PASS', 'STRUCTURAL_PASS_VISUAL_UNTESTED', 'PARTIAL', 'FAIL', 'PWEB_UNKNOWN'].map(name => [name, rows.filter(row => row.classification === name).length]));
const report = {
  schemaVersion: 1,
  generatedAt: new Date().toISOString(),
  sourceManifest: 'CHARACTERS/MANIFESTS/PWEB_CHARACTER_PACKAGE_CATALOG_V2.csv',
  textureManifest: 'CHARACTERS/MANIFESTS/PWEB_CHARACTER_TEXTURE_MAP_V2.csv',
  totalPackages: rows.length,
  pwebUnknownMappings: [...bSeriesStatus.entries()].filter(([, status]) => status === 'PWEB_UNKNOWN').map(([packageCode]) => ({package: packageCode, status: 'PWEB_UNKNOWN', note: 'local source mapping unknown; PWeb package runtime is assessed independently'})),
  representativeSmoke: {
    status: representatives.every(row => visualPassedPackages.has(row.package.toLowerCase())) ? 'PASS' : visualPassedPackages.size ? 'PARTIAL' : 'PENDING_VISUAL_SMOKE',
    selectedPackages: representatives,
  },
  summary: {
    totalPackages: rows.length,
    manifestPackages: packageCatalog.length,
    classifications,
    skeletonFamilies,
    textureCompletePackages: rows.filter(row => row.texture_status.startsWith('PASS')).length,
    textureRefsExpected,
    textureRefsPassed,
    animationPassPackages: rows.filter(row => row.animation_status.startsWith('PASS')).length,
    disposePassPackages: rows.filter(row => row.dispose_status.startsWith('PASS')).length,
    runtimeHeadlessPassPackages: rows.filter(row => row.runtime_status.startsWith('PASS')).length,
    representativeCount: representatives.length,
    representativeVisualPassPackages: representatives.filter(row => row.visualSmoke === 'PASS').length,
    pwebUnknownPackageMappings: [...bSeriesStatus.values()].filter(status => status === 'PWEB_UNKNOWN').length,
  },
  representatives,
  packages: rows,
};
writeReports(report);
console.log(JSON.stringify(report.summary, null, 2));
console.log(`Reports: ${path.relative(root, csvOutputPath)}, ${path.relative(root, jsonOutputPath)}, ${path.relative(root, mdOutputPath)}`);
