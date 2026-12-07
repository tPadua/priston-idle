import type {PWebWorldMonsterState, PWebWorldMonsterUpdate} from './monster-world-protocol';

export type PWebWorldMonsterRecord = {
  readonly serverScope: string;
  readonly id: number;
  state: PWebWorldMonsterState;
};

/**
 * Monster-only logical registry. PWeb keys monsters by numeric id within the
 * active connection. `serverScope` is a local partition because cross-server
 * id globality was not established by public evidence.
 */
export class PWebMonsterWorldRegistry {
  private readonly records = new Map<string, PWebWorldMonsterRecord>();

  add(serverScope: string, state: PWebWorldMonsterState): boolean {
    const key = makeKey(serverScope, state?.id);
    if (!key || !isValidState(state)) return false;
    // PWeb Mge.add returns immediately when this.views already contains id.
    if (this.records.has(key)) return false;
    this.records.set(key, {serverScope, id: state.id, state: {...state}});
    return true;
  }

  update(serverScope: string, patch: PWebWorldMonsterUpdate): PWebWorldMonsterRecord | null {
    const key = makeKey(serverScope, patch?.id);
    if (!key || !isValidPatch(patch)) return null;
    const record = this.records.get(key);
    // PWeb Mge.apply ignores updates whose id is not already in its Monster Map.
    if (!record) return null;
    record.state = {...record.state, ...patch};
    return record;
  }

  remove(serverScope: string, id: number): PWebWorldMonsterRecord | null {
    const key = makeKey(serverScope, id);
    if (!key) return null;
    const record = this.records.get(key);
    // PWeb Mge.remove ignores unknown ids.
    if (!record) return null;
    this.records.delete(key);
    return record;
  }

  get(serverScope: string, id: number): PWebWorldMonsterRecord | undefined {
    const key = makeKey(serverScope, id);
    if (!key) return undefined;
    const record = this.records.get(key);
    return record ? {serverScope: record.serverScope, id: record.id, state: {...record.state}} : undefined;
  }

  list(serverScope?: string): readonly PWebWorldMonsterRecord[] {
    return [...this.records.values()]
      .filter(record => serverScope === undefined || record.serverScope === serverScope)
      .map(record => ({serverScope: record.serverScope, id: record.id, state: {...record.state}}));
  }

  relabel(serverScope: string, ids: readonly number[], name: string, level: number): number {
    if (!isValidScope(serverScope) || !Array.isArray(ids) || typeof name !== 'string' || !name.trim() || !Number.isFinite(level)) return 0;
    let updated = 0;
    for (const id of ids) {
      const key = makeKey(serverScope, id);
      const record = key ? this.records.get(key) : undefined;
      if (!record) continue;
      record.state = {...record.state, name, level};
      updated++;
    }
    return updated;
  }

  clear(serverScope?: string): number {
    if (serverScope !== undefined && !isValidScope(serverScope)) return 0;
    if (serverScope === undefined) {
      const count = this.records.size;
      this.records.clear();
      return count;
    }
    let count = 0;
    for (const [key, record] of this.records) if (record.serverScope === serverScope) {
      this.records.delete(key);
      count++;
    }
    return count;
  }

  get size(): number {return this.records.size;}
}

function makeKey(serverScope: string, id: number): string | null {
  if (!isValidScope(serverScope) || !Number.isSafeInteger(id) || id < 0) return null;
  return `${serverScope}\u0000${id}`;
}

function isValidScope(serverScope: unknown): serverScope is string {
  return typeof serverScope === 'string' && !!serverScope.trim();
}

function isValidState(state: unknown): state is PWebWorldMonsterState {
  if (!state || typeof state !== 'object' || Array.isArray(state)) return false;
  const value = state as Partial<PWebWorldMonsterState>;
  return Number.isSafeInteger(value.id) && (value.id as number) >= 0
    && typeof value.model === 'string' && !!value.model.trim()
    && Number.isFinite(value.x) && Number.isFinite(value.z)
    && Number.isInteger(value.angle) && (value.angle as number) >= 0 && (value.angle as number) < 4096
    && (value.hp === undefined || (Number.isFinite(value.hp) && (value.hp as number) >= 0));
}

function isValidPatch(patch: unknown): patch is PWebWorldMonsterUpdate {
  if (!patch || typeof patch !== 'object' || Array.isArray(patch)) return false;
  const value = patch as Partial<PWebWorldMonsterUpdate>;
  if (!Number.isSafeInteger(value.id) || (value.id as number) < 0) return false;
  if (value.model !== undefined && (typeof value.model !== 'string' || !value.model.trim())) return false;
  if (value.x !== undefined && !Number.isFinite(value.x)) return false;
  if (value.z !== undefined && !Number.isFinite(value.z)) return false;
  if (value.angle !== undefined && (!Number.isInteger(value.angle) || value.angle < 0 || value.angle >= 4096)) return false;
  if (value.hp !== undefined && (!Number.isFinite(value.hp) || value.hp < 0)) return false;
  return true;
}
