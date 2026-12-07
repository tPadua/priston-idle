import {createHash} from 'node:crypto';
import {writeFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const bundleUrl = 'https://pweb.world/_app/index-Y9t2HBNV.js';
const response = await fetch(bundleUrl, {headers: {'accept': 'text/javascript'}, signal: AbortSignal.timeout(30000)});
if (!response.ok) throw new Error(`Public PWeb bundle request failed: HTTP ${response.status}`);
const bytes = Buffer.from(await response.arrayBuffer());
const source = bytes.toString('utf8');
const sha256 = createHash('sha256').update(bytes).digest('hex');
const terms = [
  'skyGrey', 'worldColor', 'darkLevel', 'lampLevel', 'stageNight', 'nightFold', 'STAGE_NIGHT_FOLD',
  'userData.lights', 'fieldScene.fog', 'scene.fog', 'renderLater', 'world.enter', 'fieldStages',
  'fieldId', 'startTicks', 'setTick(', 'world.json', '.objects', 'field/', 'loadObjects(',
  'loadObjects', 'setViewFade(', 'objectStage', 'syncObjects(', 'stageNight.update',
  'skyGreyU', 'fieldStages=t.stages', 'clockBase', 'lampLevel', 'fogNear', 'fogFar',
  'weather', 'this.objects.push', 'zTe(', 'Fye(', 'Wye(', 'Nye(', 'KTe(', 'YTe(',
  'BTe(', 'Ajt(', 'stageNight.update(', '.lights??[]', 'drawnFeet()', 'DLe=',
  'this.backColor', 'worldColor.value.set', 'fogColor:', 'nightFold(',
  'instance.position', 'object.position', 'position.copy(', 'position.set(', 'matrixWorld', 'matrixAutoUpdate',
  'worldTransform', 'objectTransform', 'stageObjects', 'fieldObjects', 'fieldObject', 'objectPlacement',
  'placement', 'transform', 'setPosition(', 'setTransform(', 'setTick(0)', 'syncFrom(',
  'objectStage.set', 'scene.add(i.object)', 'Qlt=async', 'objects??[]', 'fieldStages=t.stages',
  'v-ani', 'ani object', 'stage object', 'field object', 'loadObjects(',
];
const searches = terms.map(term => {
  const indices = [];
  let cursor = 0;
  while (indices.length < 200) {
    const index = source.indexOf(term, cursor);
    if (index < 0) break;
    indices.push(index);
    cursor = index + Math.max(1, term.length);
  }
  return {
    term,
    matchesCapped: indices.length,
    samples: indices.slice(0, 12).map(index => ({offset: index, context: source.slice(Math.max(0, index - 240), Math.min(source.length, index + 360))})),
  };
});
const output = {
  schema: 'PWEB_STAGE_PUBLIC_BUNDLE_SEARCH_V1',
  capturedAt: new Date().toISOString(),
  scope: 'Public unauthenticated browser-delivered JavaScript bundle only; no browser session, credentials, or private API.',
  bundle: {url: bundleUrl, http: response.status, bytes: bytes.byteLength, sha256, lastModified: response.headers.get('last-modified')},
  searches,
};
const destination = path.join(repo, 'MAPS/REPORTS/PWEB_STAGE_PUBLIC_BUNDLE_SEARCH_V1.json');
await writeFile(destination, JSON.stringify(output, null, 2) + '\n', 'utf8');
console.log(JSON.stringify({bundle: output.bundle, searches: searches.map(search => ({term: search.term, matchesCapped: search.matchesCapped}))}, null, 2));
