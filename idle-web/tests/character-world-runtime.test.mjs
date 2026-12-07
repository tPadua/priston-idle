import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {resolveCharacterRuntime,adaptCharacterRuntime} from '../lib/gameplay/character-runtime-resolver.mjs';
import {playerEntityFromSourceFixed,derivePlayerRenderPosition} from '../lib/gameplay/player-entity.mjs';
import {evaluateSmbAtFrame,worldFormPhysiqueWeb} from '../../tools/asset-research/physique-transform.mjs';
const load=p=>JSON.parse(fs.readFileSync(p));
const master=load('generated-assets/game/playable-character-master-catalog.json');
const recovery=load('generated-assets/game/playable-character-recovery-catalog.json');
test('all ten classes resolve existing body/head runtimes through one world contract',()=>{
  assert.equal(master.entries.length,10);
  for(const entry of master.entries){
    const descriptor=resolveCharacterRuntime(entry.id,master,recovery);
    const entity=playerEntityFromSourceFixed({characterClass:descriptor.className,mapId:19,sourcePosition:{x:-395008,y:211030,z:13397248}});
    assert.deepEqual(derivePlayerRenderPosition(entity,[0,0,0]),{x:-1543,y:824.3359375,z:52333});
    for(const part of ['body','head']) {
      const base=`generated-assets/game/characters/${descriptor.assetBase}/`;
      assert.ok(fs.existsSync(base+descriptor[part].model));
      const runtime=adaptCharacterRuntime(load(base+descriptor[part].runtime));
      for(const name of ['STAND','WALK','RUN','ATTACK']) {
        const motion=descriptor.motions[name]; assert.ok(motion,`${entry.id} ${name}`);
        const bones=runtime.motions[name]?.bones??runtime.motions.STAND.bones;
        const frame=(motion.startFrame+motion.endFrame)/2*motion.frameUnit;
        const worlds=new Map(evaluateSmbAtFrame(bones,frame).map(b=>[b.name,b.worldMatrix]));
        for(const object of runtime.objects) for(const index of object.expandedSourceIndices) {
          const matrix=worlds.get(object.physiqueReferences[index]);
          assert.ok(matrix,`${entry.id}/${part} bone`);
          assert.ok(worldFormPhysiqueWeb(object.vertices[index],matrix).every(Number.isFinite));
        }
      }
    }
  }
});
test('recovery provenance is resolved without class-specific coordinate corrections',()=>{
  for(const entry of recovery.entries){
    const descriptor=resolveCharacterRuntime(entry.id,master,recovery);
    assert.equal(descriptor.sourceStatus,'SOURCE_LIMITED');
    assert.equal(descriptor.assetBase,entry.runtimeAssetBase);
    assert.equal(descriptor.grounding,undefined);
  }
});
