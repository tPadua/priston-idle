import {readFile, writeFile} from 'node:fs/promises';
import path from 'node:path';

const repositoryRoot = process.cwd();
const reportPath = path.join(repositoryRoot, 'MAPS/REPORTS/PWEB_STAGE_VISUAL_CERTIFICATION_V3.json');
const outputPath = path.join(repositoryRoot, 'MAPS/REPORTS/PWEB_STAGE_VISUAL_CERTIFICATION_CONTACT_SHEET_V3.html');
const report = JSON.parse(await readFile(reportPath, 'utf8'));

if (report.schema !== 'PWEB_STAGE_VISUAL_CERTIFICATION_V3' || report.rows?.length !== 45) {
  throw new Error('Expected the current V3 certification report with exactly 45 stage rows.');
}

const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, character => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
}[character]));

const cards = report.rows.map(row => {
  const image = typeof row.thumbnail === 'string' && row.thumbnail.startsWith('data:image/')
    ? `<img src="${row.thumbnail}" alt="${escapeHtml(row.stage)} runtime thumbnail">`
    : '<div class="missing">No captured thumbnail</div>';
  const label = row.safe ? 'safe' : 'partial';
  const status = row.runtime?.status ?? 'UNKNOWN';
  return `<article class="card" data-status="${escapeHtml(status)}">
    <header><strong>${String(row.id).padStart(2, '0')} · ${escapeHtml(row.stage)}</strong><span>${label}</span></header>
    ${image}
    <footer><b>${escapeHtml(status)}</b> · mesh ${escapeHtml(row.meshStatus)} · texture ${escapeHtml(row.textureStatus)} · ground ${escapeHtml(row.groundStatus)}<br>objects ${escapeHtml(row.objectStatus)} (${row.objectCountKnown ?? 0}) · manual ${escapeHtml(row.manualReview?.status ?? 'UNKNOWN')}</footer>
  </article>`;
}).join('\n');

const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>PWeb Stage Certification V3 · Contact Sheet</title>
<style>
  :root{color-scheme:dark;font:14px/1.4 system-ui,sans-serif;background:#0b1116;color:#e8eef2}
  body{margin:0;padding:24px}h1{margin:0 0 6px;font-size:24px}.meta{color:#aab9c1;margin:0 0 20px}
  main{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:14px;max-width:1800px;margin:auto}
  .card{border:1px solid #344650;border-radius:8px;background:#131e25;overflow:hidden}
  .card header{display:flex;justify-content:space-between;gap:8px;align-items:center;padding:9px 11px}
  .card header span{font-size:11px;text-transform:uppercase;letter-spacing:.08em;color:#8dc9a7}
  .card[data-status="PARTIAL"] header span{color:#f2c36a}
  img{display:block;width:100%;height:145px;object-fit:contain;background:#05080a}
  .missing{height:145px;display:grid;place-items:center;color:#9aa8af;background:#05080a}
  footer{padding:9px 11px;color:#aebcc4;font-size:11px;overflow-wrap:anywhere}footer b{color:#dce8ee}
  @media(max-width:600px){body{padding:12px}main{grid-template-columns:1fr}}
</style></head><body>
<h1>PWeb Stage Visual Certification V3</h1>
<p class="meta">Generated from ${escapeHtml(path.basename(reportPath))} · ${report.rows.length} maps · ${report.run.pass} runtime PASS · ${report.run.partial} PARTIAL · manual review remains independent</p>
<main>${cards}</main>
</body></html>`;

await writeFile(outputPath, html, 'utf8');
console.log(JSON.stringify({outputPath, rows: report.rows.length, thumbnails: report.rows.filter(row => typeof row.thumbnail === 'string' && row.thumbnail.startsWith('data:image/')).length}));
