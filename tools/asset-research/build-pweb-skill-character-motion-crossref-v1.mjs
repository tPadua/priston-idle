import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const skillCsv = path.join(root, 'SKILLS', 'REPORTS', 'PWEB_SKILL_CATALOG_V1.csv');
const sourceRoot = path.join(root, 'CHARACTERS', 'RAW', 'tmabcd');
const reportRoot = path.join(root, 'SKILLS', 'REPORTS');
const familySpecs = [
  {family: 'M1', skeleton: 'm1bip', bones: 66},
  {family: 'M2', skeleton: 'm2bip', bones: 67},
  {family: 'M3', skeleton: 'm3bip', bones: 102},
  {family: 'M4', skeleton: 'm4bip', bones: 58},
  {family: 'M5', skeleton: 'm5bip', bones: 95},
];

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
const csvEscape = value => {
  const text = value === null || value === undefined ? '' : String(value);
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
};

const skills = parseCsv(fs.readFileSync(skillCsv, 'utf8').replace(/^\uFEFF/, ''));
const motions = [];
for (const spec of familySpecs) {
  const skeleton = JSON.parse(fs.readFileSync(path.join(sourceRoot, `${spec.skeleton}.skel.json`), 'utf8'));
  if (skeleton.bones !== spec.bones) throw new Error(`${spec.skeleton} bone count differs from the family contract`);
  for (const motion of skeleton.motions) {
    for (const rawSkill of Array.isArray(motion.skills) ? motion.skills : []) {
      motions.push({
        family: spec.family,
        skeleton: spec.skeleton,
        bones: spec.bones,
        rawSkill,
        clip: motion.clip,
        state: motion.state,
        map: motion.map ?? null,
        jobs: motion.jobs ?? null,
        items: motion.items ?? [],
        events: motion.events ?? [],
      });
    }
  }
}

const rows = skills.map(skill => {
  const references = motions.filter(motion => motion.rawSkill === skill.public_visual_motion);
  return {
    code: skill.code,
    display_name: skill.display_name || null,
    public_visual_motion: skill.public_visual_motion,
    public_visual_handler_types: skill.public_visual_handler_types,
    icon_path_template: skill.icon_path_template,
    icon_id_mapping: skill.icon_id_mapping,
    client_automation_target_hint: skill.client_automation_target_hint || null,
    client_automation_range_hint: skill.client_automation_range_hint || null,
    client_automation_line_width_hint: skill.client_automation_line_width_hint || null,
    client_automation_hint_evidence: skill.client_automation_hint_evidence || null,
    server_target_type: skill.server_target_type,
    required_level: skill.required_level,
    mana_cost: skill.mana_cost,
    stamina_cost: skill.stamina_cost,
    cooldown: skill.cooldown,
    requirements: skill.requirements,
    existing_character_clip_mapping: skill.character_clip_mapping,
    character_motion_reference_status: references.length ? 'PWEB_DIRECT_RAW_SKILL_LABEL' : 'PWEB_UNKNOWN',
    character_motion_refs: references,
    gameplay_action_status: references.length ? 'PWEB_UNKNOWN' : 'PWEB_UNKNOWN',
    skill_request_status: skill.server_target_type === 'PWEB_AUTH_REQUIRED' ? 'PWEB_AUTH_REQUIRED' : 'PWEB_UNKNOWN',
    semantic_evidence: references.length
      ? 'Exact publicVisualMotion label match to raw PWeb skeleton motion.skills value; map/jobs/items/events are preserved. This does not prove cast authorization, target rules, effects, or cooldown.'
      : 'No exact publicVisualMotion label match in the five local PWeb skeleton skill arrays; no alias or inferred name was added.',
  };
});

