import test from 'node:test';
import assert from 'node:assert/strict';
import {register} from 'node:module';
register(new URL('./pweb-typescript-extension-loader.mjs',import.meta.url),import.meta.url);

const {createPWebBossTimeSpawns}=await import('../lib/playable-v01/field-spawns.ts');
const {GET}=await import('../app/api/pweb-boss-time/route.ts');
const {findGroundNear}=await import('../lib/playable-v01/playable-test-spawns.ts');
const {createPWebGroundHeightQuery}=await import('../lib/playable-v01/stage-adapter.ts');
import fs from 'node:fs';

const cases=[
  ['fore-1','Zzangpi','dn-monster-197',4858,10948],
  ['fore-2','Eed','dn-monster-198',-4355,10729],
  ['ruin-4','Mekhist','메키스트',680,3172],
  ['ruin-3','Ciclone','dn-monster-202',804,-10014],
  ['fore-3','Platin Mav','dn-monster-199',-12943,8540],
  ['ruin-2','Bauton','dn-monster-201',6485,-22409],
  ['ruin-1','Duende das Trevas','dn-monster-203',11766,-14179],
  ['de-1','Apostasy','dn-monster-204',16696,2164],
  ['de-2','Vega Demir','dn-monster-205',13644,10785],
  ['dun-2','Cavaleiro Profano','dn-monster-206',-4909,24673],
  ['dun-3','Bloody Rose','dn-monster-207',1477,23466],
  ['dun-4','Arqueiro STYX','dn-monster-211',-11928,42697],
  ['dun-5','Rasha','dn-monster-212',-5710,40717],
];

test('Boss Time instancia apenas variantes verificadas quando o PWeb marca o boss vivo',()=>{
  for(const [stage,name,pwebMonsterId,x,z] of cases){
    const [boss]=createPWebBossTimeSpawns(stage,[{name,stage,state:'alive'}]);
    assert.ok(boss,`${name} deveria ser materializado`);
    assert.equal(boss.pwebMonsterId,pwebMonsterId);
    assert.equal(boss.name,name);
    assert.equal(boss.bossTime,true);
    assert.equal(boss.x,x);
    assert.equal(boss.z,z);
    assert.ok(boss.combat.life>0);
  }
});

test('os pontos Boss Time publicados caem no chão dos mapas Original com ajuste máximo de 16 unidades',()=>{
  const mapFiles={
    'fore-1':'02-fore-1/fore-1.collide.bin',
    'fore-2':'01-fore-2/fore-2.collide.bin',
    'fore-3':'00-fore-3/fore-3.collide.bin',
    'ruin-2':'06-ruin-2/ruin-2.collide.bin',
    'ruin-1':'07-ruin-1/ruin-1.collide.bin',
    'ruin-4':'04-ruin-4/ruin-4.collide.bin',
    'ruin-3':'05-ruin-3/ruin-3.collide.bin',
    'de-1':'08-de-1/de-1.collide.bin',
    'de-2':'10-de-2/de-2.collide.bin',
    'dun-2':'14-dun-2/dun-2.collide.bin',
    'dun-3':'15-dun-3/dun-3.collide.bin',
    'dun-4':'22-dun-4/dun-4.collide.bin',
    'dun-5':'23-dun-5/dun-5.collide.bin',
  };
  for(const [stage,collisionFile] of Object.entries(mapFiles)){
    const bytes=fs.readFileSync(new URL(`../../MAPS/RAW/PWEB_STAGE_CORPUS_V1/stages/${collisionFile}`,import.meta.url));
    const values=new Float32Array(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength));
    const ground=createPWebGroundHeightQuery(values);
    const [boss]=createPWebBossTimeSpawns(stage,[{name:cases.find(row=>row[0]===stage)[1],stage,state:'alive'}]);
    const placed=boss&&findGroundNear({getGroundHeight:ground.getGroundHeight},{x:boss.x,z:boss.z},16,16);
    assert.ok(placed,`${stage} deveria ter chão no ponto do boss`);
    assert.ok(Math.hypot(placed.x-boss.x,placed.z-boss.z)<=16,`${stage} ajustou mais de 16u`);
  }
});

test('Boss Time usa posição viva publicada e não instancia estado waiting/dead ou mapa errado',()=>{
  const rows=[
    {name:'Cavaleiro Profano',stage:'dun-2',state:'alive',at:{x:20,z:-30}},
    {name:'Bloody Rose',stage:'dun-3',state:'waiting'},
    {name:'Arqueiro STYX',stage:'dun-4',state:'dead'},
    {name:'Rasha',stage:'dun-2',state:'alive'},
  ];
  const boss=createPWebBossTimeSpawns('dun-2',rows);
  assert.equal(boss.length,1);
  assert.deepEqual({x:boss[0].x,z:boss[0].z},{x:20,z:30});
  assert.deepEqual(createPWebBossTimeSpawns('dun-3',rows),[]);
  assert.deepEqual(createPWebBossTimeSpawns('dun-4',rows),[]);
  assert.deepEqual(createPWebBossTimeSpawns('tcave',rows),[]);
});

test('proxy Boss Time valida e reduz a resposta pública antes de entregá-la ao jogo',async()=>{
  const originalFetch=globalThis.fetch;
  let requestedUrl='';
  globalThis.fetch=async(url,options)=>{
    requestedUrl=String(url);
    assert.equal(options.cache,'no-store');
    return Response.json({now:1794475047027,bosses:[
      {name:'Zzangpi',stage:'fore-1',state:'alive',at:{x:40,z:-50},secret:'discard'},
      {name:'Eed',stage:'fore-2',state:'alive'},
      {name:'Mekhist',stage:'ruin-4',state:'alive'},
      {name:'Ciclone',stage:'ruin-3',state:'alive'},
      {name:'Platin Mav',stage:'fore-3',state:'alive'},
      {name:'Bauton',stage:'ruin-2',state:'alive'},
      {name:'Duende das Trevas',stage:'ruin-1',state:'alive'},
      {name:'Apostasy',stage:'de-1',state:'alive'},
      {name:'Vega Demir',stage:'de-2',state:'alive'},
      {name:'Cavaleiro Profano',stage:'dun-2',state:'alive',at:{x:1,z:-2},spawnIn:0,secret:'discard'},
      {name:'Boss inventado',stage:'dun-2',state:'alive'},
      {name:'Rasha',stage:'dun-5',state:'unknown'},
    ]});
  };
  try{
    const response=await GET();
    const result=await response.json();
    assert.equal(requestedUrl,'https://pweb.world/api/map-spawns');
    assert.equal(response.status,200);
    assert.deepEqual(result,{now:1794475047027,bosses:[{name:'Zzangpi',stage:'fore-1',state:'alive',at:{x:40,z:-50}},{name:'Eed',stage:'fore-2',state:'alive',at:null},{name:'Mekhist',stage:'ruin-4',state:'alive',at:null},{name:'Ciclone',stage:'ruin-3',state:'alive',at:null},{name:'Platin Mav',stage:'fore-3',state:'alive',at:null},{name:'Bauton',stage:'ruin-2',state:'alive',at:null},{name:'Duende das Trevas',stage:'ruin-1',state:'alive',at:null},{name:'Apostasy',stage:'de-1',state:'alive',at:null},{name:'Vega Demir',stage:'de-2',state:'alive',at:null},{name:'Cavaleiro Profano',stage:'dun-2',state:'alive',at:{x:1,z:-2}}]});
  }finally{globalThis.fetch=originalFetch;}
});
