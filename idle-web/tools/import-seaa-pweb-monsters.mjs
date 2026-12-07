import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import {register} from 'node:module';
import {fileURLToPath} from 'node:url';

const appRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const projectRoot = path.resolve(appRoot, '..');
const rawRoot = path.join(projectRoot, 'MOBS', 'RAW');
const catalogPath = path.join(projectRoot, 'MOBS', 'MANIFESTS', 'PWEB_MOBS_MASTER_CATALOG.json');
const mappingPath = path.join(projectRoot, 'MOBS', 'MANIFESTS', 'PWEB_MOBS_SLUG_PACKAGE_MAP.csv');
const stagePath = path.join(appRoot, 'public', 'data', 'pweb', 'stages', 'seaa.json');
const identityPath = path.join(appRoot, 'game-data', 'pweb-monster-identities.json');
const reportPath = path.join(projectRoot, 'docs', 'gameplay', 'seaa-pweb-monster-assets-2026-11-13.json');

register(new URL('../tests/pweb-typescript-extension-loader.mjs', import.meta.url), import.meta.url);
const {parsePWebMonsterPackage} = await import('../lib/runtime-v2/pweb-monster-asset.ts');
const digest = bytes => crypto.createHash('sha256').update(bytes).digest('hex');
const readJson = async file => JSON.parse((await fs.readFile(file, 'utf8')).replace(/^\uFEFF/, ''));
const fetchBytes = async url => {
  const response = await fetch(url, {signal: AbortSignal.timeout(25_000)});
  if (!response.ok) throw new Error(`${url} returned HTTP ${response.status}`);
  return Buffer.from(await response.arrayBuffer());
};
const safeSlug = name => {
  const slug = name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '');
  if (!/^[a-z0-9]+$/.test(slug)) throw new Error(`Cannot derive a safe PWeb model slug for ${name}`);
  return slug;
};
const atomicWrite = async (file, contents) => {
  const temporary = `${file}.${process.pid}.tmp`;
  await fs.writeFile(temporary, contents);
  await fs.rename(temporary, file);
};

const [stage, identityCatalog, catalog, mappingText] = await Promise.all([
  readJson(stagePath), readJson(identityPath), readJson(catalogPath), fs.readFile(mappingPath, 'utf8'),
]);
const identities = identityCatalog.monsters;
if (!Array.isArray(identities)) throw new Error('The PWeb monster identity catalog has no monsters array.');
if (stage.field?.stage !== 'seaa' || stage.field.id !== 91 || stage.population?.monsters?.length !== 7)
  throw new Error('The published SeaA snapshot is not the expected seven-species field 91 roster.');

const plans = [];
for (const rosterEntry of stage.population.monsters) {
  const identity = identities.find(row => row.name === rosterEntry.name && row.maps?.includes(stage.field.id));
  if (!identity) throw new Error(`PWeb ID/map crosswalk is missing for ${rosterEntry.name}.`);
  const slug = safeSlug(rosterEntry.name);
  const packageId = slug;
  const baseUrl = `https://cdn.pweb.world/assets/models/char/monster/${slug}/${packageId}`;
  const [jsonBytes, binBytes] = await Promise.all([
    fetchBytes(`${baseUrl}.model.json`), fetchBytes(`${baseUrl}.model.bin`),
  ]);
  const asset = parsePWebMonsterPackage({slug, package: packageId}, jsonBytes, binBytes);
  if (!asset.metadata.clips?.stand || !asset.metadata.clips?.dead || !asset.metadata.clips?.attack)
    throw new Error(`${rosterEntry.name} is missing a required PWeb stand/dead/attack clip.`);

  const dependencies = [];
  for (const reference of asset.textureRefs) {
    if (!/^char\/monster\/[a-z0-9_/-]+\/[a-z0-9_. -]+\.png$/i.test(reference) || reference.includes('..'))
      throw new Error(`${rosterEntry.name} contains an unsafe PWeb texture reference: ${reference}`);
    const bytes = await fetchBytes(`https://cdn.pweb.world/assets/${reference}`);
    if (bytes.subarray(0, 8).toString('hex') !== '89504e470d0a1a0a')
      throw new Error(`${reference} is not a PNG texture.`);
    dependencies.push({
      asset: reference,
      url: `https://cdn.pweb.world/assets/${reference}`,
      fileName: path.posix.basename(reference),
      bytes: bytes.length,
      sha256: digest(bytes),
      content: bytes,
    });
  }
  plans.push({rosterEntry, identity, slug, packageId, baseUrl, jsonBytes, binBytes, asset, dependencies});
}

