import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import {createRequire} from 'node:module';
import {fileURLToPath, pathToFileURL} from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const require = createRequire(path.join(root, 'idle-web', 'package.json'));
const THREE = require('three');
const sharp = require('sharp');
const mobs = path.join(root, 'MOBS');
const raw = path.join(mobs, 'RAW');
const reports = path.join(mobs, 'REPORTS');
const speed = 35;
const jsonText = file => fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, '');
const importTs = file => import(pathToFileURL(path.join(root, file)).href);
const [assetMod, poolMod, entityMod, runtimeMod, cacheMod] = await Promise.all([
  importTs('idle-web/lib/runtime-v2/pweb-monster-asset.ts'),
  importTs('idle-web/lib/runtime-v2/pweb-bone-pool.ts'),
  importTs('idle-web/lib/runtime-v2/pweb-monster-entity.ts'),
  importTs('idle-web/lib/runtime-v2/pweb-monster-runtime.ts'),
  importTs('idle-web/lib/runtime-v2/pweb-monster-asset-cache.ts'),
]);
const parse = assetMod.parsePWebMonsterPackage;
const norm = assetMod.normalizePWebMonsterTextureRef;
const Pool = poolMod.PWebBonePool;
const Entity = entityMod.PWebMonsterVisualEntity;
const loadTexture = runtimeMod.loadPWebMonsterTexture;
const selectSample = runtimeMod.selectPWebMonsterSample;
const textureUrl = cacheMod.pwebMonsterTextureUrl;
const oldBitmap = globalThis.createImageBitmap;

// The production loader is retained; sharp decodes local image bytes for Node's bitmap API.
globalThis.createImageBitmap = async blob => {
  const decoded = await sharp(Buffer.from(await blob.arrayBuffer())).ensureAlpha().raw().toBuffer({resolveWithObject: true});
  let data = decoded.data;
  return {width: decoded.info.width, height: decoded.info.height, data, close() {data = null;}};
};

