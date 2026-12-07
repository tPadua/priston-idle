'use client';

import {useMemo, useState} from 'react';
import ModelViewer from './ModelViewer';
import CombinedCharacterViewer from './CombinedCharacterViewer';
import ItemBatchQaPanel from './ItemBatchQaPanel';

const title = (name:string) => name==='STAND'?'Stand':name==='WALK'?'Walk':name==='RUN'?'Run':name==='ATTACK'?'Attack':name==='DAMAGE'?'Damage':name==='DEAD'?'Dead':name;
const groups = ['LOCOMOTION','ATTACK','DAMAGE/HIT','DEAD','SKILL','SPECIAL','OTHER'];

export function viewerAsset(entry:any, part:'body'|'head', motions:any[]) {
  const generated=entry.generated?.[part];
  if(!generated)return null;
  const occurrences=new Map<string,number>();
  const motionCatalog=motions.map((source:any)=>{const name=title(source.name), occurrence=(occurrences.get(name)??0)+1;occurrences.set(name,occurrence);return {...source,name,selectionId:`${source.id}:${source.index}`,selectionName:`${name} ${occurrence}`,start:source.start,end:source.end,absoluteStart:source.absoluteStart,absoluteEnd:source.absoluteEnd,frameUnit:source.frameUnit,repeat:source.loop,type:source.loop?'looping':'one-shot',duration:Math.max(0,source.end-source.start+1)};});
  const stand=motionCatalog.find(m=>m.name==='Stand')??motionCatalog[0];
  return {candidateId:undefined,assetBase:entry.runtimeAssetBase??entry.id,glbHash:generated.hash,transformMode:'SOURCE_BACKED_CHARACTER',physiqueRefs:entry.geometry?.[part]?.physiqueSamples??0,vertexAssignments:entry.geometry?.[part]?.physiqueSamples??0,vertices:generated.vertices,triangles:generated.triangles,bind:{model:generated.model,hash:generated.hash},stand:{[String((stand?.start??0)*(stand?.frameUnit??1))]:{model:generated.model,hash:generated.hash}},runtimeData:generated.runtimeData,motionCatalog,motionValidation:[]};
}

export default function PlayableCharacterViewerLab({catalog}:{catalog:any}) {
  const entries=useMemo(()=>catalog.entries,[catalog.entries]);
  const [selectedId,setSelectedId]=useState(entries[0]?.id??'fighter');
  const [bodyIndex,setBodyIndex]=useState(0),[headIndex,setHeadIndex]=useState(0),[motionGroup,setMotionGroup]=useState('ALL'),[showCombined,setShowCombined]=useState(true);
  const selected=entries.find((entry:any)=>entry.id===selectedId)??entries[0];
  const motions=useMemo(()=>{const values=selected?.motions??[];return motionGroup==='ALL'?values:values.filter((motion:any)=>motionGroup==='LOCOMOTION'?['STAND','WALK','RUN'].includes(motion.group):motion.group===motionGroup)},[selected,motionGroup]);
  const body=selected?.bodyModels?.[bodyIndex]??selected?.bodyModels?.[0],head=selected?.headModels?.[headIndex]??selected?.headModels?.[0];
  const bodyAsset=viewerAsset(selected,'body',motions),headAsset=viewerAsset(selected,'head',motions);
  return <>
    <ItemBatchQaPanel />
    <section className="panel"><h2>Playable Character Master Selector</h2><label>CLASS<select aria-label="CLASS" value={selected?.id??''} onChange={event=>{setSelectedId(event.target.value);setBodyIndex(0);setHeadIndex(0);}}>{entries.map((entry:any)=><option key={entry.id} value={entry.id}>{entry.displayName} · code {entry.classCode} · {entry.status}</option>)}</select></label><label>BODY<select aria-label="BODY" value={bodyIndex} onChange={event=>setBodyIndex(Number(event.target.value))}>{(selected?.bodyModels??[]).map((model:any,index:number)=><option key={`${model.sourcePath}-${index}`} value={index}>{model.sourcePath} · {model.status}</option>)}</select></label><label>HEAD<select aria-label="HEAD" value={headIndex} onChange={event=>setHeadIndex(Number(event.target.value))}>{(selected?.headModels??[]).map((model:any,index:number)=><option key={`${model.sourcePath}-${index}`} value={index}>{model.sourcePath} · {model.status}</option>)}</select></label><label>MOTION GROUP<select aria-label="MOTION" value={motionGroup} onChange={event=>setMotionGroup(event.target.value)}><option value="ALL">ALL</option>{groups.map(group=><option key={group} value={group}>{group}</option>)}</select></label><label><input type="checkbox" checked={showCombined} onChange={event=>setShowCombined(event.target.checked)}/> COMBINED CHARACTER</label><p className="muted">Source-backed body/head composition uses the original INI + INF references and shared SMB/INX family. {catalog.summary.productionReady} canonical classes render generated GLBs with preserved provenance.</p></section>
    {!selected||(!selected.generated?.body&&!selected.generated?.head)?<section className="panel warning"><h2>{selected?.displayName??'Character'} — {selected?.status??'SOURCE_ASSET_LIMITATION'}</h2><p>{selected?.issues?.join('; ')}</p><p>Body source: <code>{selected?.source?.bodySource}</code> · Head source: <code>{selected?.source?.headSource}</code></p></section>:<>
      <div className="model-layout"><section className="panel"><h2>BODY · {body?.sourcePath}</h2>{bodyAsset?<ModelViewer key={`${selected.id}-body-${bodyIndex}-${motionGroup}`} objects={selected.geometry?.body?.objects?[]:[]} asset={bodyAsset}/>:<p className="warning">Body model unavailable.</p>}</section><section className="panel"><h2>HEAD · {head?.sourcePath}</h2>{headAsset?<ModelViewer key={`${selected.id}-head-${headIndex}-${motionGroup}`} objects={selected.geometry?.head?.objects?[]:[]} asset={headAsset}/>:<p className="warning">Head model unavailable.</p>}</section></div>
      {showCombined&&bodyAsset&&headAsset&&<section className="panel combined-character"><h2>COMBINED CHARACTER · BODY + HEAD</h2><p className="muted">Uma única cena Three.js com composição body + head source-backed e state machine sincronizada.</p><CombinedCharacterViewer key={`${selected.id}-combined-${bodyIndex}-${headIndex}-${motionGroup}`} bodyAsset={bodyAsset} headAsset={headAsset}/></section>}
      <section className="panel"><h2>Character QA</h2><p>Status: <strong>{selected.status}</strong> · classCode: {selected.classCode} · faction: {selected.faction}</p><p>INX: <code>{selected.source.inx}</code> · SMB: <code>{selected.source.skeleton}</code> · motion records: {selected.motionRecords}</p><p>Physique samples: {selected.geometry.physiqueSamples} · non-finite: {selected.geometry.nonFinite} · invalid parent refs: {selected.geometry.invalidParentRefs}</p><p>Bounds: {selected.bounds.status} · scale: {selected.scale.status} · axis: {selected.axis.status} · attachments: {selected.attachments.composition}</p><p>Motion groups: {groups.map(group=>`${group} ${selected.motionSummary[group]??0}`).join(' · ')}</p></section>
    </>}
  </>;
}
