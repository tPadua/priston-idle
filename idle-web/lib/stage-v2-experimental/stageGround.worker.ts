import {buildGroundGrid,type GroundInput} from './preprocess';

(self as any).onmessage=(event:MessageEvent<GroundInput>)=>{
  try{const result=buildGroundGrid(event.data),transfer:Transferable[]=[result.floor.cells.buffer,result.floor.items.buffer,result.walls.cells.buffer,result.walls.items.buffer,result.allFaces.cells.buffer,result.allFaces.items.buffer];(self as any).postMessage(result,transfer)}catch(error){(self as any).postMessage({error:error instanceof Error?error.message:String(error)})}
};
