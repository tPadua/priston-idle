import {buildChunks} from './preprocess';

self.onmessage=(event:MessageEvent<{positions:Float32Array;materialIds:Uint16Array;sizes:number[]}>)=>{
  try{const rows=event.data.sizes.map(size=>buildChunks(event.data.positions,event.data.materialIds,size));self.postMessage(rows)}catch(error){self.postMessage({error:error instanceof Error?error.message:String(error)})}
};
