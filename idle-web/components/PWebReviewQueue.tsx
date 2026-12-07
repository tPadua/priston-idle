'use client';

import {useEffect, useMemo, useRef, useState} from 'react';
import {getPlayableCharacterPackages} from '../lib/playable-v01/character-catalog';
import {
  PWEB_MONSTER_DAMAGE_REVIEW_CASES,
  PWEB_MONSTER_MANUAL_REVIEW_CATALOG,
  PWEB_MONSTER_PRESENTATION_GOLDEN_SET,
  PWEB_MONSTER_TARGET_REVIEW_CASES,
  PWEB_MONSTER_VISUAL_MODE_REVIEW_CASES,
} from '../lib/playable-v01/monster-manual-review-catalog';
import {PWEB_STAGE_CATALOG} from '../lib/pweb-stage/pweb-stage-catalog';
import {
  PWEB_V02_ACCEPTANCE_JOURNEY,
  PWEB_V02_CAMERA_REVIEW_TASKS,
  PWEB_V02_HUD_REVIEW_TASKS,
  readPWebUserReviewVotes,
  savePWebEnhancedPreference,
  savePWebUserReviewVote,
  type PWebEnhancedPreference,
  type PWebReviewIssueCategory,
  type PWebUserReviewStatus,
  type PWebUserReviewVotes,
} from '../lib/playable-v01/pweb-user-review';
import {findNextPWebReviewTaskIndex, getPWebReviewShortcut, isPWebReviewTaskPending} from '../lib/playable-v01/pweb-review-ui';
import styles from './PWebReviewQueue.module.css';

type ReviewLane = 'Character' | 'Facing' | 'Stage Strict' | 'Stage Enhanced' | 'Armor' | 'Golden Equipment' | 'Monster Package Visual' | 'Monster Gameplay Golden' | 'Monster Damage Review' | 'Monster Target Review' | 'Monster Visual Mode' | 'HUD' | 'Camera' | 'Final Game Journey';
type QueueItem = Readonly<{
  id: string;
  lane: ReviewLane;
  label: string;
  evidence: string;
  href: string;
  initialStatus: 'PENDING';
  baselineNote?: string;
  requiredChecklist?: readonly string[];
  thumbnailPosition?: Readonly<{row: number; column: number}>;
}>;
type ItemReviewQueue = Readonly<{
  armor: readonly Readonly<{
    itemCode: string;
    technicalEvidence?: string;
    technicalResolution?: Readonly<{visualVariantCount?: number; visualVariants?: readonly Readonly<{bodyAsset: string; jobs: readonly number[]; reviewed?: boolean}>[]}>;
  }>[];
  equipmentGoldens: readonly Readonly<{itemCode: string; technicalEvidence?: string; required: readonly string[]}>[];
}>;

const LANES: readonly ReviewLane[] = ['Character', 'Facing', 'Stage Strict', 'Stage Enhanced', 'Armor', 'Golden Equipment', 'Monster Package Visual', 'Monster Gameplay Golden', 'Monster Damage Review', 'Monster Target Review', 'Monster Visual Mode', 'HUD', 'Camera', 'Final Game Journey'];
const STATUS_OPTIONS: readonly PWebUserReviewStatus[] = ['PASS', 'PARTIAL', 'FAIL', 'UNKNOWN'];
const ENHANCED_PREFERENCES: readonly PWebEnhancedPreference[] = ['NEUTRAL', 'VIVID', 'CRISP', 'CUSTOM', 'NO_PREFERENCE'];
const ISSUE_CATEGORIES: readonly PWebReviewIssueCategory[] = ['ORIENTATION', 'SCALE', 'POSITION', 'TEXTURE', 'COLOR', 'ANIMATION', 'MATERIAL', 'EQUIPMENT', 'HUD', 'CAMERA', 'OTHER'];
const FACING_FAMILIES = [
  {family: 'M2', package: 'mfh_b01b'}, {family: 'M3', package: 'mmh_d01b'},
  {family: 'M4', package: 'tmh_c01b'}, {family: 'M5', package: 'mfh_c01b'}, {family: 'M1', package: 'b001'},
] as const;
const FACING_MODES = ['W', 'A', 'S', 'D', 'WA', 'WD', 'SA', 'SD', 'CLICK_DIRECTIONAL'] as const;
const HUD_CHECKLIST = ['HP', 'MP', 'SP', 'target', 'skills', 'inventory', 'equipment', 'loading', 'stage', 'overlap', 'cutoff', 'debug pollution'] as const;
const EMPTY_ITEM_REVIEW_QUEUE: ItemReviewQueue = {armor: [], equipmentGoldens: []};

const HOME_CARDS = [
  {id: 'STAGE', label: 'STAGE', lanes: ['Stage Strict', 'Stage Enhanced'] as const, action: 'REVIEW STAGES'},
  {id: 'CHARACTER', label: 'CHARACTER', lanes: ['Character'] as const, action: 'REVIEW CHARACTERS'},
  {id: 'ARMOR', label: 'ARMOR', lanes: ['Armor'] as const, action: 'REVIEW ARMOR'},
  {id: 'MONSTER', label: 'MONSTER', lanes: ['Monster Package Visual', 'Monster Gameplay Golden', 'Monster Damage Review', 'Monster Target Review', 'Monster Visual Mode'] as const, action: 'REVIEW MONSTERS'},
  {id: 'GOLDEN EQUIPMENT', label: 'GOLDEN EQUIPMENT', lanes: ['Golden Equipment'] as const, action: 'REVIEW GOLDEN EQUIPMENT'},
  {id: 'FACING', label: 'FACING', lanes: ['Facing'] as const, action: 'REVIEW FACING'},
  {id: 'HUD', label: 'HUD', lanes: ['HUD'] as const, action: 'REVIEW HUD'},
  {id: 'CAMERA', label: 'CAMERA', lanes: ['Camera'] as const, action: 'REVIEW CAMERA'},
  {id: 'FINAL JOURNEY', label: 'FINAL JOURNEY', lanes: ['Final Game Journey'] as const, action: 'START FINAL JOURNEY'},
] as const;

