import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';
import {register} from 'node:module';
import {parseNpcScript} from '../../tools/priston-data/npc-script.mjs';
register(new URL('./pweb-typescript-extension-loader.mjs',import.meta.url),import.meta.url);
const {loadNpcRecord}=await import('../lib/playable-v01/npc-record.ts');
const {NPC_DISPLAY_NAMES}=await import('../lib/playable-v01/npc-display-names.ts');
const read=name=>JSON.parse(fs.readFileSync(new URL(`../${name}`,import.meta.url)));

test('NPC parser respects locale and disabled dialogue; J_CHAT is evidence, never Brazilian speech',()=>{
  const result=parseNpcScript('*이름 "fonte"\n//*B_CHAT "desativada"\n*J_NAME "Verkan"\n*J_CHAT "Foreign literal"\n*B_NAME "Mestre Verkan"\n*B_CHAT "Olá, aventureiro!"\n*대화 "genérica"\n*연결파일 "name\\next.zhoon"');
  assert.equal(result.name,'Mestre Verkan');assert.deepEqual(result.dialogue,['Olá, aventureiro!','genérica']);
  assert.deepEqual(result.variants.J.dialogue,['Foreign literal']);assert.equal(result.linkedFile,'name\\next.zhoon');
});

test('linked NPC files retain source hashes and foreign variants without promoting them to active dialogue',()=>{
  const catalog=read('game-data/npcs.json');
  const master=catalog.npcs['ricarden-master'];
  assert.equal(master.provenance.profile,'B');assert.ok(master.provenance.chain.length>=2);
  assert.deepEqual(master.dialogue,[]);assert.deepEqual(master.variants.J.dialogue,['Upgrade your skills here, Temspkron!']);
  for(const row of master.provenance.chain.filter(row=>row.status==='READ')){
    const bytes=fs.readFileSync(new URL(`../../${row.file}`,import.meta.url));
    assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'),row.sha256);
  }
  const payload=read('public/data/npcs/ricarden-master.json');assert.equal(payload.npc.variants,undefined);
});

test('NPC payload is loaded only on demand, validated and cached, with native-compatible fetch invocation',async()=>{
  let calls=0;
  async function request(url){assert.equal(this,undefined);calls++;return new Response(fs.readFileSync(new URL(`../public${url}`,import.meta.url)));}
  const npc=await loadNpcRecord('ricarden-master',undefined,request);assert.equal(npc.id,'ricarden-master');
  assert.equal(await loadNpcRecord('ricarden-master',undefined,request),npc);assert.equal(calls,1);
  await assert.rejects(loadNpcRecord('../master',undefined,request),/inválido/);
  await assert.rejects(loadNpcRecord('unknown',undefined,async()=>new Response('{}')),/inválidos/);
});

test('PWeb NPC names, coordinates and models are literal snapshot facts, with 51 entries and 17 explicit legacy bindings',()=>{
  const file=read('game-data/pweb-npc-placements.json'),overrides=read('game-data/pweb-npc-overrides.json');
  const live=JSON.parse(fs.readFileSync(new URL('../../docs/gameplay/pweb-live-20261106/map-npcs.json',import.meta.url))).stages.ricarten;
  const wiki=JSON.parse(fs.readFileSync(new URL('../../docs/gameplay/pweb-live-20261106/wiki.json',import.meta.url))).wiki.npcs;
  assert.equal(file.rows.length,51);assert.equal(overrides.rows.length,17);assert.equal(overrides.unmapped.length,34);
  for(const row of file.rows){const actual=live.find(n=>n.id===row.publicId),model=wiki.find(n=>n.id===row.publicId);
    assert.equal(row.name,actual.name);assert.equal(row.x,actual.x);assert.equal(row.z,-actual.z);
    assert.equal(row.model,model.model.replaceAll('\\','/').toLowerCase());
    if(!row.originalSource)assert.equal(row.yaw,null);
  }
  const master=overrides.rows.find(n=>n.legacyNpcId==='ricarden-master');assert.equal(master.pwebNpcId,21157);assert.equal(master.z,18930);
  assert.equal(NPC_DISPLAY_NAMES['ricarden-master'],'Mestre Verkan');
  assert.equal(NPC_DISPLAY_NAMES['ricarden-store'],'Mercearia, Namy');
  assert.equal(overrides.rows.find(n=>n.legacyNpcId==='ricarden-guard').model.toLowerCase(),'char\\npc\\tn-002\\tn-002.ini');
});

test('client entry modules do not bundle all NPC scripts or invent a silent greeting',()=>{
  for(const name of ['NpcPanel.tsx','PlayableV02Gate.tsx']){
    const text=fs.readFileSync(new URL(`../components/${name}`,import.meta.url),'utf8');assert.doesNotMatch(text,/import.*game-data\/npcs\.json/);
    assert.doesNotMatch(text,/acena em silêncio/);
  }
  const index=fs.statSync(new URL('../game-data/npc-index.json',import.meta.url)).size;
  const full=fs.statSync(new URL('../game-data/npcs.json',import.meta.url)).size;
  assert.ok(index<10000);assert.ok(index<full/8);
});
