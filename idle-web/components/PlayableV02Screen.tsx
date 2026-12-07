'use client';

import {lazy, Suspense, useEffect, useMemo, useRef, useState, type CSSProperties, type DragEvent, type MouseEvent as ReactMouseEvent, type ReactNode} from 'react';
import {assignItemToHotbar, autoPlace, clearHotbarSlot, dropOnHotbar, emptyHotbar, HOTBAR_DRAG_MIME, loadHotbar, readHotbarDrag, saveHotbar, writeHotbarDrag, type HotbarEntry, type HotbarState} from '../lib/ui/hotbar';
import type {PlayableSessionSnapshot} from '../lib/playable-v01/playable-session';
import type {PlayableV02LocalPlayerVitals} from '../lib/playable-v01/playable-v02-local-combat-replay';
import {createPlayableV02CharacterConfiguration} from '../lib/playable-v01/playable-v02-character';
import {PWEB_CHARACTER_SELECTION_BOUNDARY} from '../lib/playable-v01/playable-v02-character-selection';
import {getPlayableV02VisualModeContract, type PlayableV02EnhancedProfile, type PlayableV02VisualMode} from '../lib/playable-v01/playable-v02-visual-mode';
import {PWEB_STAGE_ENHANCED_PRESETS, type PWebStageEnhancedPreset} from '../lib/pweb-stage/pweb-stage-visual-mode';
import {PWEB_V02_ACCEPTANCE_JOURNEY, PWEB_V02_CAMERA_REVIEW_TASKS, PWEB_V02_HUD_REVIEW_TASKS, readPWebUserReviewVotes, savePWebUserReviewVote, type PWebReviewIssueCategory, type PWebUserReviewStatus, type PWebUserReviewVotes} from '../lib/playable-v01/pweb-user-review';
import type {PWebSkillPreviewContext} from '../lib/playable-v01/pweb-skill-action-preview';
import type {PWebCharacterMotionSelectors} from '../lib/playable-v01/pweb-character-animation-controller';
import type {V02FacadeGroundItem} from '../lib/playable-v01/playable-v02-facade-item-replay';
import type {V02PlayableLootEvent} from '../lib/playable-v01/playable-loot-event';
import {BAG_PAGE_SIZE,GameInventory, isPotion, type BagAction, type PlayerBag} from './GameInventory';
import {V02_LOCAL_GAMEPLAY_CONFIG, V02_LOCAL_PORTAL_STAGE_SLUGS} from '../lib/playable-v01/playable-v02-local-gameplay';
import type {V02LocalMonsterAiState} from '../lib/playable-v01/playable-v02-local-monster-ai';
import {V01_SAFE_STAGE_SET} from '../lib/playable-v01/stage-catalog';
import {PWebLoadingStatus, PWebMapStatus} from './pweb-hud/PWebHudComponents';
import {forwardPWebReviewQueueKey} from '../lib/playable-v01/pweb-review-ui';
import PWebCharacterCreationDraft from './PWebCharacterCreationDraft';
import {ItemIcon} from './GameInventory';
import {PvIcon, type PvIconName} from './ui/PvIcon';
import {monsterNameFromSlug,monsterNameFromSpawn} from '../lib/ui/monster-name';
import styles from './PlayableV02.module.css';
import {SelectedActorCard} from './SelectedActorCard';
import type {ActorSelection} from '../lib/playable-v01/actor-presentation';

const PWebSkillCatalogPanel = lazy(() => import('./PWebSkillCatalogPanel'));
const V02_LOCAL_PORTAL_STAGES = V01_SAFE_STAGE_SET.filter(stage => (V02_LOCAL_PORTAL_STAGE_SLUGS as readonly string[]).includes(stage.slug));

/** Mensagens de diagnóstico do runtime (códigos PWEB_*, V0x, ossos, viewport): não vão para o registro do jogador. */
function isTechnicalMessage(text: string): boolean {
  return /PWEB|PWeb|\bV0\d|viewport|bone \d|palette|fixture|LOCAL_|weapon\d|_PARTIAL|_UNKNOWN|technical clip|Technical clip|runtime|controller|source-fixed|Target limpo/i.test(text);
}

/** Cor da linha na janela de mensagens: perigo, EXP, saque/comércio ou sistema. */
function logTone(text: string): 'bad' | 'exp' | 'loot' | 'sys' {
  if (/Morreu|não |Não |recusad|falh|sem resposta|inválid|fora do alcance/i.test(text)) return 'bad';
  if (/EXP|LEVEL UP|nível/i.test(text)) return 'exp';
  if (/Comprou|Vendeu|drop|Equipado|Desequipado|ouro|pickup|Poção|recebid/i.test(text)) return 'loot';
  return 'sys';
}

type LogTone = ReturnType<typeof logTone>;
/** Abas da janela de mensagens e os tipos de linha que cada uma mostra. */
const LOG_TABS: readonly {id: string; label: string; tones: readonly LogTone[]}[] = [
  {id: 'all', label: 'Geral', tones: ['bad', 'exp', 'loot', 'sys']},
  {id: 'combat', label: 'Combate', tones: ['bad', 'exp']},
  {id: 'items', label: 'Itens', tones: ['loot']},
  {id: 'sys', label: 'Sistema', tones: ['sys']},
];

function toggleFullscreen() {
  try {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    else document.documentElement.requestFullscreen?.().catch(() => {});
  } catch { /* navegador sem tela cheia (iOS Safari): o botão não faz nada */ }
}