function makeQueue(itemQueue: ItemReviewQueue): QueueItem[] {
  const characters: QueueItem[] = getPlayableCharacterPackages().map(entry => ({
    id: `character:${entry.package}`, lane: 'Character', label: `${entry.package} · ${entry.family}`,
    evidence: `${entry.skeleton} · ${entry.bones} bones · ${entry.runtimeStatus} · catalog visual ${entry.visualStatus}. Review body/head and Stand, Walk, Run, Attack, Damage, Dead. Package não equivale a personagem; classe, gênero e significado de equipamento não são inferidos.`,
    href: `/lab/pweb-character-certification?reviewUI=1&package=${encodeURIComponent(entry.package)}`, initialStatus: 'PENDING',
  }));
  const stages: QueueItem[] = PWEB_STAGE_CATALOG.flatMap(stage => [
    {id: `stage-strict:${stage.slug}`, lane: 'Stage Strict' as const, label: `${stage.slug} · PWEB_STRICT`, evidence: 'Voto humano de paridade Strict. A imagem pareada mantém o mesmo stage e câmera; previews derivados nunca criam voto.', href: `/lab/pweb-stage-certification?stage=${encodeURIComponent(stage.slug)}&review=strict`, initialStatus: 'PENDING' as const},
    {id: `stage-enhanced:${stage.slug}`, lane: 'Stage Enhanced' as const, label: `${stage.slug} · Enhanced preference`, evidence: 'Preferência visual local NON-PWEB, salva separadamente do status de paridade Strict.', href: `/lab/pweb-stage-certification?stage=${encodeURIComponent(stage.slug)}&review=enhanced`, initialStatus: 'PENDING' as const},
  ]);
  const armor: QueueItem[] = itemQueue.armor.map(row => {
    const variants = row.technicalResolution?.visualVariants ?? [];
    return {id: `armor:${row.itemCode}`, lane: 'Armor', label: `${row.itemCode} · armor template`,
      evidence: `${row.technicalEvidence ?? 'Template de armor do handoff humano existente.'} Unidade: um template; variantes de body ficam juntas nesta entrada (${variants.length || row.technicalResolution?.visualVariantCount || 'count unknown'}). Ver BEFORE / FRONT / BACK. Full sequence só quando necessário. PASS exige revisar todas as variantes visuais distintas.`,
      href: `/lab/pweb-player?reviewUI=1&reviewItem=${encodeURIComponent(`armor:${row.itemCode}`)}`, initialStatus: 'PENDING',
      requiredChecklist: variants.map(variant => `Variant · ${variant.bodyAsset}`)};
  });
  const goldenEquipment: QueueItem[] = itemQueue.equipmentGoldens.map(row => ({
    id: `golden-equipment:${row.itemCode}`, lane: 'Golden Equipment', label: row.itemCode,
    evidence: `${row.technicalEvidence ?? `${row.itemCode}: golden viewport review.`} Complete o checklist obrigatório nesta tarefa antes de salvar PASS.`,
    href: `/lab/pweb-player?reviewUI=1&reviewItem=${encodeURIComponent(`golden-equipment:${row.itemCode}`)}`, initialStatus: 'PENDING', requiredChecklist: row.required,
  }));
  const facing: QueueItem[] = FACING_FAMILIES.flatMap(({family, package: packageCode}) => FACING_MODES.map(mode => ({
    id: `facing:${family}:${mode}`, lane: 'Facing' as const, label: `${family} · ${packageCode} · ${mode}`,
    evidence: family === 'M1' ? 'b001 já tem evidência local LOCAL_POSITIVE_Z para este baseline; não revalidar como desconhecido. Esta revisão é opcional e não generaliza para M2–M5.' : `${family} é prioritário e não herda o transform de b001. Teste ${mode} no runtime de personagem.`,
    href: `/lab/pweb-character-runtime?facing=1&family=${family}&mode=${mode}`, initialStatus: 'PENDING' as const,
    ...(family === 'M1' ? {baselineNote: 'LOCAL_POSITIVE_Z confirmado para b001; revisão humana opcional.'} : {}),
  })));
  const monsterPackages: QueueItem[] = PWEB_MONSTER_MANUAL_REVIEW_CATALOG.map(entry => ({
    id: `monster-package:${entry.slug}:${entry.package}`, lane: 'Monster Package Visual', label: `${entry.identity} · ${entry.slug}/${entry.package}`,
    evidence: `RUNTIME ${entry.runtimeStatus}; semantics são conhecidas somente conforme as linhas abaixo. Skeleton root ${entry.skeletonRoot ?? 'unknown in local metadata'}; duplicate group ${entry.duplicateGroup ?? 'none'}. ${Object.entries(entry.motions).map(([state, motion]) => `${state}=${motion.status}${motion.selectedClip ? `(${motion.selectedClip})` : ''}`).join(' · ')}. Thumbnail guia a inspeção, nunca define PASS.`,
    href: `/lab/pweb-monster-presentation?reviewUI=1&slug=${encodeURIComponent(entry.slug)}&package=${encodeURIComponent(entry.package)}&review=package`, initialStatus: 'PENDING',
    thumbnailPosition: {row: entry.thumbnail.gridRow, column: entry.thumbnail.gridColumn},
  }));
  const monsterGolden: QueueItem[] = PWEB_MONSTER_PRESENTATION_GOLDEN_SET.map(entry => ({
    id: `monster-gameplay-golden:${entry.id}`, lane: 'Monster Gameplay Golden', label: `${entry.id} · ${entry.slug}/${entry.package}`,
    evidence: `${entry.coverage}; states ${entry.states.join(', ')}. ${entry.evidence} Review gameplay separately from relation thumbnail.`,
    href: `/lab/pweb-monster-presentation?reviewUI=1&slug=${encodeURIComponent(entry.slug)}&package=${encodeURIComponent(entry.package)}&reviewCase=${encodeURIComponent(entry.id)}`, initialStatus: 'PENDING',
  }));
  const monsterDamage: QueueItem[] = PWEB_MONSTER_DAMAGE_REVIEW_CASES.map(entry => ({
    id: `monster-damage:${entry.id}`, lane: 'Monster Damage Review', label: entry.label, evidence: `${entry.steps.join(' ')} Status: human review pending.`,
    href: `/lab/pweb-monster-presentation?reviewUI=1&reviewScenario=${encodeURIComponent(entry.id)}`, initialStatus: 'PENDING',
  }));
  const monsterTargets: QueueItem[] = PWEB_MONSTER_TARGET_REVIEW_CASES.map(entry => ({
    id: `monster-target:${entry.id}`, lane: 'Monster Target Review', label: entry.label, evidence: `${entry.behavior} ${entry.mobileRing} Human review pending.`,
    href: `/lab/pweb-monster-presentation?reviewUI=1&reviewScenario=${encodeURIComponent(entry.id)}`, initialStatus: 'PENDING',
  }));
  const monsterModes: QueueItem[] = PWEB_MONSTER_VISUAL_MODE_REVIEW_CASES.map(entry => ({
    id: `monster-mode:${entry.id}`, lane: 'Monster Visual Mode', label: entry.label,
    evidence: `${entry.evidence} ${entry.preset ? `Select ${entry.preset} in Playable V02 before voting. ` : ''}Review the integrated Stage renderer; do not alter Monster materials.`,
    href: entry.mode === 'pweb-strict' ? '/playable-v02?acceptance=1&visualMode=pweb-strict' : '/playable-v02?acceptance=1&visualMode=enhanced', initialStatus: 'PENDING',
  }));
  const hud: QueueItem[] = PWEB_V02_HUD_REVIEW_TASKS.map(viewport => ({
    id: `hud:${viewport.id}`, lane: 'HUD', label: `HUD · ${viewport.label}`,
    evidence: 'Conferir HP, MP, SP, target, skills, inventory, equipment, loading, stage, overlap, cutoff e debug pollution.',
    href: `/playable-v02?acceptance=1&reviewUI=1&reviewItem=hud%3A${viewport.id}`, initialStatus: 'PENDING', requiredChecklist: [...HUD_CHECKLIST],
  }));
  const camera: QueueItem[] = PWEB_V02_CAMERA_REVIEW_TASKS.map(check => ({
    id: `camera:${check.id}`, lane: 'Camera', label: `Camera · ${check.label}`,
    evidence: 'Checagem manual em viewport gameplay. R solicita reset/recenter; navegação não grava voto.', href: '/playable-v02?acceptance=1', initialStatus: 'PENDING',
  }));
  const journey: QueueItem[] = PWEB_V02_ACCEPTANCE_JOURNEY.map(({id, label}, index) => ({
    id: `journey:${id}`, lane: 'Final Game Journey', label: `${index + 1}/${PWEB_V02_ACCEPTANCE_JOURNEY.length} · ${label}`,
    evidence: 'Marque o checkpoint somente após observá-lo. Salvar PASS continua exigindo escolha de status e SAVE VOTE.',
    href: `/playable-v02?acceptance=1&journey=1&journeyStep=${encodeURIComponent(id)}`, initialStatus: 'PENDING', requiredChecklist: ['Confirm this checkpoint was observed'],
  }));
  return [...characters, ...facing, ...stages, ...armor, ...goldenEquipment, ...monsterPackages, ...monsterGolden, ...monsterDamage, ...monsterTargets, ...monsterModes, ...hud, ...camera, ...journey];
}