// Existing package identities are reused only if every public CDN byte still matches.
for (const plan of plans) {
  const packageRoot = path.join(rawRoot, plan.packageId);
  let packageExists = true;
  try {await fs.access(packageRoot);} catch (error) {if (error.code === 'ENOENT') packageExists = false; else throw error;}
  let allFilesExist = true;
  for (const [name, remote] of [[`${plan.packageId}.model.json`, plan.jsonBytes], [`${plan.packageId}.model.bin`, plan.binBytes]]) {
    try {
      const local = await fs.readFile(path.join(packageRoot, name));
      if (digest(local) !== digest(remote)) throw new Error(`Existing PWeb package differs at ${path.join(packageRoot, name)}; refusing to overwrite.`);
    } catch (error) {
      if (error.code === 'ENOENT') allFilesExist = false;
      else throw error;
    }
  }
  for (const dependency of plan.dependencies) {
    try {
      const local = await fs.readFile(path.join(packageRoot, 'textures', dependency.fileName));
      if (digest(local) !== dependency.sha256) throw new Error(`Existing PWeb texture differs at ${path.join(packageRoot, dependency.fileName)}; refusing to overwrite.`);
    } catch (error) {
      if (error.code === 'ENOENT') allFilesExist = false;
      else throw error;
    }
  }
  if (packageExists) {
    try {await fs.access(path.join(packageRoot, 'manifest.json'));}
    catch (error) {if (error.code === 'ENOENT') allFilesExist = false; else throw error;}
  }
  if (packageExists && !allFilesExist) throw new Error(`Existing package ${plan.packageId} is incomplete; refusing to modify it in place.`);
  plan.reuseExisting = packageExists;
  const existing = catalog.find(row => row.package === plan.packageId);
  if (existing && (existing.jsonSha256 !== digest(plan.jsonBytes) || existing.binSha256 !== digest(plan.binBytes)))
    throw new Error(`Catalog package ${plan.packageId} has a different source hash; refusing to replace it.`);
}

