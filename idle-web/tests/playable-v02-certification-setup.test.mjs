import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {registerHooks} from 'node:module';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
registerHooks({resolve(specifier, context, nextResolve) {
  if (specifier.startsWith('.') && context.parentURL?.startsWith('file:') && !path.extname(specifier)) {
    const candidate = new URL(specifier, context.parentURL);
    for (const extension of ['.ts', '.mjs']) {
      const file = new URL(`${candidate.href}${extension}`);
      if (fs.existsSync(file)) return nextResolve(file.href, context);
    }
  }
  return nextResolve(specifier, context);
}});

const facing = await import('../lib/playable-v01/pweb-facing-certification.ts');
const modes = await import('../lib/playable-v01/playable-v02-visual-mode.ts');

test('facing certification generates 45 unique rows and scopes +Z to b001', () => {
  const rows = facing.buildPWebFacingMatrixRows({}, {M2:'UNRESOLVED',M3:'UNRESOLVED',M4:'UNRESOLVED',M5:'UNRESOLVED'});
  assert.equal(rows.length, 45);
  assert.equal(new Set(rows.map(row => `${row.family}:${row.package}:${row.movement_mode}`)).size, 45);
  assert.deepEqual(rows.filter(row => row.family === 'M1').map(row => row.heading_transform), Array(9).fill('LOCAL_POSITIVE_Z_CONFIRMED'));
  assert.ok(rows.filter(row => row.family !== 'M1').every(row => row.heading_transform === 'UNRESOLVED' && row.manual_status === 'PENDING_USER_REVIEW'));
  assert.deepEqual(facing.PWEB_FACING_MOVEMENT_MODES.map(row => row.mode), ['W','A','S','D','WA','WD','SA','SD','CLICK_DIRECTIONAL']);
});

test('facing candidates never infer M2–M5 orientation while b001 keeps its confirmed local +Z transform', () => {
  assert.equal(facing.resolveFacingCandidateYaw(0, 'b001', 'UNRESOLVED'), 0);
  assert.equal(facing.resolveFacingCandidateYaw(0, 'mfh_b01b', 'UNRESOLVED'), null);
  assert.equal(facing.resolveFacingCandidateYaw(0, 'mmh_d01b', 'SOURCE_HEADING_PLUS_180'), Math.PI);
  assert.equal(facing.resolveFacingCandidateYaw(1024, 'tmh_c01b', 'SOURCE_HEADING'), Math.PI / 2);
});

test('V02 strict visual mode is default and enhanced is an explicit non-PWeb Stage-compositor profile', () => {
  assert.equal(modes.PLAYABLE_V02_VISUAL_MODE_DEFAULT, 'pweb-strict');
  assert.equal(modes.parsePlayableV02VisualMode(undefined), 'pweb-strict');
  assert.equal(modes.getPlayableV02VisualModeFromSearch(''), 'pweb-strict');
  assert.equal(modes.getPlayableV02VisualModeFromSearch('?visualMode=enhanced'), 'enhanced');
  const strict = modes.getPlayableV02VisualModeContract('pweb-strict');
  const enhanced = modes.getPlayableV02VisualModeContract('enhanced');
  assert.equal(strict.evidence, 'PWEB_DIRECT_RENDERER_CONTRACT');
  assert.equal(strict.certificationDefault, true);
  assert.equal(enhanced.evidence, 'V02_LOCAL_STAGE_ENHANCED_COMPOSITOR_NON_PWEB');
  assert.deepEqual(enhanced.overrides, ['saturation', 'contrast', 'brightness', 'gamma', 'sharpness', 'anisotropy']);
  assert.deepEqual(enhanced.profile, {saturation: 1, contrast: 1, brightness: 1, gamma: 1, sharpness: 0, anisotropy: 'OFF'});
  assert.deepEqual(enhanced.renderer, strict.renderer);
});

test('manual character certification center is separate from automated manifest statuses and refuses semantic assembly claims', () => {
  const component = fs.readFileSync(path.join(root, 'idle-web/components/PWebCharacterCertificationLab.tsx'), 'utf8');
  const core = fs.readFileSync(path.join(root, 'idle-web/components/PWebCoreCertification.tsx'), 'utf8');
  const reportApi = fs.readFileSync(path.join(root, 'idle-web/app/api/pweb-core-certification-report/route.ts'), 'utf8');
  assert.match(component, /112 model packages are not 112 characters/);
  assert.match(component, /manualStatus/);
  assert.match(component, /PWEB_UNKNOWN/);
  assert.match(component, /one model package at a time/i);
  assert.match(core, /pweb-character-certification/);
  assert.match(reportApi, /CHARACTER_MANUAL/);
  assert.match(reportApi, /FACING_MANUAL_MATRIX/);
  assert.match(reportApi, /b001 facing transform cannot be generalized/);
});
