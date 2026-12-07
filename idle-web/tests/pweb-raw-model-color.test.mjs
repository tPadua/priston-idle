import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createRequire} from 'node:module';
import ts from 'typescript';
import * as THREE from 'three';

const require=createRequire(import.meta.url);
const source=fs.readFileSync(new URL('../lib/runtime-v2/pweb-material.ts',import.meta.url),'utf8');
const exports={};
new Function('exports','require',ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText)(exports,require);

test('player, armor and rigid-item texture loader preserves encoded RGB like stage and NPC textures',async()=>{
  const previousFetch=globalThis.fetch,previousBitmap=globalThis.createImageBitmap;
  const calls=[];
  try{
    globalThis.fetch=async(url,options)=>{calls.push({url,options});return new Response(new Uint8Array([1,2,3]),{headers:{'content-type':'image/png'}});};
    globalThis.createImageBitmap=async(blob,options)=>{calls.push({blob,decode:options});return {width:4,height:4,close(){}};};
    const controller=new AbortController();
    const {texture,transferBytes}=await exports.loadPWebTexture('/data/body.png',controller.signal);
    assert.equal(transferBytes,3);assert.equal(calls[0].options.signal,controller.signal);
    assert.deepEqual(calls[1].decode,{imageOrientation:'none',premultiplyAlpha:'none',colorSpaceConversion:'none'});
    assert.equal(texture.colorSpace,THREE.NoColorSpace,'must not perform an unmatched sRGB-to-linear upload');
    assert.equal(texture.flipY,false);assert.equal(texture.minFilter,THREE.LinearMipmapLinearFilter);
    assert.equal(texture.magFilter,THREE.LinearFilter);assert.equal(texture.generateMipmaps,true);
    texture.dispose();
  }finally{globalThis.fetch=previousFetch;globalThis.createImageBitmap=previousBitmap;}
});

test('failed player texture request stays an explicit error without returning a substitute texture',async()=>{
  const previousFetch=globalThis.fetch,previousBitmap=globalThis.createImageBitmap;
  let decodes=0;
  try{
    globalThis.fetch=async()=>new Response(null,{status:404});
    globalThis.createImageBitmap=async()=>{decodes++;return {};};
    await assert.rejects(exports.loadPWebTexture('/data/missing.png'),/404/);
    assert.equal(decodes,0);
  }finally{globalThis.fetch=previousFetch;globalThis.createImageBitmap=previousBitmap;}
});
