// Barra de atalhos F1–F8 do HUD: cada casa guarda uma skill (código do source) ou um item usável (código do catálogo).
// A barra é salva por personagem no navegador. Skills recém-aprendidas e poções novas entram sozinhas na primeira
// casa livre; o que o jogador tirou da barra não volta sozinho (fica em `seen`).

export const HOTBAR_SIZE = 8;
/** Tipo MIME do arrastar-e-soltar entre ficha, inventário e barra (minúsculo: dataTransfer.types normaliza). */
export const HOTBAR_DRAG_MIME = 'application/x-padavium-hotbar';

export type HotbarEntry = Readonly<{kind: 'skill' | 'item'; code: string}>;
export type HotbarSlots = readonly (HotbarEntry | null)[];
export type HotbarState = Readonly<{slots: HotbarSlots; seen: readonly string[]}>;
/** Conteúdo arrastado: a entrada e, se veio da própria barra, a casa de origem. */
export type HotbarDrag = Readonly<{entry: HotbarEntry; from?: number}>;

const STORAGE_PREFIX = 'padavium:hotbar:';

export function entryKey(entry: HotbarEntry): string {
  return `${entry.kind}:${entry.code}`;
}

export function emptyHotbar(): HotbarState {
  return {slots: Array.from({length: HOTBAR_SIZE}, () => null), seen: []};
}

function isEntry(value: unknown): value is HotbarEntry {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as {kind?: unknown; code?: unknown};
  return (candidate.kind === 'skill' || candidate.kind === 'item') && typeof candidate.code === 'string' && candidate.code.length > 0 && candidate.code.length < 64;
}

/** Lê o que foi salvo (ou devolve `null`); dados estranhos viram casas vazias em vez de quebrar o HUD. */
export function parseHotbar(raw: string | null): HotbarState | null {
  if (!raw) return null;
  try {
    const data = JSON.parse(raw) as {slots?: unknown; seen?: unknown};
    if (!Array.isArray(data.slots)) return null;
    const slots = Array.from({length: HOTBAR_SIZE}, (_unused, index) => {
      const value = (data.slots as unknown[])[index];
      return isEntry(value) ? {kind: value.kind, code: value.code} : null;
    });
    const seen = Array.isArray(data.seen) ? data.seen.filter((key): key is string => typeof key === 'string').slice(0, 200) : [];
    return {slots, seen};
  } catch {
    return null;
  }
}

export function loadHotbar(storage: Pick<Storage, 'getItem'> | null, characterKey: string): HotbarState | null {
  try {
    return parseHotbar(storage?.getItem(STORAGE_PREFIX + characterKey) ?? null);
  } catch {
    return null; // armazenamento bloqueado (aba anônima, política do navegador)
  }
}

export function saveHotbar(storage: Pick<Storage, 'setItem'> | null, characterKey: string, state: HotbarState): void {
  try {
    storage?.setItem(STORAGE_PREFIX + characterKey, JSON.stringify(state));
  } catch { /* sem armazenamento: a barra vale só nesta sessão */ }
}

/**
 * Coloca na primeira casa livre cada entrada disponível que o jogador ainda não viu (skill aprendida, poção nova).
 * Devolve o mesmo objeto quando nada muda, para não regravar nem redesenhar à toa.
 */
export function autoPlace(state: HotbarState, available: readonly HotbarEntry[]): HotbarState {
  const seen = new Set(state.seen);
  const slots = [...state.slots];
  let changed = false;
  for (const entry of available) {
    const key = entryKey(entry);
    if (seen.has(key)) continue;
    seen.add(key);
    changed = true;
    if (slots.some(slot => slot && entryKey(slot) === key)) continue;
    const free = slots.indexOf(null);
    if (free >= 0) slots[free] = entry;
  }
  return changed ? {slots, seen: [...seen]} : state;
}

/** Solta uma entrada numa casa. Vinda da própria barra, troca as duas casas; vinda de fora, sai de onde já estava. */
export function dropOnHotbar(state: HotbarState, index: number, drag: HotbarDrag): HotbarState {
  if (index < 0 || index >= HOTBAR_SIZE) return state;
  const slots = [...state.slots];
  if (drag.from !== undefined && drag.from >= 0 && drag.from < HOTBAR_SIZE) {
    if (drag.from === index) return state;
    [slots[drag.from], slots[index]] = [slots[index], slots[drag.from]];
  } else {
    const key = entryKey(drag.entry);
    slots.forEach((slot, position) => { if (slot && entryKey(slot) === key) slots[position] = null; });
    slots[index] = {kind: drag.entry.kind, code: drag.entry.code};
  }
  const seen = state.seen.includes(entryKey(drag.entry)) ? state.seen : [...state.seen, entryKey(drag.entry)];
  return {slots, seen};
}

/** Assigns an inventory item to the next free slot, moving an existing copy when necessary. */
export function assignItemToHotbar(state: HotbarState, code: string): {state: HotbarState; index: number} | null {
  if (!code || code.length >= 64) return null;
  const index = state.slots.findIndex(slot => slot === null);
  const target = index >= 0 ? index : state.slots.findIndex(slot => slot?.kind === 'item' && slot.code === code);
  if (target < 0) return null;
  return {state: dropOnHotbar(state, target, {entry: {kind: 'item', code}}), index: target};
}

export function clearHotbarSlot(state: HotbarState, index: number): HotbarState {
  if (!state.slots[index]) return state;
  const slots = [...state.slots];
  slots[index] = null;
  return {slots, seen: state.seen};
}

/** Lê o conteúdo de um arrastar (ou `null` se não for da barra). */
export function readHotbarDrag(data: string | undefined | null): HotbarDrag | null {
  if (!data) return null;
  try {
    const value = JSON.parse(data) as {entry?: unknown; from?: unknown};
    if (!isEntry(value.entry)) return null;
    return {entry: {kind: value.entry.kind, code: value.entry.code}, ...(typeof value.from === 'number' ? {from: value.from} : {})};
  } catch {
    return null;
  }
}

export function writeHotbarDrag(drag: HotbarDrag): string {
  return JSON.stringify(drag);
}