type LaneCounts = {pending: number; pass: number; partial: number; fail: number; unknown: number; reviewed: number; total: number; baseline: number; preferenceReviewed: number; preferences: Record<PWebEnhancedPreference, number>};
function countStatuses(items: readonly QueueItem[], votes: PWebUserReviewVotes, lane: ReviewLane): LaneCounts {
  const count: LaneCounts = {pending: 0, pass: 0, partial: 0, fail: 0, unknown: 0, reviewed: 0, total: 0, baseline: 0, preferenceReviewed: 0,
    preferences: {NEUTRAL: 0, VIVID: 0, CRISP: 0, CUSTOM: 0, NO_PREFERENCE: 0}};
  for (const item of items) {
    if (item.lane !== lane) continue;
    if (item.baselineNote) {count.baseline++; continue;}
    count.total++;
    const vote = votes[item.id];
    if (lane === 'Stage Enhanced') {
      if (vote?.enhancedPreference) {count.reviewed++; count.preferenceReviewed++; count.preferences[vote.enhancedPreference]++;}
      else count.pending++;
      continue;
    }
    if (vote?.status) {count.reviewed++; count[vote.status.toLowerCase() as 'pass' | 'partial' | 'fail' | 'unknown']++;}
    else count.pending++;
  }
  return count;
}

function categoryForLane(lane: ReviewLane): string {
  if (lane === 'Character') return 'CHARACTER';
  if (lane === 'Facing') return 'FACING';
  if (lane.startsWith('Stage ')) return 'STAGE';
  if (lane === 'Armor') return 'ARMOR';
  if (lane === 'Golden Equipment') return 'GOLDEN_EQUIPMENT';
  if (lane.startsWith('Monster ')) return 'MONSTER';
  if (lane === 'HUD') return 'HUD';
  if (lane === 'Camera') return 'CAMERA';
  return 'FINAL_JOURNEY';
}

function isEditableTarget(target: EventTarget | null): boolean {
  return target instanceof HTMLElement && (!!target.closest('input, textarea, select, [contenteditable="true"]') || target.isContentEditable);
}