const stageRoot = await fs.mkdtemp(path.join(rawRoot, '.seaa-import-'));
try {
  for (const plan of plans) {
    if (plan.reuseExisting) continue;
    const packageRoot = path.join(stageRoot, plan.packageId);
    await fs.mkdir(packageRoot, {recursive: true});
    await fs.writeFile(path.join(packageRoot, `${plan.packageId}.model.json`), plan.jsonBytes);
    await fs.writeFile(path.join(packageRoot, `${plan.packageId}.model.bin`), plan.binBytes);
    const dependencies = [];
    for (const dependency of plan.dependencies) {
      const texturePath = path.join(packageRoot, 'textures', dependency.fileName);
      await fs.mkdir(path.dirname(texturePath), {recursive: true});
      await fs.writeFile(texturePath, dependency.content);
      dependencies.push({
        asset: dependency.asset,
        url: dependency.url,
        path: `MOBS/RAW/${plan.packageId}/textures/${dependency.fileName}`,
        status: 'EXISTS',
        bytes: dependency.bytes,
        sha256: dependency.sha256,
      });
    }
    const manifest = {
      slug: plan.slug,
      package: plan.packageId,
      source: 'Public PWeb CDN model package; exact PWeb identity from field 91 roster and monster identity catalog.',
      modelJson: {url: `${plan.baseUrl}.model.json`, path: `MOBS/RAW/${plan.packageId}/${plan.packageId}.model.json`, bytes: plan.jsonBytes.length, sha256: digest(plan.jsonBytes)},
      modelBin: {url: `${plan.baseUrl}.model.bin`, path: `MOBS/RAW/${plan.packageId}/${plan.packageId}.model.bin`, bytes: plan.binBytes.length, sha256: digest(plan.binBytes)},
      dependencies,
      clips: Object.keys(plan.asset.metadata.clips ?? {}),
      complete: true,
    };
    await atomicWrite(path.join(packageRoot, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`);
  }

  for (const plan of plans) {
    if (!plan.reuseExisting) await fs.rename(path.join(stageRoot, plan.packageId), path.join(rawRoot, plan.packageId));
  }

  const mapLines = mappingText.replace(/^\uFEFF/, '').trimEnd().split(/\r?\n/);
  for (const plan of plans) {
    const pair = `"${plan.slug}","${plan.packageId}"`;
    if (!mapLines.includes(pair)) mapLines.push(pair);
  }
  const nextMapping = `${mapLines.join('\n')}\n`;

  for (const plan of plans) {
    const jsonSha256 = digest(plan.jsonBytes), binSha256 = digest(plan.binBytes);
    const row = {
      package: plan.packageId,
      slugs: [plan.slug],
      jsonExists: true,
      binExists: true,
      jsonBytes: plan.jsonBytes.length,
      binBytes: plan.binBytes.length,
      jsonSha256,
      binSha256,
      textureRefs: plan.dependencies.length,
      textureFiles: plan.dependencies.length,
      missingTextures: [],
      complete: true,
    };
    const index = catalog.findIndex(existing => existing.package === plan.packageId);
    if (index < 0) catalog.push(row);
    else catalog[index] = {...catalog[index], ...row, slugs: [...new Set([...(catalog[index].slugs ?? []), plan.slug])]};
  }
  await atomicWrite(catalogPath, `${JSON.stringify(catalog, null, 2)}\n`);
  await atomicWrite(mappingPath, nextMapping);

  const report = {
    schema: 'SEAA_PWEB_MONSTER_ASSET_AUDIT_V1',
    capturedAt: new Date().toISOString(),
    field: {slug: stage.field.stage, publicPwebId: stage.field.id, name: stage.field.name},
    scope: 'Visual asset preparation only; PWeb does not publish species-to-zone coordinates, AI/combat tables, drops, quests, or a neighboring field for SeaA.',
    monsters: plans.map(plan => ({
      pwebId: plan.identity.id,
      name: plan.rosterEntry.name,
      level: plan.rosterEntry.level,
      populationPct: plan.rosterEntry.pct,
      slug: plan.slug,
      package: plan.packageId,
      source: plan.baseUrl,
      bones: plan.asset.metadata.bones,
      vertices: plan.asset.metadata.vertexCount,
      clips: Object.keys(plan.asset.metadata.clips ?? {}),
      movementClips: ['walk', 'run'].filter(clip => Boolean(plan.asset.metadata.clips?.[clip])),
      textures: plan.dependencies.map(({asset, bytes, sha256}) => ({asset, bytes, sha256})),
      modelJsonSha256: digest(plan.jsonBytes),
      modelBinSha256: digest(plan.binBytes),
    })),
  };
  await fs.mkdir(path.dirname(reportPath), {recursive: true});
  await atomicWrite(reportPath, `${JSON.stringify(report, null, 2)}\n`);
  console.log(JSON.stringify({
    imported: report.monsters.length,
    totalBytes: plans.reduce((sum, plan) => sum + plan.jsonBytes.length + plan.binBytes.length + plan.dependencies.reduce((bytes, dependency) => bytes + dependency.bytes, 0), 0),
    missingMovementClips: report.monsters.filter(monster => monster.movementClips.length < 2).map(monster => ({name: monster.name, clips: monster.movementClips})),
    report: path.relative(projectRoot, reportPath).replaceAll('\\', '/'),
    monsters: report.monsters.map(({name, slug, package: packageId, clips}) => ({name, slug, package: packageId, clips})),
  }, null, 2));
} finally {
  await fs.rm(stageRoot, {recursive: true, force: true});
}
