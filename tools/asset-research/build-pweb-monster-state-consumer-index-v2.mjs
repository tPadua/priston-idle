import {createHash} from 'node:crypto';
import {mkdir, readFile, writeFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const reportRoot = path.join(root, 'MOBS', 'REPORTS');
const sources = [
  {bundle: 'pweb-live-bundle.js', localPath: 'tools/asset-research/output/pweb-monster-contract/pweb-live-bundle.js', metaPath: 'tools/asset-research/output/pweb-monster-contract/PWEB_LIVE_BUNDLE.json'},
  {bundle: 'index-DDYWfAAO.js', localPath: 'tools/asset-research/output/pweb-monster-full-catalog/discovery-sources/index-DDYWfAAO.js', metaPath: 'tools/asset-research/output/pweb-monster-full-catalog/PWEB_MONSTER_DISCOVERY.json'},
];
const indexed = [];
for (const source of sources) {
  const [bytes, metadataText] = await Promise.all([readFile(path.join(root, source.localPath)), readFile(path.join(root, source.metaPath), 'utf8')]);
  const text = bytes.toString('utf8');
  const metadata = JSON.parse(metadataText);
  const expected = source.bundle === 'pweb-live-bundle.js'
    ? metadata.bundle
    : metadata.sources.scripts.find(script => script.saved === source.localPath);
  const sha256 = createHash('sha256').update(bytes).digest('hex');
  if (!expected || expected.bytes !== bytes.byteLength || expected.sha256 !== sha256) throw new Error(`${source.bundle} hash/length differs from public retrieval metadata`);
  const sourceRows = [
    {anchor: 'MonsterEffect.start generic motion lookup and attack fallback', key: 'start(t,e,s){let x=s.motions.filter(A=>A.state===e.kind);x.length||(x=s.motions.filter(A=>A.state==="attack"))'},
    {anchor: 'gameplay event dispatch', key: 'case"monsterAct":'},
    {anchor: 'Monster Duel producer: event.kind attack or skill, variant, sequence, target', key: 'attack(t,e){const x=t.motions.filter(l=>l.state==="skill").length&&'},
    {anchor: 'declared clip guard and model.play', key: 't.model&&a&&t.model.clips.includes(a.clip)&&(t.model.play(a.clip),t.motion="attack",t.seq=e.seq)'},
    {anchor: 'Monster Duel busy completion', key: 'i.busy<=0&&i.model.play("stand")'},
    {anchor: 'model JSON loader failure fallback', key: 'models/${n}.model.json`'},
  ];
  for (const item of sourceRows) {
    const offset = text.indexOf(item.key);
    indexed.push({bundle: source.bundle, url: expected.url, sha256, bytes: bytes.byteLength, anchor: item.anchor, offset, matched: offset >= 0});
  }
}
if (indexed.some(row => !row.matched)) throw new Error(`Missing bundle anchor(s): ${indexed.filter(row => !row.matched).map(row => `${row.bundle}:${row.anchor}`).join('; ')}`);

const sourceTable = sources.map(source => {
  const row = indexed.find(value => value.bundle === source.bundle);
  return `| ${row.bundle} | ${row.url} | ${row.bytes} | ${row.sha256} |`;
}).join('\n');
const anchorRows = indexed.map(row => `| ${row.bundle} | ${row.anchor} | ${row.offset} |`).join('\n');
const markdown = `# PWeb Monster state consumer index V2\n\nGenerated: ${new Date().toISOString()}\n\nBoth saved public runtime bundles are byte-length and SHA-256 verified against their retrieval metadata. Repeated behavior in the two releases counts as one observed contract, not additional package coverage.\n\n| Bundle | Public URL | Bytes | SHA-256 |\n|---|---|---:|---|\n${sourceTable}\n\n## Generic Monster action event\n\nThe main runtime dispatches the message type \`monsterAct\` to the generic Monster effect consumer. The public Monster Duel producer constructs the observed event shape \`{t: "monsterAct", id, kind, v, seq, targetId}\`. The consumer reads \`id\`, \`kind\`, \`v\`, \`seq\`, and optional target fields; the public producer emits \`kind: "attack"\` or \`kind: "skill"\`, chooses \`v\` from 0 through 7, increments \`seq\`, and includes the target Monster ID. The generic consumer’s actor model is looked up dynamically by Monster ID and its \`model.json\` is loaded from that actor's runtime model identity.\n\n| event.kind value | evidence | package-specific meaning |\n|---|---|---|\n| \`attack\` | \`DIRECT_GENERIC_CONTRACT\` | Exact package remains determined by the runtime host; compatibility requires a declared matching motion and clip. |\n| \`skill\` | \`DIRECT_GENERIC_CONTRACT\` | Exact package remains determined by the runtime host; if no skill motion exists, the consumer retries the attack motion list. |\n| \`damage\`, \`stand\`, \`walk\`, \`dead\`, other strings | \`PWEB_UNKNOWN\` as generic event kinds | The Monster Duel handles stand and damage by direct clip calls; no Monster action producer was observed emitting these as \`event.kind\`. Walk/dead calls elsewhere are not Monster action evidence. |\n\n## Resolution contract\n\n1. Filter the actor package's \`model.json.motions\` by exact \`motion.state === event.kind\`.\n2. If the result is empty, filter again for \`state === "attack"\`. This fallback branch is explicit in the consumer.\n3. Select \`motions[event.v % motions.length]\` when candidates exist.\n4. The selected action object references a clip. The model plays it only if the runtime model exists and its declared clip list contains that exact clip. A missing declaration skips \`model.play\`, leaves the selected model clip and action sequence unchanged, and produces no missing-clip warning/error in this consumer.\n5. If no motion is available, the consumer may create an effect-only synthetic attack object only when the actor has FX metadata and the package has no motions at all. Its model play still requires declared clip \`attack\`. That branch depends on dynamic actor FX metadata, not just the package identity; this package-only resolver therefore reports no package action clip. The generic consumer does not throw or warn merely because the clip guard fails. FX callback exceptions are caught and logged separately as \`monsterfx\`.\n\nThe PWeb model wrapper's \`play(clip)\` restarts source frame zero. Its model clip sampler advances at 35 source ticks/second; \`(samples - 1) * step\` is the final-frame extent, \`loop=true\` wraps, and \`loop=false\` clamps. The action consumer itself does not override the model clip's loop flag.\n\n## Completion and return behavior\n\nThe generic action consumer schedules its visual/effect callbacks from the event frames and guards stale callbacks using the Monster identity, alive flag, and sequence. It contains no action-clip completion callback that returns the generic Monster to stand. Therefore generic-contract actions expose \`nextStateKnown=false\`. The separate Monster Duel preview keeps a busy timer and explicitly calls \`play("stand")\` when the timer expires for attack, skill, and damage. That return is direct evidence only for its fixed BGuardian and Death Knight package samples. Damage in this preview is a direct target clip call when the target is idle; it is not an observed \`monsterAct.kind="damage"\`.\n\n## Source locations\n\n| Bundle | Function/evidence anchor | Character offset |\n|---|---|---:|\n${anchorRows}\n\nThe prior V1 index remains as the state-mapping audit. Package-compatible generic action evidence is computed separately in \`PWEB_MONSTER_ACTION_COVERAGE_V1.csv\`; no generic match is promoted to \`DIRECT_PACKAGE\`.\n`;

await mkdir(reportRoot, {recursive: true});
await writeFile(path.join(reportRoot, 'PWEB_MONSTER_STATE_CONSUMER_INDEX_V2.md'), markdown, 'utf8');
console.log(`Verified ${sources.length} public bundles and ${indexed.length} consumer anchors; observed Monster event kinds: attack, skill.`);
