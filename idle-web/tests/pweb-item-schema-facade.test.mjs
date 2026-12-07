import {register} from 'node:module';
import test from 'node:test';
import assert from 'node:assert/strict';
import templates from '../public/data/pweb-items-v1.json' with {type:'json'};
register(new URL('./pweb-typescript-extension-loader.mjs', import.meta.url), import.meta.url);
const {validatePWebItemCatalog,validatePWebItemTemplate} = await import('../lib/pweb-items/item-template.ts');
const {resolvePWebItemIcon} = await import('../lib/pweb-items/item-icon-resolver.ts');
const {createPWebItemFacade} = await import('../lib/pweb-items/pweb-item-facade.ts');

test('typed template validator accepts every public row without normalizing raw values',()=>{
  const result=validatePWebItemCatalog(templates);
  assert.equal(result.count,2251);assert.equal(result.templateCount,2251);assert.deepEqual(result.duplicateCodes,[]);assert.deepEqual(result.issues,[]);
  assert.equal(validatePWebItemTemplate({...templates[0],unexpected:null})[0].kind,'unexpected_field');
  assert.equal(validatePWebItemTemplate({...templates[0],name:null})[0].kind,'invalid_type');
  assert.equal(validatePWebItemTemplate({...templates[0],damage:[1,Infinity]})[0].kind,'invalid_type');
  assert.equal(validatePWebItemTemplate({...templates[0],price:1e10}).length,0,'numeric extremes remain observations, not silently rejected semantic bounds');
});

test('evidence-aware icon resolver returns exact direct path and never aliases a 404',()=>{
  const entry=templates.find(x=>x.code==='WA101');
  const ok=resolvePWebItemIcon(entry,{path:entry.image,status:'HTTP_PASS'});
  assert.equal(ok.status,'HTTP_PASS');assert.equal(ok.path,entry.image);assert.match(ok.url,/cdn\.pweb\.world\/assets\/image\/sinimage\/items/);
  const missing=resolvePWebItemIcon({...entry,code:'404-fixture',image:'image/sinimage/items/weapon/itwa150.png'},{path:'image/sinimage/items/weapon/itwa150.png',status:'HTTP_404'});
  assert.equal(missing.status,'HTTP_404');assert.equal(missing.path,'image/sinimage/items/weapon/itwa150.png');assert.equal(missing.strategy,'TEMPLATE_IMAGE_DIRECT');
  assert.equal(resolvePWebItemIcon(entry,{path:'image/sinimage/items/weapon/itwa150.png',status:'HTTP_PASS'}).status,'AUDIT_UNKNOWN');
  assert.equal(resolvePWebItemIcon({code:'none'}).status,'NO_ICON');
  assert.equal(resolvePWebItemIcon({code:'bad',image:'../../private.png'}).status,'INVALID_PATH');
});

test('V02 facade composes catalog, local inventory/equipment replay, ground manager, and presentation',()=>{
  const facade=createPWebItemFacade(templates);
  assert.equal(facade.catalog.get('WA101').code,'WA101');
  assert.equal(facade.catalog.validation.count,2251);
  const inventory={items:[{instanceId:'weapon-1',definitionCode:'WA101',cellX:0,cellY:0,count:1}]};
  const equipped=facade.equipment.equip(inventory,{},'weapon-1','weapon');
  assert.equal(equipped.ok,true);
  assert.equal(equipped.state.equipment.weapon.instanceId,'weapon-1');
  facade.ground.manager.upsert({instanceId:'drop-1',definitionCode:'PM101',count:2,position:{x:4,y:0,z:5}});
  assert.equal(facade.ground.manager.canRequestPickup('drop-1',{x:0,z:0}),true);
  assert.equal(facade.ground.manager.select('drop-1').count,2);
  assert.equal(facade.presentation.icon(templates.find(x=>x.code==='WA101')).path,templates.find(x=>x.code==='WA101').image);
  facade.ground.manager.dispose();
  assert.deepEqual(facade.ground.manager.list(),[]);
});
