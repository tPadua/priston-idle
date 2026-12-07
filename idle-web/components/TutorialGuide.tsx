'use client';
import {useEffect,useState} from 'react';
import {availableOptionalTutorials,currentPwebTutorial} from '../lib/gameplay/pweb-initial-tutorial.mjs';
import {tutorialObjectivePlan} from '../lib/gameplay/tutorial-navigation.mjs';
import {itemNamePtBr,localizeGameTextPtBr} from '../lib/ui/localization-pt-br';
import type {LocalCharacter} from '../lib/local-character-rules';
import itemNames from '../lib/playable-v01/item-names.json';
import styles from './TutorialGuide.module.css';

type JournalQuest={id:string;title?:string;offer?:string|null;minLevel?:number;supported?:boolean;prerequisites?:{id:string;title:string}[];prerequisitesMet?:boolean;turnIn?:unknown[];notes?:string[];steps?:{id?:string;text?:string;need?:number;race?:string}[]};
export function TutorialGuide({character,busy,onAction,onOpen,onWorldQuestAccept,onWorldQuestComplete}:{character:LocalCharacter;busy:boolean;onAction:(kind:string,value?:string)=>Promise<void>;onOpen:(panel:string)=>void;onWorldQuestAccept:(questId:string)=>Promise<void>;onWorldQuestComplete:(questId:string)=>Promise<void>}){
  const [collapsed,setCollapsed]=useState(false),[auto,setAuto]=useState({active:false,message:''});
  const [autoHunt,setAutoHunt]=useState<{enabled:boolean;state:string;available:boolean;message?:string}>({enabled:false,state:'OFF',available:false});
  const [worldQuestDefinitions,setWorldQuestDefinitions]=useState<Record<string,JournalQuest>>({});
  const [journalOffers,setJournalOffers]=useState<JournalQuest[]>([]);
  const trackedWorldQuestIds=Object.entries(character.pwebWorldQuests??{}).filter(([,state])=>state.stage==='ACTIVE'||state.stage==='READY').map(([id])=>id).sort();
  const trackedWorldQuestKey=trackedWorldQuestIds.join(',');
  const completedQuestKey=Object.entries(character.pwebWorldQuests??{}).filter(([,state])=>state.stage==='DONE').map(([id])=>id).sort().join(',');
  const availableJournalOffers=journalOffers.filter(quest=>!character.pwebWorldQuests?.[quest.id]);
  const q=currentPwebTutorial(character.pwebTutorial,character.level),optional=availableOptionalTutorials(character.pwebTutorial,character.level);
  useEffect(()=>{const status=(e:Event)=>setAuto((e as CustomEvent).detail);window.addEventListener('prisonidle:tutorial-auto-status',status);return()=>window.removeEventListener('prisonidle:tutorial-auto-status',status);},[]);
  useEffect(()=>{const status=(e:Event)=>setAutoHunt((e as CustomEvent).detail);window.addEventListener('prisonidle:auto-hunt-status',status);return()=>window.removeEventListener('prisonidle:auto-hunt-status',status);},[]);
  useEffect(()=>{const toggle=()=>setCollapsed(value=>!value);window.addEventListener('prisonidle:toggle-tutorial',toggle);return()=>window.removeEventListener('prisonidle:toggle-tutorial',toggle);},[]);
  useEffect(()=>{setAuto({active:false,message:''});},[character.id]);
  useEffect(()=>{
    const controller=new AbortController();
    void Promise.all(trackedWorldQuestIds.map(async id=>{try{const response=await fetch(`/data/pweb/quests/${encodeURIComponent(id)}.json`,{signal:controller.signal});if(!response.ok)return null;const definition=await response.json() as JournalQuest;return definition.id===id?[id,definition] as const:null;}catch{return null;}})).then(rows=>{if(!controller.signal.aborted){const definitions:Record<string,JournalQuest>={};for(const row of rows)if(row)definitions[row[0]]=row[1];setWorldQuestDefinitions(definitions);}});
    return()=>controller.abort();
  },[trackedWorldQuestKey]);
  useEffect(()=>{
    const controller=new AbortController(),params=new URLSearchParams({scope:'journal',level:String(character.level),race:character.tribe,classId:character.classId,characterName:character.name,completedQuestIds:completedQuestKey});
    void fetch(`/api/pweb-world-quests?${params}`,{signal:controller.signal}).then(async response=>{if(!response.ok)throw new Error('Journal quests unavailable');const data=await response.json() as {quests?:JournalQuest[]};if(!controller.signal.aborted)setJournalOffers(Array.isArray(data.quests)?data.quests:[]);}).catch(()=>{if(!controller.signal.aborted)setJournalOffers([]);});
    return()=>controller.abort();
  },[character.level,character.tribe,character.classId,character.name,completedQuestKey]);
  const morion=character.tribe==='morion';
  const plan=tutorialObjectivePlan(character.pwebTutorial,character.tribe,character.level,character);
  let objectives=q?.objectives??[];
  if(q?.id==='tutorial.01-bem-vindo')objectives=[`Fale com ${morion?'Jin em Pillai':'Skadi em Ricarten'}`];
  if(q?.id==='tutorial.03-primeira-cacada')objectives=[`Vá ${morion?'à Estrada dos Ventos':'ao Jardim da Liberdade'}`,`Cace 3 ${morion?'Coelhos':'Hopis'}`,'Receba ouro ou um item da caçada'];
  if(q?.id==='tutorial.06b-campo-de-caca')objectives=[`Vá ${morion?'ao Vale Tranquilo':'à Floresta do Bamboo'}`,'Cace 20 monstros nesse campo'];
  const help=plan?.training?`Treine até o nível ${plan.goalLevel}. ${q?.id==='tutorial.09-habilidades'?'Sua classe ainda não liberou a primeira habilidade ativa; passivas não podem ser usadas.':'O automático pode caçar para treinar.'}`:q?.locked?`Esta missão libera no nível ${q.minLevel}. O automático pode caçar para treinar.`:q?.id==='tutorial.04-pocoes-e-cinto'?'Abra o inventário (V), arraste uma poção para a barra inferior e use o atalho dela duas vezes.':q?.id==='tutorial.05-equipamento'?'Abra o inventário (V) e equipe os braceletes recebidos.':q?.id==='tutorial.06-status'?'Abra Status (C) e distribua cinco pontos nos atributos de sua escolha.':q?.id==='tutorial.07-loja'?'Compre uma poção e venda uma unidade pela aba Vender da loja.':q?.id==='tutorial.08-armazem'?'Guarde e retire um item. Transferências de ouro não contam.':q?.id==='tutorial.09-habilidades'?'Aprenda uma habilidade ativa, equipe o tipo de arma exigido e use-a três vezes fora da cidade.':null;
  const panel=q?.id==='tutorial.02-sua-tela'?['inventory','status','skills','map'][q.step]:q?.id==='tutorial.06-status'?'status':q?.id==='tutorial.09-habilidades'?'skills':['tutorial.04-pocoes-e-cinto','tutorial.05-equipamento'].includes(q?.id??'')?'inventory':null;
  const autoHuntLabel=({ACQUIRE_TARGET:'BUSCANDO',APPROACH_TARGET:'APROXIMANDO',COMBAT:'COMBATE',WAITING:'AGUARDANDO',LOOT_SEARCH:'REVISANDO',APPROACH_LOOT:'RECOLHENDO',RETURN_HOME:'RETORNANDO',DEAD:'DERROTADO'} as Record<string,string>)[autoHunt.state]??'ATIVO';
  const select=(value:string)=>{window.dispatchEvent(new Event('prisonidle:tutorial-auto-stop'));void onAction('select',value);};
  return <aside className={styles.guide} aria-label="Guia de missões" title="Guia de missões (Q)">
    <header><span className={styles.emblem} aria-hidden="true">?</span><div><small>GUIA DO AVENTUREIRO</small><strong>{q?localizeGameTextPtBr(q.title):'Tutorial concluído'}</strong></div><button type="button" aria-expanded={!collapsed} aria-label={collapsed?'Expandir guia':'Recolher guia'} onClick={()=>setCollapsed(v=>!v)}>{collapsed?'+':'−'}</button></header>
    {!collapsed&&<div className={styles.body}>
      {(optional.length>0||character.pwebTutorial?.activeQuest)&&<label>Missão acompanhada<select disabled={busy} value={character.pwebTutorial?.activeQuest??'main'} onChange={e=>select(e.target.value)}><option value="main">Trilha principal</option>{optional.map((o:{id:string;title:string})=><option key={o.id} value={o.id}>Opcional · {o.title}</option>)}</select></label>}
      <section className={styles.autoHunt} aria-label="Auto Hunt"><button type="button" data-testid="v02-auto-hunt-toggle" aria-pressed={autoHunt.enabled} disabled={!autoHunt.available&&!autoHunt.enabled} onClick={()=>window.dispatchEvent(new Event('prisonidle:auto-hunt-toggle'))}><span>AUTO HUNT <small>(P)</small></span><strong>{autoHunt.enabled?autoHuntLabel:'OFF'}</strong></button>{autoHunt.enabled&&<small className={styles.autoHuntStatus}>{autoHunt.message??'Caçando dentro da área inicial · Esc ou ação manual para parar.'}</small>}</section>
      {q?<>
        <p className={styles.offer}>{localizeGameTextPtBr(q.offer)}</p>
        <ol>{objectives.map((text,index)=><li key={text} data-state={q.ready||index<q.step?'done':index===q.step?'current':'next'}><span aria-hidden="true">{q.ready||index<q.step?'✓':index+1}</span><div>{localizeGameTextPtBr(text)}{index===q.step&&!q.ready&&<small>{q.locked?`Nível ${character.level}/${q.minLevel}`:`${q.count} / ${q.goal}`}</small>}</div></li>)}</ol>
        {help&&!q.ready&&<p className={styles.help}>{help}</p>}
        <div className={styles.reward}>Recompensa · {q.rewards.expPct>0?`${q.rewards.expPct}% EXP (até Nv. ${q.rewards.expCapLevel})`:'Sem EXP'}{q.rewards.gold?` · ${q.rewards.gold.toLocaleString('pt-BR')} ouro`:''}{q.rewards.items?.map(item=>` · ${item.qty}× ${itemNamePtBr(item.code,(itemNames as Record<string,string>)[item.code]??item.code)}`).join('')}</div>
        <div className={styles.actions}>{auto.active?<button type="button" onClick={()=>window.dispatchEvent(new Event('prisonidle:tutorial-auto-stop'))}>■ Parar automático</button>:plan&&!q.ready?<button type="button" disabled={busy||character.dead} onClick={()=>window.dispatchEvent(new Event('prisonidle:tutorial-auto-start'))}>{plan.training?'Treinar automaticamente':'Ir / cumprir automaticamente'}</button>:null}
          {panel&&!q.ready&&!q.locked&&<button type="button" onClick={()=>onOpen(panel)}>Abrir {({inventory:'inventário',status:'status',skills:'habilidades',map:'mapa'} as Record<string,string>)[panel]}</button>}
          {q.ready&&<button className={styles.claim} disabled={busy} type="button" onClick={()=>void onAction('claim')}>Concluir e receber recompensa</button>}</div>
      </>:<p>A trilha principal está concluída. Você pode fazer as missões opcionais disponíveis e seguir para Ruinen.</p>}
      {(trackedWorldQuestIds.length>0||availableJournalOffers.length>0)&&<section className={styles.worldQuests} aria-label="Missões PWeb"><h3>Missões PWeb</h3>{trackedWorldQuestIds.map(id=>{const state=character.pwebWorldQuests?.[id],definition=worldQuestDefinitions[id],activeIndex=definition?.steps?.findIndex((step,index)=>(!step.race||step.race===character.tribe)&&(state?.progress[index]??0)<Math.max(1,step.need??1))??-1,step=activeIndex>=0?definition?.steps?.[activeIndex]:null,manual=Boolean(definition&&Array.isArray(definition.turnIn)&&definition.turnIn.length===0&&(definition.notes??[]).some(note=>/conclua manualmente pelo guia de missões\s*\(q\)|complete manually.*quest guide\s*\(q\)/i.test(note)));return <article key={id}><strong>{localizeGameTextPtBr(definition?.title??id)}</strong>{state?.stage==='READY'?<small>Objetivos concluídos</small>:step?<small>{localizeGameTextPtBr(step.text??'Objetivo')}{id==='rank.3.3'&&state?.targetMonsterName?` · Alvo: ${localizeGameTextPtBr(state.targetMonsterName)}`:''} · {Math.min(step.need??1,state?.progress[activeIndex]??0)}/{Math.max(1,step.need??1)}</small>:<small>Missão ativa</small>}{state?.stage==='READY'&&manual&&<button className={styles.claim} disabled={busy} type="button" onClick={()=>void onWorldQuestComplete(id)}>Concluir pelo Guia e receber</button>}</article>;})}{availableJournalOffers.map(quest=>{const step=quest.steps?.[0],locked=quest.prerequisitesMet===false;return <article key={quest.id}><strong>{localizeGameTextPtBr(quest.title??quest.id)}</strong><small>{locked?`Conclua primeiro: ${quest.prerequisites?.map(item=>localizeGameTextPtBr(item.title)).join(', ')}`:quest.offer?localizeGameTextPtBr(quest.offer):'Missão opcional disponível pelo Guia.'}</small>{step&&<small>{localizeGameTextPtBr(step.text??'Objetivo')} · nível {quest.minLevel??1}</small>}<button className="pv-btn pv-btn--sm pv-btn--primary" disabled={busy||quest.supported!==true||locked} title={quest.supported===false?'Esta missão ainda não pode ser iniciada.':locked?'Conclua primeiro as missões exigidas.':undefined} type="button" onClick={()=>void onWorldQuestAccept(quest.id)}>Aceitar pelo Guia Q</button></article>;})}</section>}
      {auto.message&&<p className={styles.status} role="status">{auto.message}</p>}
    </div>}
  </aside>;
}
