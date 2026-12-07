'use client';

import {useEffect, useState, useRef, type ReactNode} from 'react';
import {useDraggable} from '../lib/ui/use-draggable';
import {HOTBAR_DRAG_MIME, writeHotbarDrag} from '../lib/ui/hotbar';
import PlayableV01, {type ResourceGrant} from './PlayableV01';
import {NPC_WORLD_PLACEMENTS} from '../lib/playable-v01/npc-placements';
import {tutorialNpcTarget} from '../lib/gameplay/tutorial-navigation.mjs';
import {TutorialGuide} from './TutorialGuide';
import {NpcPanel} from './NpcPanel';
import {CharacterHall, type HallCharacter} from './CharacterHall';
import {AdminPanel} from './AdminPanel';
import {LocalPartyPanel} from './LocalPartyPanel';
import AuthPanel, {type AuthMode} from './AuthPanel';
import {CLASS_ICON, PvIcon, PvSigil, type PvIconName} from './ui/PvIcon';
import {expProgress, MAX_CHARACTER_LEVEL} from '../lib/ui/exp-progress';
import {monsterNameFromId} from '../lib/ui/monster-name';
import styles from './PlayableV02Gate.module.css';
import {LOCAL_CLASS_IDS, LOCAL_STAT_KEYS, LOCAL_TRIBES, type LocalCharacter, type LocalStatKey} from '../lib/local-character-rules';
import {computePlayerStats} from '../lib/gameplay/skilled-player-stats.mjs';
import {QUEST_10_STATE} from '../lib/gameplay/quest-source.mjs';
import {LOW_LEVEL_QUESTS} from '../lib/gameplay/low-level-quests-source.mjs';
import {SKILL_MAX_POINT} from '../lib/gameplay/skills-source.mjs';
import {classSkills,skillLearningCheck} from '../lib/gameplay/class-skills.mjs';
import {currentPwebTutorial} from '../lib/gameplay/pweb-initial-tutorial.mjs';
import {npcDisplayName} from '../lib/playable-v01/npc-display-names';
import {CLASS_NAME_PT_BR,localizeGameTextPtBr,itemNamePtBr} from '../lib/ui/localization-pt-br';
import type {FieldSpawn} from '../lib/playable-v01/field-spawns';

const STAT_LABEL: Record<LocalStatKey, string> = {str: 'Força', spirit: 'Espírito', talent: 'Talento', dex: 'Agilidade', health: 'Saúde'};

// Portão de entrada do mundo: login → seleção de personagem → criação → mundo.
// Dados vêm de /api/local-account (arquivo local). Nada aqui fala com o servidor Priston.

const CLASS_LABEL: Record<(typeof LOCAL_CLASS_IDS)[number], string> = {
  fighter: CLASS_NAME_PT_BR.fighter,
  mechanician: CLASS_NAME_PT_BR.mechanician,
  archer: CLASS_NAME_PT_BR.archer,
  pikeman: CLASS_NAME_PT_BR.pikeman,
  knight: CLASS_NAME_PT_BR.knight,
  atalanta: CLASS_NAME_PT_BR.atalanta,
  priestess: CLASS_NAME_PT_BR.priestess,
  magician: CLASS_NAME_PT_BR.magician,
};
const TRIBE_LABEL: Record<(typeof LOCAL_TRIBES)[number], string> = {tempskron: 'Tempskron', morion: 'Morion'};

type Screen = 'login' | 'select' | 'create' | 'play';
/** Personagem recebido do servidor: dados gravados + equipamento e itens resolvidos. */
const LOW_QUEST_STAGE_TEXT = {HUNT: 'em andamento', RETURN: 'pronta para entregar', DONE: 'concluída'} as const;
const QUEST_DEFAULT_TARGET = QUEST_10_STATE.defaultTarget;
const QUEST_STAGE_TEXT: Record<'TALK' | 'HUNT' | 'RETURN' | 'DONE', string> = {
  TALK: 'falar com Ray',
  HUNT: 'derrotar Omega (padrão, variante a confirmar)',
  RETURN: 'voltar a Ray',
  DONE: 'concluída',
};
function questText(quest: LocalCharacter['quest']): string {
  if (!quest) return 'não aceita';
  return quest.stage === 'HUNT' ? `${QUEST_STAGE_TEXT.HUNT} ${quest.kills}/${QUEST_10_STATE.killGoal}` : QUEST_STAGE_TEXT[quest.stage];
}

/** Tom do aviso rápido: perigo (morte, recusa, falha), conquista (nível, compra, missão) ou neutro. */
function toastTone(text: string): {tone: 'danger' | 'good' | 'info'; icon: PvIconName} {
  if (/Morreu|não |Não |recusad|sem resposta|inválid/i.test(text)) return {tone: 'danger', icon: /Morreu/.test(text) ? 'skull' : 'alert'};
  if (/LEVEL UP|Comprou|Vendeu|Equipado|entregue|aprendida|Renasceu|aceita|drop/i.test(text)) return {tone: 'good', icon: 'sparkle'};
  return {tone: 'info', icon: 'log'};
}

/** Versão mostrada no canto da tela de entrada, como nos clientes antigos. */
const CLIENT_VERSION = '0.2.5';