export default function PWebReviewQueue() {
  const [itemQueue, setItemQueue] = useState<ItemReviewQueue | null>(null);
  const [votes, setVotes] = useState<PWebUserReviewVotes>({});
  const [laneFilter, setLaneFilter] = useState<ReviewLane | 'ALL'>('Stage Strict');
  const [screen, setScreen] = useState<'home' | 'review' | 'summary'>('home');
  const [activeCategory, setActiveCategory] = useState<typeof HOME_CARDS[number]['id']>('STAGE');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [monsterView, setMonsterView] = useState<'grid' | 'detail'>('grid');
  const [goldenEquipmentView, setGoldenEquipmentView] = useState<'grid' | 'detail'>('grid');
  const [hudViewport, setHudViewport] = useState<'1280x720' | '1920x1080'>('1280x720');
  const [stageViewMode, setStageViewMode] = useState<'STRICT' | 'VIVID' | 'CRISP' | 'SIDE_BY_SIDE'>('SIDE_BY_SIDE');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [draftStatus, setDraftStatus] = useState<PWebUserReviewStatus | null>(null);
  const [draftEnhancedPreference, setDraftEnhancedPreference] = useState<PWebEnhancedPreference | null>(null);
  const [issueCategory, setIssueCategory] = useState<PWebReviewIssueCategory | ''>('');
  const [issueDialogOpen, setIssueDialogOpen] = useState(false);
  const [issueDraftCategory, setIssueDraftCategory] = useState<PWebReviewIssueCategory | ''>('');
  const [issueDraftNote, setIssueDraftNote] = useState('');
  const [checklistDraft, setChecklistDraft] = useState<Record<string, boolean>>({});
  const [notes, setNotes] = useState('');
  const [message, setMessage] = useState('');
  const [saveReady, setSaveReady] = useState(false);
  const runnerFrame = useRef<HTMLIFrameElement>(null);
  const items = useMemo(() => makeQueue(itemQueue ?? EMPTY_ITEM_REVIEW_QUEUE), [itemQueue]);
  const filtered = useMemo(() => items.filter(item => laneFilter === 'ALL' || item.lane === laneFilter), [items, laneFilter]);
  const selectedIndex = filtered.findIndex(item => item.id === selectedId);
  const currentIndex = selectedIndex >= 0 ? selectedIndex : 0;
  const current = filtered[currentIndex] ?? null;
  const currentStatus = current ? current.lane === 'Stage Enhanced'
    ? votes[current.id]?.enhancedPreference ?? (votes[current.id]?.status ? 'LEGACY ' + votes[current.id].status + ' · preference pending' : 'PREFERENCE PENDING')
    : votes[current.id]?.status ?? (current.baselineNote ? 'LOCAL BASELINE · OPTIONAL REVIEW' : current.initialStatus) : 'PENDING';
  const voteCounts = useMemo(() => Object.fromEntries(LANES.map(lane => [lane, countStatuses(items, votes, lane)])) as Record<ReviewLane, LaneCounts>, [items, votes]);
  const totalExplicitlyReviewed = items.filter(item => !item.baselineNote && (item.lane === 'Stage Enhanced' ? !!votes[item.id]?.enhancedPreference : !!votes[item.id]?.status)).length;
  const totalTasks = items.filter(item => !item.baselineNote).length;
  const progress = totalTasks ? Math.round(totalExplicitlyReviewed / totalTasks * 100) : 0;

  useEffect(() => {
    setVotes(readPWebUserReviewVotes(window.localStorage));
    setSaveReady(true);
    void fetch('/api/pweb-item-review-queue', {cache: 'no-store'}).then(async response => {
      if (!response.ok) throw new Error('HTTP ' + response.status);
      const body = await response.json() as ItemReviewQueue;
      if (!Array.isArray(body.armor) || !Array.isArray(body.equipmentGoldens)) throw new Error('item handoff queue inválida');
      setItemQueue(body);
    }).catch(error => {
      setItemQueue(EMPTY_ITEM_REVIEW_QUEUE);
      setMessage('Item handoff unavailable: ' + (error instanceof Error ? error.message : String(error)));
    });
  }, []);

  useEffect(() => {
    if (!saveReady || !current) return;
    const vote = votes[current.id];
    setDraftStatus(vote?.status ?? null);
    setDraftEnhancedPreference(vote?.enhancedPreference ?? null);
    setNotes(vote?.notes ?? '');
    setIssueCategory(vote?.issueCategory ?? '');
    setChecklistDraft(Object.fromEntries((current.requiredChecklist ?? []).map(item => [item, vote?.checklist?.[item] === true])));
  }, [current?.id, saveReady, votes]);

  useEffect(() => {
    if (current?.lane === 'HUD') setHudViewport(current.id.endsWith(':1920x1080') ? '1920x1080' : '1280x720');
  }, [current?.id, current?.lane]);

  const summaryFor = (card: typeof HOME_CARDS[number]) => {
    const summary: LaneCounts = {pending: 0, pass: 0, partial: 0, fail: 0, unknown: 0, reviewed: 0, total: 0, baseline: 0, preferenceReviewed: 0,
      preferences: {NEUTRAL: 0, VIVID: 0, CRISP: 0, CUSTOM: 0, NO_PREFERENCE: 0}};
    for (const lane of card.lanes as readonly ReviewLane[]) {
      const count = voteCounts[lane];
      summary.pending += count.pending;
      summary.reviewed += count.reviewed;
      summary.total += count.total;
      summary.baseline += count.baseline;
      summary.pass += count.pass;
      summary.partial += count.partial;
      summary.fail += count.fail;
      summary.unknown += count.unknown;
      summary.preferenceReviewed += count.preferenceReviewed;
      for (const preference of ENHANCED_PREFERENCES) summary.preferences[preference] += count.preferences[preference];
    }
    return summary;
  };

  const selectIndex = (index: number) => {
    if (!filtered.length) return;
    setSelectedId(filtered[(index + filtered.length) % filtered.length].id);
  };
  const previous = () => selectIndex(currentIndex - 1);
  const next = () => selectIndex(currentIndex + 1);
  const nextPending = (voteState: PWebUserReviewVotes = votes) => {
    const index = findNextPWebReviewTaskIndex(filtered, voteState, currentIndex);
    if (index >= 0) {setSelectedId(filtered[index].id);return;}
    setMessage('Não há item pendente no filtro ' + (laneFilter === 'ALL' ? 'atual' : laneFilter) + '.');
  };
  const openTask = (item: QueueItem, categoryId = activeCategory) => {
    setActiveCategory(categoryId);
    setLaneFilter(item.lane);
    setSelectedId(item.id);
    setScreen('review');
    setMonsterView('detail');
    if (categoryId === 'GOLDEN EQUIPMENT') setGoldenEquipmentView('detail');
    if (item.lane.startsWith('Stage ')) setStageViewMode(item.lane === 'Stage Enhanced' ? 'VIVID' : 'SIDE_BY_SIDE');
    setMessage('');
  };
  const selectCategory = (cardId: typeof HOME_CARDS[number]['id']) => {
    const card = HOME_CARDS.find(entry => entry.id === cardId);
    if (!card) return;
    const lanes = card.lanes as readonly ReviewLane[];
    const candidates = items.filter(item => lanes.includes(item.lane));
    const preferred = cardId === 'STAGE' ? candidates.filter(item => item.lane === 'Stage Strict') : candidates;
    const pendingIndex = findNextPWebReviewTaskIndex(preferred, votes, -1);
    const fallbackPendingIndex = pendingIndex < 0 ? findNextPWebReviewTaskIndex(candidates, votes, -1) : -1;
    const selected = (pendingIndex >= 0 ? preferred[pendingIndex] : undefined) ?? (fallbackPendingIndex >= 0 ? candidates[fallbackPendingIndex] : undefined) ?? candidates[0];
    if (!selected) {setMessage('A fila do item ainda está carregando ou indisponível.');return;}
    setActiveCategory(cardId);
    setLaneFilter(selected.lane);
    setSelectedId(selected.id);
    setScreen('review');
    setMonsterView(cardId === 'MONSTER' ? 'grid' : 'detail');
    setGoldenEquipmentView(cardId === 'GOLDEN EQUIPMENT' ? 'grid' : 'detail');
    if (selected.lane.startsWith('Stage ')) setStageViewMode(selected.lane === 'Stage Enhanced' ? 'VIVID' : 'SIDE_BY_SIDE');
    setMessage('');
  };
  const startReview = () => {
    const strictStageTasks = items.filter(item => item.lane === 'Stage Strict');
    const ricartenIndex = strictStageTasks.findIndex(item => item.id === 'stage-strict:ricarten');
    if (ricartenIndex >= 0 && isPWebReviewTaskPending(strictStageTasks[ricartenIndex], votes[strictStageTasks[ricartenIndex].id])) {
      openTask(strictStageTasks[ricartenIndex], 'STAGE');
      return;
    }
    const pendingIndex = findNextPWebReviewTaskIndex(strictStageTasks, votes, -1);
    if (pendingIndex >= 0) {openTask(strictStageTasks[pendingIndex], 'STAGE');return;}
    selectCategory('STAGE');
  };
  const switchStageReviewLane = (lane: 'Stage Strict' | 'Stage Enhanced') => {
    if (!current) return;
    const stageSlug = current.id.split(':').at(-1);
    const target = items.find(item => item.lane === lane && item.id.endsWith(':' + stageSlug));
    if (target) openTask(target, 'STAGE');
  };
  const selectHudViewport = (viewport: '1280x720' | '1920x1080') => {
    const target = items.find(item => item.lane === 'HUD' && item.id === 'hud:' + viewport);
    if (target) {setHudViewport(viewport);setSelectedId(target.id);}
  };
  const saveVote = (): PWebUserReviewVotes | null => {
    if (!current || current.lane === 'Stage Enhanced' || !draftStatus) {setMessage('Escolha um status e salve explicitamente.');return null;}
    if ((draftStatus === 'PARTIAL' || draftStatus === 'FAIL') && !issueCategory) {setMessage('Use REPORT ISSUE para selecionar a categoria exigida para PARTIAL ou FAIL.');return null;}
    const missing = (current.requiredChecklist ?? []).filter(item => checklistDraft[item] !== true);
    if (draftStatus === 'PASS' && missing.length) {setMessage('Checklist incompleto: ' + missing.slice(0, 3).join(', ') + (missing.length > 3 ? ' +' + (missing.length - 3) : '') + '.');return null;}
    try {
      const nextVotes = savePWebUserReviewVote(window.localStorage, current.id, draftStatus, notes, new Date(), {
        ...(draftStatus === 'PARTIAL' || draftStatus === 'FAIL' ? {issueCategory: issueCategory as PWebReviewIssueCategory} : {}),
        ...(current.requiredChecklist?.length ? {checklist: checklistDraft} : {}),
      });
      setVotes(nextVotes);
      setMessage('Voto ' + draftStatus + ' salvo localmente para ' + current.label + '.');
      return nextVotes;
    } catch (error) {setMessage('Falha ao salvar neste navegador: ' + (error instanceof Error ? error.message : String(error)));return null;}
  };
  const savePreference = (): PWebUserReviewVotes | null => {
    if (!current || current.lane !== 'Stage Enhanced' || !draftEnhancedPreference) {setMessage('Escolha uma preferência Enhanced e salve explicitamente.');return null;}
    try {
      const nextVotes = savePWebEnhancedPreference(window.localStorage, current.id, draftEnhancedPreference, notes);
      setVotes(nextVotes);
      setMessage('Preferência ' + draftEnhancedPreference + ' salva separada do voto PWEB_STRICT.');
      return nextVotes;
    } catch (error) {setMessage('Falha ao salvar preferência: ' + (error instanceof Error ? error.message : String(error)));return null;}
  };
  const saveAndNext = () => {
    const savedVotes = current?.lane === 'Stage Enhanced' ? savePreference() : saveVote();
    if (savedVotes) nextPending(savedVotes);
  };
  const resetCamera = () => {
    window.dispatchEvent(new CustomEvent('prisonidle:acceptance-camera-reset'));
    runnerFrame.current?.contentWindow?.postMessage({type: 'PRISONIDLE_ACCEPTANCE_CAMERA_RESET'}, window.location.origin);
    setMessage('Reset camera solicitado; nenhum voto foi salvo.');
  };
  const statusLabel = (item: QueueItem) => {
    const vote = votes[item.id];
    if (item.lane === 'Stage Enhanced') return vote?.enhancedPreference ?? (vote?.status ? 'LEGACY ' + vote.status + ' · PREFERENCE PENDING' : 'PREFERENCE PENDING');
    return vote?.status ?? (item.baselineNote ? 'LOCAL BASELINE · OPTIONAL REVIEW' : 'PENDING');
  };
  const finalJourneyStatus = (() => {
    const journey = items.filter(item => item.lane === 'Final Game Journey');
    const statuses = journey.map(item => votes[item.id]?.status);
    if (statuses.includes('FAIL')) return 'FAIL';
    if (statuses.includes('PARTIAL')) return 'PARTIAL';
    if (statuses.length === PWEB_V02_ACCEPTANCE_JOURNEY.length && statuses.every(status => status === 'PASS')) return 'PASS';
    if (statuses.length === PWEB_V02_ACCEPTANCE_JOURNEY.length && statuses.every(Boolean)) return 'PARTIAL';
    return 'INCOMPLETE';
  })();
  const currentChecklistMissing = (current?.requiredChecklist ?? []).filter(item => checklistDraft[item] !== true);
  const canPass = currentChecklistMissing.length === 0;
  const currentHref = current?.lane.startsWith('Stage ') ? (() => {
    const stageSlug = current.id.split(':').at(-1) ?? 'ricarten';
    return '/lab/pweb-stage-certification?reviewUI=1&stage=' + encodeURIComponent(stageSlug) + '&review=strict&preset=VIVID';
  })() : current?.href ?? '';
  const runnerKey = current?.lane.startsWith('Stage ')
    ? 'stage:' + (current.id.split(':').at(-1) ?? 'ricarten')
    : current?.id + ':' + currentHref;
  const addIssueToDraft = () => {
    if (!issueDraftCategory) return;
    setIssueCategory(issueDraftCategory);
    const issueNote = issueDraftNote.trim() ? '[' + issueDraftCategory + '] ' + issueDraftNote.trim() : '[' + issueDraftCategory + ']';
    setNotes(value => ((value ? value + '\n' : '') + issueNote).slice(0, 1200));
    setIssueDraftNote('');
    setIssueDialogOpen(false);
    setMessage('Issue anexado ao rascunho. Ele só será salvo junto com um voto explícito.');
  };
  const openIssueDialog = () => {setIssueDraftCategory(issueCategory);setIssueDraftNote('');setIssueDialogOpen(true);};
  const openStageMode = (mode: 'STRICT' | 'VIVID' | 'CRISP' | 'SIDE_BY_SIDE') => setStageViewMode(mode);
  const progressAttrs = {role: 'progressbar' as const, 'aria-valuemin': 0, 'aria-valuemax': totalTasks || 568, 'aria-valuenow': totalExplicitlyReviewed};

  useEffect(() => {
    if (!current?.lane.startsWith('Stage ')) return;
    runnerFrame.current?.contentWindow?.postMessage({type: 'PWEB_REVIEW_STAGE_MODE', mode: stageViewMode}, window.location.origin);
  }, [current?.id, current?.lane, stageViewMode]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      const shortcut = getPWebReviewShortcut(event.key, isEditableTarget(event.target), !!current?.lane.startsWith('Stage '), current?.lane !== 'Stage Enhanced');
      if (shortcut === 'ESCAPE') {
        if (issueDialogOpen) setIssueDialogOpen(false);
        else if (fullscreen) setFullscreen(false);
        return;
      }
      if (screen !== 'review' || !shortcut) return;
      event.preventDefault();
      if (shortcut === 'PREVIOUS') previous();
      else if (shortcut === 'NEXT') next();
      else if (shortcut === 'RESET_CAMERA') resetCamera();
      else if (shortcut === 'FULLSCREEN') setFullscreen(value => !value);
      else if (shortcut === 'STAGE_STRICT') openStageMode('STRICT');
      else if (shortcut === 'STAGE_VIVID') openStageMode('VIVID');
      else if (shortcut === 'STAGE_CRISP') openStageMode('CRISP');
      else {
        const status = ({VOTE_PASS: 'PASS', VOTE_PARTIAL: 'PARTIAL', VOTE_FAIL: 'FAIL', VOTE_UNKNOWN: 'UNKNOWN'} as const)[shortcut];
        setDraftStatus(status);
        setMessage('Rascunho ' + status + '; salve explicitamente para registrar.');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [screen, current?.id, current?.lane, fullscreen, issueDialogOpen, laneFilter, filtered, votes]);

  useEffect(() => {
    const onChildReviewKey = (event: MessageEvent) => {
      if (event.origin !== window.location.origin || event.source !== runnerFrame.current?.contentWindow || event.data?.type !== 'PWEB_REVIEW_QUEUE_KEY') return;
      const key = event.data.key;
      if (!['ArrowLeft', 'ArrowRight', '1', '2', '3', '4', 'r', 'R', 'f', 'F', 'Escape', 'q', 'Q', 'w', 'W', 'e', 'E'].includes(key)) return;
      window.dispatchEvent(new KeyboardEvent('keydown', {key, bubbles: false, cancelable: true}));
    };
    window.addEventListener('message', onChildReviewKey);
    return () => window.removeEventListener('message', onChildReviewKey);
  }, []);

  const categoryName = (cardId: typeof HOME_CARDS[number]['id']) => ({
    STAGE: 'Stages', CHARACTER: 'Characters', ARMOR: 'Armor', MONSTER: 'Monsters', 'GOLDEN EQUIPMENT': 'Golden Equipment',
    FACING: 'Facing', HUD: 'HUD', CAMERA: 'Camera', 'FINAL JOURNEY': 'Final Journey',
  } as const)[cardId];
  const progressPercent = (count: LaneCounts) => count.total ? Math.round(count.reviewed / count.total * 100) : 0;

  const exportVotes = async () => {
    const results = items.flatMap(item => {
      const vote = votes[item.id];
      const enhancedOnly = item.lane === 'Stage Enhanced';
      const strictStatus = enhancedOnly ? null : vote?.status ?? null;
      const enhancedPreference = vote?.enhancedPreference ?? null;
      if (!strictStatus && !enhancedPreference) return [];
      return [{category: categoryForLane(item.lane), id: item.id, strictStatus, enhancedPreference, notes: vote?.notes ?? '',
        issueCategory: vote?.issueCategory ?? null, timestamp: vote?.savedAt ?? new Date(0).toISOString()}];
    });
    try {
      const response = await fetch('/api/pweb-v02-human-review-results', {method: 'POST', headers: {'content-type': 'application/json'}, body: JSON.stringify({results})});
      const body = await response.json() as {ok?: boolean; path?: string; exported?: number; preservedOrMerged?: number; error?: string};
      if (!response.ok || !body.ok) throw new Error(body.error ?? 'HTTP ' + response.status);
      setMessage(body.exported + ' votos explícitos exportados para ' + body.path + '; ' + body.preservedOrMerged + ' resultados preservados/mesclados.');
    } catch (error) {setMessage('Export local não concluído: ' + (error instanceof Error ? error.message : String(error)));}
  };

  const renderHome = () => <>
    <header className={styles.homeHeader}>
      <div><p className={styles.eyebrow}>PWEB V0.2</p><h2>Human Review</h2><p>Review one item at a time. Saved votes stay in this browser.</p></div>
      <button className={styles.primaryButton} type="button" onClick={startReview} disabled={!saveReady || !itemQueue}>START REVIEW</button>
    </header>
    <div className={styles.homeProgress}>
      <div><strong>{totalExplicitlyReviewed} / {totalTasks || '…'} reviewed</strong><span>{progress}%</span></div>
      <div {...progressAttrs} aria-label="Total review progress" className={styles.progressTrack}><i style={{width: progress + '%'}} /></div>
    </div>
    <div className={styles.categoryList} aria-label="Review categories">
      {HOME_CARDS.map(card => {
        const count = summaryFor(card);
        return <article className={styles.categoryRow} key={card.id}>
          <button type="button" className={styles.categoryName} onClick={() => selectCategory(card.id)} disabled={!itemQueue && (card.id === 'ARMOR' || card.id === 'GOLDEN EQUIPMENT')}>
            <strong>{categoryName(card.id)}</strong><span>{count.reviewed} / {count.total || '…'}</span>
          </button>
          <div className={styles.rowProgress} role="progressbar" aria-label={categoryName(card.id) + ' progress'} aria-valuemin={0} aria-valuemax={count.total} aria-valuenow={count.reviewed}><i style={{width: progressPercent(count) + '%'}} /></div>
          <button type="button" className={styles.rowAction} onClick={() => selectCategory(card.id)} disabled={!itemQueue && (card.id === 'ARMOR' || card.id === 'GOLDEN EQUIPMENT')}>{count.reviewed ? 'Continue' : 'Start'} <span aria-hidden="true">→</span></button>
        </article>;
      })}
    </div>
    <footer className={styles.homeFooter}><button type="button" className={styles.textButton} onClick={() => setScreen('summary')}>FINAL SUMMARY</button><button type="button" className={styles.textButton} onClick={() => void exportVotes()} disabled={!saveReady || !itemQueue}>EXPORT RESULTS</button></footer>
    {!saveReady && <p role="status" className={styles.message}>Loading saved review state…</p>}
    {message && <p role="status" className={styles.message}>{message}</p>}
  </>;

  const renderSummary = () => <>
    <header className={styles.summaryHeader}><button type="button" className={styles.textButton} onClick={() => setScreen('home')}>← Home</button><div><p className={styles.eyebrow}>PWEB V0.2 REVIEW</p><h2>Final Summary</h2></div><button type="button" className={styles.primaryButton} onClick={() => void exportVotes()} disabled={!saveReady || !itemQueue}>EXPORT REVIEW RESULTS</button></header>
    <div className={styles.summaryTotal}><strong>{totalExplicitlyReviewed} / {totalTasks || '…'} reviewed</strong><div className={styles.progressTrack}><i style={{width: progress + '%'}} /></div><span>Final Journey: {finalJourneyStatus}</span></div>
    <div className={styles.summaryGrid}>{HOME_CARDS.map(card => {
      const count = summaryFor(card);
      return <article className={styles.summaryCard} key={card.id}><h3>{categoryName(card.id)}</h3><strong>{count.reviewed} / {count.total}</strong>
        <div className={styles.statusCounts}><span>PASS {count.pass}</span><span>PARTIAL {count.partial}</span><span>FAIL {count.fail}</span><span>UNKNOWN {count.unknown}</span></div>
        {card.id === 'STAGE' && <small>Enhanced preference: {count.preferenceReviewed}/{voteCounts['Stage Enhanced'].total}; separate from Strict.</small>}
        {card.id === 'FACING' && count.baseline > 0 && <small>{count.baseline} M1/b001 local baseline rows are optional.</small>}
      </article>;
    })}</div>
    <p className={styles.summaryNote}>Counts include only required tasks. M1/b001 facing baseline rows stay optional. Stage Enhanced is a separate preference, not a PWEB_STRICT vote.</p>
    {message && <p role="status" className={styles.message}>{message}</p>}
  </>;

  const renderReview = () => <>
    <header className={styles.reviewProgressHeader}>
      <div className={styles.progressHeading}><button type="button" className={styles.textButton} onClick={() => {setScreen('home');setFullscreen(false);}}>← Home</button><div><strong>REVIEW PROGRESS</strong><span>{totalExplicitlyReviewed} / {totalTasks || '…'} reviewed</span></div></div>
      <div {...progressAttrs} aria-label="Total review progress" className={styles.progressTrack}><i style={{width: progress + '%'}} /></div>
      <div className={styles.currentProgress}>Current: {categoryName(activeCategory)} / {activeCategory === 'GOLDEN EQUIPMENT' && goldenEquipmentView === 'grid' ? 'Choose an item' : current?.label ?? 'Loading'}</div>
    </header>
    <div className={styles.reviewLayout + (current?.lane === 'HUD' ? ' ' + styles.hudLayout : '')}>
      {!fullscreen && current?.lane !== 'HUD' && <aside className={styles.sidebar} aria-label="Review navigation">
        <div className={styles.sidebarHeading}><strong>{sidebarCollapsed ? 'Nav' : 'Categories'}</strong><button type="button" onClick={() => setSidebarCollapsed(value => !value)} aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}>{sidebarCollapsed ? '→' : '←'}</button></div>
        {HOME_CARDS.map(card => {
          const count = summaryFor(card);
          return <button key={card.id} type="button" className={activeCategory === card.id ? styles.sidebarActive : styles.sidebarItem} onClick={() => selectCategory(card.id)} title={categoryName(card.id) + ' ' + count.reviewed + ' / ' + count.total}>
            {!sidebarCollapsed ? <><span>{categoryName(card.id)}</span><small>{count.reviewed} / {count.total}</small></> : <span aria-hidden="true">{categoryName(card.id).slice(0, 1)}</span>}
          </button>;
        })}
        {!sidebarCollapsed && <button type="button" className={styles.sidebarSummary} onClick={() => setScreen('summary')}>Final Summary</button>}
      </aside>}
      <div className={styles.reviewMain + (current?.lane === 'HUD' ? ' ' + styles.hudReviewMain : '')}>
        <div className={styles.reviewTitleRow}>
          <div><p className={styles.eyebrow}>{current?.lane ?? 'LOADING'} · {current ? (currentIndex + 1) + ' / ' + filtered.length : ''}</p><h2>{current?.label ?? 'Loading review task'}</h2></div>
          <button type="button" className={styles.secondaryButton} onClick={() => setFullscreen(value => !value)}>{fullscreen ? 'EXIT FULLSCREEN' : 'FULLSCREEN REVIEW'}</button>
        </div>
        {current?.lane.startsWith('Stage ') && <div className={styles.stageModes} role="group" aria-label="Stage visual mode">
          {(['STRICT', 'VIVID', 'CRISP', 'SIDE_BY_SIDE'] as const).map(mode => <button key={mode} type="button" aria-pressed={stageViewMode === mode} onClick={() => openStageMode(mode)}>{mode === 'SIDE_BY_SIDE' ? 'SIDE BY SIDE' : mode}</button>)}
          <span>Q Strict · W Vivid · E Crisp</span>
          <button type="button" onClick={() => switchStageReviewLane(current.lane === 'Stage Strict' ? 'Stage Enhanced' : 'Stage Strict')}>{current.lane === 'Stage Strict' ? 'ENHANCED PREFERENCE' : 'STRICT PARITY VOTE'}</button>
        </div>}
        {activeCategory === 'MONSTER' && !fullscreen && <div className={styles.monsterModes}><button type="button" aria-pressed={monsterView === 'grid'} onClick={() => setMonsterView('grid')}>QUICK GRID</button><button type="button" aria-pressed={monsterView === 'detail'} onClick={() => setMonsterView('detail')}>DETAIL REVIEW</button></div>}
        {activeCategory === 'GOLDEN EQUIPMENT' && goldenEquipmentView === 'grid' && !fullscreen ? <div className={styles.goldenEquipmentGrid} aria-label="Golden equipment review items">
          {filtered.map(item => <button key={item.id} type="button" className={styles.goldenEquipmentCard} onClick={() => openTask(item, 'GOLDEN EQUIPMENT')}>
            <span>GOLDEN EQUIPMENT</span><strong>{item.label}</strong><small>{statusLabel(item)}</small><b>OPEN CHECKLIST →</b>
          </button>)}
        </div> : activeCategory === 'MONSTER' && monsterView === 'grid' && !fullscreen ? <div className={styles.monsterGrid} aria-label="Monster quick review grid">
          {items.filter(item => item.lane === 'Monster Package Visual').map(item => {
            const status = votes[item.id]?.status;
            const dotClass = status === 'PASS' ? styles.dotPass : status === 'PARTIAL' ? styles.dotPartial : status === 'FAIL' ? styles.dotFail : status === 'UNKNOWN' ? styles.dotUnknown : styles.dotPending;
            return <button key={item.id} type="button" className={styles.monsterTile} onClick={() => openTask(item, 'MONSTER')}>
              <span className={styles.monsterThumbnail} role="img" aria-label={`Existing contact sheet thumbnail for ${item.id.slice('monster-package:'.length)}`} style={{backgroundImage: "url('/api/pweb-review-artifact/monster-contact-sheet')", backgroundPosition: `${((item.thumbnailPosition?.column ?? 0) / 7) * 100}% ${((item.thumbnailPosition?.row ?? 0) / 22) * 100}%`}} />
              <i className={`${styles.statusDot} ${dotClass}`} aria-label={status ?? 'pending'} /><strong>{item.label.split(' · ')[0]}</strong><small>{item.label.split(' · ').slice(1).join(' · ')}</small><span className={styles.tileStatus}>{statusLabel(item)}</span>
            </button>;
          })}
        </div> : current ? <div className={styles.objectReview + (current.lane === 'HUD' ? ' ' + styles.hudReview : '')}>
          <div className={styles.objectTools}>
            <span>{current.lane === 'Monster Package Visual' ? 'DETAIL REVIEW · slug / package' : current.lane === 'Armor' ? 'TEMPLATE REVIEW · variants stay grouped' : current.lane === 'Golden Equipment' ? 'GOLDEN EQUIPMENT CHECKLIST' : current.lane === 'Final Game Journey' ? 'STEP ' + (currentIndex + 1) + ' / ' + filtered.length : 'VISUAL REVIEW'}</span>
            {current.lane === 'Monster Package Visual' && <a href={current.href} target="_blank" rel="noreferrer">OPEN GAMEPLAY REVIEW ↗</a>}
          </div>
          {current.lane === 'HUD' && <div className={styles.hudControls} role="group" aria-label="HUD review viewport size">
            <span>Review viewport</span>
            {(['1280x720', '1920x1080'] as const).map(viewport => <button key={viewport} type="button" aria-pressed={hudViewport === viewport} onClick={() => selectHudViewport(viewport)}>{viewport.replace('x', '×')}</button>)}
          </div>}
          {current.requiredChecklist?.length ? <fieldset className={styles.checklist}><legend>{current.lane === 'Golden Equipment' ? 'REQUIRED CHECKLIST' : current.lane === 'Armor' ? 'VISUAL VARIANT CHECKLIST' : current.lane === 'HUD' ? 'VIEWPORT CHECKLIST' : current.lane === 'Final Game Journey' ? 'CHECKPOINT' : 'REVIEW CHECKLIST'}</legend>
            {current.requiredChecklist.map(item => <label key={item}><input type="checkbox" checked={checklistDraft[item] === true} onChange={event => setChecklistDraft(value => ({...value, [item]: event.target.checked}))} />{item}</label>)}
          </fieldset> : null}
          {current.lane === 'Stage Enhanced' && <label className={styles.preferenceLabel}>Enhanced preference<select value={draftEnhancedPreference ?? ''} onChange={event => setDraftEnhancedPreference((event.target.value || null) as PWebEnhancedPreference | null)}><option value="">Choose preference…</option>{ENHANCED_PREFERENCES.map(value => <option key={value} value={value}>{value}</option>)}</select></label>}
          <div className={styles.runner}>
            <div className={styles.runnerHeader}><span>{current.lane.startsWith('Stage ') ? (stageViewMode === 'SIDE_BY_SIDE' ? 'Strict / Enhanced comparison' : stageViewMode) + ' · selected Stage' : current.lane}</span><span>{current.lane === 'Stage Strict' ? 'PWEB_STRICT' : current.lane === 'Stage Enhanced' ? 'Enhanced preference · separate' : 'Review viewport'}</span></div>
            {<iframe ref={runnerFrame} key={runnerKey} title={'Review ' + current.label} src={currentHref} loading="lazy" onLoad={() => {if (current.lane.startsWith('Stage ')) runnerFrame.current?.contentWindow?.postMessage({type: 'PWEB_REVIEW_STAGE_MODE', mode: stageViewMode}, window.location.origin);}} style={current.lane === 'HUD' ? {width: hudViewport === '1280x720' ? 1280 : 1920, height: hudViewport === '1280x720' ? 720 : 1080, maxWidth: 'none'} : undefined} />}
          </div>
          <details className={styles.technicalDetails}>
            <summary>Technical details</summary><p>{current.evidence}</p>{current.baselineNote && <p>{current.baselineNote}</p>}
            <p>Task ID: <code>{current.id}</code></p><p>Saved result: {currentStatus}</p>
            {current.lane === 'Stage Strict' && <a href="/api/pweb-review-artifact/stage-paired-contact-sheets" target="_blank" rel="noreferrer">Open existing Stage comparison handoff ↗</a>}
            {current.lane === 'Armor' && <a href="/api/pweb-review-artifact/armor-contact-sheet" target="_blank" rel="noreferrer">Open existing armor sequence sheet ↗</a>}
            {current.lane === 'Monster Package Visual' && <a href="/api/pweb-review-artifact/monster-contact-sheet" target="_blank" rel="noreferrer">Open existing Monster contact sheet ↗</a>}
            {current.lane !== 'Monster Package Visual' && <a href={currentHref} target="_blank" rel="noreferrer">Open review viewport in a new tab ↗</a>}
          </details>
          <label className={styles.noteField}>Notes<textarea maxLength={1200} value={notes} onChange={event => setNotes(event.target.value)} placeholder="Add an observation or reproduction note…" /></label>
        </div> : <div className={styles.empty}>{itemQueue ? 'No task in this category.' : 'Loading existing review handoffs…'}</div>}
        {message && <p role="status" aria-live="polite" className={styles.message}>{message}</p>}
      </div>
    </div>
    {!(activeCategory === 'GOLDEN EQUIPMENT' && goldenEquipmentView === 'grid' && !fullscreen) && <footer className={styles.actionBar}>
      <button type="button" className={styles.secondaryButton} onClick={previous} disabled={!filtered.length}>← Previous</button>
      {current?.lane !== 'Stage Enhanced' && STATUS_OPTIONS.map((status, index) => {
        const statusClass = status === 'PASS' ? styles.votePASS : status === 'PARTIAL' ? styles.votePARTIAL : status === 'FAIL' ? styles.voteFAIL : styles.voteUNKNOWN;
        return <button key={status} type="button" aria-pressed={draftStatus === status} className={statusClass + (draftStatus === status ? ' ' + styles.voteSelected : '')} disabled={status === 'PASS' && !canPass} onClick={() => setDraftStatus(status)}>{status}<kbd>{index + 1}</kbd></button>;
      })}
      {current?.lane === 'Stage Enhanced' && <label className={styles.actionPreference}>Preference<select value={draftEnhancedPreference ?? ''} onChange={event => setDraftEnhancedPreference((event.target.value || null) as PWebEnhancedPreference | null)}><option value="">Choose…</option>{ENHANCED_PREFERENCES.map(value => <option key={value} value={value}>{value}</option>)}</select></label>}
      <button type="button" className={styles.issueButton} onClick={openIssueDialog}>REPORT ISSUE</button>
      {current?.lane === 'Stage Enhanced' ? <button type="button" className={styles.saveButton} disabled={!draftEnhancedPreference} onClick={savePreference}>SAVE PREFERENCE</button> : <button type="button" className={styles.saveButton} disabled={!draftStatus || (draftStatus === 'PASS' && !canPass) || ((draftStatus === 'PARTIAL' || draftStatus === 'FAIL') && !issueCategory)} onClick={saveVote}>SAVE VOTE</button>}
      <button type="button" className={styles.nextButton} disabled={!current || (current.lane === 'Stage Enhanced' ? !draftEnhancedPreference : !draftStatus || (draftStatus === 'PASS' && !canPass) || ((draftStatus === 'PARTIAL' || draftStatus === 'FAIL') && !issueCategory))} onClick={saveAndNext}>Save &amp; Next →</button>
      <button type="button" className={styles.secondaryButton} onClick={next}>Next →</button>
    </footer>}
    {issueDialogOpen && <div className={styles.modalBackdrop} role="presentation" onMouseDown={event => {if (event.target === event.currentTarget) setIssueDialogOpen(false);}}><section className={styles.issueDialog} role="dialog" aria-modal="true" aria-labelledby="issue-dialog-title">
      <button type="button" className={styles.modalClose} aria-label="Close issue dialog" onClick={() => setIssueDialogOpen(false)}>×</button><p className={styles.eyebrow}>REVIEW NOTE</p><h3 id="issue-dialog-title">Report Issue</h3>
      <label>Category<select value={issueDraftCategory} onChange={event => setIssueDraftCategory(event.target.value as PWebReviewIssueCategory | '')}><option value="">Choose a category…</option>{ISSUE_CATEGORIES.map(value => <option key={value} value={value}>{value}</option>)}</select></label>
      <label>Note<textarea maxLength={1200} value={issueDraftNote} onChange={event => setIssueDraftNote(event.target.value)} placeholder="What did you observe?" /></label>
      <div><button type="button" className={styles.secondaryButton} onClick={() => setIssueDialogOpen(false)}>Cancel</button><button type="button" className={styles.saveButton} disabled={!issueDraftCategory} onClick={addIssueToDraft}>ADD TO REVIEW DRAFT</button></div>
      <small>This does not create a vote. Save a status to persist the category and note.</small>
    </section></div>}
  </>;
  return <section className={styles.panel + (screen === 'review' ? ' ' + styles.reviewPanel : '') + (fullscreen ? ' ' + styles.fullscreen : '')} aria-label="Human Review">
    {screen === 'home' ? renderHome() : screen === 'summary' ? renderSummary() : renderReview()}
  </section>;
}