/** Linhas da janela de mensagens: só os tipos da aba ativa, sempre rolada até a mais nova. */
function LogLines({entries, tones}: {entries: readonly string[]; tones: readonly LogTone[]}) {
  const listRef = useRef<HTMLOListElement>(null);
  const lines = entries.map((text, index) => ({text, index, tone: logTone(text)})).filter(line => tones.includes(line.tone));
  useEffect(() => {
    const list = listRef.current;
    if (list) list.scrollTop = list.scrollHeight;
  }, [lines.length, tones]);
  return <ol ref={listRef} className="pv-scroll">
    {entries.length === 0 && <li data-tone="sys">Bem-vindo. Segure no chão para mover e solte para parar. Duplo clique ativa marcha automática; Esc cancela. R alterna correr/andar, Z alterna a câmera, Tab mira, Espaço ataca, M abre o mapa.</li>}
    {entries.length > 0 && lines.length === 0 && <li data-tone="none">Nada nesta aba ainda.</li>}
    {lines.map(line => <li key={`${line.index}-${line.text}`} data-tone={line.tone}>{line.text}</li>)}
  </ol>;
}

/** Nome do monstro para o jogador (lib/ui/monster-name.ts): id do .inf do spawn ou slug do pacote. */
function monsterDisplayName(monster: {relation: {slug: string}; fieldSpawn: {monsterId: string;pwebMonsterId?:string;name?:string} | null} | null | undefined): string {
  if (!monster) return '';
  return monsterNameFromSpawn(monster.fieldSpawn) ?? monsterNameFromSlug(monster.relation.slug);
}

/** Barra de HP, MP ou SP: calha funda com o líquido, marcas a cada 10% e o valor no meio. */
function Gauge({kind, label, value, max, title}: {kind: 'hp' | 'mp' | 'sp'; label: string; value: number; max: number; title: string}) {
  const percent = max > 0 ? Math.max(0, Math.min(100, (value / max) * 100)) : 0;
  return (
    <div className={`${styles.gauge} ${styles[`gauge_${kind}`]} ${kind === 'hp' && percent > 0 && percent < 30 ? styles.gaugeLow : ''}`} role="progressbar" aria-label={label} aria-valuenow={Math.round(value)} aria-valuemin={0} aria-valuemax={max} title={title}>
      <i className={styles.gaugeFill} style={{width: `${percent}%`}} aria-hidden="true" />
      {/* um único span inline: o texto lido fica "HP 79/79" (o teste de navegador procura "HP <número>") */}
      <span className={styles.gaugeText}><b>{label}</b> {Math.round(value)}<small>/{max}</small></span>
    </div>
  );
}

/** Efeito ativo no personagem (buff ou debuff). `endsAt` usa o relógio de performance.now(); sem ele, dura enquanto valer. */
export type HudEffect = Readonly<{id: string; label: string; detail: string; tone: 'buff' | 'debuff'; icon: PvIconName; endsAt?: number; totalMs?: number}>;

function formatRemaining(ms: number): string {
  const seconds = Math.ceil(ms / 1000);
  return seconds >= 60 ? `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}` : `${seconds}s`;
}

/** Ícones dos efeitos ativos, embaixo do minimapa: borda verde (buff) ou vermelha (debuff), tempo restante embaixo. */
function BuffBar({effects}: {effects: readonly HudEffect[]}) {
  const timed = effects.some(effect => effect.endsAt !== undefined);
  const [now, setNow] = useState(() => performance.now());
  useEffect(() => {
    if (!timed) return;
    setNow(performance.now());
    const timer = window.setInterval(() => setNow(performance.now()), 250);
    return () => window.clearInterval(timer);
  }, [timed]);
  const visible = effects.filter(effect => effect.endsAt === undefined || effect.endsAt > now);
  if (visible.length === 0) return null;
  return (
    <ul className={styles.buffs} aria-label="Efeitos ativos">
      {visible.map(effect => {
        const remaining = effect.endsAt !== undefined ? effect.endsAt - now : null;
        const share = remaining !== null && effect.totalMs ? Math.max(0, Math.min(1, remaining / effect.totalMs)) : null;
        return (
          <li key={effect.id} className={styles.buff} data-tone={effect.tone} data-ending={remaining !== null && remaining < 4000 ? 'true' : undefined}
            title={`${effect.label}: ${effect.detail}`} aria-label={`${effect.label}${remaining !== null ? `, ${formatRemaining(remaining)}` : ''}: ${effect.detail}`}>
            <span className={styles.buffIcon}><PvIcon name={effect.icon} />{share !== null && <i style={{height: `${(1 - share) * 100}%`}} />}</span>
            {remaining !== null && <small>{formatRemaining(remaining)}</small>}
          </li>
        );
      })}
    </ul>
  );
}

export type PlayableV02PerformanceSnapshot = Readonly<{
  fps: number;
  frameMs: number;
  drawCalls: number;
  triangles: number;
  geometries: number;
  textures: number;
}>;

