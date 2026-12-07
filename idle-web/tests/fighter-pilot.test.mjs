import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(process.cwd(), '..');
const output = path.join(root, 'idle-web', 'generated-assets', 'game', 'characters', 'fighter');
const read = file => JSON.parse(fs.readFileSync(file, 'utf8'));

test('Fighter pilot records real body/head composition and Stand source', () => {
  const metadata = read(path.join(output, 'metadata.json'));
  assert.equal(metadata.className, 'Fighter');
  assert.equal(metadata.architecture.bodyAndHeadSeparate, true);
  assert.equal(metadata.architecture.equipmentSeparate, true);
  assert.equal(metadata.architecture.equipmentNotIncluded, true);
  assert.equal(metadata.stand.motion, 'STAND');
  assert.equal(metadata.stand.source, 'M1-motion2.smb');
  for (const source of Object.values(metadata.source)) assert.ok(fs.existsSync(path.join(root, source)), source);
});

test('Fighter pilot body and head Stand GLBs/runtime data are valid and animation-ready', () => {
  const metadata = read(path.join(output, 'metadata.json'));
  for (const part of [metadata.body, metadata.head]) {
    const glb = fs.readFileSync(path.join(output, part.model));
    assert.equal(glb.subarray(0, 4).toString('ascii'), 'glTF');
    assert.ok(glb.length > 20000);
    const runtime = read(path.join(output, part.runtime));
    assert.equal(runtime.bones.length, 64);
    assert.ok(runtime.objects.length > 0);
    assert.ok(runtime.objects.every(object => object.expandedSourceIndices.length > 0));
  }
  assert.equal(metadata.body.triangles + metadata.head.triangles, 1646);
});

test('Fighter pilot runtime is wired into Map 19 with manual movement and without equipment assets', () => {
  const page = fs.readFileSync(path.join(root, 'idle-web', 'app', 'lab', 'map-runtime', 'page.tsx'), 'utf8');
  const viewer = fs.readFileSync(path.join(root, 'idle-web', 'components', 'StageViewer.tsx'), 'utf8');
  const route = fs.readFileSync(path.join(root, 'idle-web', 'app', 'api', 'generated-character', '[...asset]', 'route.ts'), 'utf8');
  assert.match(page, /playerMetadata/);
  assert.match(viewer, /evaluateSmbAtFrame/);
  assert.match(viewer, /Player pilot/);
  assert.match(route, /generated-assets.*characters/);
  assert.match(viewer, /DEV alias/);
  assert.equal(read(path.join(output, 'metadata.json')).architecture.equipmentNotIncluded, true);
  assert.doesNotMatch(viewer, /equipmentRoot|equippedModel/i);
});

test('Fighter pilot exposes source WALK and RUN clips with derived looping ranges', () => {
  const metadata = read(path.join(output, 'metadata.json'));
  for (const name of ['STAND', 'WALK', 'RUN']) {
    const motion = metadata.motions[name];
    assert.ok(motion && motion.endFrame > motion.startFrame);
    assert.equal(motion.frameUnit, 160);
    assert.equal(motion.loop, true);
    assert.ok(fs.existsSync(path.join(root, 'bin/Client/char/tmABCD', motion.source)));
  }
  assert.equal(metadata.motions.WALK.source, 'M1-motion1.smb');
  assert.equal(metadata.motions.RUN.source, 'M1-motion3.smb');
  for (const part of [metadata.body, metadata.head]) {
    const runtime = read(path.join(output, part.motionsRuntime));
    assert.deepEqual(Object.keys(runtime.motions).sort(), ['ATTACK','RUN','STAND','WALK']);
    assert.equal(runtime.motions.WALK.bones.length, 64);
    assert.equal(runtime.motions.RUN.bones.length, 64);
  }
});

test('Stage viewer switches Fighter motion in place and keeps equipment separate', () => {
  const viewer = fs.readFileSync(path.join(root, 'idle-web', 'components', 'StageViewer.tsx'), 'utf8');
  assert.match(viewer, /STAND.*WALK.*RUN/);
  assert.match(viewer, /motionRef/);
  assert.match(viewer, /motionsRuntime/);
  assert.match(viewer, /worldFormPhysiqueWeb/);
  assert.match(viewer, /attackUntil/);
  assert.doesNotMatch(viewer, /equipmentRoot|equippedModel/i);
});