function csvRows(file, two = false) {
  return jsonText(file).trim().split(/\r?\n/).slice(1).flatMap(line => {
    const match = /^"([^"]+)","([^"]+)"$/.exec(line);
    if (two) return match ? [{slug: match[1], package: match[2]}] : [];
    return line.startsWith('"') && line.endsWith('"') ? [{values: line.slice(1, -1).split('","')}] : [];
  });
}
function nref(value) {return value.replace(/\\/g, '/').replace(/^\.\//, '').replace(/\/{2,}/g, '/').toLowerCase();}
function inside(parent, child) {return path.resolve(child).startsWith(path.resolve(parent) + path.sep);}
function errorText(error) {return error instanceof Error ? error.name + ': ' + error.message : String(error);}
function csvCell(value) {return '"' + String(value ?? '').replace(/"/g, '""') + '"';}
function chooseClip(metadata) {
  const clips = Object.entries(metadata.clips ?? {}).sort((a, b) => a[0].localeCompare(b[0]));
  const advances = entry => entry[1].samples > 1 && (!entry[1].loop || (entry[1].samples - 1) * entry[1].step > entry[1].step);
  return clips.find(entry => entry[0] === 'stand' && advances(entry)) ??
    clips.find(advances) ?? clips.find(entry => entry[0] === 'stand') ?? clips[0] ?? null;
}
function closeTextures(textures) {
  for (const texture of textures) {
    texture.dispose();
    texture.image?.close?.();
  }
}
function row(identity, group) {
  return {
    slug: identity.slug, package: identity.package, bones: '', vertices: '', stride: '',
    materials: '', textures: '', clips: '', clip_tested: '', geometry_status: 'NOT_TESTED',
    material_status: 'NOT_TESTED', texture_status: 'NOT_TESTED', animation_status: 'NOT_TESTED',
    runtime_status: 'PWEB_UNKNOWN', dispose_status: 'NOT_RUN', duplicate_group: group ?? '',
    error: '', duplicate_identity_status: 'NOT_TESTED', visual_status: 'NOT_RENDERED_IN_BATCH',
    localModelFiles: false, localTextures: [], animationAdvanced: false, runtimeObjectCreated: false,
    categoryReason: '',
  };
}
function addError(record, stage, error) {
  record.error = (record.error ? record.error + ' | ' : '') + stage + ': ' + errorText(error);
}

async function resolveLocalTexture(identity, reference, manifest) {
  const dir = path.resolve(raw, identity.package, 'textures');
  const ref = nref(reference);
  if (manifest) {
    const dependency = (manifest.dependencies ?? []).find(item => nref(item.asset ?? '') === ref && item.status === 'EXISTS');
    if (!dependency) return {status: 'MISSING', reference, error: 'manifest has no EXISTS dependency for exact reference'};
    const name = path.win32.basename(dependency.path ?? '');
    if (!name || name === '.' || name === '..') return {status: 'MISSING', reference, error: 'manifest dependency has no basename'};
    const file = path.resolve(dir, name);
    if (!inside(dir, file)) return {status: 'MISSING', reference, error: 'texture path escapes package directory'};
    try {return {status: 'LOCAL', reference, file, bytes: await fsp.readFile(file), url: textureUrl(identity, reference)};}
    catch (error) {return {status: 'MISSING', reference, error: errorText(error)};}
  }
  try {
    const base = path.posix.basename(ref);
    const matches = (await fsp.readdir(dir, {withFileTypes: true})).filter(item => item.isFile() && item.name.toLowerCase() === base);
    if (matches.length !== 1) return {status: 'MISSING', reference, error: 'unique basename resolution found ' + matches.length + ' files'};
    const file = path.resolve(dir, matches[0].name);
    if (!inside(dir, file)) return {status: 'MISSING', reference, error: 'resolved texture escapes package directory'};
    return {status: 'LOCAL', reference, file, bytes: await fsp.readFile(file), url: textureUrl(identity, reference)};
  } catch (error) {return {status: 'MISSING', reference, error: errorText(error)};}
}

async function runRelation(identity, group, catalogRecord) {
  const result = row(identity, group);
  let asset = null, pool = null, entity = null, textures = [], textureMap = new Map();
  try {
    const dir = path.join(raw, identity.package);
    const jp = path.join(dir, identity.package + '.model.json');
    const bp = path.join(dir, identity.package + '.model.bin');
    if (!fs.existsSync(jp) || !fs.existsSync(bp)) {
      result.geometry_status = result.material_status = result.texture_status = result.animation_status = 'UNKNOWN';
      result.categoryReason = 'local model files absent; catalog JSON=' + Boolean(catalogRecord?.jsonExists) + ', BIN=' + Boolean(catalogRecord?.binExists);
      result.error = result.categoryReason;
      return {result, asset};
    }
    result.localModelFiles = true;
    let json, bin;
    try {[json, bin] = await Promise.all([fsp.readFile(jp), fsp.readFile(bp)]);}
    catch (error) {
      result.geometry_status = result.material_status = result.texture_status = result.animation_status = 'UNKNOWN';
      result.categoryReason = 'local model file could not be read';
      addError(result, 'MODEL_IO', error);
      return {result, asset};
    }
    try {asset = parse(identity, json, bin);}
    catch (error) {
      result.geometry_status = result.material_status = 'FAIL';
      result.runtime_status = 'FAIL';
      result.categoryReason = 'existing PWeb package parser rejected model.json/model.bin';
      addError(result, 'MODEL_PARSE', error);
      return {result, asset};
    }
    const meta = asset.metadata;
    result.bones = meta.bones;
    result.vertices = meta.vertexCount;
    result.stride = meta.vertexStride;
    result.materials = meta.materials.length;
    result.textures = asset.textureRefs.length;
    result.clips = Object.keys(meta.clips ?? {}).length;
    result.geometry_status = 'PASS';
    result.material_status = 'PASS_STRUCTURE';

    let manifest = null;
    const mp = path.join(dir, 'manifest.json');
    if (fs.existsSync(mp)) {
      try {manifest = JSON.parse((await fsp.readFile(mp, 'utf8')).replace(/^\uFEFF/, ''));}
      catch (error) {
        result.texture_status = 'FAIL';
        result.runtime_status = 'PARTIAL';
        result.categoryReason = 'package manifest is unreadable';
        addError(result, 'TEXTURE_MANIFEST', error);
        return {result, asset};
      }
    }
    const resolved = [];
    for (const ref of asset.textureRefs) resolved.push(await resolveLocalTexture(identity, ref, manifest));
    result.localTextures = resolved.map(item => ({reference: item.reference, status: item.status, file: item.file ? path.relative(root, item.file).replace(/\\/g, '/') : '', error: item.error ?? ''}));
    if (resolved.some(item => item.status !== 'LOCAL')) {
      result.texture_status = 'INCOMPLETE';
      result.runtime_status = 'PARTIAL';
      result.categoryReason = 'one or more exact material texture references are not available locally';
      for (const item of resolved.filter(item => item.status !== 'LOCAL')) addError(result, 'TEXTURE_RESOLVE', item.error);
      return {result, asset};
    }
    result.texture_status = 'PASS_LOCAL';
    const localByUrl = new Map(resolved.map(item => [item.url, item]));
    for (const item of resolved) {
      try {
        const loaded = await loadTexture(item.url, async request => {
          const key = new URL(String(request), 'http://pweb.local').pathname;
          const local = localByUrl.get(key);
          return local ? new Response(local.bytes, {headers: {'Content-Type': path.extname(local.file).toLowerCase() === '.png' ? 'image/png' : 'application/octet-stream'}}) : new Response('missing', {status: 404});
        });
        textures.push(loaded.texture);
        loaded.texture.name = identity.slug + '/' + identity.package + ':' + path.basename(item.file);
        textureMap.set(norm(item.reference), loaded.texture);
      } catch (error) {
        result.texture_status = 'FAIL_DECODE';
        result.runtime_status = 'PARTIAL';
        result.categoryReason = 'existing texture loader could not decode a local texture';
        addError(result, 'TEXTURE_LOAD', error);
        return {result, asset};
      }
    }
    if (meta.skeleton) {
      result.animation_status = 'UNAVAILABLE_EXTERNAL_SKELETON';
      result.runtime_status = 'STRUCTURAL_PASS_VISUAL_UNTESTED';
      result.categoryReason = 'external skeleton is outside the inline Monster runtime';
      return {result, asset};
    }

    pool = new Pool();
    try {
      entity = new Entity(asset, pool, textureMap);
      result.runtimeObjectCreated = true;
      result.material_status = 'PASS_RUNTIME';
    } catch (error) {
      result.material_status = /unsupported .*material blend\/opacity/i.test(errorText(error)) ? 'UNSUPPORTED_RUNTIME_VARIANT' : 'FAIL_RUNTIME_CREATE';
      result.runtime_status = result.material_status === 'UNSUPPORTED_RUNTIME_VARIANT' ? 'PARTIAL' : 'FAIL';
      result.animation_status = result.clips ? 'NOT_RUN' : 'UNAVAILABLE_NO_CLIPS';
      result.categoryReason = 'existing visual entity/material construction did not complete';
      addError(result, 'ENTITY_CREATE', error);
      return {result, asset};
    }
    const chosen = chooseClip(meta);
    if (!chosen) {
      result.animation_status = 'UNAVAILABLE_NO_CLIPS';
      result.runtime_status = 'PARTIAL';
      result.categoryReason = 'entity created, but model declares no inline clip for initial pose';
      return {result, asset};
    }
    const [name, clip] = chosen;
    result.clip_tested = name;
    try {
      entity.selectClip(name);
      if (clip.samples > 1 && (!clip.loop || (clip.samples - 1) * clip.step > clip.step)) {
        const before = selectSample(clip, entity.currentFrame).lowerSample;
        entity.update(clip.step / speed);
        const after = selectSample(clip, entity.currentFrame).lowerSample;
        if (after <= before) throw new Error('runtime did not advance to another sample');
        result.animationAdvanced = true;
      }
      result.animation_status = 'PASS';
      result.runtime_status = 'RUNTIME_PASS';
      result.categoryReason = 'existing parser, local texture loader, runtime entity, initial pose, clip advance when possible, and dispose passed headlessly';
    } catch (error) {
      result.animation_status = result.runtime_status = 'FAIL';
      result.categoryReason = 'clip pose or sample advance failed';
      addError(result, 'ANIMATION', error);
    }
    return {result, asset};
  } catch (error) {
    if (result.geometry_status === 'NOT_TESTED') result.geometry_status = 'FAIL';
    if (result.material_status === 'NOT_TESTED') result.material_status = 'FAIL';
    if (result.texture_status === 'NOT_TESTED') result.texture_status = 'NOT_RUN';
    if (result.animation_status === 'NOT_TESTED') result.animation_status = 'NOT_RUN';
    if (result.runtime_status === 'PWEB_UNKNOWN') result.runtime_status = 'FAIL';
    result.categoryReason = result.categoryReason || 'unexpected package exception';
    addError(result, 'PACKAGE', error);
    return {result, asset};
  } finally {
    if (entity) {
      try {
        entity.dispose();
        if (pool.activeAllocationCount !== 0) throw new Error('bone allocation remains after dispose');
        result.dispose_status = 'PASS';
      } catch (error) {
        result.dispose_status = 'FAIL';
        result.runtime_status = 'FAIL';
        addError(result, 'DISPOSE', error);
      }
    }
    if (pool) {
      try {pool.dispose();}
      catch (error) {result.dispose_status = 'FAIL';result.runtime_status = 'FAIL';addError(result, 'POOL_DISPOSE', error);}
    }
    closeTextures(textures);
  }
}

async function verifyDuplicateGroup(group, identities, assets, resultMap) {
  const members = group.packages.map(name => identities.find(item => item.package === name)).filter(Boolean);
  const entry = {group: group.group, status: 'FAIL', members: [], error: ''};
  const pool = new Pool(), entities = [], textures = [];
  try {
    if (members.length < 2) throw new Error('duplicate group has fewer than two mapped package identities');
    for (const identity of members) {
      const asset = assets.get(identity.package);
      if (!asset || asset.identity.slug !== identity.slug || asset.identity.package !== identity.package) throw new Error(identity.package + ': package identity unavailable or mismatched');
      if (asset.metadata.skeleton) throw new Error(identity.package + ': external skeleton prevents runtime object creation');
      const map = new Map(asset.textureRefs.map(ref => {
        const texture = new THREE.Texture();
        textures.push(texture);
        return [norm(ref), texture];
      }));
      const entity = new Entity(asset, pool, map);
      entities.push(entity);
      const clip = chooseClip(asset.metadata);
      if (clip) entity.selectClip(clip[0]);
      const runtimeIdentity = {...entity.mesh.userData.pwebMonster};
      entry.members.push({slug: identity.slug, package: identity.package, runtimeIdentity, objectName: entity.mesh.name, created: true, disposed: false});
    }
    if (new Set(entry.members.map(item => item.runtimeIdentity.slug + '/' + item.runtimeIdentity.package)).size !== members.length ||
        new Set(entry.members.map(item => item.objectName)).size !== members.length) throw new Error('distinct slug/package identities collapsed in runtime objects');
    entry.status = 'PASS';
  } catch (error) {entry.error = errorText(error);}
  finally {
    entities.forEach((entity, index) => {try {entity.dispose();entry.members[index].disposed = true;} catch (error) {entry.status = 'FAIL';entry.error += ' dispose: ' + errorText(error);}});
    try {if (pool.activeAllocationCount) throw new Error('bone pool allocation leak');pool.dispose();}
    catch (error) {entry.status = 'FAIL';entry.error += ' pool: ' + errorText(error);}
    closeTextures(textures);
  }
  for (const identity of members) {
    const result = resultMap.get(identity.package);
    if (result) result.duplicate_identity_status = entry.status;
  }
  return entry;
}

function chooseSamples(results) {
  const pass = results.filter(item => item.runtime_status === 'RUNTIME_PASS');
  const bones = [...pass].sort((a,b) => a.bones - b.bones || a.slug.localeCompare(b.slug) || a.package.localeCompare(b.package));
  const selected = new Map();
  const add = (item, reason) => {
    if (!item) return;
    const key = item.slug + '\0' + item.package;
    if (!selected.has(key)) selected.set(key, {slug:item.slug,package:item.package,bones:item.bones,vertices:item.vertices,materials:item.materials,duplicateGroup:item.duplicate_group || null,reasons:[]});
    const record = selected.get(key);
    if (!record.reasons.includes(reason)) record.reasons.push(reason);
  };
  if (bones.length) {
    const q = value => bones[Math.round((bones.length - 1) * value)];
    add(bones[0], 'bone-minimum'); add(q(0.25), 'bone-quartile-low'); add(q(0.5), 'bone-median'); add(q(0.75), 'bone-quartile-high'); add(bones.at(-1), 'bone-maximum');
    const mats = [...pass].sort((a,b) => a.materials - b.materials || a.slug.localeCompare(b.slug) || a.package.localeCompare(b.package));
    add(mats[0], 'material-count-minimum'); add(mats.at(-1), 'material-count-maximum');
    for (const item of pass.filter(item => item.duplicate_group)) add(item, 'duplicate-bin-group-' + item.duplicate_group);
  }
  return [...selected.values()];
}
function csvText(results) {
  const columns = ['slug','package','bones','vertices','stride','materials','textures','clips','clip_tested','geometry_status','material_status','texture_status','animation_status','runtime_status','dispose_status','duplicate_group','error','duplicate_identity_status','visual_status'];
  return [columns.map(csvCell).join(','), ...results.map(item => columns.map(key => csvCell(item[key])).join(','))].join('\n') + '\n';
}

async function main() {
  const mapFile = path.join(mobs, 'MANIFESTS', 'PWEB_MOBS_SLUG_PACKAGE_MAP.csv');
  const catalogFile = path.join(mobs, 'MANIFESTS', 'PWEB_MOBS_MASTER_CATALOG.json');
  const dupFile = path.join(reports, 'CORPUS_FINALIZATION', 'DUPLICATE_BIN_GROUPS.csv');
  const identities = csvRows(mapFile, true);
  const catalog = JSON.parse(jsonText(catalogFile));
  const catalogBy = new Map(catalog.map(item => [item.package, item]));
  const dupHeader = jsonText(dupFile).split(/\r?\n/, 1)[0].replaceAll('"', '').split(',');
  const dupRows = csvRows(dupFile);
  const gi = dupHeader.indexOf('group'), pi = dupHeader.indexOf('package');
  const grouped = new Map();
  for (const row of dupRows) {
    const group = row.values[gi], name = row.values[pi];
    if (!grouped.has(group)) grouped.set(group, new Set());
    grouped.get(group).add(name);
  }
  const groups = [...grouped].map(([group, names]) => ({group,packages:[...names]}));
  const groupBy = new Map(groups.flatMap(group => group.packages.map(name => [name,group.group])));
  const results = [], assets = new Map(), resultBy = new Map();
  for (let i = 0; i < identities.length; i++) {
    const identity = identities[i];
    const {result, asset} = await runRelation(identity, groupBy.get(identity.package), catalogBy.get(identity.package));
    results.push(result); resultBy.set(identity.package, result);
    if (asset && groupBy.has(identity.package)) assets.set(identity.package, asset);
    if ((i + 1) % 20 === 0 || i + 1 === identities.length) console.log('PWEB Monster batch ' + (i + 1) + '/' + identities.length + ': ' + result.runtime_status + ' ' + identity.slug + '/' + identity.package);
  }
  const dupResults = [];
  for (const group of groups) dupResults.push(await verifyDuplicateGroup(group, identities, assets, resultBy));
  const counts = Object.fromEntries(['RUNTIME_PASS','STRUCTURAL_PASS_VISUAL_UNTESTED','PARTIAL','FAIL','PWEB_UNKNOWN'].map(key => [key, results.filter(item => item.runtime_status === key).length]));
  const parsed = results.filter(item => item.bones !== '');
  const textureRows = results.filter(item => ['PASS_LOCAL','INCOMPLETE','FAIL_DECODE'].includes(item.texture_status));
  const animPass = results.filter(item => item.animation_status === 'PASS');
  const summary = {
    totalRelationsTested: results.length,
    totalPackagesTested: new Set(results.filter(item => item.localModelFiles).map(item => item.package)).size,
    totalUniqueSlugs: new Set(results.map(item => item.slug)).size,
    totalUniquePackages: new Set(results.map(item => item.package)).size,
    categories: counts,
    boneMin: parsed.length ? Math.min(...parsed.map(item => Number(item.bones))) : null,
    boneMax: parsed.length ? Math.max(...parsed.map(item => Number(item.bones))) : null,
    textureComplete: textureRows.filter(item => item.texture_status === 'PASS_LOCAL').length,
    textureIncomplete: textureRows.filter(item => item.texture_status !== 'PASS_LOCAL').length,
    animationPass: animPass.length,
    animationAdvancedSample: animPass.filter(item => item.animationAdvanced).length,
    disposePass: results.filter(item => item.dispose_status === 'PASS').length,
    runtimeObjectsCreated: results.filter(item => item.runtimeObjectCreated).length,
  };
  const duplicateIdentity = {
    totalGroups: dupResults.length,
    passedGroups: dupResults.filter(item => item.status === 'PASS').length,
    failedGroups: dupResults.filter(item => item.status !== 'PASS').length,
    totalMembers: dupResults.reduce((n,item) => n + item.members.length, 0),
    passedMembers: dupResults.filter(item => item.status === 'PASS').reduce((n,item) => n + item.members.filter(member => member.created && member.disposed).length, 0),
    hashesRecomputed: false,
    groups: dupResults,
  };
  const samples = chooseSamples(results);
  const nonPass = results.filter(item => item.runtime_status !== 'RUNTIME_PASS');
  const md = [
    '# PWeb Monster Runtime Batch V1', '',
    'Generated: ' + new Date().toISOString(), '',
    '## Scope', '',
    'The batch uses the existing slug/package map and all local packages. It reuses the current parser, texture loader, bone pool, visual entity, and clip sampler. All texture fetches were local; no external downloads, model/texture hashes, or duplicate-BIN hash recomputation occurred. Batch validation is headless and does not claim GPU visual parity. The existing V0.1 golden set was left unchanged: bguardian/bguardian, goblinchief/goblinchief, iceserpent/iceserpent.', '',
    'Geometry PASS includes model BIN boundary, vertex stride, bone indices, material/group structure, and group coverage. Texture decoding used sharp behind a Node ImageBitmap shim while the project texture loader applied runtime settings.', '',
    '## Totals', '',
    '- TOTAL_RELATIONS_TESTED = ' + summary.totalRelationsTested,
    '- TOTAL_PACKAGES_TESTED = ' + summary.totalPackagesTested,
    '- TOTAL_UNIQUE_SLUGS = ' + summary.totalUniqueSlugs,
    '- RUNTIME_PASS = ' + counts.RUNTIME_PASS,
    '- STRUCTURAL_PASS_VISUAL_UNTESTED = ' + counts.STRUCTURAL_PASS_VISUAL_UNTESTED,
    '- PARTIAL = ' + counts.PARTIAL,
    '- FAIL = ' + counts.FAIL,
    '- PWEB_UNKNOWN = ' + counts.PWEB_UNKNOWN,
    '- BONE_MIN = ' + summary.boneMin,
    '- BONE_MAX = ' + summary.boneMax,
    '- TEXTURE_COMPLETE = ' + summary.textureComplete,
    '- TEXTURE_INCOMPLETE = ' + summary.textureIncomplete,
    '- ANIMATION_PASS = ' + summary.animationPass,
    '- ANIMATION_ADVANCED_SAMPLE = ' + summary.animationAdvancedSample,
    '- DISPOSE_PASS = ' + summary.disposePass,
    '- DUPLICATE_IDENTITY_PASS = ' + duplicateIdentity.passedGroups + '/' + duplicateIdentity.totalGroups + ' groups; ' + duplicateIdentity.passedMembers + '/' + duplicateIdentity.totalMembers + ' variants', '',
    '## Existing duplicate-BIN groups: runtime identity check', '',
    '| Group | Package identities | Result |', '|---|---|---|',
    ...dupResults.map(item => '| ' + item.group + ' | ' + item.members.map(member => member.slug + '/' + member.package).join(', ') + ' | ' + item.status + (item.error ? ': ' + item.error : '') + ' |'),
    '', 'Group membership comes from the already completed duplicate-BIN report. Each member was instantiated together and its mesh runtime identity checked; this did not recalculate BIN hashes.', '',
    '## Automatic visual sample navigation', '',
    'Candidates are selected from RUNTIME_PASS entries: bone minimum, low quartile, median, high quartile, maximum, every passing duplicate-BIN variant, and material minimum/maximum. The lab navigator reads the generated list.', '',
    '| # | Identity | Bones | Materials | Reasons |', '|---:|---|---:|---:|---|',
    ...samples.map((item,index) => '| ' + (index + 1) + ' | ' + item.slug + '/' + item.package + ' | ' + item.bones + ' | ' + item.materials + ' | ' + item.reasons.join(', ') + ' |'),
    '', '## Non-pass results and failures', '',
    '| Category | Identity | Reason |', '|---|---|---|',
    ...(nonPass.length ? nonPass.map(item => '| ' + item.runtime_status + ' | ' + item.slug + '/' + item.package + ' | ' + (item.error || item.categoryReason || 'reason not recorded') + ' |') : ['| — | — | None. |']),
    '', 'Every non-pass row is listed; expected runtime limitations remain isolated from the V0.1 golden set.', '',
  ].join('\n');

  const report = {
    schema: 'pweb-monster-runtime-batch-v1',
    generatedAt: new Date().toISOString(),
    sources: {mapping:'MOBS/MANIFESTS/PWEB_MOBS_SLUG_PACKAGE_MAP.csv',catalog:'MOBS/MANIFESTS/PWEB_MOBS_MASTER_CATALOG.json',duplicateGroups:'MOBS/REPORTS/CORPUS_FINALIZATION/DUPLICATE_BIN_GROUPS.csv',hashesRecomputed:false,externalFetches:0,goldenSet:['bguardian/bguardian','goblinchief/goblinchief','iceserpent/iceserpent']},
    summary, duplicateIdentity, massVisualSample:samples,
    results:results.map(item => {
      const {localModelFiles,localTextures,animationAdvanced,runtimeObjectCreated,categoryReason,...fields} = item;
      return {...fields,localModelFiles,localTextures,animationAdvanced,runtimeObjectCreated,categoryReason};
    }),
  };
  await fsp.mkdir(reports, {recursive:true});
  await Promise.all([
    fsp.writeFile(path.join(reports,'PWEB_MONSTER_RUNTIME_BATCH_V1.csv'),csvText(results),'utf8'),
    fsp.writeFile(path.join(reports,'PWEB_MONSTER_RUNTIME_BATCH_V1.md'),md,'utf8'),
    fsp.writeFile(path.join(reports,'PWEB_MONSTER_RUNTIME_BATCH_V1.json'),JSON.stringify(report,null,2) + '\n','utf8'),
  ]);
  console.log(JSON.stringify({summary,duplicateIdentity:{totalGroups:duplicateIdentity.totalGroups,passedGroups:duplicateIdentity.passedGroups,failedGroups:duplicateIdentity.failedGroups,totalMembers:duplicateIdentity.totalMembers,passedMembers:duplicateIdentity.passedMembers},sampleCount:samples.length},null,2));
}

try {await main();}
finally {
  if (oldBitmap === undefined) delete globalThis.createImageBitmap;
  else globalThis.createImageBitmap = oldBitmap;
}
