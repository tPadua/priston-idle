// Regras e tipos de personagem local, sem dependências de Node (usado no navegador e no servidor).

export const LOCAL_TRIBES = ['tempskron', 'morion'] as const;
export const LOCAL_CLASS_IDS = ['fighter', 'mechanician', 'archer', 'pikeman', 'knight', 'atalanta', 'priestess', 'magician'] as const;
export const LOCAL_MAX_CHARACTERS = 4;
export const LOCAL_FACE_COUNT = 3;
/** Gênero escolhido na criação. A escolha é salva; o corpo 3D ainda não muda por gênero (PWEB_UNKNOWN, ver identity contract). */
export const LOCAL_GENDERS = ['male', 'female'] as const;
export type LocalGender = (typeof LOCAL_GENDERS)[number];

export type LocalTribe = (typeof LOCAL_TRIBES)[number];
export type LocalClassId = (typeof LOCAL_CLASS_IDS)[number];

export const LOCAL_STAT_KEYS = ['str', 'spirit', 'talent', 'dex', 'health'] as const;
export type LocalStatKey = (typeof LOCAL_STAT_KEYS)[number];
export type LocalAttributes = Readonly<Record<LocalStatKey, number>>;

export type LocalInventoryItem = Readonly<{code: string; qty: number; equipped: boolean; instanceId?:string; durability?:Readonly<{current:number;max:number}>}>;

/**
 * Fallback de equipamento legado. As poções iniciais agora vêm das recompensas do tutorial PWeb.
 */
export const LOCAL_STARTER_KIT: readonly LocalInventoryItem[] = Object.freeze([
  Object.freeze({code: 'WA101', qty: 1, equipped: true}),
  Object.freeze({code: 'DA103', qty: 1, equipped: true}),
]);

/** LOCAL_TUNING para a fatia jogável; a concessão do kit original ainda não foi comprovada.
 * Usa itens básicos do catálogo. A Pole exige 30 STR: o Pike começa com adaga, sem ignorar requisitos.
 * Inventários existentes nunca são substituídos por este kit.
 */
export const LOCAL_STARTING_GOLD = 0;
export function createLocalStarterKit(classId: LocalClassId): LocalInventoryItem[] {
  const weapon: Record<LocalClassId, string> = {
    fighter: 'WA101', mechanician: 'WH101', archer: 'WS101', pikeman: 'WS201',
    knight: 'WS201', atalanta: 'WT101', priestess: 'WM101', magician: 'WM101',
  };
  return [
    {code: weapon[classId], qty: 1, equipped: true},
    {code: 'DA102', qty: 1, equipped: true},
  ];
}

export type LocalCharacter = Readonly<{
  id: string;
  name: string;
  tribe: LocalTribe;
  classId: LocalClassId;
  /** Ausente em contas criadas antes desta mudança (tratado como 'male'). */
  gender?: LocalGender;
  face: number;
  level: number;
  exp: number;
  /** Avanços de classe (ChangeJob no Original): 0=base, 1=Tier 2, 2=Tier 3, 3=Tier 4. */
  changeJob?: number;
  /** Atributos base (Força, Espírito, Talento, Agilidade, Saúde); iniciais por classe, +1 por ponto gasto. */
  attributes: LocalAttributes;
  /** Pontos de atributo livres (+5 por nível, CheckLevel). */
  statePoints: number;
  skillPoints: number;
  skillPoints4: number;
  /** Itens do personagem; começa com o kit inicial. */
  inventory: readonly LocalInventoryItem[];
  /** Ouro do personagem (LOCAL_TUNING: o valor inicial vem de V02_LOCAL_GAMEPLAY_CONFIG.economy). */
  gold: number;
  /** Morreu e usou Rebirth Scroll (BI104): o próximo respawn não tira EXP/ouro (playsub.cpp GetDeathPenalty, character.cpp:4659). */
  pendingRebirth?: boolean;
  /** Persistência do ciclo de morte; impede consumir scroll ou penalizar duas vezes em retries. */
  dead?: boolean;
  /** Missão Quest_10State (lib/gameplay/quest-source.mjs). */
  quest?: {id: string; stage: 'TALK' | 'HUNT' | 'RETURN' | 'DONE'; target: string; kills: number} | null;
  /** Nível aprendido de cada skill (código do source, ex.: SKILL_IMPACT -> 1..10). Gasta skillPoints ao aprender. */
  skillLevels?: Record<string, number>;
  /** Missões de baixo nível (HaQuest; lib/gameplay/low-level-quests-source.mjs), por id. */
  lowQuests?: Record<string, {stage: 'HUNT' | 'RETURN' | 'DONE'; kills: number}>;
  createdAt: string;
  pwebWelcome?: 'READY'|'DONE';
  tutorialLastSkillUseAt?:number;
  /** Missões iniciais PWeb, persistidas por personagem. */
  pwebTutorial?: {completed:readonly string[];progress:readonly number[];activeQuest?:string;byQuest?:Record<string,readonly number[]>};
  /** Missões públicas de mapa PWeb aceitas, com progresso por etapa e estado terminal. */
  pwebWorldQuests?: Record<string,{stage:'ACTIVE'|'READY'|'DONE';race:LocalTribe;classId?:LocalClassId;progress:number[];giverId:number;acceptedVia?:'journal';targetMonsterId?:string;targetMonsterName?:string;skillCode?:string;skillObjectiveType?:'use'|'kill'|'hit'|'affect'|'convert'|'summon-kill'|'duration'|'mark-kill';skillHits?:Record<string,{skillCode:string;pwebMonsterId:string;atMs:number}>;skillMarks?:Record<string,{skillCode:string;pwebMonsterId:string;markedAt:number;expiresAt:number}>;skillTargets?:Record<string,true>;skillEffectSinceAt?:number;skillEffectUntilAt?:number}>;
}>;

