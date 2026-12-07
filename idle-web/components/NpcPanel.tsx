'use client';

import {useEffect,useState} from 'react';
import type {LocalTribe} from '../lib/local-character-rules';
import {getV02LocalBuyPrice, getV02LocalSellPrice} from '../lib/playable-v01/playable-v02-local-gameplay';
import {calculateSourceRepairCost,calculateSourceSellPrice} from '../lib/gameplay/repair-source.mjs';
import {supportsOriginalEquipmentRepair} from '../lib/gameplay/npc-shop-services.mjs';
import {loadNpcRecord,type NpcRecord} from '../lib/playable-v01/npc-record';
import itemNames from '../lib/playable-v01/item-names.json';
import {npcDisplayName} from '../lib/playable-v01/npc-display-names';
import {itemNamePtBr,npcDialoguePtBr,localizeGameTextPtBr,mapNamePtBr} from '../lib/ui/localization-pt-br';
import {getNpcTeleportDestination} from '../lib/playable-v01/npc-teleports';
import {ItemIcon} from './GameInventory';
import {PvIcon} from './ui/PvIcon';
import {useDraggable} from '../lib/ui/use-draggable';
import styles from './NpcPanel.module.css';

// Falas e estoque vêm do source; equipamentos duráveis exibem a venda calculada por preço/durabilidade Original.
// Itens sem essa ficha ainda usam a tabela local de economia.

const ITEM_NAMES = new Map(Object.entries(itemNames as Record<string, string>));
const itemName = (code: string) => itemNamePtBr(code,ITEM_NAMES.get(code) ?? code);

export type NpcPanelQuest = Readonly<{id: string; title: string; goal: number; state: {stage: 'HUNT' | 'RETURN' | 'DONE'; kills: number} | undefined}>;

export type NpcPanelCharacter = Readonly<{name:string;gold: number;level:number;tribe:LocalTribe;classId:string;items: readonly {code: string;name:string;category:string|null;qty: number; equipped: boolean;instanceId?:string;durability?:{current:number;max:number};sourcePrice?:number|null}[];pwebWorldQuests?:Record<string,{stage:'ACTIVE'|'READY'|'DONE';race:LocalTribe;progress:number[];giverId:number;targetMonsterName?:string}>}>;
type PWebWorldQuestOffer=Readonly<{id:string;title:string;offer:string|null;minLevel:number;kind:string|null;chapter:string|null;giver:boolean;turnIn:boolean;supported:boolean;prerequisites:readonly {id:string;title:string}[];prerequisitesMet:boolean;steps:readonly {id:string;text:string;need:number;type:string;race:string|null;maps:number[];npcIds:number[]}[]}>;

type Tab = 'talk' | 'buy' | 'sell' | 'repair' | 'warehouse';

type NpcPanelProps={
  npcId: string;
  character: NpcPanelCharacter;
  busy: boolean;
  onClose: () => void;
  quests?: readonly NpcPanelQuest[];
  onTrade: (npcId: string, action: 'buyItem' | 'sellItem', code: string, qty: number,instanceId?:string) => Promise<void>;
  onRepairItem?:(npcId:string,code:string,instanceId:string)=>Promise<void>;
  onQuest?: (action: 'accept' | 'turnIn', questId: string) => Promise<void>;
  onPwebQuest?:(action:'accept'|'turnIn',questId:string,npcId:number,stage:string)=>Promise<void>;
  onRepairAttempt?:(npcId:number,stage:string,code:string,instanceId:string)=>Promise<void>;
  warehouse?:Readonly<{gold:number;items:readonly {code:string;qty:number;instanceId?:string}[]}>;
  onWarehouse?:(npcId:string,direction:'deposit'|'withdraw',code:string,qty:number)=>Promise<void>;
  onOpenSkills?:()=>void;
  onTeleport?:(npcId:string,destinationStage:string)=>void;
  tutorial?:{title:string;offer:string;objective:string};
};

