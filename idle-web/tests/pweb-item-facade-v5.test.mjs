import {register} from 'node:module';
import test from 'node:test';
import assert from 'node:assert/strict';
import itemCatalog from '../public/data/pweb-items-v1.json' with {type:'json'};
register(new URL('./pweb-typescript-extension-loader.mjs', import.meta.url), import.meta.url);
const {createPWebItemFacadeV5} = await import('../lib/pweb-items/pweb-item-facade.ts');

test('V5 resolves public ground models independently from equipped visuals',()=>{
  const facade=createPWebItemFacadeV5(itemCatalog,{groundModelByCode:{WA101:'wa101',WA108:'wa108',DS101:'ds101'}});
  assert.equal(facade.version,5);
  assert.deepEqual(facade.resolveGroundVisual('WA101'),{
    status:'PWEB_DIRECT',itemCode:'WA101',asset:'models/drop/wa101',
    evidence:'Exact public item drop-model map resolves WA101 to wa101; this ground visual mapping does not establish equipped appearance.',reason:null,
  });
  const equipped=facade.resolveEquipmentVisual({family:'M1'},{instanceId:'ground-only',definitionCode:'WA101'});
  assert.equal(equipped.status,'PWEB_UNKNOWN');
  assert.equal(equipped.asset,null);
  assert.equal(facade.resolveGroundVisual('NOT_A_TEMPLATE').status,'UNKNOWN');
});

test('V5 requirements include only supplied template keys, including health when present',()=>{
  const facade=createPWebItemFacadeV5(itemCatalog);
  const healthTemplate=itemCatalog.find(item=>item.req?.health!==undefined);
  assert.ok(healthTemplate);
  const requirements=facade.resolveRequirements(healthTemplate.code);
  assert.equal(requirements.status,'PWEB_DIRECT');
  assert.equal(requirements.values.health,healthTemplate.req.health);
  assert.deepEqual(Object.keys(facade.resolveRequirements('WA101').values).sort(),Object.keys(itemCatalog.find(item=>item.code==='WA101').req??{}).sort());
  assert.equal(facade.resolveRequirements('NOPE').reason,'PUBLIC_ITEM_TEMPLATE_MISSING');
});

test('V5 exposes local inventory, equipment, and ground operations as stable groups',()=>{
  const facade=createPWebItemFacadeV5(itemCatalog);
  for(const name of ['move','insert','remove','swap'])assert.equal(typeof facade.operations.inventory[name],'function');
  for(const name of ['equip','unequip'])assert.equal(typeof facade.operations.equipment[name],'function');
  for(const name of ['pickup','drop'])assert.equal(typeof facade.operations.ground[name],'function');
});