test('Stage viewer provides source camera follow with a separate debug mode', () => {
  const viewer = fs.readFileSync(path.join(root, 'idle-web', 'components', 'StageViewer.tsx'), 'utf8');
  assert.match(viewer, /followCamera/); assert.match(viewer, /Follow Camera/); assert.match(viewer, /cameraMode/); assert.match(viewer, /sourceCameraPose/); assert.match(viewer, /camera\.lookAt\(sourceCameraTarget\)/); assert.doesNotMatch(viewer, /Math\.exp\(-6 \* frameDt\)/);
});

test('Stage viewer supports click-to-move targets and WASD override', () => {
  const viewer = fs.readFileSync(path.join(root, 'idle-web', 'components', 'StageViewer.tsx'), 'utf8');
  assert.match(viewer, /Raycaster/); assert.match(viewer, /movementTarget/); assert.match(viewer, /issueMoveCommand/); assert.match(viewer, /updatePlayerEntityMovement/); assert.match(viewer, /beginPlayerDirectionalMovement/); assert.match(viewer, /e\.shiftKey.*RUN/); assert.match(viewer, /keys\.w/);
});
test('selected target uses canonical combat authority and a one-click direct approach through normal movement',()=>{const viewer=fs.readFileSync(path.join(root,'idle-web','components','StageViewer.tsx'),'utf8');const approach=fs.readFileSync(path.join(root,'idle-web','lib','gameplay','player-target-approach.mjs'),'utf8');const combat=fs.readFileSync(path.join(root,'idle-web','lib','gameplay','combat-source.mjs'),'utf8');assert.match(viewer,/targetState\.targetEntityId/);assert.match(viewer,/attackTargetRef/);assert.match(viewer,/TARGETING_ONLY_NO_COMBAT/);assert.match(viewer,/authorityStore\.resolveBasicPhysicalAttack/);assert.match(viewer,/CANONICAL_AUTHORITY_SOURCE_BACKED_PHYSICAL_DAMAGE/);assert.match(viewer,/resolvePlayerEnemyClick/);assert.match(viewer,/resolvePlayerEnemyApproachProgress/);assert.match(viewer,/runPlayerGameplayCommand\('issuePlayerMove',playerEntity,interaction\.destinationSourceFixed,'WALK'\)/);assert.doesNotMatch(viewer,/resolveNormalDamage\(\)|forcedRoll|damageResolution:\s*\(\{/);assert.doesNotMatch(viewer,/e\.code==='Space'.*selectedTargetRef/);assert.match(combat,/OUT_OF_RANGE/);assert.match(combat,/hpMutation:\s*false/);assert.match(approach,/pathfinding:\s*false/);assert.doesNotMatch(approach,/AStar|aStar|findPath|pathfinder/i);});
test('target distance, replacement, and explicit cleanup use mesh feedback without a gameplay ring',()=>{const viewer=fs.readFileSync(path.join(root,'idle-web','components','StageViewer.tsx'),'utf8');assert.match(viewer,/targetTelemetry/);assert.match(viewer,/selectMonsterRef/);assert.match(viewer,/clearMonsterRef/);assert.match(viewer,/hoveredMonsterEntityIdRef/);assert.match(viewer,/updateMonsterSelectionFeedback/);assert.match(viewer,/monsterSelectionRing\.visible=debugVisualIndicators/);assert.match(viewer,/const debugVisualIndicators=false/);});
test('source melee helper remains isolated from Targeting V1',()=>{const viewer=fs.readFileSync(path.join(root,'idle-web','components','StageViewer.tsx'),'utf8');const core=fs.readFileSync(path.join(root,'idle-web','lib','fighter-movement.ts'),'utf8');assert.match(core,/isTargetInBaseMeleeRange/);assert.match(core,/50\*256/);assert.match(core,/>>8/);assert.doesNotMatch(viewer,/isTargetInBaseMeleeRange\(movement,target\)/);});
