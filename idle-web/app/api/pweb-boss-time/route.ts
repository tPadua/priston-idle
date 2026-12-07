const TRACKED_BOSSES=new Set(['Zzangpi','Eed','Mekhist','Ciclone','Platin Mav','Bauton','Duende das Trevas','Apostasy','Vega Demir','Cavaleiro Profano','Bloody Rose','Arqueiro STYX','Rasha']);
const TRACKED_STAGES=new Set(['fore-1','fore-2','fore-3','ruin-2','ruin-1','ruin-4','ruin-3','de-1','de-2','dun-2','dun-3','dun-4','dun-5']);

export const dynamic='force-dynamic';

export async function GET(){
  try {
    const response=await fetch('https://pweb.world/api/map-spawns',{cache:'no-store',redirect:'error',signal:AbortSignal.timeout(5000)});
    if(!response.ok)return Response.json({error:'PWeb Boss Time indisponível.'},{status:502,headers:{'cache-control':'no-store'}});
    const payload=await response.json() as {now?:unknown;bosses?:unknown};
    const validNow=(typeof payload.now==='string'&&payload.now.length>0)||(typeof payload.now==='number'&&Number.isFinite(payload.now));
    if(!validNow||!Array.isArray(payload.bosses))return Response.json({error:'Resposta Boss Time inválida.'},{status:502,headers:{'cache-control':'no-store'}});
    const bosses=payload.bosses.flatMap((value:unknown)=>{
      if(!value||typeof value!=='object')return [];
      const row=value as Record<string,unknown>;
      if(typeof row.name!=='string'||!TRACKED_BOSSES.has(row.name)||typeof row.stage!=='string'||!TRACKED_STAGES.has(row.stage))return [];
      if(row.state!=='alive'&&row.state!=='waiting'&&row.state!=='dead')return [];
      let at:{x:number;z:number}|null=null;
      if(row.at&&typeof row.at==='object'){
        const point=row.at as Record<string,unknown>;
        if(typeof point.x==='number'&&Number.isFinite(point.x)&&typeof point.z==='number'&&Number.isFinite(point.z))at={x:point.x,z:point.z};
      }
      return [{name:row.name,stage:row.stage,state:row.state,at}];
    });
    return Response.json({now:payload.now,bosses},{headers:{'cache-control':'no-store'}});
  }catch{return Response.json({error:'Falha ao consultar Boss Time do PWeb.'},{status:502,headers:{'cache-control':'no-store'}});}
}
