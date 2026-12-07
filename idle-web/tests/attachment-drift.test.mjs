import test from 'node:test';
import assert from 'node:assert/strict';
import { Matrix4, Quaternion, Vector3 } from 'three';
import { measureRelativeAttachmentDrift } from '../lib/gameplay/attachment-drift.mjs';

test('relative attachment drift ignores player world translation and rotation', () => {
  const parentWorld = new Matrix4().compose(
    new Vector3(1500, -820, 52000),
    new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), 1.2),
    new Vector3(1, 1, 1),
  );
  const expectedLocal = new Matrix4().compose(
    new Vector3(0.25, 1.5, -0.75),
    new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), 0.3),
    new Vector3(1, 1, 1),
  );
  const attachmentWorld = parentWorld.clone().multiply(expectedLocal);
  const drift = measureRelativeAttachmentDrift({ parentWorld, attachmentWorld, expectedLocal });

  assert.ok(drift.translation < 1e-9);
  assert.ok(drift.rotationDegrees < 1e-4);
  assert.ok(drift.scale < 1e-9);
  assert.ok(drift.matrixResidual < 1e-9);
});

test('relative attachment drift detects separation from the expected bone transform', () => {
  const parentWorld = new Matrix4().makeRotationY(0.8).setPosition(1000, 250, -5000);
  const expectedLocal = new Matrix4().makeTranslation(0.2, 1.1, -0.4);
  const actualLocal = new Matrix4().makeTranslation(0.22, 1.1, -0.4);
  const attachmentWorld = parentWorld.clone().multiply(actualLocal);
  const drift = measureRelativeAttachmentDrift({ parentWorld, attachmentWorld, expectedLocal });

  assert.ok(Math.abs(drift.translation - 0.02) < 1e-9);
  assert.ok(drift.rotationDegrees < 1e-4);
  assert.ok(drift.scale < 1e-9);
  assert.ok(drift.matrixResidual > 0.019);
});