type Props = {
  selectedActor:ActorSelection|null;
  portraitRef:{current:HTMLDivElement|null};
  viewportRef: {current: HTMLDivElement | null};
  canvasMountRef: {current: HTMLDivElement | null};
  snapshot: PlayableSessionSnapshot | null;
  stageTitle: string;
  errorText: string | null;
  lastAction: string;
  hoverTargetId: string | null;
  currentAnimationClip: string | null;
  visualMode: PlayableV02VisualMode;
  onVisualModeChange: (mode: PlayableV02VisualMode) => void;
  enhancedProfile: PlayableV02EnhancedProfile;
  onEnhancedProfileChange: (profile: PlayableV02EnhancedProfile) => void;
  enhancedPreset: PWebStageEnhancedPreset;
  onEnhancedPresetChange: (preset: PWebStageEnhancedPreset) => void;
  performanceSnapshot: PlayableV02PerformanceSnapshot | null;
  playerVitals: PlayableV02LocalPlayerVitals;
  gold: number;
  testLocomotionState: 'STAND' | 'WALK' | 'RUN' | null;
  groundFallback: boolean;
  groundItemCount: number;
  monsterAiStates: Readonly<Record<string, V02LocalMonsterAiState>>;
  devPanel: ReactNode;
  onAttack: () => void;
  onSkillAction: (slot: number) => void;
  /** Barra de skills aprendidas (lib/gameplay/skills-source.mjs). */
  skillBar: readonly {slot: number; label: string; manaCost: number; code?: string}[];
  /** Efeitos ativos (barra de buffs). */
  effects: readonly HudEffect[];
  /** Recarga atual do ataque (golpe e skills), lida a cada quadro para a varredura nas casas. */
  readAttackRecovery: () => Readonly<{readyAt: number; durationMs: number}> | null;
  /** Chave do personagem: a barra F1–F8 é salva separada para cada um. */
  hotbarKey: string;
  onStageChange: (stage: string) => void;
  onTutorialEvent?:(kind:string,value?:string,stageSlug?:string)=>void;
  onClearTarget: () => void;
  onRecenter: () => void;
  onRetry: () => void;
  onTestDamage: () => void;
  onRespawn: () => void;
  onTestLocomotion: (state: 'STAND' | 'WALK' | 'RUN') => void;
  onMonsterResponse: () => void;
  onRequestTechnicalClip: (clipId: string) => void;
  onEquipmentChange: (equipment: {weaponCode: string | null; shieldCode: string | null; armorCode: string | null}) => void;
  onPlayerVitalsChange: (vitals: PlayableV02LocalPlayerVitals) => void;
  onGoldChange: (gold: number) => void;
  skillPreviewContext: PWebSkillPreviewContext;
  skillActionStatus: string;
  onSkillPreview: (skillCode: string, rawSkill: string, selectors: PWebCharacterMotionSelectors, clipId: string) => void;
  groundPickupRevision: number;
  lootEvents: readonly V02PlayableLootEvent[];
  onGroundItemChange: (ground: V02FacadeGroundItem | null) => void;
  bag: PlayerBag | null;
  onBagAction: (action: BagAction, code: string,source?:'hotbar'|'quick'|'inventory',instanceId?:string) => void;
  onOpenMerchant: () => void;
};

