'use client';

import {useEffect, useState} from 'react';
import ModelViewer from './ModelViewer';

type RosterEntry = {pwebId:string;name:string;level:number;weightPercent:number;assetModel:string;runtimeData:string;vertices:number;triangles:number;animations:Array<{name:string;startFrame:number;endFrame:number;eventFrames:number[]}>};
type Roster = {map:{slug:string;name:string};monsters:RosterEntry[]};

export default function SlabOriginalMonsterLab({roster}:{roster:Roster}) {
  const [selectedId,setSelectedId]=useState(roster.monsters[0]?.pwebId??'');
  const [asset,setAsset]=useState<any>(null);
  const [error,setError]=useState('');
  const selected=roster.monsters.find(entry=>entry.pwebId===selectedId)??roster.monsters[0];

  useEffect(()=>{
    if(!selected)return;
    const controller=new AbortController();
    setAsset(null);setError('');
    fetch(`/api/generated-monsters/${selected.pwebId}/asset.json`,{signal:controller.signal})
      .then(response=>{if(!response.ok)throw new Error(`HTTP ${response.status}`);return response.json();})
      .then(value=>{if(!controller.signal.aborted)setAsset(value.asset);})
      .catch(cause=>{if(!controller.signal.aborted)setError(String(cause));});
    return()=>controller.abort();
  },[selectedId]);

  const viewer=asset?(()=>{
    const stand=(asset.standVariants?.[String(asset.previewMotion?.absoluteStart)]??Object.values(asset.standVariants??{})[0]) as any;
    const motions=(asset.motionCatalog??[]).map((motion:any,index:number)=>({...motion,selectionId:`${motion.id}:${index}`,selectionName:motion.name,
      start:motion.startFrame??motion.start??0,end:motion.endFrame??motion.end??0,
      absoluteStart:motion.absoluteStart??(motion.startFrame??motion.start??0)*(motion.frameUnit??1),
      absoluteEnd:motion.absoluteEnd??(motion.endFrame??motion.end??0)*(motion.frameUnit??1),
      duration:(motion.endFrame??motion.end??0)-(motion.startFrame??motion.start??0)+1,
      repeat:motion.repeat===true,type:motion.repeat?'looping':'one-shot'}));
    return {objects:asset.geometry?.objects??[],viewerAsset:{candidateId:selected.pwebId,
      bind:stand,stand:asset.standVariants??{},runtimeData:asset.runtimeData,
      motionCatalog:motions,motionValidation:asset.motionValidation??[],
      glbHash:asset.glb?.outputSHA256??'',transformMode:asset.transformMode??'ORIGINAL_SOURCE_PHYSIQUE',
      physiqueRefs:asset.physiqueUniqueRefs??0,vertexAssignments:asset.physiqueVertexAssignments??0,
      vertices:asset.geometry?.vertices??0,triangles:asset.geometry?.triangles??0,
      rawTexture:asset.generatedTextures?.[0]}};
  })():null;

  return <>
    <section className="panel">
      <h1>Slab · modelos e animações do Original</h1>
      <p>Selecione um dos seis mobs publicados para o Laboratório Secreto. Os modelos, texturas, esqueleto e clipes vêm dos arquivos do cliente Original instalado; o catálogo de população e os pesos vêm do snapshot PWeb.</p>
      <label>Monstro<select aria-label="Monstro do Slab" value={selected?.pwebId??''} onChange={event=>setSelectedId(event.target.value)}>
        {roster.monsters.map(entry=><option key={entry.pwebId} value={entry.pwebId}>{entry.name} · nv. {entry.level} · {entry.weightPercent}%</option>)}
      </select></label>
      {selected&&<p><code>{selected.pwebId}</code> · {selected.vertices.toLocaleString('pt-BR')} vértices · {selected.triangles.toLocaleString('pt-BR')} faces · sete estados de animação</p>}
    </section>
    {error&&<p className="warning">Não carregou o pacote do Original: {error}</p>}
    {!viewer&&<section className="panel">Carregando modelo, textura e esqueleto do mob…</section>}
    {viewer&&<ModelViewer key={selectedId} objects={viewer.objects} asset={viewer.viewerAsset}/>}
    <section className="panel"><h2>Limites de fidelidade deste marco</h2>
      <p>As zonas e percentagens PWeb estão preservadas no roster. O snapshot não associa cada espécie a uma zona específica nem traz as tabelas do servidor; por isso este laboratório valida os seis modelos e animações, sem afirmar posição individual exata, combate ou drops.</p>
      <p>Próximo portão: ligar uma população experimental às zonas com todos os pontos conferidos na colisão e, separadamente, preencher o combate apenas com fichas de servidor verificadas.</p>
    </section>
  </>;
}
