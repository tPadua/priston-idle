'use client';
import {useEffect,useMemo,useState} from 'react';
import styles from './PWebReference.module.css';
import {localizeGameTextPtBr,mapNamePtBr,npcNamePtBr} from '../lib/ui/localization-pt-br';

type QuestSummary={id:string;title:string;type:string;minLevel:number|null;file:string};
type Index={schema:string;capturedAt:string;counts:{npcsRicarten:number;quests:number;stages:number};stages:{id:number;stage:string;name:string;npcCount:number;file:string}[];quests:QuestSummary[]};
type Stage={field:{name:string;stage:string};npcs:{id:number;name:string;kind?:string;x:number;z:number;model:string}[];population:{nightOnly:boolean;monsters:{name:string;level:number;pct:number}[];zones:{x:number;z:number;r:number;n:number}[]}|null};
type Quest={id:string;title:string;minLevel?:number;offer?:string;giver?:{name:string;race?:string}[];turnIn?:{name:string;race?:string}[];steps:{id:string;text:string;howTo?:string;instruction?:string;race?:string;need?:number;npc?:string}[];rewards:Record<string,unknown>;notes?:string[]};
async function get<T>(url:string,signal:AbortSignal):Promise<T>{const r=await fetch(url,{signal,cache:'force-cache'});if(!r.ok)throw new Error(`Dados indisponíveis (${r.status}).`);return r.json();}
const rewardNames:Record<string,string>={exp:'Experiência',gold:'Ouro',expPct:'Experiência (%)',expCapLevel:'Nível limite da experiência',items:'Itens',statePoints:'Pontos de atributo',statePointsPerLevel:'Pontos de atributo por nível',skillPoints:'Pontos de habilidade'};

export default function PWebReference(){
  const [index,setIndex]=useState<Index|null>(null),[stageId,setStageId]=useState('ricarten'),[stage,setStage]=useState<Stage|null>(null),[query,setQuery]=useState(''),[questId,setQuestId]=useState(''),[quest,setQuest]=useState<Quest|null>(null),[error,setError]=useState('');
  useEffect(()=>{const c=new AbortController();const p=new URLSearchParams(window.location.search);setStageId(p.get('stage')??'ricarten');setQuestId(p.get('quest')??'');get<Index>('/data/pweb/index.json',c.signal).then(setIndex).catch(e=>{if(!c.signal.aborted)setError(String(e.message));});return()=>c.abort();},[]);
  useEffect(()=>{if(!index)return;const row=index.stages.find(row=>row.stage===stageId);if(!row){setError('Mapa não encontrado.');return;}const c=new AbortController();setStage(null);get<Stage>(row.file,c.signal).then(setStage).catch(e=>{if(!c.signal.aborted)setError(String(e.message));});return()=>c.abort();},[index,stageId]);
  useEffect(()=>{if(!index||!questId)return;const row=index.quests.find(row=>row.id===questId);if(!row)return;const c=new AbortController();setQuest(null);get<Quest>(row.file,c.signal).then(setQuest).catch(e=>{if(!c.signal.aborted)setError(String(e.message));});return()=>c.abort();},[index,questId]);
  const filtered=useMemo(()=>index?.quests.filter(row=>`${row.title} ${row.id}`.toLocaleLowerCase('pt-BR').includes(query.toLocaleLowerCase('pt-BR')))??[],[index,query]);
  return <main className={styles.page}>
    <header><div><h1>Guia do PWeb</h1><p>NPCs, monstros e missões do catálogo público, disponíveis localmente.</p></div><a href="/playable-v02">Voltar ao jogo</a></header>
    {error&&<p role="alert">{error}</p>}
    {!index?<p>Carregando catálogo…</p>:<>
      <p className={styles.meta}>{index.counts.npcsRicarten} NPCs em Ricarten · {index.counts.quests} missões · {index.counts.stages} mapas · captura {new Date(index.capturedAt).toLocaleDateString('pt-BR')}</p>
      <div className={styles.columns}>
        <section><h2>Região</h2><label>Mapa<select value={stageId} onChange={e=>{setError('');setStageId(e.target.value);}}>{index.stages.map(row=><option key={row.stage} value={row.stage}>{mapNamePtBr(row.stage,row.name)} · {row.npcCount} NPCs</option>)}</select></label>
          {!stage?<p>Carregando região…</p>:<>
            <h3>NPCs · {stage.npcs.length}</h3><div className={styles.scroll}><table><thead><tr><th>Nome</th><th>X</th><th>Z</th></tr></thead><tbody>{stage.npcs.map(npc=><tr key={npc.id}><td>{npcNamePtBr(String(npc.id),npc.name)}</td><td>{npc.x}</td><td>{npc.z}</td></tr>)}</tbody></table></div>
            <h3>Monstros</h3>{stage.population?.monsters.length?<table><thead><tr><th>Espécie</th><th>Nível</th><th>Peso</th></tr></thead><tbody>{stage.population.monsters.map((m,i)=><tr key={i}><td>{localizeGameTextPtBr(m.name)}</td><td>{m.level}</td><td>{m.pct}%</td></tr>)}</tbody></table>:<p>Sem população de monstros publicada para esta região.</p>}
            {!!stage.population?.zones.length&&<p>{stage.population.zones.length} zonas publicadas. São áreas de ocorrência; não representam a posição instantânea de cada mob.</p>}
          </>}
        </section>
        <section><h2>Missões</h2><label>Buscar<input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Nome da missão"/></label><div className={styles.quests}>{filtered.map(row=><button key={row.id} onClick={()=>setQuestId(row.id)} aria-pressed={row.id===questId}>{row.title}<small>{row.minLevel===null?'':`Nível ${row.minLevel}`}</small></button>)}</div></section>
        <section className={styles.detail}><h2>{quest?localizeGameTextPtBr(quest.title):'Detalhes da missão'}</h2>{!quest?<p>Selecione uma missão para ler os objetivos e as recompensas.</p>:<>
          {quest.minLevel!==undefined&&<p>Nível mínimo: {quest.minLevel}</p>}{quest.offer&&<blockquote>{localizeGameTextPtBr(quest.offer)}</blockquote>}
          {!!quest.giver?.length&&<p>Recebida de: {quest.giver.map(person=>npcNamePtBr('',person.name)).join(' / ')}</p>}
          {!!quest.turnIn?.length&&<p>Entregue a: {quest.turnIn.map(person=>npcNamePtBr('',person.name)).join(' / ')}</p>}
          <h3>Etapas</h3><ol>{quest.steps.map((step,i)=><li key={i}><strong>{localizeGameTextPtBr(step.instruction||step.text)}</strong>{step.npc&&<small>{npcNamePtBr('',step.npc)}</small>}{step.race&&<small>{step.race==='tempskron'?'Tempskron':step.race==='morion'?'Morion':step.race}</small>}{step.howTo&&<p>{localizeGameTextPtBr(step.howTo)}</p>}</li>)}</ol>
          <h3>Recompensas</h3><dl>{Object.entries(quest.rewards??{}).map(([key,value])=><div key={key}><dt>{rewardNames[key]??key}</dt><dd>{typeof value==='object'?JSON.stringify(value):String(value)}</dd></div>)}</dl>
          {quest.notes?.map((note,i)=><p key={i}>{note}</p>)}
        </>}</section>
      </div>
      <footer>Fonte: <a href="https://pweb.world/" target="_blank" rel="noreferrer">PWeb / Zephira World</a>. A consulta usa o download local; não conecta sua conta ao servidor do PWeb.</footer>
    </>}
  </main>;
}