export default function PlayableV02Screen(props: Props) {
  const current = props.snapshot;
  const target = current?.selectedTarget ?? null;
  const stage = current?.stage;
  const player = current?.player;
  const characterConfiguration = player ? createPlayableV02CharacterConfiguration(player.package) : null;
  const loading = !props.errorText && current?.state !== 'READY' && current?.state !== 'ERROR';
  const [stageEvidence, setStageEvidence] = useState<{reference: string; summary: string} | null>(null);
  const [inventoryOpen, setInventoryOpen] = useState(false);
  const [inventoryPage,setInventoryPage]=useState(0);
  const inventoryPageCount=Math.max(2,Math.ceil((props.bag?.items.filter(item=>!item.equipped).length??0)/BAG_PAGE_SIZE));
  useEffect(()=>setInventoryPage(page=>Math.min(page,inventoryPageCount-1)),[inventoryPageCount]);
  useEffect(()=>{const open=()=>{setInventoryOpen(true);setSkillsOpen(false);props.onTutorialEvent?.('ui','inventory',stage?.slug);};window.addEventListener('prisonidle:open-inventory',open);return()=>window.removeEventListener('prisonidle:open-inventory',open);},[props.onTutorialEvent,stage?.slug]);
  const [skillsOpen, setSkillsOpen] = useState(false);
  const [portalsOpen, setPortalsOpen] = useState(false);
  const [skillsMounted, setSkillsMounted] = useState(false);
  // Q: usa a primeira poção da bolsa; sem poção, o servidor responde com a mensagem
  const quickPotion = () => {
    const potion = (props.bag?.items ?? []).find(item => !item.equipped && isPotion(item));
    props.onBagAction('usePotion', potion?.code ?? '','quick');
  };
  const [devPanelOpen, setDevPanelOpen] = useState(false);
  const [debugOverlayOpen, setDebugOverlayOpen] = useState(false);
  const [acceptanceMode, setAcceptanceMode] = useState(false);
  const [reviewPresentation, setReviewPresentation] = useState(false);
  const [journeyStarted, setJourneyStarted] = useState(false);
  const [reviewTaskId, setReviewTaskId] = useState('hud:1280x720');
  const [reviewVotes, setReviewVotes] = useState<PWebUserReviewVotes>({});
  const [reviewDraft, setReviewDraft] = useState<PWebUserReviewStatus | null>(null);
  const [reviewNotes, setReviewNotes] = useState('');
  const [reviewIssueCategory, setReviewIssueCategory] = useState<PWebReviewIssueCategory | ''>('');
  const [reviewMessage, setReviewMessage] = useState('');
  const [gameLog, setGameLog] = useState<string[]>([]);
  const [logTab, setLogTab] = useState('all');

  // ---- barra F1–F8 ----
  const [hotbar, setHotbar] = useState<HotbarState>(emptyHotbar);
  /** De qual personagem é a barra carregada: só grava quando bate com o atual (evita salvar a barra de um no outro). */
  const [hotbarOwner, setHotbarOwner] = useState<string | null>(null);
  const [dropTarget, setDropTarget] = useState<number | null>(null);
  const hotbarRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    setHotbar(loadHotbar(window.localStorage, props.hotbarKey) ?? emptyHotbar());
    setHotbarOwner(props.hotbarKey);
  }, [props.hotbarKey]);
  // skills aprendidas e poções que o personagem tem: as novas entram sozinhas na primeira casa livre
  const hotbarCandidates = useMemo<HotbarEntry[]>(() => {
    const skills = props.skillBar.filter(skill => skill.code).map(skill => ({kind: 'skill' as const, code: skill.code!}));
    const potions = [...new Set((props.bag?.items ?? []).filter(item => !item.equipped && item.qty > 0 && isPotion(item)).map(item => item.code))].map(code => ({kind: 'item' as const, code}));
    return [...skills, ...potions];
  }, [props.skillBar, props.bag?.items]);
  const hotbarReady = hotbarOwner === props.hotbarKey;
  useEffect(() => {
    if (hotbarReady) setHotbar(state => autoPlace(state, hotbarCandidates));
  }, [hotbarReady, hotbarCandidates]);
  useEffect(() => {
    if (hotbarReady) saveHotbar(window.localStorage, props.hotbarKey, hotbar);
  }, [hotbarReady, props.hotbarKey, hotbar]);
  const activateSlot = (index: number) => {
    const entry = hotbar.slots[index];
    if (!entry || !props.playerVitals.alive) return;
    if (entry.kind === 'skill') {
      const skill = props.skillBar.find(candidate => candidate.code === entry.code);
      if (skill) props.onSkillAction(skill.slot);
      return;
    }
    const stack = (props.bag?.items ?? []).find(item => item.code === entry.code && !item.equipped && item.qty > 0);
    if (stack && isPotion(stack)) props.onBagAction('usePotion', stack.code,'hotbar');
  };
  const activateSlotRef = useRef(activateSlot);
  activateSlotRef.current = activateSlot;
  // varredura da recarga: golpe e skills dividem o intervalo do ataque; escreve direto no DOM a cada quadro
  const readRecoveryRef = useRef(props.readAttackRecovery);
  readRecoveryRef.current = props.readAttackRecovery;
  useEffect(() => {
    let raf = 0, lastShare = -1;
    const tick = () => {
      const root = hotbarRef.current;
      const recovery = readRecoveryRef.current();
      const remaining = recovery && recovery.durationMs > 0 ? Math.max(0, recovery.readyAt - performance.now()) : 0;
      const share = remaining > 0 && recovery ? Math.round(Math.min(1, remaining / recovery.durationMs) * 200) / 200 : 0;
      if (root) {
        if (share !== lastShare) {
          root.style.setProperty('--cd', String(share));
          root.dataset.cooling = share > 0 ? 'true' : 'false';
          lastShare = share;
        }
        const text = remaining >= 100 ? (remaining / 1000).toFixed(1) : '';
        root.querySelectorAll<HTMLElement>('[data-cd-text]').forEach(node => { if (node.textContent !== text) node.textContent = text; });
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);
  const reviewTasks = useMemo(() => [
    ...PWEB_V02_HUD_REVIEW_TASKS.map(item => ({id: `hud:${item.id}`, label: `HUD · ${item.label}`})),
    ...PWEB_V02_CAMERA_REVIEW_TASKS.map(item => ({id: `camera:${item.id}`, label: `Camera · ${item.label}`})),
    ...PWEB_V02_ACCEPTANCE_JOURNEY.map((item, index) => ({id: `journey:${item.id}`, label: `Journey ${index + 1}/${PWEB_V02_ACCEPTANCE_JOURNEY.length} · ${item.label}`})),
  ], []);
  const activeJourneyIndex = PWEB_V02_ACCEPTANCE_JOURNEY.findIndex(item => `journey:${item.id}` === reviewTaskId);
  const activeReviewTask = reviewTasks.find(item => item.id === reviewTaskId) ?? reviewTasks[0];
  const visualModeContract = getPlayableV02VisualModeContract(props.visualMode, props.enhancedProfile);
  const monsterAiSummary = Object.entries(props.monsterAiStates).reduce<Record<string, number>>((counts, [, state]) => {
    counts[state] = (counts[state] ?? 0) + 1;
    return counts;
  }, {});
  const changeEnhancedProfile = (key: keyof PlayableV02EnhancedProfile, value: number) =>
    props.onEnhancedProfileChange({...props.enhancedProfile, [key]: value});
  useEffect(() => {
    setReviewVotes(readPWebUserReviewVotes(window.localStorage));
    const params = new URLSearchParams(window.location.search);
    setAcceptanceMode(params.get('acceptance') === '1');
    setReviewPresentation(params.get('reviewUI') === '1');
    const requestedTask = params.get('reviewItem');
    const requestedJourney = params.get('journeyStep');
    if (requestedJourney && PWEB_V02_ACCEPTANCE_JOURNEY.some(item => item.id === requestedJourney)) {
      setReviewTaskId(`journey:${requestedJourney}`);
      setJourneyStarted(true);
    } else if (requestedTask && reviewTasks.some(item => item.id === requestedTask)) setReviewTaskId(requestedTask);
    if (params.get('journey') === '1') setJourneyStarted(true);
  }, [reviewTasks]);
  useEffect(() => {
    // o registro do jogador mostra só eventos de jogo; mensagens técnicas do runtime ficam no overlay F3
    if (!props.lastAction || isTechnicalMessage(props.lastAction)) return;
    setGameLog(current => current[current.length - 1] === props.lastAction ? current : [...current, props.lastAction].slice(-40));
  }, [props.lastAction]);
  useEffect(() => {
    // avisos do servidor (EXP, compra, morte) também entram na janela de mensagens
    const status = props.bag?.status;
    if (!status) return;
    setGameLog(current => current[current.length - 1] === status ? current : [...current, status].slice(-40));
  }, [props.bag?.status]);
  useEffect(() => {
    setReviewDraft(reviewVotes[reviewTaskId]?.status ?? null);
    setReviewNotes(reviewVotes[reviewTaskId]?.notes ?? '');
    setReviewIssueCategory(reviewVotes[reviewTaskId]?.issueCategory ?? '');
  }, [reviewTaskId, reviewVotes]);
  useEffect(() => {
    if (!reviewPresentation) return;
    const onMessage = (event: MessageEvent) => {
      if (event.origin === window.location.origin && event.source === window.parent && event.data?.type === 'PRISONIDLE_ACCEPTANCE_CAMERA_RESET') props.onRecenter();
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [reviewPresentation, props.onRecenter]);
  useEffect(() => {
    if (!acceptanceMode) return;
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target;
      if (target instanceof HTMLElement && (target.isContentEditable || target.closest('input, textarea, select, [contenteditable="true"]'))) return;
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      if (event.code === 'F3') {event.preventDefault();setDebugOverlayOpen(value => !value);return;}
      if (reviewPresentation && forwardPWebReviewQueueKey(event.key)) {event.preventDefault();return;}
      if (event.key === 'r' || event.key === 'R') {
        event.preventDefault();window.dispatchEvent(new CustomEvent('prisonidle:acceptance-camera-reset'));return;
      }
      if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
        event.preventDefault();
        const index = Math.max(0, reviewTasks.findIndex(item => item.id === reviewTaskId));
        const offset = event.key === 'ArrowLeft' ? -1 : 1;
        setReviewTaskId(reviewTasks[(index + offset + reviewTasks.length) % reviewTasks.length].id);return;
      }
      const status = ({'1': 'PASS', '2': 'PARTIAL', '3': 'FAIL', '4': 'UNKNOWN'} as const)[event.key as '1' | '2' | '3' | '4'];
      if (status) {event.preventDefault();setReviewDraft(status);setReviewMessage(`Rascunho ${status}; salve para registrar.`);}
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [acceptanceMode, reviewPresentation, reviewTaskId, reviewTasks]);
  useEffect(() => {
    const onGameplayKey = (event: KeyboardEvent) => {
      const target = event.target;
      if (target instanceof HTMLElement && (target.isContentEditable || target.closest('input, textarea, select, [contenteditable="true"]'))) return;
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      if (event.key === 'Escape' || event.code === 'Escape') {
        if (inventoryOpen || skillsOpen) {
          event.preventDefault();
          setInventoryOpen(false);setSkillsOpen(false);
        }
        return;
      }
      if ((event.code === 'KeyE'||event.key.toLowerCase()==='e')&&inventoryOpen) {
        event.preventDefault();if(event.repeat)return;
        setInventoryPage(page=>(page+1)%inventoryPageCount);
        props.onTutorialEvent?.('inventory-page-switch','E',stage?.slug);
        return;
      }
      if (event.key.toLowerCase() === 'i'||event.key.toLowerCase()==='v') {
        event.preventDefault();setSkillsOpen(false);setInventoryOpen(value => !value);props.onTutorialEvent?.('ui','inventory',stage?.slug);return;
      }
      if(event.key.toLowerCase()==='s'){event.preventDefault();setInventoryOpen(false);setSkillsOpen(true);props.onTutorialEvent?.('ui','skills',stage?.slug);return;}
      if (event.key.toLowerCase() === 'c') {
        event.preventDefault();window.dispatchEvent(new Event('padavium:toggle-sheet'));return;
      }
      if (event.key.toLowerCase() === 'b') {
        event.preventDefault();setSkillsOpen(false);props.onOpenMerchant();return;
      }
      if (event.key.toLowerCase() === 'q') {
        event.preventDefault();if(!event.repeat)window.dispatchEvent(new Event('prisonidle:toggle-tutorial'));return;
      }
      const fKey = /^F([1-8])$/.exec(event.key);
      if (fKey) {
        // no modo de aceitação o F3 abre o overlay técnico
        if (acceptanceMode && event.key === 'F3') return;
        event.preventDefault();
        if (!event.repeat) activateSlotRef.current(Number(fKey[1]) - 1);
        return;
      }
      const slot = Number(event.key);
      if(slot>=1&&slot<=3&&hotbar.slots[slot-1]?.kind==='item'&&!event.repeat){event.preventDefault();activateSlotRef.current(slot-1);return;}
      if (slot >= 1 && slot <= props.skillBar.length && !event.repeat) {
        event.preventDefault();props.onSkillAction(slot);
      }
    };
    window.addEventListener('keydown', onGameplayKey);
    return () => window.removeEventListener('keydown', onGameplayKey);
  }, [inventoryOpen, inventoryPageCount, skillsOpen, props.onSkillAction, quickPotion, acceptanceMode,props.onTutorialEvent,stage?.slug,hotbar]);
  const setAcceptance = (enabled: boolean) => {
    setAcceptanceMode(enabled);
    const url = new URL(window.location.href);
    if (enabled) url.searchParams.set('acceptance', '1');
    else {url.searchParams.delete('acceptance');url.searchParams.delete('journey');url.searchParams.delete('journeyStep');}
    window.history.replaceState(null, '', `${url.pathname}${url.search}${url.hash}`);
  };
  const startJourney = () => {
    setAcceptance(true);
    setJourneyStarted(true);
    const first = PWEB_V02_ACCEPTANCE_JOURNEY[0];
    setReviewTaskId(`journey:${first.id}`);
    const url = new URL(window.location.href);
    url.searchParams.set('journey', '1');
    url.searchParams.set('journeyStep', first.id);
    window.history.replaceState(null, '', `${url.pathname}${url.search}${url.hash}`);
  };
  const moveJourney = (offset: number) => {
    const nextIndex = (Math.max(activeJourneyIndex, 0) + offset + PWEB_V02_ACCEPTANCE_JOURNEY.length) % PWEB_V02_ACCEPTANCE_JOURNEY.length;
    const next = PWEB_V02_ACCEPTANCE_JOURNEY[nextIndex];
    setReviewTaskId(`journey:${next.id}`);
    const url = new URL(window.location.href);
    url.searchParams.set('journey', '1');url.searchParams.set('journeyStep', next.id);url.searchParams.set('acceptance', '1');
    window.history.replaceState(null, '', `${url.pathname}${url.search}${url.hash}`);
  };
  const saveReviewVote = () => {
    if (!reviewDraft || !activeReviewTask) {setReviewMessage('Escolha um voto antes de salvar.');return;}
    if ((reviewDraft === 'PARTIAL' || reviewDraft === 'FAIL') && !reviewIssueCategory) {setReviewMessage('Selecione a categoria do issue antes de salvar PARTIAL ou FAIL.');return;}
    try {
      const next = savePWebUserReviewVote(window.localStorage, activeReviewTask.id, reviewDraft, reviewNotes, new Date(),
        reviewDraft === 'PARTIAL' || reviewDraft === 'FAIL' ? {issueCategory: reviewIssueCategory as PWebReviewIssueCategory} : {});
      setReviewVotes(next);
      setReviewMessage(`${reviewDraft} salvo para ${activeReviewTask.label}.`);
    } catch (error) {setReviewMessage(`Falha ao salvar: ${error instanceof Error ? error.message : String(error)}`);}
  };
  const reportIssue = () => {
    if (!reviewIssueCategory) {setReviewMessage('Selecione a categoria do issue antes de gerar o JSON local.');return;}
    const report = {schema: 'PWEB_V02_USER_REVIEW_ISSUE_V1', createdAt: new Date().toISOString(), stage: stage?.slug ?? current?.config?.stage ?? null,
      package: player?.package ?? null, visualMode: props.visualMode === 'pweb-strict' ? 'PWEB STRICT' : 'ENHANCED · LOCAL NON-PWEB',
      enhancedPreset: props.enhancedPreset, reviewTaskId: activeReviewTask?.id ?? null, issueCategory: reviewIssueCategory, notes: reviewNotes, viewport: `${window.innerWidth}x${window.innerHeight}`};
    const url = URL.createObjectURL(new Blob([`${JSON.stringify(report, null, 2)}\n`], {type: 'application/json'}));
    const link = document.createElement('a');link.href = url;link.download = 'PWEB_V02_REVIEW_ISSUE.json';link.click();URL.revokeObjectURL(url);
    setReviewMessage('Issue report baixado; nenhum voto foi registrado.');
  };
  const loadStageEvidence = () => {
    const reference = stage?.slug;
    if (!reference || stageEvidence?.reference === reference) return;
    void import('../lib/pweb-stage/pweb-stage-presentation').then(({getPWebStagePresentation}) => {
      const record = getPWebStagePresentation(reference);
      const summary = record
        ? `${record.materials.materialCount} materiais · ${record.meshBounds.min.join(',')} → ${record.meshBounds.max.join(',')} · luzes ${record.lightRecords.length} · PWeb static manifest`
        : 'Sem record público de presentation para este Stage.';
      setStageEvidence({reference, summary});
    }).catch(error => setStageEvidence({reference, summary: `Falha ao carregar manifest de presentation: ${error instanceof Error ? error.message : String(error)}`}));
  };
  const loadState = props.errorText ? 'error'
    : current?.state === 'LOADING_STAGE' ? 'loading-stage'
      : current?.state === 'LOADING_PLAYER' ? 'loading-player'
        : current?.state === 'LOADING_MONSTERS' ? 'loading-monsters' : 'ready';
  return <main className={'pv-root ' + styles.page + (reviewPresentation ? ' ' + styles.reviewPresentation : '')} data-playable-version="v02" data-visual-mode={props.visualMode}>
    <div className={styles.layout}>
      <section className={styles.viewport} ref={props.viewportRef} aria-label="PadaviumPT V0.2 game viewport">
        <div className={styles.canvasHost} ref={props.canvasMountRef} />
        <aside className={styles.debugOverlay} hidden={!debugOverlayOpen} aria-label="V02 local debug overlay" data-testid="v02-debug-overlay">
          <strong>V02_LOCAL_DEBUG · F3</strong>
          <span>FPS · {props.performanceSnapshot?.fps ?? '—'} · {props.performanceSnapshot?.frameMs ?? '—'} ms</span>
          <span>GPU scene · {props.performanceSnapshot?.drawCalls ?? '—'} calls · {props.performanceSnapshot?.triangles ?? '—'} tris</span>
          <span>GPU resources · {props.performanceSnapshot?.geometries ?? '—'} geometries · {props.performanceSnapshot?.textures ?? '—'} textures</span>
          <span>Player · {player ? `${player.position.x.toFixed(1)}, ${player.position.y.toFixed(1)}, ${player.position.z.toFixed(1)}` : '—'}</span>
          <span>Target · {target?.id ?? 'none'}</span>
          <span>Monsters · {current?.monsters.filter(monster => monster.alive).length ?? 0}/{current?.monsters.length ?? 0} vivos</span>
          <span>Ground items · {props.groundItemCount}</span>
          <span>AI · {Object.keys(monsterAiSummary).length ? Object.entries(monsterAiSummary).map(([state, count]) => `${state}:${count}`).join(' · ') : 'IDLE'}</span>
        </aside>
        <SelectedActorCard actor={props.selectedActor} frameRef={props.portraitRef} onClose={props.onClearTarget}/>
        {!props.selectedActor&&<div className={styles.targetPrompt}>Clique num personagem ou monstro para selecionar</div>}

        {loading && <div className={styles.loadingVeil}><PWebLoadingStatus state={loadState}/></div>}

        {props.errorText && <section className={`pv-panel pv-ornate ${styles.errorCard}`} role="alert">
          <header className="pv-titlebar"><h2 className="pv-wintitle">Aviso</h2></header>
          <div className={styles.dialogBody}>
            <strong>Não foi possível concluir esta etapa.</strong>
            <span>A cena ativa foi preservada quando havia um Stage válido. Tente novamente ou volte ao mundo.</span>
            <button type="button" className="pv-btn" onClick={props.onRetry}>Tentar novamente</button>
          </div>
        </section>}

        <div className={styles.lowHpVignette} data-on={props.playerVitals.alive && props.playerVitals.maxHp > 0 && props.playerVitals.hp / props.playerVitals.maxHp < 0.3 ? 'true' : 'false'} aria-hidden="true" />

        {!props.playerVitals.alive && <section className={styles.playerDown} role="status" data-testid="v02-player-down">
          <div className={`pv-panel pv-ornate ${styles.playerDownCard}`}>
            <header className="pv-titlebar"><h2 className="pv-wintitle">Você morreu</h2></header>
            <div className={styles.dialogBody}>
              <strong>Você caiu em combate.</strong>
              <span>Aguarde o retorno ou a Ressurreição de um aliado. Você também pode renascer agora.</span>
              <button type="button" className="pv-btn pv-btn--primary" onClick={props.onRespawn}>Renascer agora</button>
            </div>
          </div>
        </section>}

        {props.hoverTargetId && <div className={styles.hoverHint} aria-live="polite">
          {monsterDisplayName(current?.monsters.find(monster => monster.id === props.hoverTargetId)) || 'Monstro'}
        </div>}

        {inventoryOpen && props.bag && <GameInventory bag={props.bag} page={inventoryPage} onPageChange={page=>{if(page===inventoryPage)return;setInventoryPage(page);props.onTutorialEvent?.('inventory-page-switch','button',stage?.slug);}} onAction={(action,code,instanceId)=>props.onBagAction(action,code,'inventory',instanceId)} onClose={() => setInventoryOpen(false)} onOpenMerchant={props.onOpenMerchant} onAssignPotionToHotbar={code=>{const assigned=assignItemToHotbar(hotbar,code);if(!assigned)return null;setHotbar(assigned.state);props.onTutorialEvent?.('belt',code,stage?.slug);return assigned.index;}}/>}

        <nav className={styles.dock} aria-label="Game controls" data-testid="v02-vitals">
          <div className={styles.console}>
            {(['tl', 'tr', 'bl', 'br'] as const).map(corner => <span key={corner} className={styles.corner} data-at={corner} aria-hidden="true" />)}
            <div className={styles.vitals}>
              <Gauge kind="hp" label="HP" value={props.playerVitals.hp} max={props.playerVitals.maxHp} title="Vida (HP)" />
              <Gauge kind="mp" label="MP" value={props.playerVitals.mp} max={props.playerVitals.maxMp} title="Mana (MP): gasta nas skills" />
              <Gauge kind="sp" label="SP" value={props.playerVitals.sp} max={props.playerVitals.maxSp} title="Estamina (SP): gasta ao correr" />
            </div>
            <span className={styles.groove} aria-hidden="true" />
            <div ref={hotbarRef} className={styles.hotbar} data-cooling="false">
              <button type="button" className={`${styles.slot} ${styles.slotAttack}`} onClick={props.onAttack} disabled={!target || current?.state !== 'READY'} title="Atacar (Espaço)" aria-label="Atacar (Espaço)">
                <PvIcon name="sword" />
                <span className={styles.cdSweep} aria-hidden="true" />
                <span className={styles.cdText} data-cd-text aria-hidden="true" />
                <kbd>Esp</kbd>
              </button>
              <span className={styles.hotbarDivider} aria-hidden="true" />
              {/* F1–F8: skills e poções; arraste da ficha (C) ou do inventário (I), arraste para fora ou clique direito para tirar */}
              <div className={styles.fSlots} aria-label="V02 local skill bar">
                {hotbar.slots.map((entry, index) => {
                  const key = `F${index + 1}`;
                  const dropProps = {
                    onDragOver: (event: DragEvent<HTMLElement>) => {
                      if (!event.dataTransfer.types.includes(HOTBAR_DRAG_MIME)) return;
                      event.preventDefault();
                      event.dataTransfer.dropEffect = event.dataTransfer.effectAllowed === 'move' ? 'move' : 'copy';
                      if (dropTarget !== index) setDropTarget(index);
                    },
                    onDragLeave: () => setDropTarget(current => (current === index ? null : current)),
                    onDrop: (event: DragEvent<HTMLElement>) => {
                      const drag = readHotbarDrag(event.dataTransfer.getData(HOTBAR_DRAG_MIME));
                      setDropTarget(null);
                      if (!drag) return;
                      event.preventDefault();
                      setHotbar(state => dropOnHotbar(state, index, drag));
                      if(drag.entry.kind==='item')props.onTutorialEvent?.('belt',drag.entry.code,stage?.slug);
                    },
                    'data-drop': dropTarget === index ? 'true' : undefined,
                  };
                  if (!entry) return <span key={key} className={`${styles.slot} ${styles.slotEmpty}`} title={`${key} vazio: arraste uma skill da ficha (C) ou uma poção do inventário (I)`} {...dropProps}><kbd>{key}</kbd></span>;
                  const dragProps = {
                    draggable: true,
                    onDragStart: (event: DragEvent<HTMLElement>) => {
                      event.dataTransfer.setData(HOTBAR_DRAG_MIME, writeHotbarDrag({entry, from: index}));
                      event.dataTransfer.effectAllowed = 'move';
                    },
                    // solto fora da barra: a casa fica vazia
                    onDragEnd: (event: DragEvent<HTMLElement>) => { if (event.dataTransfer.dropEffect === 'none') setHotbar(state => clearHotbarSlot(state, index)); },
                    onContextMenu: (event: ReactMouseEvent<HTMLElement>) => { event.preventDefault(); setHotbar(state => clearHotbarSlot(state, index)); },
                  };
                  if (entry.kind === 'skill') {
                    const skill = props.skillBar.find(candidate => candidate.code === entry.code);
                    const label = skill?.label ?? 'Skill não aprendida';
                    return (
                      <button key={key} type="button" className={styles.slot} onClick={() => activateSlot(index)} disabled={!skill || !props.playerVitals.alive || props.playerVitals.mp < skill.manaCost}
                        title={skill ? `${skill.label} · ${skill.manaCost} MP · ${key}` : `${key}: skill fora da barra de combate`} aria-label={`${label} (${key})`} {...dropProps} {...dragProps}>
                        <span className={styles.skillGlyph}>{label.split(/\s+/).map(word => word.charAt(0)).join('').slice(0, 2).toUpperCase()}</span>
                        <span className={styles.cdSweep} aria-hidden="true" />
                        <span className={styles.cdText} data-cd-text aria-hidden="true" />
                        <kbd>{key}</kbd>
                        {skill && <small>{skill.manaCost}</small>}
                      </button>
                    );
                  }
                  const stack = (props.bag?.items ?? []).find(item => item.code === entry.code && !item.equipped);
                  const qty = stack?.qty ?? 0;
                  const name = stack?.name ?? entry.code;
                  return (
                    <button key={key} type="button" className={`${styles.slot} ${styles.slotPotion}`} data-empty-stack={qty === 0 ? 'true' : undefined} onClick={() => activateSlot(index)} disabled={qty === 0 || !props.playerVitals.alive}
                      title={qty ? `Usar ${name} (${qty}) · ${key}` : `${key}: acabou (${name}); compre no Mercador (B)`} aria-label={`Usar ${name} (${key})`} {...dropProps} {...dragProps}>
                      <ItemIcon code={entry.code} name={name} size="slot" />
                      <b>{qty}</b>
                      <kbd>{key}</kbd>
                    </button>
                  );
                })}
              </div>
            </div>
            <span className={styles.groove} aria-hidden="true" />
            <div className={styles.side}>
          <div className={styles.menu} role="group" aria-label="Menu do jogo">
            <button type="button" className={styles.menuButton} onClick={() => window.dispatchEvent(new Event('padavium:toggle-sheet'))} title="Personagem (C)" aria-label="Personagem (C)"><PvIcon name="user" /><span>C</span></button>
            <button type="button" className={styles.menuButton} onClick={() => {setSkillsOpen(false);setInventoryOpen(value => !value);props.onTutorialEvent?.('ui','inventory',stage?.slug);}} aria-expanded={inventoryOpen} title="Inventário (V)" aria-label="Inventário (V)"><PvIcon name="bag" /><span>V</span></button>
            <button type="button" className={styles.menuButton} onClick={() => window.dispatchEvent(new Event('padavium:toggle-map'))} title="Mapa (M)" aria-label="Mapa (M)"><PvIcon name="map" /><span>M</span></button>
            <button type="button" className={styles.menuButton} onClick={() => props.onOpenMerchant()} title="Mercador (B)" aria-label="Mercador (B)"><PvIcon name="shop" /><span>B</span></button>
            <button type="button" className={styles.menuButton} onClick={props.onRecenter} title="Recentralizar câmera · Z alterna os modos" aria-label="Recentralizar câmera"><PvIcon name="camera" /><span>↺</span></button>
            <button type="button" className={styles.menuButton} onClick={toggleFullscreen} title="Tela cheia" aria-label="Tela cheia"><PvIcon name="fullscreen" /></button>
          </div>
              <strong data-testid="v02-local-gold" className={styles.gold} title="Ouro">{props.gold.toLocaleString('pt-BR')} <small>ouro</small></strong>
            </div>
          </div>
        </nav>

        <BuffBar effects={props.effects} />

        <aside className={styles.log} aria-label="Game log" data-testid="v02-game-log">
          <header className={styles.logHead}>
            <div className={styles.logTabs} role="tablist" aria-label="Filtrar mensagens">
              {LOG_TABS.map(tab => <button key={tab.id} type="button" role="tab" aria-selected={logTab === tab.id} className={styles.logTab} onClick={() => setLogTab(tab.id)}>{tab.label}</button>)}
            </div>
          </header>
          <LogLines entries={gameLog} tones={(LOG_TABS.find(tab => tab.id === logTab) ?? LOG_TABS[0]).tones} />
        </aside>
      </section>
    </div>
  </main>;
}