export function NpcPanel(props:NpcPanelProps){
  const [state,setState]=useState<{id:string;npc?:NpcRecord;error?:string}>({id:props.npcId});
  useEffect(()=>{
    const controller=new AbortController();
    loadNpcRecord(props.npcId,controller.signal).then(npc=>{if(!controller.signal.aborted)setState({id:props.npcId,npc});})
      .catch(error=>{if(!controller.signal.aborted)setState({id:props.npcId,error:error instanceof Error?error.message:'NPC indisponível.'});});
    return()=>controller.abort();
  },[props.npcId]);
  if(state.id===props.npcId&&state.npc)return <LoadedNpcPanel key={props.npcId} {...props} npc={state.npc}/>;
  return <section className={`pv-panel pv-ornate pv-anim-pop ${styles.panel}`} aria-label="Dados do NPC">
    <header className="pv-titlebar"><h2 className="pv-wintitle">{npcDisplayName(props.npcId,props.npcId)}</h2><button type="button" className="pv-close" onClick={props.onClose} aria-label="Fechar">×</button></header>
    <div className={styles.content}><p role="status">{state.id===props.npcId&&state.error?state.error:'Carregando…'}</p></div>
  </section>;
}

function LoadedNpcPanel({npc,npcId, character, busy, quests = [], onClose, onTrade,onRepairItem,onQuest,onPwebQuest,onRepairAttempt,warehouse={gold:0,items:[]},onWarehouse,onOpenSkills,onTeleport,tutorial}:NpcPanelProps&{npc:NpcRecord}) {
  const [pwebQuests,setPwebQuests]=useState<readonly PWebWorldQuestOffer[]>([]);
  const completedQuestKey=Object.entries(character.pwebWorldQuests??{}).filter(([,state])=>state.stage==='DONE').map(([id])=>id).sort().join(',');
  useEffect(()=>{
    const stage=npc.pweb?.stage,npcPublicId=npc.pweb?.publicId;
    if(!stage||!npcPublicId){setPwebQuests([]);return;}
    const controller=new AbortController();
    const params=new URLSearchParams({stage,npcId:String(npcPublicId),race:character.tribe,classId:character.classId,characterName:character.name,completedQuestIds:completedQuestKey});
    void fetch(`/api/pweb-world-quests?${params}`,{signal:controller.signal}).then(async response=>{
      if(!response.ok)throw new Error('Quests unavailable');
      const data=await response.json() as {ok?:boolean;quests?:PWebWorldQuestOffer[]};
      if(!controller.signal.aborted)setPwebQuests(Array.isArray(data.quests)?data.quests:[]);
    }).catch(()=>{if(!controller.signal.aborted)setPwebQuests([]);});
    return()=>controller.abort();
  },[npc.pweb?.stage,npc.pweb?.publicId,character.tribe,character.classId,character.name,completedQuestKey]);
  const sold = npc ? [...npc.sells.potions, ...npc.sells.weapons, ...npc.sells.armors].map(code => code.toUpperCase()) : [];
  const uniqueSold = [...new Set(sold)];
  const sellable = character.items.filter(item => !item.equipped && uniqueSold.includes(item.code.toUpperCase()) && (item.durability&&item.sourcePrice!==null&&item.sourcePrice!==undefined||getV02LocalSellPrice(item.code.toUpperCase()) !== null));
  const isShop = uniqueSold.length > 0;
  const isRepairShop=supportsOriginalEquipmentRepair(npc.sourceFile,npc.pweb?.kind)&&(npc.sells.weapons.length>0||npc.sells.armors.length>0);
  const repairable=character.items.filter(item=>item.instanceId&&item.durability&&item.sourcePrice!==null&&item.sourcePrice!==undefined&&item.durability.current<item.durability.max);
  const isWarehouse=npc.pweb?.services.includes('warehouse')===true;
  const teleport=getNpcTeleportDestination(npcId);
  const [tab, setTab] = useState<Tab>(isShop && npc?.dialogue.length === 0 && quests.length === 0 ? 'buy' : 'talk');
  const [amount,setAmount]=useState('1');
  const count=Number(amount),validCount=Number.isSafeInteger(count)&&count>0;
  const drag = useDraggable<HTMLElement>();
  if (!npc) return null;
  const displayName = npcDisplayName(npcId, npc.name);

  return (
    <section ref={drag.ref} className={`pv-panel pv-ornate pv-anim-pop ${styles.panel}`} aria-label={`NPC ${displayName}`}>
      <header className="pv-titlebar" {...drag.handleProps}>
        <h2 className="pv-wintitle">{displayName}</h2>
        <button type="button" className="pv-close" onClick={onClose} aria-label="Fechar" title="Fechar">×</button>
      </header>

      <div className={styles.identity}>
        <span className={styles.portrait} aria-hidden="true">{displayName.trim().charAt(0).toUpperCase()}</span>
        <div>
          <strong>{displayName}</strong>
          <small>{npc.pweb?.stage?mapNamePtBr(npc.pweb.stage):'Morador'}{npc.level !== null ? ` · nível ${npc.level}` : ''}{isShop ? ' · Mercador' : ''}</small>
        </div>
      </div>

      <nav className="pv-tabs" role="tablist" aria-label="Ações do NPC">
        <button type="button" role="tab" aria-selected={tab === 'talk'} onClick={() => setTab('talk')}>Conversa{quests.length > 0 && <span className={styles.dot}>{quests.length}</span>}</button>
        {isShop && <button type="button" role="tab" aria-selected={tab === 'buy'} onClick={() => setTab('buy')}>Comprar</button>}
        {isShop && <button type="button" role="tab" aria-selected={tab === 'sell'} onClick={() => setTab('sell')}>Vender{sellable.length > 0 && <span className={styles.dot}>{sellable.length}</span>}</button>}
        {isRepairShop&&<button type="button" role="tab" aria-selected={tab==='repair'} onClick={()=>setTab('repair')}>Reparar{repairable.length>0&&<span className={styles.dot}>{repairable.length}</span>}</button>}
        {isWarehouse&&<button type="button" role="tab" aria-selected={tab==='warehouse'} onClick={()=>setTab('warehouse')}>Armazém</button>}
      </nav>

      <div className={`pv-scroll ${styles.content}`}>
        {tab === 'talk' && <>
          {tutorial&&<div className={styles.tutorial}><h3>? {tutorial.title}</h3><p>{tutorial.offer}</p><strong>{tutorial.objective}</strong></div>}
          {npc.dialogue.length === 0
            ? null
            : npcDialoguePtBr(npcId,npc.dialogue).map((line, index) => <blockquote key={index} className={styles.speech}>{line}</blockquote>)}

          {quests.length > 0 && <h3 className={styles.sectionTitle}>Missões</h3>}
          {npc.pweb&&<>
            {npc.pweb.quests.length>0&&<details><summary>Missões relacionadas ({npc.pweb.quests.length})</summary>
              {npc.pweb.quests.map(quest=><p key={quest.id}><a href={`/reference/pweb?stage=${encodeURIComponent(npc.pweb!.stage)}&quest=${encodeURIComponent(quest.id)}`} target="_blank" rel="noreferrer">{localizeGameTextPtBr(quest.title)}</a></p>)}
            </details>}
            <a href={`/reference/pweb?stage=${encodeURIComponent(npc.pweb.stage)}`} target="_blank" rel="noreferrer">Consultar o guia da região</a>
          </>}
          <ul className={styles.rows}>
            {quests.map(quest => {
              const status = quest.state ? (quest.state.stage === 'HUNT' ? `${quest.state.kills}/${quest.goal}` : quest.state.stage === 'RETURN' ? 'pronta para entregar' : 'concluída') : `caçar ${quest.goal}`;
              return (
                <li key={quest.id} data-done={quest.state?.stage === 'DONE'}>
                  <span className={styles.rowIcon}><PvIcon name={quest.state?.stage === 'DONE' ? 'check' : 'quest'} /></span>
                  <div className={styles.rowText}>
                    <strong>{quest.title}</strong>
                    <small>{status}</small>
                    {quest.state?.stage === 'HUNT' && <div className="pv-bar pv-bar--xp" aria-hidden="true"><i style={{width: `${Math.min(100, (quest.state.kills / Math.max(1, quest.goal)) * 100)}%`}} /></div>}
                  </div>
                  {!quest.state && <button type="button" className="pv-btn pv-btn--sm pv-btn--primary" onClick={() => void onQuest?.('accept', quest.id)} disabled={busy}>Aceitar</button>}
                  {quest.state?.stage === 'RETURN' && <button type="button" className="pv-btn pv-btn--sm pv-btn--primary" onClick={() => void onQuest?.('turnIn', quest.id)} disabled={busy}>Entregar</button>}
                </li>
              );
            })}
          </ul>
          {pwebQuests.length>0&&<>
            <h3 className={styles.sectionTitle}>Jornadas e missões PWeb</h3>
            <ul className={styles.rows}>{pwebQuests.map(quest=>{
              const state=character.pwebWorldQuests?.[quest.id],progress=state?.progress??[];
              const active=quest.steps.map((step,index)=>({step,index})).find(({step,index})=>(!step.race||step.race===character.tribe)&&(progress[index]??0)<step.need);
              const repairStep=quest.id==='journey.j020'&&active?.step.type==='mechanic'&&active.step.npcIds.includes(npc.pweb?.publicId??-1)&&active.step.race===character.tribe;
              const repairItems=character.items.filter(item=>item.equipped&&item.instanceId&&item.durability&&(item.category==='WEAPON'||item.category==='ARMOR'));
              const status=state?.stage==='DONE'?'Concluída':state?.stage==='READY'?'Pronta para entregar':state?.stage==='ACTIVE'&&active?`${localizeGameTextPtBr(active.step.text)}${quest.id==='rank.3.3'&&state.targetMonsterName?` · alvo: ${localizeGameTextPtBr(state.targetMonsterName)}`:''} · ${Math.max(0,progress[active.index]??0)}/${active.step.need}`:character.level<quest.minLevel?`Requer nível ${quest.minLevel}`:quest.prerequisitesMet===false?`Conclua primeiro: ${quest.prerequisites.map(item=>localizeGameTextPtBr(item.title)).join(', ')}`:!quest.supported?'Aguardando implementação dos objetivos':quest.offer?localizeGameTextPtBr(quest.offer):`Nível ${quest.minLevel}`;
              return <li key={quest.id} data-done={state?.stage==='DONE'}>
                <span className={styles.rowIcon}><PvIcon name={state?.stage==='DONE'?'check':'quest'}/></span>
                <div className={styles.rowText}><strong>{localizeGameTextPtBr(quest.title)}</strong><small>{status}</small></div>
                {!state&&quest.giver&&quest.supported&&<button type="button" className="pv-btn pv-btn--sm pv-btn--primary" disabled={busy||character.level<quest.minLevel||quest.prerequisitesMet===false} title={character.level<quest.minLevel?`Requer nível ${quest.minLevel}`:quest.prerequisitesMet===false?`Conclua primeiro: ${quest.prerequisites.map(item=>localizeGameTextPtBr(item.title)).join(', ')}`:undefined} onClick={()=>void onPwebQuest?.('accept',quest.id,npc.pweb!.publicId,npc.pweb!.stage)}>Aceitar</button>}
                {state?.stage==='ACTIVE'&&repairStep&&<div className={styles.repairActions}>{repairItems.length===0?<small>Equipe um item reparável.</small>:repairItems.map(item=><button key={item.instanceId} type="button" className="pv-btn pv-btn--sm pv-btn--primary" disabled={busy} onClick={()=>void onRepairAttempt?.(npc.pweb!.publicId,npc.pweb!.stage,item.code,item.instanceId!)}>Reparar {itemNamePtBr(item.code,item.name)} · {item.durability!.current}/{item.durability!.max}</button>)}</div>}
                {state?.stage==='READY'&&quest.turnIn===true&&<button type="button" className="pv-btn pv-btn--sm pv-btn--primary" disabled={busy} onClick={()=>void onPwebQuest?.('turnIn',quest.id,npc.pweb!.publicId,npc.pweb!.stage)}>Entregar</button>}
              </li>;
            })}</ul>
          </>}
          {isShop && <button type="button" className="pv-btn pv-btn--block" onClick={() => setTab('buy')}><PvIcon name="shop" />Ver mercadorias</button>}
          {isWarehouse&&<button type="button" className="pv-btn pv-btn--block" onClick={()=>setTab('warehouse')}>Abrir armazém</button>}
          {npc.pweb?.services.includes('skill')&&onOpenSkills&&<button type="button" className="pv-btn pv-btn--block" onClick={onOpenSkills}>Habilidades</button>}
          {teleport&&npc.pweb?.services.includes('teleport')&&<button type="button" className="pv-btn pv-btn--block" onClick={()=>onTeleport?.(npcId,teleport.destinationStage)}>Viajar para {teleport.label}</button>}
        </>}

        {tab==='warehouse'&&<>
          <p>Armazém compartilhado entre seus personagens.</p>
          <label>Quantidade <input aria-label="Quantidade para transferir" type="number" min="1" step="1" value={amount} onChange={event=>setAmount(event.target.value)} /></label>
          <h3 className={styles.sectionTitle}>Ouro guardado: {warehouse.gold.toLocaleString('pt-BR')}</h3>
          <p>
            <button type="button" className="pv-btn pv-btn--sm" disabled={busy||!validCount||count>character.gold} onClick={()=>void onWarehouse?.(npcId,'deposit','GOLD',count)}>Guardar ouro</button>{' '}
            <button type="button" className="pv-btn pv-btn--sm" disabled={busy||!validCount||count>warehouse.gold} onClick={()=>void onWarehouse?.(npcId,'withdraw','GOLD',count)}>Retirar ouro</button>
          </p>
          <h3 className={styles.sectionTitle}>Sua bolsa</h3>
        <ul className={styles.rows}>{character.items.filter(item=>!item.equipped).map(item=><li key={item.instanceId??item.code}>
            <span className={styles.itemArt}><ItemIcon code={item.code} name={itemName(item.code)} size="slot" /></span>
            <div className={styles.rowText}><strong>{itemName(item.code)}</strong><small>×{item.qty}</small></div>
            <button type="button" className="pv-btn pv-btn--sm" disabled={busy||!validCount||count>item.qty} onClick={()=>void onWarehouse?.(npcId,'deposit',item.code,count)}>Guardar {itemName(item.code)}</button>
          </li>)}</ul>
          <h3 className={styles.sectionTitle}>Itens guardados</h3>
          {warehouse.items.length===0&&<p>O armazém está vazio.</p>}
          <ul className={styles.rows}>{warehouse.items.map(item=><li key={item.instanceId??item.code}>
            <span className={styles.itemArt}><ItemIcon code={item.code} name={itemName(item.code)} size="slot" /></span>
            <div className={styles.rowText}><strong>{itemName(item.code)}</strong><small>×{item.qty}</small></div>
            <button type="button" className="pv-btn pv-btn--sm" disabled={busy||!validCount||count>item.qty} onClick={()=>void onWarehouse?.(npcId,'withdraw',item.code,count)}>Retirar {itemName(item.code)}</button>
          </li>)}</ul>
        </>}

        {tab === 'buy' && <>
          {uniqueSold.length === 0 && <p className={styles.quiet}>Não vende nada.</p>}
          <ul className={styles.rows}>
            {uniqueSold.map(code => {
              const price = getV02LocalBuyPrice(code);
              const affordable = price !== null && character.gold >= price;
              return (
                <li key={code} data-unavailable={price === null}>
                  <span className={styles.itemArt}><ItemIcon code={code} name={itemName(code)} size="slot" /></span>
                  <div className={styles.rowText}>
                    <strong>{npc.pweb?.shop?.find(item=>item.code===code)?.name??itemName(code)}</strong>
                    <small>{code}</small>
                  </div>
                  <span className={styles.price} data-short={price !== null && !affordable}>{price !== null ? <><PvIcon name="coins" />{price.toLocaleString('pt-BR')}</> : 'sem preço'}</span>
                  {price !== null && <button type="button" className="pv-btn pv-btn--sm" onClick={() => void onTrade(npcId, 'buyItem', code, 1)} disabled={busy || !affordable} aria-label={`Comprar 1 ${itemName(code)}`}>Comprar</button>}
                </li>
              );
            })}
          </ul>
        </>}

        {tab === 'sell' && <>
          {sellable.length === 0 && <p className={styles.quiet}>Você não tem nada que {displayName} compre.</p>}
          <ul className={styles.rows}>
            {sellable.map(item => {
              const code = item.code.toUpperCase();
              const sourceSale=item.durability&&item.sourcePrice!==null&&item.sourcePrice!==undefined?calculateSourceSellPrice({price:item.sourcePrice,current:item.durability.current,max:item.durability.max}):null;
              const shownPrice=sourceSale?.status==='SOURCE_SELL_PRICE_CALCULATED'?sourceSale.sellPrice:getV02LocalSellPrice(code);
              return (
                <li key={item.instanceId??item.code}>
                  <span className={styles.itemArt}><ItemIcon code={code} name={itemName(code)} size="slot" /></span>
                  <div className={styles.rowText}>
                    <strong>{itemName(code)} <em>×{item.qty}</em></strong>
                    <small>{code}</small>
                  </div>
                  <span className={styles.price}><PvIcon name="coins" />{shownPrice??'—'}</span>
                  <button type="button" className="pv-btn pv-btn--sm" onClick={() => void onTrade(npcId, 'sellItem', item.code, 1,item.instanceId)} disabled={busy} aria-label={`Vender 1 ${itemName(code)}`}>Vender</button>
                </li>
              );
            })}
          </ul>
        </>}

        {tab==='repair'&&isRepairShop&&<>
          {repairable.length===0&&<p className={styles.quiet}>Não há equipamento danificado para reparar.</p>}
          <ul className={styles.rows}>{repairable.map(item=>{
            const cost=calculateSourceRepairCost({price:item.sourcePrice!,current:item.durability!.current,max:item.durability!.max});
            const fee=cost.status==='SOURCE_REPAIR_COST_CALCULATED'&&typeof cost.cost==='number'?cost.cost:null;
            const affordable=fee!==null&&character.gold>fee;
            return <li key={item.instanceId}>
              <span className={styles.itemArt}><ItemIcon code={item.code} name={itemName(item.code)} size="slot"/></span>
              <div className={styles.rowText}><strong>{itemNamePtBr(item.code,item.name)}</strong><small>Durabilidade {item.durability!.current}/{item.durability!.max}</small></div>
              <span className={styles.price}><PvIcon name="coins"/>{fee??'—'}</span>
              <button type="button" className="pv-btn pv-btn--sm" disabled={busy||!affordable} onClick={()=>void onRepairItem?.(npcId,item.code,item.instanceId!)}>{affordable?'Reparar':fee===null?'Indisponível':'Ouro insuficiente'}</button>
            </li>;
          })}</ul>
        </>}
      </div>

      <footer className={styles.footer}>
        <span className={styles.gold}><PvIcon name="coins" />{character.gold.toLocaleString('pt-BR')} ouro</span>
        {isShop && <small>Equipamentos: venda ajustada à durabilidade</small>}
      </footer>
    </section>
  );
}