/** Ficha do personagem: janela arrastável pela barra de título. */
function SheetWindow({title, onClose, tabs, footer, children}: {title: string; onClose: () => void; tabs?: ReactNode; footer?: ReactNode; children: ReactNode}) {
  const {ref, handleProps} = useDraggable<HTMLElement>();
  return (
    <aside ref={ref} className={`pv-panel pv-ornate pv-anim-pop ${styles.sheet}`} aria-label="Ficha do personagem">
      <header className="pv-titlebar" {...handleProps}>
        <h2 className="pv-wintitle">{title}</h2>
        <button type="button" className="pv-close" onClick={onClose} aria-label="Fechar ficha" title="Fechar (C)">×</button>
      </header>
      {tabs}
      <div className={`pv-scroll ${styles.sheetBody}`}>{children}</div>
      {footer && <footer className={styles.sheetFooter}>{footer}</footer>}
    </aside>
  );
}

const SHEET_TABS = [{id: 'status', label: 'Status'}, {id: 'skills', label: 'Skills'}, {id: 'quests', label: 'Missões'}] as const;

type CharacterView = LocalCharacter & {
  equipment: {weapon: {min: number; max: number} | null; armorDefence: number; attackRating?: number; critical?: number};
  items: readonly {code: string; name: string; category: string | null; qty: number; equipped: boolean;instanceId?:string;durability?:{current:number;max:number};sourcePrice?:number|null}[];
};
export type Account = {username: string; characters: CharacterView[]; role?: 'admin';warehouse?:{gold:number;items:{code:string;qty:number;instanceId?:string;durability?:{current:number;max:number}}[]}};
type ApiResult = {ok: true; account: Account} | {ok: false; error: string};
type AwardApiResult =
  | {ok: true; account: Account; characterId: string; gained: number; levelUp: boolean; completedWorldQuest?:string; drop: {kind: 'none'} | {kind: 'gold'; amount: number} | {kind: 'item'; code: string; name: string};eventDrop:{kind:'none'}|{kind:'gold';amount:number}|{kind:'item';code:string;name:string}}
  | {ok: false; error: string};

async function callApi(body: Record<string, unknown>): Promise<ApiResult> {
  try {
    const response = await fetch('/api/local-account', {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify(body),
    });
    return (await response.json()) as ApiResult;
  } catch {
    return {ok: false, error: 'Sem resposta do servidor local.'};
  }
}

