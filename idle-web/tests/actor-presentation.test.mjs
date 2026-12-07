import test from 'node:test';import assert from 'node:assert/strict';import {register} from 'node:module';import * as THREE from 'three';import fs from 'node:fs';
register(new URL('./pweb-typescript-extension-loader.mjs',import.meta.url),import.meta.url);
const {ActorPortraitRenderer,actorIdleHeight}=await import('../lib/playable-v01/actor-presentation.ts');
const {monsterNameFromId,monsterNameFromPackage,monsterNameFromSpawn}=await import('../lib/ui/monster-name.ts');
const {createPWebGroundHeightQuery}=await import('../lib/playable-v01/stage-adapter.ts');
test('Jardim names come from literal public model identities, not Korean source labels or filename guesses',()=>{
  assert.equal(monsterNameFromId('bin/Server/GameServer/Monster/4_Hopy.inf'),'Hopi');
  assert.equal(monsterNameFromId('bin/Server/GameServer/Monster/5_MushroomGhost.inf'),'Cogumelo Fantasma');
  assert.equal(monsterNameFromPackage('monmushroom','monmushroom'),'Cogumelo Fantasma');
  assert.equal(monsterNameFromPackage('mouse','mouse'),'Tatu');
  assert.equal(monsterNameFromSpawn({monsterId:'dn-monster-181',pwebMonsterId:'dn-monster-181',name:'Morcego da Mina'}),'Morcego da Mina');
  assert.equal(monsterNameFromId(undefined),null);
});
test('portrait renders the same world object and restores every renderer view setting even on failure',()=>{
  const view=new THREE.Vector4(1,2,1200,800),scissor=new THREE.Vector4(3,4,900,700),color=new THREE.Color(0x123456),object=new THREE.Group();
  let draws=0,fail=false;const renderer={autoClear:true,alpha:1,test:false,domElement:{getBoundingClientRect:()=>({left:0,top:0,width:1200,height:800})},
    getViewport:v=>v.copy(view),getScissor:v=>v.copy(scissor),getClearColor:c=>c.copy(color),getClearAlpha(){return this.alpha;},getScissorTest(){return this.test;},
    setViewport:(...v)=>{view.copy(v[0]?.isVector4?v[0]:new THREE.Vector4(...v));},setScissor:(...v)=>{scissor.copy(v[0]?.isVector4?v[0]:new THREE.Vector4(...v));},
    setClearColor(c,a){color.set(c);this.alpha=a;},setScissorTest(v){this.test=v;},clear(){},render(selected,camera){draws++;assert.equal(selected,object);assert.equal(camera.fov,28);const look=new THREE.Vector3(0,22,0),visibleHeight=2*camera.position.distanceTo(look)*Math.tan(THREE.MathUtils.degToRad(camera.fov)/2);assert.ok(visibleHeight>=44*1.17,'portrait camera must fit the full actor height with margin');if(fail)throw new Error('GPU error');}};
  const portrait=new ActorPortraitRenderer(),actor={id:'npc',kind:'npc',name:'Skadi',object,position:{x:0,y:0,z:0},height:44},frame={getBoundingClientRect:()=>({left:900,top:10,bottom:170,width:160,height:160})};
  portrait.render(renderer,actor,frame);assert.equal(draws,1);assert.equal(renderer.autoClear,true);assert.equal(renderer.test,false);assert.deepEqual(view.toArray(),[1,2,1200,800]);assert.deepEqual(scissor.toArray(),[3,4,900,700]);assert.equal(color.getHex(),0x123456);assert.equal(renderer.alpha,1);
  fail=true;assert.throws(()=>portrait.render(renderer,actor,frame),/GPU error/);assert.equal(renderer.autoClear,true);assert.equal(renderer.test,false);assert.deepEqual(view.toArray(),[1,2,1200,800]);
});
test('camera ground ceiling ignores a high roof without changing normal walking floor queries',()=>{
  const triangle=(y)=>[-100,y,-100,100,y,-100,0,y,100];const ground=createPWebGroundHeightQuery(new Float32Array([...triangle(0),...triangle(500)]));
  assert.equal(ground.getGroundHeight(0,0),500);assert.equal(ground.getGroundHeight(0,0,150),0);assert.equal(ground.getGroundHeight(0,0,-1),null);
});
