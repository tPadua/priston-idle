import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';
import {register} from 'node:module';
import * as THREE from 'three';
register(new URL('./pweb-typescript-extension-loader.mjs',import.meta.url),import.meta.url);
const {parsePWebMonsterPackage}=await import('../lib/runtime-v2/pweb-monster-asset.ts');
const {NpcModelScene,npcIdleBounds,getNpcModelPackage}=await import('../lib/playable-v01/npc-model-scene.ts');
const {NPC_WORLD_PLACEMENTS}=await import('../lib/playable-v01/npc-placements.ts');
const {npcDisplayName}=await import('../lib/playable-v01/npc-display-names.ts');
const catalog=JSON.parse(fs.readFileSync(new URL('../game-data/npc-model-assets.json',import.meta.url),'utf8'));
const readPublic=url=>fs.readFileSync(new URL(`../public${url}`,import.meta.url));
const sha=bytes=>crypto.createHash('sha256').update(bytes).digest('hex');
async function fetcher(url) {
  assert.equal(this,undefined,'fetch deve ser chamado sem receiver, como o fetch nativo do navegador');
  return new Response(readPublic(String(url)));
}
function proxies() {
  return NPC_WORLD_PLACEMENTS.ricarten.map(npc=>{
    const proxy=new THREE.Object3D();proxy.position.set(npc.x,132,npc.z);proxy.rotation.y=-(npc.yaw??0)*Math.PI*2/4096;
    Object.assign(proxy.userData,{npcId:npc.npcId,npcName:npc.name,sourceModel:npc.model,npcGroundY:100});return proxy;
  });
}
function textureTracker() {
  let created=0,disposed=0,closed=0;
  return {get counts(){return {created,disposed,closed};},loader:async url=>{
    const bytes=readPublic(url);assert.equal(bytes.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
    const texture=new THREE.Texture();texture.image={close(){closed++;}};texture.addEventListener('dispose',()=>disposed++);created++;
    return {texture,bytes:bytes.length};
  }};
}

test('51 NPCs de Ricarten têm pacote PWeb original, pose idle válida e texturas verificadas por hash',()=>{
  assert.equal(NPC_WORLD_PLACEMENTS.ricarten.length,51);assert.ok(Object.keys(catalog.packages).length>=36);assert.deepEqual(catalog.missing,[]);
  for(const npc of NPC_WORLD_PLACEMENTS.ricarten)assert.ok(getNpcModelPackage(npc.model),npc.model);
  assert.equal(getNpcModelPackage('char/npc/unknown/unknown.ini'),null);
  for(const pkg of Object.values(catalog.packages)) {
    assert.equal(pkg.status,'READY');
    const bin=readPublic(pkg.binUrl);assert.equal(sha(bin),pkg.modelSHA256);
    const asset=parsePWebMonsterPackage({slug:'npc',package:pkg.key},readPublic(pkg.jsonUrl),bin);
    const bounds=npcIdleBounds(asset),height=bounds.max.y-bounds.min.y;
    assert.ok(height>10&&height<200,`${pkg.key}: altura ${height}`);
    assert.equal(asset.metadata.clips.stand.loop,true);
    for(const row of pkg.textureSources) {
      if(row.original)assert.equal(sha(fs.readFileSync(new URL(`../../${row.original}`,import.meta.url))),row.originalSHA256);
      assert.equal(sha(readPublic(pkg.textures[row.reference])),row.pngSHA256);
      if(row.originalSHA256)assert.equal(sha(readPublic(pkg.textures[row.reference])),row.originalSHA256);
    }
  }
});

test('Urso Bordô de Vale Tranquilo carrega e anima o pacote PWeb do snapshot', async () => {
  const snapshot=JSON.parse(fs.readFileSync(new URL('../public/data/pweb/stages/forever-fall-02.json',import.meta.url),'utf8'));
  const source=snapshot.npcs.find(npc=>npc.id===21092),placement=NPC_WORLD_PLACEMENTS['forever-fall-02'].find(npc=>npc.npcId==='pweb-21092');
  assert.ok(source);assert.ok(placement);assert.equal(placement.name,source.name);assert.equal(placement.model,source.model);
  assert.equal(placement.x,source.x);assert.equal(placement.z,-source.z);
  assert.equal(getNpcModelPackage(placement.model)?.status,'READY');

  const scene=new THREE.Scene(),textures=textureTracker(),npcs=new NpcModelScene(scene,fetcher,textures.loader),proxy=new THREE.Object3D();
  proxy.position.set(placement.x,132,placement.z);
  Object.assign(proxy.userData,{npcId:placement.npcId,npcName:npcDisplayName(placement.npcId,placement.name),sourceModel:placement.model,npcGroundY:100});
  npcs.setStage({},[proxy]);await npcs.ready;
  assert.equal(npcs.snapshot.loaded,1);assert.equal(npcs.snapshot.pending,0);assert.deepEqual(npcs.snapshot.errors,[]);
  assert.equal(npcs.getObject(placement.npcId)?.name,'NPC original Urso Bordô');
  npcs.update(0.25);assert.equal(npcs.talkTo(placement.npcId,{x:placement.x+10,z:placement.z}),true);npcs.update(6.1);
  npcs.dispose();assert.equal(textures.counts.created,textures.counts.disposed);
});

test('Floresta das Ilusões carrega Pitchman Dela e Cave Guard do snapshot PWeb', async () => {
  const snapshot=JSON.parse(fs.readFileSync(new URL('../public/data/pweb/stages/forever-fall-03.json',import.meta.url),'utf8'));
  const placements=NPC_WORLD_PLACEMENTS['forever-fall-03'];
  assert.equal(placements.length,snapshot.npcs.length);
  const scene=new THREE.Scene(),textures=textureTracker(),npcs=new NpcModelScene(scene,fetcher,textures.loader);
  const rows=placements.map(npc=>{const proxy=new THREE.Object3D();proxy.position.set(npc.x,132,npc.z);Object.assign(proxy.userData,{npcId:npc.npcId,npcName:npcDisplayName(npc.npcId,npc.name),sourceModel:npc.model,npcGroundY:100});return proxy;});
  npcs.setStage({},rows);await npcs.ready;
  assert.equal(npcs.snapshot.loaded,snapshot.npcs.length);assert.equal(npcs.snapshot.pending,0);assert.deepEqual(npcs.snapshot.errors,[]);
  npcs.update(0.25);npcs.dispose();assert.equal(textures.counts.created,textures.counts.disposed);
});

test('Clever Daemon do Bamboo carrega e anima o pacote PWeb do snapshot', async () => {
  const snapshot=JSON.parse(fs.readFileSync(new URL('../public/data/pweb/stages/fore-2.json',import.meta.url),'utf8'));
  const source=snapshot.npcs.find(npc=>npc.id===21155),placement=NPC_WORLD_PLACEMENTS['fore-2'].find(npc=>npc.npcId==='pweb-21155');
  assert.ok(source);assert.ok(placement);assert.equal(placement.name,source.name);assert.equal(placement.model,source.model);
  assert.equal(placement.x,source.x);assert.equal(placement.z,-source.z);
  assert.equal(getNpcModelPackage(placement.model)?.status,'READY');

  const scene=new THREE.Scene(),textures=textureTracker(),npcs=new NpcModelScene(scene,fetcher,textures.loader),proxy=new THREE.Object3D();
  proxy.position.set(placement.x,132,placement.z);
  Object.assign(proxy.userData,{npcId:placement.npcId,npcName:npcDisplayName(placement.npcId,placement.name),sourceModel:placement.model,npcGroundY:100});
  npcs.setStage({},[proxy]);await npcs.ready;
  assert.equal(npcs.snapshot.loaded,1);assert.equal(npcs.snapshot.pending,0);assert.deepEqual(npcs.snapshot.errors,[]);
  assert.equal(npcs.getObject(placement.npcId)?.name,'NPC original Daemon Sábio');
  npcs.update(0.25);assert.equal(npcs.talkTo(placement.npcId,{x:placement.x+10,z:placement.z}),true);npcs.update(6.1);
  npcs.dispose();assert.equal(textures.counts.created,textures.counts.disposed);
});

test('Acácias carrega a Guarda e a loja PWeb em suas coordenadas e modelos', async () => {
  const snapshot=JSON.parse(fs.readFileSync(new URL('../public/data/pweb/stages/fore-3.json',import.meta.url),'utf8'));
  const placements=NPC_WORLD_PLACEMENTS['fore-3'];
  assert.equal(placements.length,snapshot.npcs.length);
  for(const placement of placements)assert.ok(getNpcModelPackage(placement.model)?.status==='READY',placement.model);
  const shop=JSON.parse(fs.readFileSync(new URL('../public/data/npcs/pweb-20993.json',import.meta.url),'utf8')).npc;
  assert.equal(shop.pweb.services.includes('shop'),true);
  assert.deepEqual(shop.sells.potions,['PL101','PL102','PL103','PS101','PS102','PS103']);

  const scene=new THREE.Scene(),textures=textureTracker(),npcs=new NpcModelScene(scene,fetcher,textures.loader);
  const rows=placements.map(placement=>{const proxy=new THREE.Object3D();proxy.position.set(placement.x,132,placement.z);Object.assign(proxy.userData,{npcId:placement.npcId,npcName:npcDisplayName(placement.npcId,placement.name),sourceModel:placement.model,npcGroundY:100});return proxy;});
  npcs.setStage({},rows);await npcs.ready;
  assert.equal(npcs.snapshot.loaded,2);assert.equal(npcs.snapshot.pending,0);assert.deepEqual(npcs.snapshot.errors,[]);
  npcs.update(0.25);npcs.dispose();assert.equal(textures.counts.created,textures.counts.disposed);
});

test('Bless Castle carrega os oito NPCs publicados e anima seus pacotes', async () => {
  const snapshot=JSON.parse(fs.readFileSync(new URL('../public/data/pweb/stages/castle.json',import.meta.url),'utf8'));
  const placements=NPC_WORLD_PLACEMENTS.castle;
  assert.equal(placements.length,snapshot.npcs.length);
  for(const placement of placements)assert.ok(getNpcModelPackage(placement.model)?.status==='READY',placement.model);
  const scene=new THREE.Scene(),textures=textureTracker(),npcs=new NpcModelScene(scene,fetcher,textures.loader);
  const rows=placements.map(placement=>{const proxy=new THREE.Object3D();proxy.position.set(placement.x,132,placement.z);Object.assign(proxy.userData,{npcId:placement.npcId,npcName:npcDisplayName(placement.npcId,placement.name),sourceModel:placement.model,npcGroundY:100});return proxy;});
  npcs.setStage({},rows);await npcs.ready;
  assert.equal(npcs.snapshot.loaded,8);assert.equal(npcs.snapshot.pending,0);assert.deepEqual(npcs.snapshot.errors,[]);
  for(const placement of placements)assert.ok(npcs.getObject(placement.npcId),placement.npcId);
  npcs.update(0.25);npcs.dispose();assert.equal(textures.counts.created,textures.counts.disposed);
});

test('cena carrega e anima os 51 corpos reais sem registrá-los como inimigos; descarte libera recursos',async()=>{
  const scene=new THREE.Scene(),textures=textureTracker(),npcs=new NpcModelScene(scene,fetcher,textures.loader);
  const rows=proxies(),owner={};
  npcs.setStage(owner,rows);await npcs.ready;
  assert.equal(npcs.snapshot.loaded,51);assert.equal(npcs.snapshot.pending,0);assert.deepEqual(npcs.snapshot.errors,[]);
  assert.ok(npcs.snapshot.boneSlots>0);assert.equal(scene.children.length,51);
  assert.equal(npcs.snapshot.sharedModels,36);
  assert.equal(textures.counts.created,new Set(NPC_WORLD_PLACEMENTS.ricarten.flatMap(npc=>Object.values(getNpcModelPackage(npc.model).textures))).size,'texturas idênticas são compartilhadas entre os 51 NPCs');
  const slotCount=npcs.snapshot.boneSlots;npcs.setStage(owner,rows);assert.equal(npcs.snapshot.boneSlots,slotCount);
  for(const root of scene.children) {
    assert.ok(root.children[0].isMesh);assert.ok(root.userData.sourceModel);assert.equal(root.userData.playableMonsterId,undefined);
    assert.equal(root.position.y,100);assert.equal(root.children[0].geometry.getAttribute('bone').itemSize,1);
    assert.ok(Number.isFinite(root.children[0].geometry.boundingSphere.radius));
  }
  npcs.update(0.75);npcs.update(1.25);
  const palette=scene.children[0].children[0].material[0].uniforms.boneTex.value;
  assert.ok(palette.updateRanges.length>1,'17 NPCs usam mais de uma linha da paleta');
  for(const range of palette.updateRanges)assert.equal(Math.floor(range.start/4096),Math.floor((range.start+range.count-1)/4096),'upload não pode atravessar linhas do atlas WebGL');
  assert.equal(palette.updateRanges.reduce((n,r)=>n+r.count,0),slotCount*12,'toda pose permanece coberta');
  npcs.setStage(null,[]);assert.equal(npcs.snapshot.boneSlots,0);assert.equal(scene.children.length,0);
  npcs.dispose();npcs.dispose();assert.deepEqual(textures.counts,{created:textures.counts.created,disposed:textures.counts.created,closed:textures.counts.created});
});

test('carga atrasada após trocar de mapa não reinstala NPCs nem deixa texturas alocadas',async()=>{
  let release;const gate=new Promise(resolve=>{release=resolve;});
  const scene=new THREE.Scene(),textures=textureTracker();
  const npcs=new NpcModelScene(scene,async url=>{await gate;return fetcher(url);},textures.loader);
  npcs.setStage({},proxies().slice(0,1));const loading=npcs.ready;
  npcs.setStage(null,[]);release();await loading;
  assert.equal(npcs.snapshot.loaded,0);assert.equal(npcs.snapshot.boneSlots,0);assert.equal(scene.children.length,0);
  assert.equal(textures.counts.created,textures.counts.disposed);assert.equal(textures.counts.created,textures.counts.closed);npcs.dispose();
});

test('erro de pacote é explícito e não substitui um NPC por geometria fictícia',async()=>{
  const scene=new THREE.Scene(),npcs=new NpcModelScene(scene,async()=>new Response('missing',{status:404}));
  npcs.setStage({},proxies().slice(0,1));await npcs.ready;
  assert.equal(npcs.snapshot.loaded,0);assert.equal(npcs.snapshot.errors.length,1);assert.equal(scene.children.length,0);npcs.dispose();
});

test('cada um dos 51 NPCs vira para conversar e recupera sua direção após seis segundos',async()=>{
  const scene=new THREE.Scene(),textures=textureTracker(),npcs=new NpcModelScene(scene,fetcher,textures.loader);
  npcs.setStage({},proxies());await npcs.ready;
  for(const root of scene.children){
    const home=root.rotation.y,target={x:root.position.x+20,z:root.position.z-20};
    assert.equal(npcs.talkTo(root.userData.npcId,target),true);assert.ok(Math.abs(root.rotation.y+Math.PI/4)<1e-10);
    npcs.update(5.9);assert.ok(Math.abs(root.rotation.y+Math.PI/4)<1e-10);
    npcs.update(0.2);assert.equal(root.rotation.y,home);
  }
  assert.equal(npcs.talkTo('unknown',{x:0,z:0}),false);assert.equal(npcs.talkTo(scene.children[0].userData.npcId,{x:NaN,z:0}),false);
  npcs.dispose();assert.equal(npcs.talkTo('unknown',{x:0,z:0}),false);
});


test('Pillai carrega os 40 NPCs publicados com modelos e animação de conversa',async()=>{
  const snapshot=JSON.parse(fs.readFileSync(new URL('../public/data/pweb/stages/pilai.json',import.meta.url),'utf8'));
  assert.equal(npcDisplayName('pweb-21195','Mestre dos Clans'),'Mestre dos Clãs');
  assert.equal(npcDisplayName('pweb-21197','Newter, o Sabio'),'Newter, o Sábio');
  const scene=new THREE.Scene(),textures=textureTracker(),npcs=new NpcModelScene(scene,fetcher,textures.loader);
  const rows=NPC_WORLD_PLACEMENTS.pilai.map(npc=>{const proxy=new THREE.Object3D();proxy.position.set(npc.x,132,npc.z);Object.assign(proxy.userData,{npcId:npc.npcId,npcName:npcDisplayName(npc.npcId,npc.name),sourceModel:npc.model,npcGroundY:100});return proxy;});
  assert.equal(rows.length,snapshot.npcs.length);assert.equal(rows.length,40);for(const row of rows)assert.equal(getNpcModelPackage(row.userData.sourceModel)?.status,'READY');
  npcs.setStage({},rows);await npcs.ready;assert.equal(npcs.snapshot.loaded,40);assert.deepEqual(npcs.snapshot.errors,[]);assert.equal(scene.children.length,40);
  npcs.update(1);assert.equal(npcs.talkTo('pweb-21095',{x:1000,z:-74000}),true);
  npcs.dispose();assert.equal(textures.counts.created,textures.counts.disposed);
});

test('os oito NPCs publicados nos mapas de Ruinen carregam e aceitam interação',async()=>{
  assert.equal(NPC_WORLD_PLACEMENTS['ruin-1'].length,1);
  assert.equal(NPC_WORLD_PLACEMENTS['ruin-2'].length,6);
  assert.equal(NPC_WORLD_PLACEMENTS['ruin-3'].length,1);
  assert.equal(npcDisplayName('pweb-21052','Dungeon Keeper'),'Guardião da Masmorra');
  assert.equal(npcDisplayName('pweb-21215','Andarilho perdido'),'Andarilho Perdido');
  assert.equal(npcDisplayName('pweb-21218','Loja mágica, 2ª Filial'),'Loja Mágica, 2ª Filial');
  assert.equal(npcDisplayName('pweb-21266','Ruinen Kiosk'),'Quiosque de Ruinen');
  for(const stage of ['ruin-1','ruin-2','ruin-3']){
    const snapshot=JSON.parse(fs.readFileSync(new URL(`../public/data/pweb/stages/${stage}.json`,import.meta.url),'utf8'));
    const scene=new THREE.Scene(),textures=textureTracker(),npcs=new NpcModelScene(scene,fetcher,textures.loader);
    const rows=NPC_WORLD_PLACEMENTS[stage].map(npc=>{const proxy=new THREE.Object3D();proxy.position.set(npc.x,132,npc.z);Object.assign(proxy.userData,{npcId:npc.npcId,npcName:npcDisplayName(npc.npcId,npc.name),sourceModel:npc.model,npcGroundY:100});return proxy;});
    npcs.setStage({},rows);await npcs.ready;
    assert.equal(npcs.snapshot.loaded,snapshot.npcs.length,`${stage}: loaded`);assert.deepEqual(npcs.snapshot.errors,[],stage);
    for(const placement of NPC_WORLD_PLACEMENTS[stage])assert.ok(npcs.getObject(placement.npcId),`${stage}: ${placement.npcId}`);
    const first=NPC_WORLD_PLACEMENTS[stage][0];assert.equal(npcs.talkTo(first.npcId,{x:first.x,z:first.z}),true,`${stage}: talk`);
    npcs.dispose();assert.equal(textures.counts.created,textures.counts.disposed,`${stage}: disposed`);
  }
});

test('Navisko carrega os 13 NPCs do mapa com modelos PWeb originais e pacotes prontos',async()=>{
  const snapshot=JSON.parse(fs.readFileSync(new URL('../public/data/pweb/stages/village-1.json',import.meta.url),'utf8'));
  const scene=new THREE.Scene(),textures=textureTracker(),npcs=new NpcModelScene(scene,fetcher,textures.loader);
  const rows=NPC_WORLD_PLACEMENTS['village-1'].map(npc=>{const proxy=new THREE.Object3D();proxy.position.set(npc.x,132,npc.z);Object.assign(proxy.userData,{npcId:npc.npcId,npcName:npc.name,sourceModel:npc.model,npcGroundY:100});return proxy;});
  assert.equal(rows.length,13);
  for(const row of rows)assert.ok(getNpcModelPackage(row.userData.sourceModel),row.userData.sourceModel);
  npcs.setStage({},rows);await npcs.ready;
  assert.equal(npcs.snapshot.loaded,13);assert.equal(npcs.snapshot.pending,0);assert.deepEqual(npcs.snapshot.errors,[]);
  assert.equal(scene.children.length,13);
  for(const npc of snapshot.npcs)assert.ok(npcs.getObject(`pweb-${npc.id}`),npc.name);
  npcs.update(1.25);npcs.dispose();assert.equal(textures.counts.created,textures.counts.disposed);
});

test('Calabouço Antigo 3 renderiza o modelo PWeb do Andarilho Solitário',async()=>{
 const scene=new THREE.Scene(),textures=textureTracker(),npcs=new NpcModelScene(scene,fetcher,textures.loader);const placement=NPC_WORLD_PLACEMENTS['dun-3'][0];const proxy=new THREE.Object3D();proxy.position.set(placement.x,132,placement.z);Object.assign(proxy.userData,{npcId:placement.npcId,npcName:npcDisplayName(placement.npcId,placement.name),sourceModel:placement.model,npcGroundY:100});
 assert.equal(placement.npcId,'pweb-21073');assert.ok(getNpcModelPackage(placement.model));npcs.setStage({},[proxy]);await npcs.ready;assert.equal(npcs.snapshot.loaded,1);assert.deepEqual(npcs.snapshot.errors,[]);assert.ok(npcs.getObject('pweb-21073'));assert.equal(npcs.getObject('pweb-21073').name,'NPC original Andarilho Solitário');npcs.dispose();assert.equal(textures.counts.created,textures.counts.disposed);
});

test('Templo Maldito 2 renderiza Fury com o modelo PWeb do próprio snapshot',async()=>{
 const scene=new THREE.Scene(),textures=textureTracker(),npcs=new NpcModelScene(scene,fetcher,textures.loader),placement=NPC_WORLD_PLACEMENTS['dun-5'][0];
 assert.equal(NPC_WORLD_PLACEMENTS['dun-5'].length,1);assert.equal(placement.npcId,'pweb-21132');assert.equal(placement.name,'Fury');assert.equal(placement.x,-3617);assert.equal(placement.z,43178);assert.ok(getNpcModelPackage(placement.model));
 const proxy=new THREE.Object3D();proxy.position.set(placement.x,132,placement.z);Object.assign(proxy.userData,{npcId:placement.npcId,npcName:npcDisplayName(placement.npcId,placement.name),sourceModel:placement.model,npcGroundY:100});
 npcs.setStage({},[proxy]);await npcs.ready;assert.equal(npcs.snapshot.loaded,1);assert.deepEqual(npcs.snapshot.errors,[]);assert.equal(npcs.getObject('pweb-21132')?.name,'NPC original Fury');
 npcs.dispose();assert.equal(textures.counts.created,textures.counts.disposed);
});

test('Santuário Sombrio mostra Byant na posição publicada com nome traduzido e modelo TN-005',async()=>{
 const scene=new THREE.Scene(),textures=textureTracker(),npcs=new NpcModelScene(scene,fetcher,textures.loader),placement=NPC_WORLD_PLACEMENTS.dcave[0];
 assert.equal(NPC_WORLD_PLACEMENTS.dcave.length,1);assert.equal(placement.npcId,'pweb-21133');assert.equal(placement.x,158613);assert.equal(placement.z,-19793);assert.ok(getNpcModelPackage(placement.model));
 const name=npcDisplayName(placement.npcId,placement.name);assert.equal(name,'Loja de Variedades, Byant');const proxy=new THREE.Object3D();proxy.position.set(placement.x,132,placement.z);Object.assign(proxy.userData,{npcId:placement.npcId,npcName:name,sourceModel:placement.model,npcGroundY:100});
 npcs.setStage({},[proxy]);await npcs.ready;assert.equal(npcs.snapshot.loaded,1);assert.deepEqual(npcs.snapshot.errors,[]);assert.equal(npcs.getObject('pweb-21133')?.name,'NPC original Loja de Variedades, Byant');
 npcs.dispose();assert.equal(textures.counts.created,textures.counts.disposed);
});

test('Lago da Ganância mostra Byant na coordenada PWeb com TN-005 renderizável',async()=>{
 const scene=new THREE.Scene(),textures=textureTracker(),npcs=new NpcModelScene(scene,fetcher,textures.loader),placement=NPC_WORLD_PLACEMENTS.greedy[0];
 assert.equal(NPC_WORLD_PLACEMENTS.greedy.length,1);assert.equal(placement.npcId,'pweb-21150');assert.equal(placement.x,19567);assert.equal(placement.z,-25249);assert.ok(getNpcModelPackage(placement.model));
 const name=npcDisplayName(placement.npcId,placement.name);assert.equal(name,'Loja de Variedades, Byant');const proxy=new THREE.Object3D();proxy.position.set(placement.x,132,placement.z);Object.assign(proxy.userData,{npcId:placement.npcId,npcName:name,sourceModel:placement.model,npcGroundY:100});
 npcs.setStage({},[proxy]);await npcs.ready;assert.equal(npcs.snapshot.loaded,1);assert.deepEqual(npcs.snapshot.errors,[]);assert.equal(npcs.getObject('pweb-21150')?.name,'NPC original Loja de Variedades, Byant');
 npcs.dispose();assert.equal(textures.counts.created,textures.counts.disposed);
});

test('Estrada do Ferro renderiza o NPC Guardião no ponto PWeb com TN-002',async()=>{
 const scene=new THREE.Scene(),textures=textureTracker(),npcs=new NpcModelScene(scene,fetcher,textures.loader),placement=NPC_WORLD_PLACEMENTS['iron-1'][0];
 assert.equal(NPC_WORLD_PLACEMENTS['iron-1'].length,1);assert.equal(placement.npcId,'pweb-21228');assert.equal(placement.x,45480);assert.equal(placement.z,-21405);assert.ok(getNpcModelPackage(placement.model));
 const proxy=new THREE.Object3D();proxy.position.set(placement.x,132,placement.z);Object.assign(proxy.userData,{npcId:placement.npcId,npcName:npcDisplayName(placement.npcId,placement.name),sourceModel:placement.model,npcGroundY:100});
 npcs.setStage({},[proxy]);await npcs.ready;assert.equal(npcs.snapshot.loaded,1);assert.deepEqual(npcs.snapshot.errors,[]);assert.equal(npcs.getObject('pweb-21228')?.name,'NPC original Guardião');
 npcs.dispose();assert.equal(textures.counts.created,textures.counts.disposed);
});


test('Coração de Perum posiciona Guardião na coordenada PWeb com TN-002',async()=>{
 const scene=new THREE.Scene(),textures=textureTracker(),npcs=new NpcModelScene(scene,fetcher,textures.loader),placement=NPC_WORLD_PLACEMENTS['iron-2'][0];
 assert.equal(NPC_WORLD_PLACEMENTS['iron-2'].length,1);assert.equal(placement.npcId,'pweb-21229');assert.equal(placement.x,33728);assert.equal(placement.z,-23994);assert.ok(getNpcModelPackage(placement.model));
 const proxy=new THREE.Object3D();proxy.position.set(placement.x,132,placement.z);Object.assign(proxy.userData,{npcId:placement.npcId,npcName:npcDisplayName(placement.npcId,placement.name),sourceModel:placement.model,npcGroundY:100});
 npcs.setStage({},[proxy]);await npcs.ready;assert.equal(npcs.snapshot.loaded,1);assert.deepEqual(npcs.snapshot.errors,[]);assert.equal(npcs.getObject('pweb-21229')?.name,'NPC original Guardião');
 npcs.dispose();assert.equal(textures.counts.created,textures.counts.disposed);
});

test('Eura carrega os cinco NPCs PWeb com modelos, coordenadas, serviços e nomes localizados',async()=>{
 const snapshot=JSON.parse(fs.readFileSync(new URL('../public/data/pweb/stages/ice_ura.json',import.meta.url),'utf8'));
 const services=JSON.parse(fs.readFileSync(new URL('../game-data/pweb-npc-services.json',import.meta.url),'utf8'));
 const placements=NPC_WORLD_PLACEMENTS.ice_ura;assert.equal(snapshot.population,null);assert.equal(snapshot.npcs.length,5);assert.equal(placements.length,5);
 const byPublicId=new Map(services.rows.map(row=>[row.publicId,row]));
 for(const row of snapshot.npcs){
  const placement=placements.find(value=>value.npcId===`pweb-${row.id}`);assert.ok(placement,row.name);assert.equal(placement.x,row.x);assert.equal(placement.z,-row.z);assert.ok(getNpcModelPackage(placement.model),placement.model);
  const service=byPublicId.get(row.id);assert.ok(service,row.name);assert.deepEqual(service.services,row.services);if(row.id===21138)assert.deepEqual(service.sells.potions.concat(service.sells.armors).sort(),row.shop.slice().sort());
 }
 const scene=new THREE.Scene(),textures=textureTracker(),npcs=new NpcModelScene(scene,fetcher,textures.loader),rows=placements.map(placement=>{const proxy=new THREE.Object3D();proxy.position.set(placement.x,132,placement.z);Object.assign(proxy.userData,{npcId:placement.npcId,npcName:npcDisplayName(placement.npcId,placement.name),sourceModel:placement.model,npcGroundY:100});return proxy;});
 assert.deepEqual(placements.map(row=>npcDisplayName(row.npcId,row.name)),['Mestre das Forças','Loja Lauren','Guardiã do Armazém de Eura','Caçador Owen','Guarda de Eura']);
 npcs.setStage({},rows);await npcs.ready;assert.equal(npcs.snapshot.loaded,5);assert.equal(npcs.snapshot.pending,0);assert.deepEqual(npcs.snapshot.errors,[]);for(const row of snapshot.npcs)assert.ok(npcs.getObject(`pweb-${row.id}`),row.name);npcs.dispose();assert.equal(textures.counts.created,textures.counts.disposed);
});


test('Templo Perdido renderiza Milter na coordenada PWeb e conserva serviço de teleporte',async()=>{
 const snapshot=JSON.parse(fs.readFileSync(new URL('../public/data/pweb/stages/lost_temple.json',import.meta.url),'utf8')),services=JSON.parse(fs.readFileSync(new URL('../game-data/pweb-npc-services.json',import.meta.url),'utf8'));
 const placement=NPC_WORLD_PLACEMENTS.lost_temple[0];assert.equal(NPC_WORLD_PLACEMENTS.lost_temple.length,1);assert.equal(placement.npcId,'pweb-21152');assert.equal(placement.x,-12319);assert.equal(placement.z,-11230);assert.ok(getNpcModelPackage(placement.model));assert.deepEqual(services.rows.find(row=>row.publicId===21152).services,['teleport']);assert.equal(snapshot.npcs[0].services[0],'teleport');
 const scene=new THREE.Scene(),textures=textureTracker(),npcs=new NpcModelScene(scene,fetcher,textures.loader),proxy=new THREE.Object3D();proxy.position.set(placement.x,132,placement.z);Object.assign(proxy.userData,{npcId:placement.npcId,npcName:npcDisplayName(placement.npcId,placement.name),sourceModel:placement.model,npcGroundY:100});
 npcs.setStage({},[proxy]);await npcs.ready;assert.equal(npcs.snapshot.loaded,1);assert.deepEqual(npcs.snapshot.errors,[]);assert.equal(npcs.getObject('pweb-21152')?.name,'NPC original Milter');npcs.dispose();assert.equal(textures.counts.created,textures.counts.disposed);
});
