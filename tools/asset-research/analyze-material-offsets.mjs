import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const scriptDir=path.dirname(fileURLToPath(import.meta.url));
const projectRoot=path.resolve(scriptDir,'../..');
const inventoryPath=path.join(scriptDir,'output','monster-inventory.json');
const outputPath=path.join(scriptDir,'output','material-offset-analysis.json');
const inventory=JSON.parse(fs.readFileSync(inventoryPath,'utf8'));

const failures=inventory.candidates
 .filter(candidate=>candidate.failureCode==='IMPLAUSIBLE_TEXTURE_COUNT')
 .sort((a,b)=>a.candidateId.localeCompare(b.candidateId));

const selected=[];
const selectedIds=new Set();
const selectedDirs=new Set();
for(const candidate of failures){
 if(selected.length===30)break;
 if(selectedDirs.has(candidate.sourceDir))continue;
 selected.push(candidate);
 selectedIds.add(candidate.candidateId);
 selectedDirs.add(candidate.sourceDir);
}
for(const candidate of failures){
 if(selected.length===30)break;
 if(selectedIds.has(candidate.candidateId))continue;
 selected.push(candidate);
 selectedIds.add(candidate.candidateId);
}

const inBounds=(buffer,offset,length=1)=>Number.isInteger(offset)&&offset>=0&&offset+length<=buffer.length;
const int32=(buffer,offset)=>inBounds(buffer,offset,4)?buffer.readInt32LE(offset):null;
const uint32=(buffer,offset)=>inBounds(buffer,offset,4)?buffer.readUInt32LE(offset):null;
const float32=(buffer,offset)=>inBounds(buffer,offset,4)?buffer.readFloatLE(offset):null;
const hex=(buffer,start,length)=>buffer.subarray(Math.max(0,start),Math.min(buffer.length,start+length)).toString('hex');
const asciiRuns=(buffer,start,length)=>{
 const end=Math.min(buffer.length,Math.max(0,start)+length);
 const strings=[];
 let runStart=null;
 for(let offset=Math.max(0,start);offset<=end;offset++){
  const printable=offset<end&&buffer[offset]>=0x20&&buffer[offset]<=0x7e;
  if(printable&&runStart===null)runStart=offset;
  if(!printable&&runStart!==null){
   const runLength=offset-runStart;
   if(runLength>=4)strings.push({offset:runStart,value:buffer.subarray(runStart,Math.min(offset,runStart+128)).toString('ascii')});
   runStart=null;
  }
 }
 return strings;
};
const hasPlausibleAscii=(buffer,start)=>asciiRuns(buffer,start+320,512).length>0;
const scoreCandidate=(buffer,start,textureCounter)=>{
 let score=0;
 if(textureCounter>=0&&textureCounter<=8)score++;
 if(inBounds(buffer,start,320))score++;
 const floats=[0,4,8,12].map(relative=>float32(buffer,start+relative));
 if(floats.every(Number.isFinite))score++;
 const pointers=[uint32(buffer,start+8),uint32(buffer,start+12)];
 if(pointers.every(value=>Number.isInteger(value)&&value>=0&&value<=0xffffffff))score++;
 if(hasPlausibleAscii(buffer,start))score++;
 return score;
};

const deltaHistogram={};
const samples=selected.map(candidate=>{
 const smdPath=candidate.smd[0];
 const buffer=fs.readFileSync(path.join(projectRoot,smdPath));
 const materialOffset=int32(buffer,32);
 const materialCount=int32(buffer,28);
 const expectedMaterialStart=materialOffset===null?null:materialOffset+88;
 const textureCounterOffset=expectedMaterialStart===null?null:expectedMaterialStart+4;
 const textureCounter=int32(buffer,textureCounterOffset);
 const candidates=[];
 for(let delta=-128;delta<=128;delta+=4){
  const offset=expectedMaterialStart+delta;
  const candidateTextureCounter=int32(buffer,offset+4);
  if(candidateTextureCounter===null||candidateTextureCounter<0||candidateTextureCounter>16)continue;
  candidates.push({delta,offset,textureCounter:candidateTextureCounter,score:scoreCandidate(buffer,offset,candidateTextureCounter)});
 }
 const highestScore=candidates.length?Math.max(...candidates.map(entry=>entry.score)):null;
 const dominant=candidates.filter(entry=>entry.score===highestScore);
 for(const entry of dominant)deltaHistogram[entry.delta]=(deltaHistogram[entry.delta]??0)+1;
 const surroundingStrings=asciiRuns(buffer,expectedMaterialStart-256,512);
 const zero41Offsets=[];
 for(let offset=Math.max(0,expectedMaterialStart-256);offset<Math.min(buffer.length,expectedMaterialStart+256);offset++)if(buffer[offset]===0x41)zero41Offsets.push(offset);
 const zero41InsideAscii=zero41Offsets.some(offset=>surroundingStrings.some(string=>offset>=string.offset&&offset<string.offset+Buffer.byteLength(string.value)));
 return {
  candidateId:candidate.candidateId,
  sourceDir:candidate.sourceDir,
  smdPath,
  fileSize:buffer.length,
  materialOffset,
  expectedMaterialStart,
  textureCounterOffset,
  textureCounterBytes:hex(buffer,textureCounterOffset,4),
  textureCounter,
  dumpBeforeExpectedMaterialStart:hex(buffer,expectedMaterialStart-64,64),
  dumpAfterExpectedMaterialStart:hex(buffer,expectedMaterialStart,128),
  materialCount,
  asciiStrings:surroundingStrings,
  zero41Offsets,
  zero41InsideAscii,
  candidates
 };
});

const analysis={
 sampleCount:samples.length,
 inventoryFailureCount:failures.length,
 samples,
 deltaHistogram
};
fs.mkdirSync(path.dirname(outputPath),{recursive:true});
fs.writeFileSync(outputPath,`${JSON.stringify(analysis,null,2)}\n`);
console.log(JSON.stringify({sampleCount:analysis.sampleCount,outputPath:path.relative(projectRoot,outputPath),deltaHistogram},null,2));
