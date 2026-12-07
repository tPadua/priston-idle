'use client';

import {useState} from 'react';
import styles from './PWebItemCertificationLab.module.css';

type FeedbackChoice='CORRECT'|'WRONG_POSITION'|'WRONG_ROTATION'|'MISSING'|'OTHER';
type Case={id:string;title:string;facts:string[];evidence:string;href:string};
const cases:Case[]=[
  {id:'DA118',title:'DA118 · armor body replacement',facts:['Item/job resolver selects char/tmabcd/b018 for DA118 + job 1','Existing M1 preview can replace b001 with b018 while retaining the head allocation','Expected review sequence: before → equip → Stand → Walk → Attack → Damage → unequip → restore'],evidence:'PWEB_PARTIAL · public package selection is proved; this card records visual acceptance.',href:'/lab/runtime-v2-fighter'},
  {id:'WA108',title:'WA108 · weapon mount',facts:['Exact asset: models/drop/wa108','Public M1 mount: bip weapon01 · bone 32','Grip is evaluated as actor bone × inverse item-root pose when item bytes load','Preview evidence: Stand, Walk, Run, Attack, Damage, unequip, re-equip'],evidence:'PWEB_PARTIAL · exact mount/asset route is established; user visual feedback remains independent.',href:'/lab/runtime-v2-fighter'},
  {id:'DS101',title:'DS101 · shield mount',facts:['Exact asset: models/drop/ds101','Public M1 mount: bip01 l forearm · bone 12','Do not substitute the ground-only representation for an equipped visual','Preview evidence: Stand, Walk, Attack, unequip'],evidence:'PWEB_PARTIAL · exact item/mount resolver is established; viewport visual acceptance remains open.',href:'/lab/runtime-v2-fighter'},
  {id:'ARMOR_SEQUENCE',title:'Armor package sequence · 96 supported templates',facts:['1,056 item/job pairs classified from models/armor.json and the public jobRow resolver','DA1/DA2 item suffix selects the public armor slot row; jobRow selects the body package','DA416 remains UNKNOWN and is excluded from the 96-template supported sequence'],evidence:'Package-selection audit only. Character appearance, skeleton fit, texture decode and disposal need the armor runner.',href:'/lab/pweb-items'},
  {id:'GROUND_ITEMS',title:'World ground items',facts:['GPU evidence: 928/928 current PWeb packages rendered with visible pixels; all 928 dispose cleanly and decode textures','16 additional PWeb templates now use exact-code Original ground GLBs where PWeb has no model link','World renderer contract: record → loaded model → world position/ground height → selection → disposal'],evidence:'Current PWeb GPU run: docs/gameplay/item-visual-review-gpu.json. GPU rendering does not certify scale, placement, or gameplay fidelity.',href:'/lab/pweb-item-ground-certification'},
  {id:'PICKUP_DROP',title:'Pickup / drop local replay',facts:['Local replay can drop a real template instance and show its ground model','Pickup validates horizontal range and inventory placement before removing the ground record','Replay remains local; it does not send protocol or mutate an authoritative game session'],evidence:'V02_LOCAL_REPLAY · no server effect is simulated.',href:'/lab/pweb-items'},
  {id:'INVENTORY',title:'Inventory / equipment UI',facts:['12 × 6 grid · 22 px cells · catalog footprints','Hover tooltips, selection, drag, right-click and Shift-click action gate','Eleven equipment slots; drag to equip and right-click to unequip through local replay'],evidence:'PWEB direct UI fields; transitions are local replay fixtures.',href:'/lab/pweb-items'},
  {id:'TOOLTIP',title:'Real item tooltips',facts:['Cases: weapon, armor, shield, potion','Only catalog fields are rendered; instance/current values are not invented','Missing public icon stays marked PUBLIC_ICON_MISSING in DEV'],evidence:'Public template fields are used; server rolls and current state remain unknown.',href:'/lab/pweb-items'},
];
const choices:FeedbackChoice[]=['CORRECT','WRONG_POSITION','WRONG_ROTATION','MISSING','OTHER'];

export default function PWebItemCertificationLab(){
  const [saving,setSaving]=useState<string|null>(null),[message,setMessage]=useState(''),[saved,setSaved]=useState(0);
  async function submit(caseId:string,judgement:FeedbackChoice){
    if(saving)return;setSaving(caseId);setMessage('Saving review…');
    try{const response=await fetch('/api/pweb-item-visual-feedback',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({caseId,judgement})});const result=await response.json() as {ok?:boolean;path?:string;saved?:number;error?:string};if(!response.ok||!result.ok)throw new Error(result.error??`HTTP ${response.status}`);setSaved(result.saved??saved+1);setMessage(`${caseId} · ${judgement} saved to ${result.path}`);}
    catch(error){setMessage(`Could not save feedback: ${error instanceof Error?error.message:String(error)}`);}
    finally{setSaving(null);}
  }
  return <main className={styles.page}>
    <header className={styles.header}><div><p className={styles.eyebrow}>ITEM & EQUIPMENT · LOCAL CERTIFICATION</p><h1>Visual gameplay review</h1><p>Open a focused preview, inspect the sequence, and save one judgement. No NPC and no server mutation.</p></div><a href="/lab/pweb-core-certification">Core Certification</a></header>
    <section className={styles.notice}><strong>Evidence boundary</strong><span>Public asset selection, local replay and GPU pixels are listed separately. A saved judgement records your visual review; it does not change resolver evidence.</span>{message&&<p role="status">{message}</p>}<small>{saved} review{saved===1?'':'s'} saved this session.</small></section>
    <section className={styles.grid}>{cases.map(item=><article className={styles.card} key={item.id}><header><div><p className={styles.caseId}>{item.id}</p><h2>{item.title}</h2></div><a href={item.href} target="_blank" rel="noreferrer">Open preview ↗</a></header><ul>{item.facts.map(fact=><li key={fact}>{fact}</li>)}</ul><p className={styles.evidence}>{item.evidence}</p><div className={styles.buttons}>{choices.map(choice=><button key={choice} type="button" disabled={!!saving} onClick={()=>void submit(item.id,choice)}>{saving===item.id?`Saving ${choice}…`:choice.replaceAll('_',' ')}</button>)}</div></article>)}</section>
  </main>;
}