export default function PlayableV02Gate({skillQA=false}:{skillQA?:boolean}={}) {
  const [screen, setScreen] = useState<Screen>('login');
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [account, setAccount] = useState<Account | null>(null);
  const [active, setActive] = useState<CharacterView | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  /** Nome mostrado na animação de boas-vindas entre o login e a seleção de personagens. */
  const [welcome, setWelcome] = useState<string | null>(null);
  const [lastGain, setLastGain] = useState<string | null>(null);
  const [resourceGrant, setResourceGrant] = useState<ResourceGrant | null>(null);
  const [npcOpen, setNpcOpen] = useState<string | null>(null);
  useEffect(() => {
    const closeNpc = () => setNpcOpen(null);
    window.addEventListener('prisonidle:world-action', closeNpc);
    return () => window.removeEventListener('prisonidle:world-action', closeNpc);
  }, []);
  const [hudOpen, setHudOpen] = useState(false);
  const [sheetTab, setSheetTab] = useState<'status' | 'skills' | 'quests'>('status');
  const [adminOpen, setAdminOpen] = useState(false);
  // botão "Personagem" da barra do HUD e tecla C (PlayableV02Screen) abrem e fecham a ficha
  useEffect(() => {
    const toggle = () => {setHudOpen(open => !open);void pwebTutorialEvent('ui','status');};
    window.addEventListener('padavium:toggle-sheet', toggle);
    return () => window.removeEventListener('padavium:toggle-sheet', toggle);
  }, [account,active,password]);

  const requestQueue=useRef<Promise<unknown>>(Promise.resolve());
  function queuedRequest(body:Record<string,unknown>){
    const task=requestQueue.current.then(async()=>{
      const response=await fetch('/api/local-account',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
      return response.json();
    });
    requestQueue.current=task.catch(()=>undefined);return task;
  }
  const tutorialId=active?currentPwebTutorial(active.pwebTutorial,active.level)?.id:undefined;
  const learnedSkills=JSON.stringify(active?.skillLevels??{});
  useEffect(()=>{if(screen==='play'&&tutorialId)void pwebTutorialEvent('sync');},[screen,active?.id,tutorialId,learnedSkills]);

  // ouro, poção, compra e venda: o servidor decide tudo; a tela só mostra o resultado
  async function economy(body: Record<string, unknown>): Promise<{ok: true; account: Account; gold: number; restored?: {hp: number; mp: number; sp: number}; expLost?: number; goldLost?: number;summon?:{itemCode:string;kind:string;name:string;petLevel:number;damage:number[];attackRating:number;defence:number;maxHp:number;absorption:number;attackRange:number;durationMs:number}} | {ok: false; error: string}> {
    if (!account || !active) return {ok: false, error: 'Sem personagem ativo.'};
    const result = await queuedRequest({username:account.username,password,characterId:active.id,...body}) as {ok:true;account:Account;gold:number;restored?:{hp:number;mp:number;sp:number};expLost?:number;goldLost?:number;summon?:{itemCode:string;kind:string;name:string;petLevel:number;damage:number[];attackRating:number;defence:number;maxHp:number;absorption:number;attackRange:number;durationMs:number}}|{ok:false;error:string};
    if (result.ok) {
      setAccount(result.account);
      const updated = result.account.characters.find(entry => entry.id === active.id);
      if (updated) setActive(updated);
    }
    return result;
  }

  async function pwebTutorialEvent(kind:string,value='',stageSlug='',targetMonsterId='',spawnInstanceId=''){
    if(!account||!active)return false;
    try{
      const result=await economy({action:'pwebTutorial',tutorialAction:kind,value,stageSlug,targetMonsterId,spawnInstanceId});
      if(!result.ok&&kind==='auto-hunt')setLastGain(`Caça automática não confirmada: ${result.error}`);
      return result.ok;
    }catch{setLastGain('Missão: sem resposta do servidor.');window.dispatchEvent(new Event('prisonidle:tutorial-auto-stop'));return false;}
  }

  async function equipAction(action: 'equipItem' | 'unequipItem', code: string,instanceId?:string) {
    setBusy(true);
    try {
      const result = await economy({action, code,instanceId});
      setLastGain(result.ok ? (action === 'equipItem' ? `Equipado: ${code}` : `Desequipado: ${code}`) : `Não foi possível: ${result.error}`);
    } catch {
      setLastGain('Não foi possível: sem resposta do servidor local.');
    } finally {
      setBusy(false);
    }
  }

  async function usePotion(code: string,source:'hotbar'|'quick'|'inventory'='inventory') {
    setBusy(true);
    try {
      const result = await economy({action: 'usePotion', code,fromHotbar:source==='hotbar'});
      if (!result.ok) return setLastGain(`Poção não usada: ${result.error}`);
      setResourceGrant({id: Date.now(), code, hp: result.restored?.hp, mp: result.restored?.mp, sp: result.restored?.sp});
    } catch {
      setLastGain('Poção não usada: sem resposta do servidor local.');
    } finally {
      setBusy(false);
    }
  }

  async function useCrystal(code:string){
    setBusy(true);
    try{
      const result=await economy({action:'useCrystal',code});
      if(!result.ok)return setLastGain(`Cristal não invocado: ${result.error}`);
      if(result.summon){window.dispatchEvent(new CustomEvent('prisonidle:summon-crystal',{detail:result.summon}));setLastGain(`${result.summon.name} invocado · duração ${Math.round(result.summon.durationMs/1000)} s.`);}
    }catch{setLastGain('Cristal não invocado: sem resposta do servidor local.');}
    finally{setBusy(false);}
  }

  async function trade(npcId: string, action: 'buyItem' | 'sellItem', code: string, qty: number,instanceId?:string) {
    setBusy(true);
    try {
      const result = await economy({action, code, qty, npcId,instanceId});
      setLastGain(result.ok ? (action === 'buyItem' ? `Comprou ${qty} ${code} · ouro ${result.gold}` : `Vendeu ${qty} ${code} · ouro ${result.gold}`) : `Negócio recusado: ${result.error}`);
    } catch {
      setLastGain('Negócio recusado: sem resposta do servidor local.');
    } finally {
      setBusy(false);
    }
  }

  async function repairAtNpc(npcId:string,code:string,instanceId:string){
    setBusy(true);
    try{
      const result=await economy({action:'repairEquipment',npcId,code,instanceId});
      setLastGain(result.ok?`Reparou ${code} · ouro ${result.gold}`:`Reparo recusado: ${result.error}`);
    }catch{setLastGain('Reparo recusado: sem resposta do servidor local.');}finally{setBusy(false);}
  }

  async function moveWarehouse(npcId:string,direction:'deposit'|'withdraw',code:string,qty:number){
    setBusy(true);
    try{
      const result=await economy({action:'warehouseTransfer',npcId,direction,code,qty,operationId:crypto.randomUUID()});
      setLastGain(result.ok?(direction==='deposit'?'Guardado no armazém.':'Retirado do armazém.'):`Armazém: ${result.error}`);
    }catch{setLastGain('Armazém: sem resposta do servidor local.');}finally{setBusy(false);}
  }

  // criação
  const [name, setName] = useState('');
  const [tribe, setTribe] = useState<(typeof LOCAL_TRIBES)[number]>('tempskron');
  const [classId, setClassId] = useState<(typeof LOCAL_CLASS_IDS)[number]>('fighter');
  const [face, setFace] = useState(1);
  const [gender, setGender] = useState<'male' | 'female'>('male');

  async function submitAuth(nextMode: AuthMode, values: {username: string; password: string}) {
    setMode(nextMode);
    setUsername(values.username);
    setPassword(values.password);
    setBusy(true);
    setError('');
    const result = await callApi({action: nextMode, username: values.username, password: values.password});
    setBusy(false);
    if (!result.ok) return setError(result.error);
    setAccount(result.account);
    // animação de saída do cartão + boas-vindas antes de abrir a seleção
    setWelcome(result.account.username);
    await new Promise(resolve => window.setTimeout(resolve, 1500));
    setWelcome(null);
    setScreen('select');
  }

  async function submitCreate() {
    setBusy(true);
    setError('');
    const result = await callApi({action: 'createCharacter', username, password, name, tribe, classId, face, gender});
    setBusy(false);
    if (!result.ok) return setError(result.error);
    setAccount(result.account);
    setName('');
    setFace(1);
    setGender('male');
    setScreen('select');
  }

  /** Arma e armadura equipadas (categorias WEAPON e ARMOR do inventário), para o modelo do slot. */
  function hallCharacters(characters: readonly CharacterView[]): HallCharacter[] {
    return characters.map(character => ({
      id: character.id,
      name: character.name,
      classId: character.classId,
      classLabel: CLASS_LABEL[character.classId],
      face:character.face,
      tribeLabel: TRIBE_LABEL[character.tribe],
      level: character.level,
      exp: character.exp,
      gold: character.gold,
      weaponCode: character.items.find(item => item.equipped && item.category === 'WEAPON')?.code ?? null,
      armorCode: character.items.find(item => item.equipped && item.category === 'ARMOR' && /^DA1\d\d$/.test(item.code))?.code ?? null,
    }));
  }

  function enter(character: CharacterView) {
    setActive(character);
    setLastGain(null);
    setScreen('play');
  }

  // Morte de um mob de campo: o servidor calcula e grava a EXP; a tela só mostra o resultado.
  async function awardKill(spawn: FieldSpawn,stageSlug='',spawnInstanceId='') {
    if (!account || !active) return;
    window.dispatchEvent(new CustomEvent('prisonidle:tutorial-award',{detail:{pending:true}}));
    try {
      const result=await queuedRequest({action:'awardExp',username:account.username,password,characterId:active.id,monsterId:spawn.monsterId,pwebMonsterId:spawn.pwebMonsterId,stageSlug,spawnInstanceId}) as AwardApiResult;
      if (!result.ok){window.dispatchEvent(new Event('prisonidle:tutorial-auto-stop'));return setLastGain(`EXP não creditada: ${result.error}`);}
      setAccount(result.account);
      const updated = result.account.characters.find(entry => entry.id === result.characterId);
      if (updated) setActive(updated);
      const drops=[result.drop,result.eventDrop].map(drop=>drop.kind==='item'?`drop: ${itemNamePtBr(drop.code,drop.name)}`:drop.kind==='gold'?`${drop.amount} ouro`: '').filter(Boolean);
      const dropText=drops.length?` · ${drops.join(' · ')}`:'';
      setLastGain(`+${result.gained} EXP · ${monsterNameFromId(spawn.monsterId) ?? spawn.folder}${result.levelUp ? ' · LEVEL UP!' : ''}${dropText}${result.completedWorldQuest?` · missão ${result.completedWorldQuest} concluída`:''}`);
    } catch {
      setLastGain('EXP não creditada: sem resposta do servidor local.');
      window.dispatchEvent(new Event('prisonidle:tutorial-auto-stop'));
    }finally{window.dispatchEvent(new CustomEvent('prisonidle:tutorial-award',{detail:{pending:false}}));}
  }

  function recordSkillTargetEvent(kind:'skill-hit'|'skill-affect'|'skill-convert'|'skill-summon-kill'|'skill-mark',spawn:FieldSpawn,skillCode:string,stageSlug='',spawnInstanceId=''){
    const objectives=kind==='skill-hit'?['kill','hit','hp-hit','undead-hit']:kind==='skill-affect'?['affect']:kind==='skill-summon-kill'?['summon-kill']:kind==='skill-mark'?['mark-kill']:['convert'];
    const tracked=Object.values(active?.pwebWorldQuests??{}).some(quest=>quest.stage==='ACTIVE'&&(quest.progress[0]??0)>=1&&quest.skillCode===skillCode&&objectives.includes(quest.skillObjectiveType??''));
    if(tracked)void pwebTutorialEvent(kind,skillCode,stageSlug,spawn.pwebMonsterId??'',spawnInstanceId);
  }

  function openMerchant() {
    const npcId=tutorialNpcTarget('tutorial.07-loja',active?.tribe);
    if(npcId)window.dispatchEvent(new CustomEvent('prisonidle:npc-interact',{detail:{npcId}}));
  }

  // Missão Quest_10State: o servidor valida cada passo; a tela só envia a ação e mostra o resultado
  async function questStep(action: 'accept' | 'talk' | 'turnIn') {
    setBusy(true);
    try {
      const result = await economy({action: 'quest', questAction: action, target: action === 'accept' ? QUEST_DEFAULT_TARGET : undefined});
      setLastGain(result.ok ? `Missão: ${action === 'accept' ? 'aceita' : action === 'talk' ? 'Ray informou o alvo' : 'entregue; bônus de atributos recalculado'}` : `Missão: ${result.error}`);
    } catch {
      setLastGain('Missão: sem resposta do servidor local.');
    } finally {
      setBusy(false);
    }
  }

  // Skills do Fighter: aprender ou subir gasta 1 ponto de skill; o servidor valida nível, pontos e máximo
  async function learnSkillStep(skillCode: string) {
    setBusy(true);
    try {
      const result = await economy({action: 'learnSkill', skillCode});
      setLastGain(result.ok ? 'Skill aprendida · 1 ponto gasto' : `Skill: ${result.error}`);
    } catch {
      setLastGain('Skill: sem resposta do servidor local.');
    } finally {
      setBusy(false);
    }
  }

  // Missões de baixo nível (HaQuest): aceitar e entregar; o servidor valida e entrega os itens do texto do source
  async function lowQuestStep(questAction: 'accept' | 'turnIn', questId: string) {
    setBusy(true);
    try {
      const result = await economy({action: 'lowQuest', questAction, questId});
      setLastGain(result.ok ? (questAction === 'accept' ? 'Missão aceita' : 'Missão entregue · itens recebidos') : `Missão: ${result.error}`);
    } catch {
      setLastGain('Missão: sem resposta do servidor local.');
    } finally {
      setBusy(false);
    }
  }

  async function pwebWorldQuestStep(questAction:'accept'|'journal-accept'|'turnIn'|'complete',questId:string,npcId:number,stageSlug:string){
    setBusy(true);
    try{
      const result=await economy({action:'pwebWorldQuest',questAction,questId,npcId,stageSlug});
      setLastGain(result.ok?(questAction==='accept'||questAction==='journal-accept'?'Missão PWeb aceita.':`Missão PWeb concluída · recompensa recebida.`):`Missão: ${result.error}`);
    }catch{setLastGain('Missão: sem resposta do servidor local.');}
    finally{setBusy(false);}
  }

  async function pwebRepairAttempt(npcId:number,stageSlug:string,code:string,instanceId:string){
    setBusy(true);
    try{
      const before=active?.inventory.find(item=>item.instanceId===instanceId);
      const result=await economy({action:'pwebTutorial',tutorialAction:'repair-attempt',value:`pweb-${npcId}`,stageSlug,itemCode:code,instanceId});
      if(!result.ok){setLastGain(`Reparo: ${result.error}`);return;}
      const updated=result.account.characters.find(entry=>entry.id===active?.id);
      const completed=active?.pwebWorldQuests?.['journey.j020']?.stage!=='DONE'&&updated?.pwebWorldQuests?.['journey.j020']?.stage==='DONE';
      const after=updated?.inventory.find(item=>item.instanceId===instanceId),repaired=!!before?.durability&&!!after?.durability&&after.durability.current>before.durability.current;
      setLastGain(`${repaired?'Item reparado':'Item já estava inteiro; tentativa registrada'}${completed?' · missão Arma cega não corta concluída e recompensa recebida':''}.`);
    }catch{setLastGain('Reparo: sem resposta do servidor local.');}
    finally{setBusy(false);}
  }

  async function completeJournalWorldQuest(questId:string){await pwebWorldQuestStep('complete',questId,0,'');}

  // Morte: o servidor consome Rebirth Scroll se houver; a penalidade só é aplicada no respawn (ContGameExp)
  async function playerDied() {
    const hadScroll = !!active?.inventory.some(item => item.code === 'BI104' && !item.equipped && item.qty > 0);
    try {
      const result = await economy({action: 'death'});
      if (!result.ok) {setLastGain(`Morte não registrada: ${result.error}`);return false;}
      setLastGain(hadScroll ? 'Morreu · Pergaminho de Renascimento usado, sem perda' : 'Morreu · aguarde Ressurreição ou escolha renascer');
      return true;
    } catch {
      setLastGain('Morte não registrada: sem resposta do servidor local.');
      return false;
    }
  }

  async function playerRespawned() {
    try {
      const result = await economy({action: 'respawn', respawnMode: 'town'});
      if (!result.ok) {setLastGain(`Respawn sem registro: ${result.error}`);return false;}
      const lost = (result.expLost ?? 0) > 0 || (result.goldLost ?? 0) > 0;
      setLastGain(lost ? `Renasceu · -${result.expLost ?? 0} EXP · -${result.goldLost ?? 0} ouro` : 'Renasceu sem perda');
      return true;
    } catch {
      setLastGain('Respawn sem registro: sem resposta do servidor local.');
      return false;
    }
  }

  function logout() {
    setAccount(null);
    setActive(null);
    setPassword('');
    setError('');
    setScreen('login');
  }

  // gasta 1 ponto de atributo no servidor local; a tela recebe o personagem atualizado
  async function spendPoint(stat: LocalStatKey) {
    if (!account || !active) return;
    setBusy(true);
    try {
      const response = await fetch('/api/local-account', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({action: 'spendPoint', username: account.username, password, characterId: active.id, stat}),
      });
      const result = (await response.json()) as ApiResult;
      if (!result.ok) return setLastGain(`Ponto não gasto: ${result.error}`);
      setAccount(result.account);
      const updated = result.account.characters.find(entry => entry.id === active.id);
      if (updated) setActive(updated);
    } catch {
      setLastGain('Ponto não gasto: sem resposta do servidor local.');
    } finally {
      setBusy(false);
    }
  }

  const adminPanel = adminOpen && account?.role === 'admin' && (
    <AdminPanel username={account.username} password={password} selfCharacterId={active?.id ?? null} onSelfAccount={updated => { setAccount(updated); const mine = updated.characters.find(entry => entry.id === active?.id); if (mine) setActive(mine); }} onClose={() => setAdminOpen(false)}/>
  );

  if (screen === 'play' && active) {
    const stats = computePlayerStats({classId: active.classId, level: active.level, attributes: active.attributes, equipment: active.equipment,skillLevels:active.skillLevels??{}}) as ReturnType<typeof computePlayerStats>;
    const xp = expProgress(active.level, active.exp);
    const toast = lastGain ? toastTone(lastGain) : null;
    const tutorial=currentPwebTutorial(active.pwebTutorial,active.level);
    const ricartenNpcs = (NPC_WORLD_PLACEMENTS.ricarten ?? []).filter((placement):placement is typeof placement&{npcId:string}=>typeof placement.npcId==='string');
    const equippedItems = active.items.filter(item => item.equipped);
    return (
      <div className={`pv-root ${styles.worldWrap}`}>
        {skillQA&&<button style={{position:'absolute',left:250,top:8,zIndex:100}} onClick={()=>window.dispatchEvent(new Event('prisonidle:skill-qa-defeat'))}>Teste: derrotar personagem</button>}<LocalPartyPanel username={account!.username} password={password} characterId={active.id} onRevived={()=>{setLastGain('Ressuscitado pelo grupo.');void callApi({action:'login',username:account!.username,password}).then(result=>{if(result.ok){setAccount(result.account);const updated=result.account.characters.find(c=>c.id===active.id);if(updated)setActive(updated);}});}}/><PlayableV01 skillQA={skillQA} presentation="V02" onMonsterKilled={awardKill} onSkillTargetEvent={recordSkillTargetEvent} onWorldStageEntered={stage=>void pwebTutorialEvent('reach','',stage)} onTutorialEvent={(kind,value,stage)=>{if(kind==='inventory-page-switch'&&active.pwebWorldQuests?.['journey.j050']?.stage!=='ACTIVE')return;return pwebTutorialEvent(kind,value,stage);}} character={active} resourceGrant={resourceGrant} onNpcClick={(id,stage)=>{setNpcOpen(id);void pwebTutorialEvent('talk',id,stage);}} onPlayerDeath={playerDied} onPlayerRespawn={playerRespawned} bag={{items: active.items, gold: active.gold, status: lastGain}} onBagAction={(action, code,source,instanceId) => { if (action === 'usePotion') void usePotion(code,source); else if(action==='useCrystal')void useCrystal(code); else void equipAction(action, code,instanceId); }} onOpenMerchant={openMerchant} />
        <TutorialGuide character={active} busy={busy} onWorldQuestAccept={questId=>pwebWorldQuestStep('journal-accept',questId,0,'')} onWorldQuestComplete={completeJournalWorldQuest} onAction={async(kind,value)=>{setBusy(true);try{const result=await economy({action:'pwebTutorial',tutorialAction:kind,value});setLastGain(result.ok?(kind==='claim'?'Missão concluída · recompensa recebida.':'Missão selecionada.'):result.error);if(result.ok&&kind==='claim'){setNpcOpen(null);setHudOpen(false);}}catch{setLastGain('Missão: servidor indisponível.');}finally{setBusy(false);}}} onOpen={panel=>{if(panel==='status'||panel==='skills'){setSheetTab(panel);setHudOpen(true);void pwebTutorialEvent('ui',panel);}else if(panel==='inventory'){setHudOpen(false);window.dispatchEvent(new Event('prisonidle:open-inventory'));}else{setHudOpen(false);window.dispatchEvent(new Event('padavium:toggle-map'));}}}/>

        {lastGain && toast && (
          <div key={lastGain} className={styles.toast} data-tone={toast.tone} role="status" aria-live="polite">
            <span>{lastGain}</span>
          </div>
        )}
        <div className={styles.expStrip} role="progressbar" aria-label="Experiência" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(xp.percent)}
          title={xp.max ? 'Nível máximo' : `${xp.current.toLocaleString('pt-BR')} / ${xp.needed.toLocaleString('pt-BR')} EXP neste nível`}>
          <i className={styles.expFill} style={{width: `${xp.percent}%`}} />
          <span className={styles.expTicks} aria-hidden="true" />
          <span className={styles.expText}>{xp.max ? 'EXP · nível máximo' : `EXP ${xp.percent.toFixed(2)}%`}</span>
        </div>
        {adminPanel}
        {npcOpen && <NpcPanel key={npcOpen} tutorial={tutorial&&tutorialNpcTarget(tutorial.id,active.tribe)===npcOpen?{title:tutorial.title,offer:tutorial.offer,objective:tutorial.ready?'Conclua a missão no guia.':tutorial.objectives[tutorial.step]??''}:undefined} npcId={npcOpen} character={active} busy={busy} quests={Object.values(LOW_LEVEL_QUESTS).filter(quest => quest.npcId === npcOpen).map(quest => ({id: quest.id, title: localizeGameTextPtBr(quest.title), goal: quest.goal, state: active.lowQuests?.[quest.id]}))} onClose={() => setNpcOpen(null)} onTrade={trade} onRepairItem={repairAtNpc} onQuest={lowQuestStep} onPwebQuest={pwebWorldQuestStep} onRepairAttempt={pwebRepairAttempt} warehouse={account?.warehouse} onWarehouse={moveWarehouse} onTeleport={(id)=>{setNpcOpen(null);window.dispatchEvent(new CustomEvent('prisonidle:npc-teleport',{detail:{npcId:id}}));}} onOpenSkills={()=>{setNpcOpen(null);setSheetTab('skills');setHudOpen(true);}} />}

        <section className={styles.plate} aria-label={`Personagem ${active.name}`}>
          <button type="button" className={styles.portrait} data-class={active.classId} onClick={() => window.dispatchEvent(new Event('padavium:toggle-sheet'))} aria-expanded={hudOpen} title="Ficha do personagem (C)" aria-label="Ficha do personagem (C)">
            <PvIcon name={CLASS_ICON[active.classId] ?? 'sword'} />
            {active.statePoints > 0 && <span className={styles.badgeDot} aria-label={`${active.statePoints} pontos livres`}>+{active.statePoints}</span>}
          </button>
          <div className={styles.plateId}>
            <div className={styles.plateLine}>
              <span className={styles.levelBadge}>Lv {active.level}</span>
              <strong className={styles.plateName}>{active.name}</strong>
            </div>
            <span className={styles.plateClass}>{CLASS_LABEL[active.classId]} · {TRIBE_LABEL[active.tribe]}</span>
            <div className={styles.plateActions}>
              {account?.role === 'admin' && <button type="button" className="pv-btn pv-btn--sm pv-btn--danger" onClick={() => setAdminOpen(open=>!open)} aria-expanded={adminOpen} title="Administração">Admin</button>}
              <button type="button" className="pv-btn pv-btn--sm" onClick={() => setScreen('select')} title="Voltar à seleção de personagem">Trocar</button>
            </div>
          </div>
        </section>

        {hudOpen && (
          <SheetWindow title={`Personagem · ${active.name}`} onClose={() => setHudOpen(false)}
            tabs={<div className={`pv-tabs ${styles.sheetTabs}`} role="tablist" aria-label="Seções da ficha">
              {SHEET_TABS.map(tab => (
                <button key={tab.id} type="button" role="tab" aria-selected={sheetTab === tab.id} onClick={() => {setSheetTab(tab.id);if(tab.id==='skills')void pwebTutorialEvent('ui','skills');}}>
                  {tab.label}
                  {tab.id === 'status' && active.statePoints > 0 && <span className={styles.tabDot}>+{active.statePoints}</span>}
                  {tab.id === 'skills' && (active.skillPoints ?? 0) > 0 && <span className={styles.tabDot}>+{active.skillPoints}</span>}
                </button>
              ))}
            </div>}
            footer={<>
              {lastGain && <p className={styles.sheetLast}>{lastGain}</p>}
              <button type="button" className="pv-btn pv-btn--block" onClick={() => setScreen('select')}>Voltar à seleção de personagem</button>
            </>}>

            {sheetTab === 'status' && <>
            <section className={styles.sheetSection}>
              <h3>Atributos de combate</h3>
              <dl className={styles.statGrid}>
                <div><dt>Ataque</dt><dd>{stats.damageRange[0]}–{stats.damageRange[1]}</dd></div>
                <div><dt>Acerto</dt><dd>{stats.attackRating}</dd></div>
                <div><dt>Defesa</dt><dd>{stats.defence}</dd></div>
                <div><dt>Absorção</dt><dd>{stats.absorption}</dd></div>
                <div data-tone="hp"><dt>HP máx.</dt><dd>{stats.maxLife}</dd></div>
                <div data-tone="mp"><dt>MP máx.</dt><dd>{stats.maxMana}</dd></div>
                <div data-tone="sp"><dt>SP máx.</dt><dd>{stats.maxStamina}</dd></div>
                <div data-tone="gold"><dt>Ouro</dt><dd>{active.gold.toLocaleString('pt-BR')}</dd></div>
              </dl>
              <p className={styles.sheetNote}>Nível {active.level} de {MAX_CHARACTER_LEVEL} · {active.exp.toLocaleString('pt-BR')} EXP no total</p>
            </section>

            <section className={styles.sheetSection}>
              <h3>Atributos base {active.statePoints > 0 && <span className={styles.pointsTag}>{active.statePoints} pontos livres</span>}</h3>
              <ul className={styles.attrList}>
                {LOCAL_STAT_KEYS.map(key => (
                  <li key={key}>
                    <span>{STAT_LABEL[key]}</span>
                    <strong>{active.attributes[key]}</strong>
                    {active.statePoints > 0 && (
                      <button type="button" className="pv-btn pv-btn--sm pv-btn--icon" onClick={() => void spendPoint(key)} disabled={busy} aria-label={`+ ${STAT_LABEL[key]} (${active.attributes[key]})`} title={`+1 ${STAT_LABEL[key]}`}>
                        <PvIcon name="plus" />
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            </section>

            <section className={styles.sheetSection}>
              <h3>Equipado</h3>
              {equippedItems.length === 0 ? <p className={styles.sheetNote}>Nada equipado.</p> : (
                <ul className={styles.chips}>{equippedItems.map(item => <li key={item.code}>{itemNamePtBr(item.code,item.name)}</li>)}</ul>
              )}
            </section>
            </>}

            {sheetTab === 'skills' && <section className={styles.sheetSection} aria-label="Habilidades da classe">
              <h3>Habilidades · {CLASS_LABEL[active.classId]} <span className={styles.pointsTag} data-empty={(active.skillPoints ?? 0) === 0}>{active.skillPoints ?? 0} pontos</span></h3>
              <ul className={`${styles.rowList} ${styles.skillRows}`}>
                {classSkills(active.classId).map(skill => {
                  const point = active.skillLevels?.[skill.skillCode] ?? 0;
                  const check = skillLearningCheck({classId:active.classId,skill,level:active.level,skillPoints:active.skillPoints??0,skillPoints4:active.skillPoints4??0,currentPoint:point});
                  return (
                    <li key={skill.skillCode} data-locked={active.level < skill.reqLevel} data-draggable={point > 0 && !skill.passive ? 'true' : undefined}
                      draggable={point > 0 && !skill.passive} title={skill.description}
                      onDragStart={point > 0 && !skill.passive ? event => { event.dataTransfer.setData(HOTBAR_DRAG_MIME, writeHotbarDrag({entry: {kind: 'skill', code: skill.skillCode}})); event.dataTransfer.effectAllowed = 'copy'; } : undefined}>
                      <div>
                        <strong>{skill.name}</strong>
                        <small>Nível {skill.reqLevel} · Tier {skill.tier} · {skill.passive ? 'Passiva' : 'Ativa'} · {point}/{SKILL_MAX_POINT}</small>
                      </div>
                      <div className={styles.pips} aria-hidden="true">{Array.from({length: SKILL_MAX_POINT}, (_u, index) => <i key={index} data-on={index < point} />)}</div>
                      {point>0&&!skill.passive&&<button type="button" className="pv-btn pv-btn--sm" aria-label={`Usar ${skill.name}`} onClick={()=>window.dispatchEvent(new CustomEvent('prisonidle:cast-skill',{detail:{code:skill.skillCode}}))} disabled={busy||active.dead}>Usar</button>}
                      {point < SKILL_MAX_POINT && <button type="button" className="pv-btn pv-btn--sm" onClick={() => void learnSkillStep(skill.skillCode)} disabled={busy || !check.ok} title={check.ok ? 'Aprender ou subir' : check.reason}>{point ? 'Subir' : 'Aprender'}</button>}
                    </li>
                  );
                })}
              </ul>
              <p className={styles.sheetNote}>Ativas aprendidas podem ser arrastadas para F1–F8. Passivas são aplicadas automaticamente. Tier 4 usa pontos próprios: {active.skillPoints4 ?? 0} disponíveis.</p>
            </section>}

            {sheetTab === 'quests' && <>
            <section className={styles.sheetSection}>
              <h3>Missões</h3>
              <ul className={styles.rowList}>
                <li>
                  <div><strong>Quest_10State · Ray</strong><small>{questText(active.quest)}</small></div>
                  {!active.quest && <button type="button" className="pv-btn pv-btn--sm" onClick={() => void questStep('accept')} disabled={busy || active.level < QUEST_10_STATE.minLevel}>Aceitar missão (nível {QUEST_10_STATE.minLevel})</button>}
                  {active.quest?.stage === 'TALK' && <button type="button" className="pv-btn pv-btn--sm" onClick={() => void questStep('talk')} disabled={busy}>Falar com Ray</button>}
                  {active.quest?.stage === 'RETURN' && <button type="button" className="pv-btn pv-btn--sm" onClick={() => void questStep('turnIn')} disabled={busy}>Entregar a Ray</button>}
                </li>
                {Object.values(LOW_LEVEL_QUESTS).filter(quest => !quest.npcId).map(quest => {
                  const state = active.lowQuests?.[quest.id];
                  const status = state ? `${LOW_QUEST_STAGE_TEXT[state.stage]}${state.stage === 'HUNT' ? ` ${state.kills}/${quest.goal}` : ''}` : `caçar ${quest.goal}`;
                  return (
                    <li key={quest.id}>
                      <div><strong>{quest.title}</strong><small>{quest.giver} · {status}</small></div>
                      {!state && <button type="button" className="pv-btn pv-btn--sm" onClick={() => void lowQuestStep('accept', quest.id)} disabled={busy}>Aceitar</button>}
                      {state?.stage === 'RETURN' && <button type="button" className="pv-btn pv-btn--sm" onClick={() => void lowQuestStep('turnIn', quest.id)} disabled={busy}>Entregar</button>}
                    </li>
                  );
                })}
              </ul>
            </section>

            {ricartenNpcs.length > 0 && (
              <section className={styles.sheetSection}>
                <h3>Moradores de Ricarten</h3>
                <div className={styles.npcGrid}>
                  {ricartenNpcs.map(placement => (
                    <button key={placement.npcId} type="button" className="pv-btn pv-btn--sm" onClick={() => window.dispatchEvent(new CustomEvent('prisonidle:npc-interact', {detail: {npcId: placement.npcId}}))}>{npcDisplayName(placement.npcId, placement.name)}</button>
                  ))}
                </div>
              </section>
            )}
            </>}
          </SheetWindow>
        )}
      </div>
    );
  }

  if (screen === 'login') {
    return (
      <main className={`pv-root ${styles.gate} ${styles.sceneLogin}`}>
        <div className={styles.loginLayout} data-leaving={welcome ? 'true' : 'false'}>
          <section className={styles.logo} aria-label="PadaviumPT">
            <PvSigil className={styles.logoSigil} />
            <h1 className={styles.logoTitle}><span className="pv-metal">Padavium</span><em className="pv-metal">PT</em></h1>
            <p className={styles.logoSub}>— Servidor Privado —</p>
          </section>

          <div className={styles.authWrap}>
            <AuthPanel busy={busy || welcome !== null} error={error} onSubmit={submitAuth} />
          </div>
        </div>

        {welcome && (
          <div className={styles.welcome} role="status" aria-live="polite">
            <div className={`pv-panel pv-ornate ${styles.welcomeBox}`}>
              <header className="pv-titlebar"><h2 className="pv-wintitle">Conectando</h2></header>
              <div className={styles.welcomeBody}>
                <p>Conta <strong>{welcome}</strong> autenticada.</p>
                <p>Carregando lista de personagens…</p>
                <div className={`pv-bar pv-bar--xp ${styles.welcomeBar}`} aria-hidden="true"><i /></div>
              </div>
            </div>
          </div>
        )}

        <footer className={styles.loginFooter}>
          <span>PadaviumPT Client · Ver {CLIENT_VERSION}</span>
          <span>Servidor local (LAN)</span>
        </footer>
      </main>
    );
  }

  return (
    <main className={`pv-root ${styles.gate} ${styles.sceneHall}`}>
      {(screen === 'select' || screen === 'create') && account && (
        <CharacterHall
          mode={screen === 'create' ? 'create' : 'select'}
          accountName={account.username}
          characters={hallCharacters(account.characters)}
          draft={{name, gender, tribe, classId, face}}
          busy={busy}
          error={error}
          classLabels={CLASS_LABEL}
          tribeLabels={TRIBE_LABEL}
          onDraft={patch => {
            if (patch.name !== undefined) setName(patch.name);
            if (patch.gender !== undefined) setGender(patch.gender);
            if (patch.tribe !== undefined) setTribe(patch.tribe);
            if (patch.classId !== undefined) setClassId(patch.classId);
            if (patch.face !== undefined) setFace(patch.face);
          }}
          onNewCharacter={() => { setError(''); setScreen('create'); }}
          onCreate={() => void submitCreate()}
          onBack={() => { setError(''); setScreen('select'); }}
          onEnter={id => {
            const chosen = account.characters.find(character => character.id === id);
            if (chosen) enter(chosen);
          }}
          onLogout={logout}
          onAdmin={account.role === 'admin' ? () => setAdminOpen(true) : undefined}
        />
      )}
      {adminPanel}
    </main>
  );
}

