import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {writeStaticGlb, validateGlb} from '../../tools/asset-research/gltf-writer.mjs';

const identity = [1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1];
const parsedItem = {
  materials: [{index:0}],
  textures: [],
  objects: [{index:0,name:'item',vertexCount:3,faceCount:1,vertices:[
    {x:256,y:512,z:768,nx:0,ny:0,nz:1},
    {x:512,y:1024,z:1536,nx:0,ny:0,nz:1},
    {x:768,y:1536,z:2048,nx:0,ny:0,nz:1}
  ],faces:[{materialIndex:0,words:[0,1,2,0],uv:[[0,0],[1,0],[0,1]]}],localMatrix:{values:identity}}]
};

function readPositionAccessor(file) {
  const bytes = fs.readFileSync(file), jsonLength = bytes.readUInt32LE(12);
  const json = JSON.parse(bytes.subarray(20,20+jsonLength).toString('utf8').trim());
  const binaryHeader = 20 + jsonLength, binaryLength = bytes.readUInt32LE(binaryHeader), jsonAccessor = json.meshes[0].primitives[0].attributes.POSITION;
  const accessor = json.accessors[jsonAccessor], view = json.bufferViews[accessor.bufferView];
  const binStart = binaryHeader + 8, values = new Float32Array(bytes.buffer, bytes.byteOffset + binStart + view.byteOffset, accessor.count * 3);
  return {min:accessor.min,max:accessor.max,first:Array.from(values.slice(0,3)),valid:validateGlb(file).valid,binaryLength};
}

function readPrimitivePositionBounds(file) {
  const bytes = fs.readFileSync(file), jsonLength = bytes.readUInt32LE(12);
  const json = JSON.parse(bytes.subarray(20,20+jsonLength).toString('utf8').trim());
  return json.meshes[0].primitives.map(primitive => { const accessor=json.accessors[primitive.attributes.POSITION]; return {min:accessor.min,max:accessor.max}; });
}

test('item model-local export scales WorldForm fixed positions and POSITION bounds by fONE', () => {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(),'item-local-unit-export-'));
  try {
    const png = path.join(temp,'one-pixel.png');
    fs.writeFileSync(png,Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+j9Z8AAAAASUVORK5CYII=','base64'));
    const scaledPath = path.join(temp,'scaled.glb');
    const scaled = writeStaticGlb(parsedItem,png,scaledPath,{positionScale:1/256});
    const actual = readPositionAccessor(scaledPath);
    assert.deepEqual(actual.min,[1,3,2]);
    assert.deepEqual(actual.max,[3,8,6]);
    assert.deepEqual(actual.first,[1,3,2]);
    assert.equal(actual.valid,true);
    assert.equal(scaled.positionScale,1/256);
    assert.deepEqual(scaled.worldObjectBounds[0].min,[1,3,2]);
  } finally {
    fs.rmSync(temp,{recursive:true,force:true});
  }
});

test('GLB writer retains its prior scale by default for non-item callers', () => {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(),'item-local-default-scale-'));
  try {
    const png = path.join(temp,'one-pixel.png');
    fs.writeFileSync(png,Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+j9Z8AAAAASUVORK5CYII=','base64'));
    const file = path.join(temp,'default.glb');
    const result = writeStaticGlb(parsedItem,png,file);
    const actual = readPositionAccessor(file);
    assert.equal(result.positionScale,1);
    assert.deepEqual(actual.min,[256,768,512]);
    assert.deepEqual(actual.max,[768,2048,1536]);
  } finally {
    fs.rmSync(temp,{recursive:true,force:true});
  }
});

test('each material-split POSITION accessor receives bounds for its own vertices', () => {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(),'item-local-accessor-bounds-'));
  try {
    const png = path.join(temp,'one-pixel.png');
    fs.writeFileSync(png,Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+j9Z8AAAAASUVORK5CYII=','base64'));
    const parsed={materials:[{index:0},{index:1}],textures:[],objects:[{index:0,name:'split',vertexCount:6,faceCount:2,vertices:[
      {x:256,y:512,z:768,nx:0,ny:0,nz:1},{x:512,y:1024,z:1536,nx:0,ny:0,nz:1},{x:768,y:1536,z:2048,nx:0,ny:0,nz:1},
      {x:12800,y:25600,z:38400,nx:0,ny:0,nz:1},{x:13312,y:26112,z:38912,nx:0,ny:0,nz:1},{x:13824,y:26624,z:39424,nx:0,ny:0,nz:1}
    ],faces:[{materialIndex:0,words:[0,1,2,0],uv:[[0,0],[1,0],[0,1]]},{materialIndex:1,words:[3,4,5,1],uv:[[0,0],[1,0],[0,1]]}],localMatrix:{values:identity}}]};
    const file=path.join(temp,'split.glb');
    writeStaticGlb(parsed,png,file,{texturePaths:[png,png],materialTextureIndices:{0:0,1:1},positionScale:1/256});
    assert.deepEqual(readPrimitivePositionBounds(file),[
      {min:[1,3,2],max:[3,8,6]},
      {min:[50,150,100],max:[54,154,104]}
    ]);
  } finally {
    fs.rmSync(temp,{recursive:true,force:true});
  }
});