const matched = rows.filter(row => row.character_motion_refs.length);
const familyCounts = Object.fromEntries(familySpecs.map(spec => [spec.family, rows.reduce((sum, row) => sum + row.character_motion_refs.filter(ref => ref.family === spec.family).length, 0)]));
const summary = {
  schema: 'PWEB_SKILL_CHARACTER_MOTION_CROSSREF_V1',
  source: ['SKILLS/REPORTS/PWEB_SKILL_CATALOG_V1.csv', ...familySpecs.map(spec => `CHARACTERS/RAW/tmabcd/${spec.skeleton}.skel.json`)],
  totalSkills: rows.length,
  exactRawLabelMatches: matched.length,
  noExactMatch: rows.length - matched.length,
  characterMotionReferenceCount: rows.reduce((sum, row) => sum + row.character_motion_refs.length, 0),
  familyReferenceCounts: familyCounts,
  limitations: [
    'A raw PWeb motion.skills string matching publicVisualMotion is direct source evidence only; it is not an authenticated skill cast or gameplay action.',
    'Icon IDs, skill unlock identity, target mode, values, cooldown, and action requests remain PWEB_AUTH_REQUIRED or PWEB_UNKNOWN as recorded per row.',
    'No PWeb request, authenticated state access, damage, effect, or cooldown behavior was executed or inferred.',
  ],
  rows,
};
const headers = ['code','display_name','public_visual_motion','public_visual_handler_types','icon_path_template','icon_id_mapping','client_automation_target_hint','client_automation_range_hint','client_automation_line_width_hint','client_automation_hint_evidence','server_target_type','required_level','mana_cost','stamina_cost','cooldown','requirements','existing_character_clip_mapping','character_motion_reference_status','character_motion_refs','gameplay_action_status','skill_request_status','semantic_evidence'];
const csv = [headers.join(','), ...rows.map(row => headers.map(key => csvEscape(Array.isArray(row[key]) || (row[key] && typeof row[key] === 'object') ? JSON.stringify(row[key]) : row[key])).join(','))].join('\r\n') + '\r\n';
const md = [
  '# PWeb Skill ↔ Character Motion Cross Reference V1',
  '',
  `- Catalog skills: **${summary.totalSkills}**`,
  `- Exact publicVisualMotion ↔ skeleton motion.skills labels: **${summary.exactRawLabelMatches}**`,
  `- Skills with no exact match: **${summary.noExactMatch}**`,
  `- Preserved Character motion references: **${summary.characterMotionReferenceCount}**`,
  '',
  '| Family | Exact reference rows |',
  '|---|---:|',
  ...Object.entries(familyCounts).map(([family, count]) => `| ${family} | ${count} |`),
  '',
  'An exact label match joins public fields only; it does not establish that a skill can be cast, its target mode, an effect, damage, or cooldown. Raw map/job/item selectors and event frames remain in the CSV/JSON for contextual resolution.',
  '',
  'Authenticated skill values and cast authority remain `PWEB_AUTH_REQUIRED`. Character action remains `PWEB_UNKNOWN` until an exact selector set is resolved by the runtime. No external request or asset modification was made.',
  '',
].join('\n');

fs.writeFileSync(path.join(reportRoot, 'PWEB_SKILL_CHARACTER_MOTION_CROSSREF_V1.csv'), csv, 'utf8');
fs.writeFileSync(path.join(reportRoot, 'PWEB_SKILL_CHARACTER_MOTION_CROSSREF_V1.json'), `${JSON.stringify(summary, null, 2)}\n`, 'utf8');
fs.writeFileSync(path.join(reportRoot, 'PWEB_SKILL_CHARACTER_MOTION_CROSSREF_V1.md'), md, 'utf8');
const appCatalog = {
  schema: 'PWEB_SKILL_CHARACTER_MOTION_CROSSREF_V1',
  rows: rows.map(row => ({code: row.code, publicVisualMotion: row.public_visual_motion, characterMotionReferenceStatus: row.character_motion_reference_status, characterMotionRefs: row.character_motion_refs})),
};
fs.writeFileSync(path.join(root, 'idle-web', 'public', 'data', 'pweb-skill-character-motion-crossref-v1.json'), `${JSON.stringify(appCatalog)}\n`, 'utf8');
console.log(`skills=${rows.length} exactRawLabelMatches=${matched.length} noExactMatch=${summary.noExactMatch} motionRefs=${summary.characterMotionReferenceCount}`);
console.log(Object.entries(familyCounts).map(([family, count]) => `${family}=${count}`).join(' '));
