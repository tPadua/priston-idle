import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const input = process.argv[2];
if (!input) throw new Error('Usage: node tools/asset-research/build-pweb-skill-catalog-v1.mjs <downloaded-public-pweb-bundle.js>');
const sourceBytes = fs.readFileSync(path.resolve(input));
const source = sourceBytes.toString('utf8');
const sourceSha256 = createHash('sha256').update(sourceBytes).digest('hex');
const motionMatches = [...source.matchAll(/\b(SKILL_[A-Z0-9_]+):\{motion:"([^"]+)"/g)];
const targetMatches = [...source.matchAll(/\b(SKILL_[A-Z0-9_]+):\{at:"(target|self|line|area)"/g)];
const targetRows = new Map();
for (const match of targetMatches) {
  const start = match.index;
  const next = source.indexOf('},SKILL_', start);
  const end = next < 0 ? Math.min(source.length, start + 1000) : next + 1;
  const fragment = source.slice(start, end);
  const rangeMatch = fragment.match(/\br:(\[[^\]]+\]|[0-9]+(?:\.[0-9]+)?|lst\([^)]*\))/);
  const lineWidth = fragment.match(/\bw:([0-9]+(?:\.[0-9]+)?)/)?.[1] ?? null;
  const lineLength = fragment.match(/\blen:(\[[^\]]+\]|[0-9]+(?:\.[0-9]+)?|lst\([^)]*\))/)?.[1] ?? null;
  targetRows.set(match[1], {
    clientAutomationTargetHint: match[2],
    clientAutomationRangeHint: rangeMatch?.[1] ?? lineLength,
    clientAutomationLineWidthHint: lineWidth,
    clientAutomationHintEvidence: 'PWEB_DIRECT_PUBLIC_BUNDLE_AUTOMATION_HINT',
  });
}

const rows = motionMatches.map((match, index) => {
  const code = match[1];
  const next = motionMatches[index + 1]?.index ?? Math.min(source.length, match.index + 4000);
  const fragment = source.slice(match.index, next);
  const handlerTypes = ['cast', 'hit', 'keep', 'event'].filter(key => new RegExp(`\\b${key}:`).test(fragment));
  return Object.freeze({
    code,
    displayName: null,
    publicVisualMotion: match[2],
    publicVisualHandlerTypes: Object.freeze(handlerTypes),
    iconPathTemplate: 'image/sinimage/inter/skillicon/{runtime-skill-id}.png',
    iconIdMapping: 'PWEB_UNKNOWN',
    ...targetRows.get(code),
    serverTargetType: 'PWEB_AUTH_REQUIRED',
    requiredLevel: 'PWEB_AUTH_REQUIRED',
    manaCost: 'PWEB_AUTH_REQUIRED',
    staminaCost: 'PWEB_AUTH_REQUIRED',
    cooldown: 'PWEB_AUTH_REQUIRED',
    requirements: 'PWEB_AUTH_REQUIRED',
    characterClipMapping: 'PWEB_UNKNOWN',
    semanticEvidence: 'PWEB_DIRECT_PUBLIC_SKILL_VISUAL_MAPPING',
  });
});
if (rows.length !== new Set(rows.map(row => row.code)).size) throw new Error('Public skill visual map contains duplicate code keys.');

const bundleTokens = [...new Set(source.match(/\bSKILL_[A-Z0-9_]+\b/g) ?? [])];
const metadata = {
  schema: 'PWEB_SKILL_CATALOG_V1',
  source: {url: 'https://pweb.world/_app/index-CoAH8NOP.js', fetchedDate: new Date().toISOString().slice(0, 10), bytes: sourceBytes.byteLength, sha256: sourceSha256},
  scope: 'Public client visual/action metadata only. Not an authenticated character skill list and not permission to cast.',
  counts: {publicSkillVisualMappings: rows.length, skillTokensIncludingVisualEvents: bundleTokens.length, clientAutomationTargetHints: targetRows.size},
  rows,
};
const csvEscape = value => {
  const text = value == null ? '' : Array.isArray(value) ? value.join('|') : String(value);
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
};
const headers = ['code','display_name','public_visual_motion','public_visual_handler_types','icon_path_template','icon_id_mapping','client_automation_target_hint','client_automation_range_hint','client_automation_line_width_hint','client_automation_hint_evidence','server_target_type','required_level','mana_cost','stamina_cost','cooldown','requirements','character_clip_mapping','semantic_evidence'];
const csv = [headers.join(','), ...rows.map(row => [row.code,row.displayName,row.publicVisualMotion,row.publicVisualHandlerTypes,row.iconPathTemplate,row.iconIdMapping,row.clientAutomationTargetHint,row.clientAutomationRangeHint,row.clientAutomationLineWidthHint,row.clientAutomationHintEvidence,row.serverTargetType,row.requiredLevel,row.manaCost,row.staminaCost,row.cooldown,row.requirements,row.characterClipMapping,row.semanticEvidence].map(csvEscape).join(','))].join('\n') + '\n';

const dataDir = path.join(ROOT, 'idle-web/public/data');
const reportDir = path.join(ROOT, 'SKILLS/REPORTS');
fs.mkdirSync(dataDir, {recursive: true});
fs.mkdirSync(reportDir, {recursive: true});
fs.writeFileSync(path.join(dataDir, 'pweb-skills-v1.json'), `${JSON.stringify(metadata, null, 2)}\n`);
fs.writeFileSync(path.join(reportDir, 'PWEB_SKILL_CATALOG_V1.csv'), csv);
console.log(JSON.stringify({catalogRows: rows.length, skillTokens: bundleTokens.length, targetHints: targetRows.size, sha256: sourceSha256}, null, 2));
