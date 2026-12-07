import {createHash} from 'node:crypto';
import {mkdir, readFile, writeFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const bundlePath = path.join(root, 'MOBS', 'TEMP', 'pweb-js', 'index-BpJu7mZL.js');
const capturePath = `${bundlePath}.capture.json`;
const bundle = await readFile(bundlePath, 'utf8');
const capture = JSON.parse(await readFile(capturePath, 'utf8'));
const sha256 = createHash('sha256').update(bundle).digest('hex');

function evidence(token, radius = 280) {
  const offset = bundle.indexOf(token);
  return {token, offset, excerpt: offset < 0 ? '' : bundle.slice(Math.max(0, offset - 100), Math.min(bundle.length, offset + radius))};
}

const monsterState = evidence('static monsterState(t)');
const targetPayload = evidence('hp:t.state.hp,hpMax:t.state.hpMax');
const targetHpUi = evidence('const B=c.hpMax??0;');
const data = {
  schema: 'pweb-monster-hpmax-reconciliation-v4',
  generatedAt: new Date().toISOString(),
  bundle: {url: capture.url, http: capture.http, bytes: capture.bytes, sha256, etag: capture.etag, lastModified: capture.lastModified, capturedAt: capture.capturedAt, localPath: 'MOBS/TEMP/pweb-js/index-BpJu7mZL.js'},
  evidence: {monsterState, targetPayload, targetHpUi},
  conclusion: {
    status: 'PWEB_PARTIAL',
    currentHp: 'PWEB_DIRECT',
    hpMaxConstructorDefault: {status: 'PWEB_DIRECT', value: 1, rule: 'Monster state constructor applies hpMax ?? 1.'},
    hpMaxWireProducer: 'PWEB_UNKNOWN',
    hpMaxUi: 'PWEB_DIRECT_UI',
    hpMaxUiRule: 'Target bar consumes hp/hpMax and derives ratio only when the resulting maximum is positive.',
    realMonsterGameplayMaximum: 'PWEB_UNKNOWN',
    policy: 'Mirror the observed constructor default of 1 in the local presentation adapter; do not infer or persist a real gameplay maximum from this fallback.',
  },
  priorNegativeEvidence: 'PWEB_MONSTER_HP_MAX_NEGATIVE_EVIDENCE_V3 remains historical and is superseded for the constructor-default question only; it remains valid for the absence of a proven server-side maximum producer.',
};

if (sha256 !== capture.sha256 || monsterState.offset < 0 || !monsterState.excerpt.includes('hpMax:t.hpMax??1')) {
  throw new Error('Latest public PWeb bundle could not verify the captured checksum or the Monster hpMax constructor default.');
}

const reportDir = path.join(root, 'MOBS', 'REPORTS');
await mkdir(reportDir, {recursive: true});
await writeFile(path.join(reportDir, 'PWEB_MONSTER_HP_MAX_RECONCILIATION_V4.json'), `${JSON.stringify(data, null, 2)}\n`, 'utf8');
await writeFile(path.join(reportDir, 'PWEB_MONSTER_HP_MAX_RECONCILIATION_V4.md'), `# PWeb Monster HP maximum reconciliation V4\n\nGenerated: ${data.generatedAt}\n\n## Latest public bundle\n\n- URL: ${data.bundle.url}\n- HTTP: ${data.bundle.http}\n- Last-Modified: ${data.bundle.lastModified}\n- Captured: ${data.bundle.capturedAt}\n- Bytes: ${data.bundle.bytes}\n- SHA-256: \`${data.bundle.sha256}\`\n- ETag: ${JSON.stringify(data.bundle.etag)}\n\n## Finding\n\n**HP_MAX = PWEB_PARTIAL.** The current public Monster state constructor uses \`hpMax ?? 1\`; that default is direct client behavior. The current HP and max value are then forwarded to the target consumer, whose bar derives a ratio when the maximum is positive. This closes the display fallback contract.\n\nThe server-side source of a real Monster maximum remains **PWEB_UNKNOWN**. The literal default \`1\` is not a gameplay maximum and must not be persisted or used to infer combat balance.\n\n## Source anchors\n\n- Monster state constructor offset: ${monsterState.offset}\n- Target payload offset: ${targetPayload.offset}\n- HP bar consumer offset: ${targetHpUi.offset}\n- Full excerpts and the exact capture metadata are in the companion JSON.\n\nPrior negative-evidence V3 remains unchanged as a historical report; this V4 supersedes its conclusion only on the constructor default and continues to mark the real server producer unknown.\n`, 'utf8');

console.log(JSON.stringify({schema: data.schema, status: data.conclusion.status, sha256, offsets: {monsterState: monsterState.offset, targetPayload: targetPayload.offset, targetHpUi: targetHpUi.offset}}));
