import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

const root = new URL('../../', import.meta.url);

test('paired visual review keeps 45 votes independent and uses the same technical capture for both panes', async () => {
  const report = JSON.parse(await readFile(new URL('MAPS/REPORTS/PWEB_STAGE_VISUAL_CERTIFICATION_V4.json', root), 'utf8'));
  const component = await readFile(new URL('idle-web/components/PWebStageCertificationLab.tsx', root), 'utf8');
  assert.equal(report.rows.length, 45);
  assert.equal(report.rows.filter(row => row.strictReview.status === 'UNKNOWN').length, 45);
  assert.equal(report.rows.filter(row => row.enhancedReview.status === 'UNKNOWN').length, 45);
  assert.equal(report.rows.filter(row => row.runtime?.thumbnail).length, 45);
  assert.match(component, /TECHNICAL_REVIEW_CAMERA · camera locked/);
  assert.match(component, /applyPWebStageColorEnhancement\(Uint8Array\.from\(pixels\.data\)/);
  assert.match(component, /selectedResult\.thumbnail/);
  assert.match(component, /NEXT PENDING/);
  assert.match(component, /row\.strictReview/);
  assert.match(component, /row\.enhancedReview/);
  const dun6 = report.rows.find(row => row.stage === 'dun-6');
  assert.equal(dun6.textureStatus, 'TEXTURES_PARTIAL');
  assert.equal(dun6.strictReview.status, 'UNKNOWN');
  assert.equal(dun6.enhancedReview.status, 'UNKNOWN');
});

test('standalone contact sheet provides same-capture Strict/Vivid/Crisp triptychs without setting review votes', async () => {
  const generator = await readFile(new URL('idle-web/tools/build-pweb-stage-paired-contact-sheet.mjs', root), 'utf8');
  const html = await readFile(new URL('MAPS/REPORTS/PWEB_STAGE_PAIRED_CONTACT_SHEETS_V1.html', root), 'utf8');
  assert.match(generator, /strictThumbnails: rows\.length/);
  assert.match(generator, /vividThumbnails: rows\.length/);
  assert.match(generator, /crispThumbnails: rows\.length/);
  assert.match(generator, /Strict and Enhanced human votes remain independent and unchanged/);
  assert.match(generator, /Status votes were not changed/);
  assert.match(generator, /data-mode="TRIPTYCH"/);
  assert.match(generator, /same saved Strict camera capture/);
  assert.match(generator, /one Strict capture · Vivid\/Crisp derived from the same pixels/);
  const inlineScript = html.match(/<script>([\s\S]*?)<\/script>/)?.[1];
  assert.ok(inlineScript, 'contact sheet has its generator script');
  assert.doesNotThrow(() => new Function(inlineScript));
  assert.equal((html.match(/data:image\/webp;base64,/g) ?? []).length, 45);
  assert.match(html, /45 Strict/);
  assert.match(html, /45 Vivid/);
  assert.match(html, /45 Crisp/);
  assert.match(html, /45 side-by-side · Strict \/ Vivid \/ Crisp/);
  assert.match(html, /\['STRICT','VIVID','CRISP'\]/);
});
