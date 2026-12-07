import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const pweb=path.resolve(root,'../PWEB_MAP19');
const out=path.join(root,'tools/asset-research/output/runtime-v2-stage/map19');
const source=fs.readFileSync(path.join(pweb,'groundGrid.worker.js'),'utf8');
const collision=fs.readFileSync(path.join(pweb,'forever-fall-02.collide.bin'));
const pos=new Float32Array(collision.length/4);
for(let i=0;i<pos.length;i++)pos[i]=collision.readFloatLE(i*4);
let result;
const self={postMessage(message){result=message}};
vm.runInNewContext(source,{self,Int32Array,Uint8Array,Float32Array,Math,Number,String});
self.onmessage({data:{id:19,pos,cell:32}});
if(!result?.grid)throw new Error(result?.error||'PWeb ground worker returned no grid');
const pwebGrid=result.grid;
function category(floor){const cells=new Map();const a=floor? pwebGrid.floors:pwebGrid.walls;for(let x=0;x<a.nx;x++)for(let z=0;z<a.nz;z++){const index=x*a.nz+z,begin=a.offsets[index],end=a.offsets[index+1];if(begin===end)continue;const ids=Array.from(a.items.subarray(begin,end));cells.set(`${a.x0+x},${a.z0+z}`,ids)}return cells}
function classify(pos){const floors=new Map(),walls=new Map();for(let f=0;f<pos.length/9;f++){const o=f*9,y=pos[o],v=pos[o+1],z=pos[o+2],e=pos[o+3],d=pos[o+4],c=pos[o+5],L=pos[o+6],D=pos[o+7],R=pos[o+8],F=e-y,B=d-v,G=c-z,S=L-y,U=D-v,W=R-z,E=B*W-G*U,J=G*S-F*W,H=F*U-B*S,q=Math.abs(J)/(Math.hypot(E,J,H)||1)<.35,x=Math.floor(Math.min(y,e,L)/32),xb=Math.floor(Math.max(y,e,L)/32),z0=Math.floor(Math.min(z,c,R)/32),zb=Math.floor(Math.max(z,c,R)/32),map=q?walls:floors;for(let cx=x;cx<=xb;cx++)for(let cz=z0;cz<=zb;cz++){const key=`${cx},${cz}`,list=map.get(key)||[];list.push(f);map.set(key,list)}}return {floors,walls}}
const sparse=classify(pos);
function compare(a,b){let missing=0,extra=0,orderMismatch=0,shared=0;const keys=new Set([...a.keys(),...b.keys()]);for(const key of keys){const aa=a.get(key)||[],bb=b.get(key)||[],as=new Set(aa),bs=new Set(bb);for(const x of as)if(!bs.has(x))missing++;for(const x of bs)if(!as.has(x))extra++;if(aa.length===bb.length&&aa.some((x,i)=>x!==bb[i]))orderMismatch++;else if(aa.length===bb.length)shared++}return {cellsA:a.size,cellsB:b.size,missingCandidates:missing,extraCandidates:extra,orderMismatchedCells:orderMismatch,identicalOrderedCells:shared}}
const denseBytes=a=>a.offsets.byteLength+a.items.byteLength;
const sparseBytes=m=>m.size*12+[...m.values()].reduce((n,x)=>n+x.length*4,0);
const candidateListComparison={floor:compare(category(true),sparse.floors),walls:compare(category(false),sparse.walls)};
const exact=['floor','walls'].every(k=>candidateListComparison[k].missingCandidates===0&&candidateListComparison[k].extraCandidates===0&&candidateListComparison[k].orderMismatchedCells===0);
const report={schemaVersion:1,input:'PWEB_MAP19/forever-fall-02.collide.bin (52,259 XYZ triangles); cell size 32 world units',worker:'PWEB_MAP19/groundGrid.worker.js executed locally in a VM with an isolated self.postMessage harness; no app/runtime code changed',classification:'PWeb worker contract verified directly; independent sparse CSR reconstruction uses the same mathematical rule and triangle insertion order',pweb:{floor:{cells:{x0:pwebGrid.floors.x0,z0:pwebGrid.floors.z0,nx:pwebGrid.floors.nx,nz:pwebGrid.floors.nz},items:pwebGrid.floors.items.length,bytes:denseBytes(pwebGrid.floors)},walls:{cells:{x0:pwebGrid.walls.x0,z0:pwebGrid.walls.z0,nx:pwebGrid.walls.nx,nz:pwebGrid.walls.nz},items:pwebGrid.walls.items.length,bytes:denseBytes(pwebGrid.walls)}},sparseEquivalent:{floor:{cells:sparse.floors.size,items:[...sparse.floors.values()].reduce((n,x)=>n+x.length,0),bytes:sparseBytes(sparse.floors)},walls:{cells:sparse.walls.size,items:[...sparse.walls.values()].reduce((n,x)=>n+x.length,0),bytes:sparseBytes(sparse.walls)}},candidateListComparison,meaning:'The dense CSR arrays and the sparse cell map encode candidate membership/order equivalently for the same PWeb collide.bin input. This does not establish equivalence to the source-SMD GRV2 grid or PWeb height/collision query behavior.',parity:exact?'PWEB_EQUIVALENT candidate membership and exact ordering for the same input':'DIVERGENT candidate lists'};
fs.writeFileSync(path.join(out,'MAP19_PWEB_GROUND_GRID_PARITY.json'),JSON.stringify(report,null,2));
console.log(JSON.stringify(report,null,2));
