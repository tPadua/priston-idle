import test from 'node:test';
import assert from 'node:assert/strict';
import {applyEquipmentVisual,resolveEquipmentVisual,resolveEquipmentVisualV4} from '../lib/pweb-items/equipment-visual-handoff.ts';

test('equipped visual handoff reports only directly mapped mount paths', () => {
  assert.deepEqual(applyEquipmentVisual({family:'M1'}, {instanceId:'u1',definitionCode:'WA108'}), {
    status:'PWEB_PARTIAL',operation:'ATTACH_AT_MOUNT',asset:'models/drop/wa108',
    attachment:{mountName:'bip weapon01',bone:32},
    evidence:'Public PWeb manager resolves WA108 through models/drop/index.json to drop/wa108 and renders it through the wear mount. The V02 direct PWeb model integration is present; playable viewport visual acceptance remains pending.',
  });
  const shield = applyEquipmentVisual({family:'M1'}, {instanceId:'u2',definitionCode:'DS101'});
  assert.equal(shield.operation,'ATTACH_AT_MOUNT');
  assert.deepEqual(shield.attachment,{mountName:'bip01 l forearm',bone:12});
  assert.equal(shield.asset,'models/drop/ds101');
  assert.equal(applyEquipmentVisual({family:'M1'}, {instanceId:'u2b',definitionCode:'DS102'}).asset,null);
});

test('weapon families stay unknown without exact assets; armor needs matching job-specific resolver evidence', () => {
  assert.equal(applyEquipmentVisual({family:'M1'}, {instanceId:'u3',definitionCode:'WA101'}).status,'PWEB_UNKNOWN');
  assert.equal(applyEquipmentVisual({family:'M1'}, {instanceId:'u4',definitionCode:'DA118'}).operation,'UNKNOWN');
  const armorVariant={itemCode:'DA118',jobCode:1,modelReference:'char/tmabcd/b018',packageCode:'b018'};
  const mapped=applyEquipmentVisual({family:'M1',jobCode:1},{instanceId:'u4b',definitionCode:'DA118',armorVariant});
  assert.equal(mapped.status,'PWEB_PARTIAL');
  assert.equal(mapped.operation,'REPLACE_BODY');
  assert.equal(mapped.asset,'char/tmabcd/b018');
  assert.equal(applyEquipmentVisual({family:'M1',jobCode:2},{instanceId:'u4c',definitionCode:'DA118',armorVariant}).status,'PWEB_UNKNOWN');
  assert.equal(applyEquipmentVisual({family:'M1',jobCode:1},{instanceId:'u4d',definitionCode:'DA119',armorVariant}).status,'PWEB_UNKNOWN');
  assert.equal(applyEquipmentVisual({family:'M1',jobCode:1},{instanceId:'u4e',definitionCode:'DA401',armorVariant:{...armorVariant,itemCode:'DA401'}}).status,'PWEB_UNKNOWN');
  assert.equal(applyEquipmentVisual({family:'M2'}, {instanceId:'u5',definitionCode:'WA108'}).attachment,null);
});

test('V3 visual facade reports operation, mount/body replacement, evidence, and explicit unknown reason',()=>{
  const weapon=resolveEquipmentVisual({instanceId:'v3-wa',definitionCode:'WA108'},{family:'M1',jobCode:1});
  assert.equal(weapon.status,'PWEB_PARTIAL');assert.equal(weapon.operation,'ATTACH_AT_MOUNT');assert.equal(weapon.mount,'bip weapon01');assert.equal(weapon.bone,32);assert.equal(weapon.bodyReplacement,false);assert.ok(weapon.evidence);
  const armor=resolveEquipmentVisual({instanceId:'v3-da',definitionCode:'DA118',armorVariant:{itemCode:'DA118',jobCode:1,modelReference:'char/tmabcd/b018',packageCode:'b018'}},{family:'M1',jobCode:1});
  assert.equal(armor.operation,'REPLACE_BODY');assert.equal(armor.asset,'char/tmabcd/b018');assert.equal(armor.bodyReplacement,true);
  const unknown=resolveEquipmentVisual({instanceId:'v3-unknown',definitionCode:'WA101'},{family:'M1'});
  assert.equal(unknown.status,'PWEB_UNKNOWN');assert.equal(unknown.reason,unknown.evidence);assert.equal(unknown.asset,null);
  const injectedGroundAsset=resolveEquipmentVisual({instanceId:'v3-wa-untrusted',definitionCode:'WA108',equippedAsset:'models/drop/unrelated-item'},{family:'M1'});
  assert.equal(injectedGroundAsset.asset,'models/drop/wa108');
});

test('V4 facade adds render-time grip contract and explicit unknown reason without fabricating a matrix',()=>{
  const weapon=resolveEquipmentVisualV4({instanceId:'v4-wa',definitionCode:'WA108'},{family:'M1',jobCode:1});
  assert.equal(weapon.version,4);assert.equal(weapon.operation,'ATTACH_AT_MOUNT');assert.equal(weapon.asset,'models/drop/wa108');assert.equal(weapon.bone,32);
  assert.equal(weapon.grip.kind,'INVERSE_ITEM_ROOT');assert.equal(weapon.grip.rows,null);assert.match(weapon.grip.evidence,/loaded item bytes/);
  const armor=resolveEquipmentVisualV4({instanceId:'v4-da',definitionCode:'DA118',armorVariant:{itemCode:'DA118',jobCode:1,modelReference:'char/tmabcd/b018',packageCode:'b018'}},{family:'M1',jobCode:1});
  assert.equal(armor.operation,'REPLACE_BODY');assert.equal(armor.grip.kind,'NONE');
  const unknown=resolveEquipmentVisualV4({instanceId:'v4-unknown',definitionCode:'WA101'},{family:'M1'});
  assert.equal(unknown.operation,'UNKNOWN');assert.ok(unknown.unknownReason);assert.equal(unknown.grip.kind,'UNKNOWN');
});
