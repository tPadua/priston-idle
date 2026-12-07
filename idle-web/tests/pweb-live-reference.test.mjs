import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
const app=path.resolve(import.meta.dirname,'..');
const read=file=>JSON.parse(fs.readFileSync(file,'utf8'));
const data=path.join(app,'public/data/pweb'),index=read(path.join(data,'index.json'));
const snapshot=path.resolve(app,'../../PWEB_LIVE/2026-11-06');
const manifest=read(path.join(snapshot,'manifest.json'));
const files=new Map(manifest.files.map(row=>[row.url,row]));
const downloaded=url=>read(path.join(snapshot,files.get(url).file));
const placements=read(path.join(app,'game-data/pweb-npc-placements.json')).rows;

test('todos os arquivos públicos baixados têm integridade registrada, sem cookies ou dados de conta',()=>{
  assert.deepEqual(manifest.errors,[]);assert.ok(manifest.counts.files>=296);assert.ok(manifest.bytes>30_000_000);
  for(const row of manifest.files){
    assert.equal(row.status,200,row.url);assert.ok(['pweb.world','cdn.pweb.world'].includes(new URL(row.url).hostname));
    const bytes=fs.readFileSync(path.join(snapshot,row.file));assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'),row.sha256,row.file);
    assert.equal(row.cookies,undefined);assert.equal(row.authorization,undefined);
  }
});

test('os 51 corpos de Ricarten preservam nome, posição e modelo dos dois endpoints PWeb',()=>{
  const map=downloaded('https://pweb.world/api/map-npcs').stages.ricarten;
  const wiki=new Map(downloaded('https://pweb.world/api/wiki').wiki.npcs.map(npc=>[npc.id,npc]));
  assert.equal(placements.length,51);assert.equal(map.length,51);
  for(const row of placements){const original=map.find(npc=>npc.id===row.publicId);assert.ok(original);assert.equal(row.name,original.name);assert.equal(row.x,original.x);assert.equal(row.z,-original.z);assert.equal(row.model,wiki.get(row.publicId).model.replaceAll('\\','/').toLowerCase());
    const npc=read(path.join(app,'public/data/npcs',(row.legacyNpcId??`pweb-${row.publicId}`)+'.json')).npc;
    assert.equal(npc.pweb.publicId,row.publicId);assert.equal(npc.pweb.stage,'ricarten');
    const expected=downloaded('https://pweb.world/api/wiki/quests').quests.filter(q=>[...(q.giver??[]),...(q.turnIn??[])].some(n=>n===row.publicId||n?.id===row.publicId)||q.steps?.some(s=>s.npcIds?.includes(row.publicId)));
    assert.deepEqual(npc.pweb.quests.map(q=>q.id),expected.map(q=>q.id),'quest links belong to the actual placed NPC');
  }
});

test('305 missões locais mantêm literalmente etapas e recompensas do catálogo PWeb e carregam individualmente',()=>{
  const original=downloaded('https://pweb.world/api/wiki/quests').quests;
  assert.equal(index.counts.quests,305);assert.equal(index.quests.length,original.length);
  for(const row of index.quests){const quest=read(path.join(app,'public',decodeURIComponent(row.file)));assert.deepEqual(quest,original.find(quest=>quest.id===row.id));}
  assert.ok(fs.statSync(path.join(data,'index.json')).size<fs.statSync(path.join(snapshot,files.get('https://pweb.world/api/wiki/quests').file)).size/2,'o pacote inicial contém só o índice, sem textos completos');
});

test('guia distingue zonas de ocorrência de coordenadas instantâneas de mobs',()=>{
  const stage=read(path.join(data,'stages/fore-1.json'));
  assert.deepEqual(stage.population,downloaded('https://pweb.world/api/map-spawns').stages['fore-1']);
  assert.deepEqual(stage.population.monsters.filter(monster=>monster.pct>0).map(monster=>monster.pct),[20,20,20,20,20]);
  assert.equal(stage.population.zones.length,21);assert.equal(stage.population.exactSpawnPoints,undefined);
});

test('cinco lojas de Ricarten preservam todos os códigos públicos e os dois Arent oferecem armazém',()=>{
  const registry=read(path.join(app,'game-data/pweb-npc-services.json')).rows,wiki=downloaded('https://pweb.world/api/wiki').wiki;
  const ricarten=registry.filter(row=>!row.stage||row.stage==='ricarten');
  assert.equal(ricarten.length,51);assert.equal(new Set(registry.flatMap(row=>row.aliases)).size,registry.flatMap(row=>row.aliases).length);
  let shops=0;
  for(const row of ricarten){
    const original=wiki.npcs.find(npc=>npc.id===row.publicId);
    assert.deepEqual(row.services,original.services??[]);
    if(original.shop){shops++;assert.deepEqual([...row.sells.weapons,...row.sells.potions,...row.sells.armors].sort(),[...original.shop].sort());}
    for(const alias of row.aliases){const payload=read(path.join(app,'public/data/npcs',alias+'.json')).npc;assert.deepEqual(payload.sells,row.sells);}
  }
  assert.equal(shops,5);assert.deepEqual(ricarten.filter(row=>row.services.includes('warehouse')).map(row=>row.publicId),[21007,21159]);
  const skadi=read(path.join(app,'public/data/npcs/pweb-21022.json')).npc;
  assert.equal(skadi.pweb.dialogueSource,'PWEB_UI_OBSERVATION');assert.equal(skadi.dialogue.length,1);
});
