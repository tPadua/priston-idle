import pwebOverrides from '../../game-data/pweb-npc-overrides.json' with {type: 'json'};
import {npcNamePtBr} from '../ui/localization-pt-br';
// PWeb API spelling wins for the explicitly mapped NPCs. Legacy service IDs
// remain separate from public PWeb IDs; untranslated source variants are not dialogue.
export const NPC_DISPLAY_NAMES: Readonly<Record<string, string>> = Object.freeze({
  'pweb-21073': 'Andarilho Solitário',
  'ricarden-equip1': 'Ferreiro Goden',
  'ricarden-equip2': 'Ferreiro Gus',
  'ricarden-store': 'Alia (Loja de Variedades)',
  'ricarden-master': 'Mestre Verkan',
  'ricarden-imbue': 'Artesão de Fusão Morald',
  'ricarden-civilian1': 'Longbo, o bom garoto',
  'ricarden-guard': 'Guarda de Ricarten',
  'ricarden-warehouse': 'Vigia Arent',
  real_clanmaster: 'Mestre do Clã',
  itempost: 'Entrega de Itens',
  sod_05: 'Secretária Karina',
  wfzone: 'Inventor do Warp Gate',
  derik: 'Comandante Derik',
  'force-master': 'Mestre de Forças',
  salon: 'Artesão Shalon',
  ...Object.fromEntries(pwebOverrides.rows.flatMap(row=>row.legacyNpcId?[[row.legacyNpcId,row.name]]:[])),
});

/** Posições sem npcId (npc-placements.json "unmatched") só têm o nome coreano: tradução pelo nome. */
const NPC_NAME_BY_SOURCE_NAME: Readonly<Record<string, string>> = Object.freeze({
  '리카르텐 경비병': 'Guarda de Ricarten',
});

export function npcDisplayName(npcId: string, fallback: string | null | undefined): string {
  const known = NPC_DISPLAY_NAMES[npcId] ?? (fallback ? NPC_NAME_BY_SOURCE_NAME[fallback] : undefined);
  return npcNamePtBr(npcId,known??fallback);
}
