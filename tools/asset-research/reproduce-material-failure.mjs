import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseSmdV062 } from './smd-v062.mjs';

const scriptDir=path.dirname(fileURLToPath(import.meta.url));
const root=path.resolve(scriptDir,'../..');
const inventory=JSON.parse(fs.readFileSync(path.join(scriptDir,'output','monster-inventory.json'),'utf8'));
const candidate=inventory.candidates.find(item=>item.failureCode==='IMPLAUSIBLE_TEXTURE_COUNT');
if(!candidate)throw Error('no IMPLAUSIBLE_TEXTURE_COUNT candidate in inventory');

const parserCalls=[];
const originalReadInt32LE=Buffer.prototype.readInt32LE;
Buffer.prototype.readInt32LE=function instrumentedReadInt32LE(offset,...rest){
 const value=originalReadInt32LE.call(this,offset,...rest);
 parserCalls.push({offset,value});
 return value;
};

let parserError;
try{
 parseSmdV062(path.join(root,candidate.smd[0]));
}catch(error){
 parserError=error;
}finally{
 Buffer.prototype.readInt32LE=originalReadInt32LE;
}
if(!parserError)throw Error('production parser did not reproduce a failure');

const messageMatch=/material (\d+) texture count: implausible count (-?\d+)/.exec(parserError.message);
if(!messageMatch)throw parserError;
const materialIndex=Number(messageMatch[1]);
const textureCounter=Number(messageMatch[2]);
const textureCounterCall=[...parserCalls].reverse().find(call=>call.value===textureCounter);
if(!textureCounterCall)throw Error('instrumentation did not observe the parser texture counter read');

const bytes=fs.readFileSync(path.join(root,candidate.smd[0]));
const materialOffsetCall=parserCalls.find(call=>call.offset===32);
const materialCountCall=parserCalls.find(call=>call.offset===28);
if(!materialOffsetCall||!materialCountCall)throw Error('instrumentation did not observe parser header reads');
const textureCounterOffset=textureCounterCall.offset;
const firstMaterialStart=textureCounterOffset-4-materialIndex*320;
const materialGroupStart=materialOffsetCall.value;
const asciiRuns=(start,length)=>{
 const strings=[];
 const end=Math.min(bytes.length,start+length);
 let runStart=null;
 for(let offset=Math.max(0,start);offset<=end;offset++){
  const printable=offset<end&&bytes[offset]>=0x20&&bytes[offset]<=0x7e;
  if(printable&&runStart===null)runStart=offset;
  if(!printable&&runStart!==null){
   if(offset-runStart>=4)strings.push({offset:runStart,value:bytes.subarray(runStart,Math.min(offset,runStart+128)).toString('ascii')});
   runStart=null;
  }
 }
 return strings;
};
const previousAnalysis=JSON.parse(fs.readFileSync(path.join(scriptDir,'output','material-offset-analysis.json'),'utf8'));
const oldSample=previousAnalysis.samples.find(sample=>sample.candidateId===candidate.candidateId);
if(!oldSample)throw Error('old analyzer did not include the reproduced candidate');
const realParser={
 parserFunctionName:'parseSmdV062',
 filePath:candidate.smd[0],
 materialOffset:materialOffsetCall.value,
 materialGroupStart,
 firstMaterialStart,
 materialIndex,
 textureCounterOffset,
 textureCounterBytes:bytes.subarray(textureCounterOffset,textureCounterOffset+4).toString('hex'),
 textureCounter,
 textureCounterHex:`0x${bytes.readUInt32LE(textureCounterOffset).toString(16)}`,
 materialCount:materialCountCall.value,
 failureMessage:parserError.message
};
const firstDifference=realParser.materialOffset!==oldSample.materialOffset?'materialOffset':realParser.firstMaterialStart!==oldSample.expectedMaterialStart?'firstMaterialStart':realParser.textureCounter!==oldSample.textureCounter?'textureCounter (the old analyzer sampled the first material; the production parser failed at material index 1)':null;
const output={
 candidate:{candidateId:candidate.candidateId,sourceDir:candidate.sourceDir,smdPath:candidate.smd[0],failureMessage:candidate.failureMessage},
 realParser,
 oldAnalyzer:{materialOffset:oldSample.materialOffset,expectedMaterialStart:oldSample.expectedMaterialStart,textureCounterOffset:oldSample.textureCounterOffset,textureCounter:oldSample.textureCounter},
 firstDifference,
 inventoryStale:candidate.failureMessage!==parserError.message,
 rawBytes:{before:bytes.subarray(Math.max(0,textureCounterOffset-64),textureCounterOffset).toString('hex'),after:bytes.subarray(textureCounterOffset,Math.min(bytes.length,textureCounterOffset+64)).toString('hex'),asciiStrings:asciiRuns(textureCounterOffset-64,128)}
};
const outputPath=path.join(scriptDir,'output','material-failure-reproduction.json');
fs.writeFileSync(outputPath,`${JSON.stringify(output,null,2)}\n`);
console.log(JSON.stringify({candidateId:candidate.candidateId,textureCounter,textureCounterOffset,inventoryStale:output.inventoryStale,outputPath:path.relative(root,outputPath)},null,2));
