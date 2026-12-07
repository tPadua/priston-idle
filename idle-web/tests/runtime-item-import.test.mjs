import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import {register} from 'node:module';
register(new URL('./pweb-typescript-extension-loader.mjs',import.meta.url),import.meta.url);
const published=JSON.parse(fs.readFileSync('public/data/pweb-items-v1.json')),runtime=JSON.parse(fs.readFileSync('game-data/item-runtime-catalog.json'));
test('every public item is represented once with exact public values; legacy source remains available',()=>{
  const byCode=new Map(runtime.map(item=>[item.code,item]));assert.equal(byCode.size,runtime.length);
  for(const item of published){const resolved=byCode.get(item.code);assert.ok(resolved,item.code);assert.deepEqual(resolved.pweb,item);assert.deepEqual(resolved.statRanges.attack,item.damage??[]);assert.equal(resolved.requirements.strength,item.req?.str);}
  assert.equal(runtime.filter(item=>item.origin==='ORIGINAL_ONLY').length,73);
});
test('all cached PWeb drop models satisfy geometry and complete-timeline contracts',async()=>{
  const {validatePWebRigidItemMetadata}=await import('../lib/runtime-v2/pweb-rigid-item-loader.ts');
  const {decodePWebRigidItemPose}=await import('../lib/runtime-v2/pweb-attachments.ts');
  const index=JSON.parse(fs.readFileSync('game-data/pweb-drop-index-current.json')),codes=JSON.parse(fs.readFileSync('game-data/pweb-cached-rigid-items.json')),original=JSON.parse(fs.readFileSync('game-data/original-item-ground-models.json'));
  const slugs=new Set(codes.map(code=>index[code]));let multiBone=0;
  for(const slug of slugs){const base=`public/pweb-assets/models/drop/${slug}`,metadata=JSON.parse(fs.readFileSync(base+'.model.json')),buffer=fs.readFileSync(base+'.model.bin'),bytes=buffer.buffer.slice(buffer.byteOffset,buffer.byteOffset+buffer.byteLength);validatePWebRigidItemMetadata(metadata,bytes);assert.equal(decodePWebRigidItemPose(metadata,bytes).length,metadata.bones*12);if(metadata.bones>1)multiBone++;}
  assert.ok(multiBone>=22,"PWeb's 19 two-bone and 3 six-bone ground packages must remain supported");
  const supported=new Set([...codes,...original]),catalog=JSON.parse(fs.readFileSync('public/data/pweb-items-v1.json'));
  const linked=catalog.filter(item=>Object.hasOwn(index,item.code));
  assert.equal(linked.length,979);
  for(const item of linked)assert.ok(supported.has(item.code),`${item.code} has an exact PWeb ground model but is not admitted by the gameplay renderer`);
});
test('exact Original ground GLBs fill 16 PWeb ground-model gaps without inventing mappings',()=>{
  const originalCodes=JSON.parse(fs.readFileSync('game-data/original-item-ground-models.json'));
  const production=JSON.parse(fs.readFileSync('../tools/asset-research/output/item-runtime-production-manifest.json'));
  const pwebIndex=JSON.parse(fs.readFileSync('game-data/pweb-drop-index-current.json'));
  const pwebCodes=new Set(JSON.parse(fs.readFileSync('public/data/pweb-items-v1.json')).map(item=>item.code));
  const additions=['OS121','OS122','OS123','OS124','OS125','OS126','OS127','OS128','PR201','PR202','PR203','PR204','PR205','PR206','PR207','PR404'];
  for(const code of additions){
    assert.ok(pwebCodes.has(code),`${code} must remain a PWeb template`);
    assert.equal(Object.hasOwn(pwebIndex,code),false,`${code} must not be mislabeled as a PWeb ground-model mapping`);
    assert.ok(originalCodes.includes(code),`${code} must be admitted from the Original source`);
    const record=production.items.find(item=>item.canonicalCode===code);
    assert.ok(record,`${code} must have an exact Original production record`);
    assert.ok(record.visualRoles.includes('GROUND_MODEL'),`${code} must have an Original ground-model role`);
    const relative=record.generated?.ground?.generated?.replace(/^idle-web\//,'');
    assert.equal(relative,`generated-assets/items/${code}/ground.glb`);
    const glb=fs.readFileSync(relative);
    assert.equal(glb.readUInt32LE(0),0x46546c67,`${code} must be a binary glTF`);
    assert.equal(glb.readUInt32LE(8),glb.byteLength,`${code} glTF declared length must match the file`);
  }
});
test('Original Beta DorpItem aliases add 15 newly resolved source-mapped PWeb ground models; 40 are admitted total',async()=>{
  const audit=JSON.parse(fs.readFileSync('../docs/gameplay/original-beta-drop-model-alias-audit-2026-11-11.json'));
  const candidates=audit.candidates.filter(candidate=>candidate.status==='MODEL_AND_TEXTURES_RESOLVED');
  assert.equal(candidates.length,15);
  const {itemTable}=await import('../../tools/priston-data/items.mjs');
  const sourceRows=new Map(itemTable().map(row=>[row.code.toUpperCase(),row]));
  const originalCodes=JSON.parse(fs.readFileSync('game-data/original-item-ground-models.json'));
  const production=JSON.parse(fs.readFileSync('../tools/asset-research/output/item-runtime-production-manifest.json'));
  const {sourceGroundItemPitchRadians}=await import('../lib/item-world-runtime-qa.mjs');
  const aliasRecords=production.items.filter(item=>item.provenance?.source==='Original Beta sITEM.DorpItem alias');
  assert.equal(aliasRecords.length,40);
  for(const record of aliasRecords)assert.equal(sourceGroundItemPitchRadians(record.canonicalCode),record.category==='WEAPON'?Math.PI/2:0,record.canonicalCode);
  const pwebIndex=JSON.parse(fs.readFileSync('game-data/pweb-drop-index-current.json'));
  const pwebCatalog=new Map(JSON.parse(fs.readFileSync('public/data/pweb-items-v1.json')).map(item=>[item.code,item]));
  for(const candidate of candidates){
    const sourceRow=sourceRows.get(candidate.code);
    assert.ok(pwebCatalog.has(candidate.code),`${candidate.code} must remain a PWeb item`);
    assert.equal(Object.hasOwn(pwebIndex,candidate.code),false,`${candidate.code} must not be mislabeled as a PWeb model`);
    assert.ok(originalCodes.includes(candidate.code),`${candidate.code} must be admitted by the ground renderer`);
    assert.ok(sourceRow,`${candidate.code} must resolve through the Original item table`);
    assert.equal(sourceRow.dropAsset,candidate.originalDropAsset,`${candidate.code} DorpItem alias must match the audit`);
    assert.equal(sourceRow.line,candidate.sourceTableLine,`${candidate.code} source table line must match`);
    assert.ok(fs.existsSync(`../Priston Tale Brasil Reloaded (Beta)/${candidate.sourceModel}`),`${candidate.code} SMD must remain available`);
    for(const texture of candidate.sourceTextures)assert.ok(fs.existsSync(`../Priston Tale Brasil Reloaded (Beta)/${texture.path}`),`${candidate.code} texture ${texture.path} must remain available`);
    const record=production.items.find(item=>item.canonicalCode===candidate.code);
    assert.ok(record,`${candidate.code} must be present in the production item viewer`);
    assert.ok(record.visualRoles.includes('GROUND_MODEL'));
    assert.equal(record.provenance.source,'Original Beta sITEM.DorpItem alias');
    const relative=record.generated?.ground?.generated?.replace(/^idle-web\//,'');
    assert.equal(relative,`generated-assets/items/${candidate.code}/ground.glb`);
    const glb=fs.readFileSync(relative);
    assert.equal(glb.readUInt32LE(0),0x46546c67,`${candidate.code} must be a binary glTF`);
    assert.equal(glb.readUInt32LE(8),glb.byteLength,`${candidate.code} GLB length must match`);
    const jsonLength=glb.readUInt32LE(12),json=JSON.parse(glb.subarray(20,20+jsonLength).toString('utf8').trim());
    assert.ok(json.materials.length,`${candidate.code} must preserve used source materials`);
    for(const material of json.materials){
      assert.equal(material.alphaMode,'BLEND',`${candidate.code} must keep Original SMMAT_BLEND_ALPHA`);
      assert.equal(material.extras?.pristonSourceMaterial?.blendType,1,`${candidate.code} must retain the source blend flag`);
      const source=material.extras?.pristonSourceMaterial;
      assert.equal(source?.alphaTestThreshold,source?.mapOpacity?60/255:null,`${candidate.code} must retain the Original alpha-test threshold state`);
      assert.equal(source?.alphaTestReference,source?.mapOpacity?60:null,`${candidate.code} must retain the Original alpha-test integer state`);
    }
  }
});
