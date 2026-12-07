import type {PWebItemFacade} from '../pweb-items/pweb-item-facade';
import {addV02FacadeItem, type V02FacadeItemState} from './playable-v02-facade-item-replay';
import {getV02LocalBuyPrice, getV02LocalSellPrice} from './playable-v02-local-gameplay';

export type V02LocalEconomyResult = Readonly<{state: V02FacadeItemState; gold: number; accepted: boolean; reason: string}>;

function result(state: V02FacadeItemState, gold: number, accepted: boolean, reason: string): V02LocalEconomyResult {
  return Object.freeze({state: Object.freeze({...state, lastResult: reason}), gold, accepted, reason});
}

export function buyV02LocalItem(state: V02FacadeItemState, gold: number, code: string, facade: PWebItemFacade): V02LocalEconomyResult {
  if (!Number.isSafeInteger(gold) || gold < 0) throw new RangeError('V02 local Gold must be a non-negative safe integer');
  const price = getV02LocalBuyPrice(code);
  if (price === null) return result(state, gold, false, `V02_LOCAL_BUY · preço local não configurado para ${code}.`);
  if (gold < price) return result(state, gold, false, `V02_LOCAL_BUY · Gold local insuficiente (${gold} / ${price}).`);
  const added = addV02FacadeItem(state, facade, code);
  if (!added.accepted) return result(added.state, gold, false, added.reason);
  return result(added.state, gold - price, true, `V02_LOCAL_BUY · ${code} comprado por ${price} Gold local.`);
}

export function sellV02LocalItem(state: V02FacadeItemState, gold: number, instanceId: string, facade: PWebItemFacade): V02LocalEconomyResult {
  if (!Number.isSafeInteger(gold) || gold < 0) throw new RangeError('V02 local Gold must be a non-negative safe integer');
  const item = state.inventory.items.find(entry => entry.instanceId === instanceId);
  if (!item) return result(state, gold, false, `V02_LOCAL_SELL · instância ${instanceId} não está na bolsa.`);
  const price = getV02LocalSellPrice(item.definitionCode);
  if (price === null) return result(state, gold, false, `V02_LOCAL_SELL · ${item.definitionCode} não tem preço local configurado.`);
  if (item.count && item.count > 1) {
    const inventory = Object.freeze({items: state.inventory.items.map(entry => entry.instanceId === instanceId ? {...entry, count: item.count! - 1} : entry)});
    return result({...state, inventory, selectedId: instanceId}, gold + price, true, `V02_LOCAL_SELL · 1 ${item.definitionCode} vendido por ${price} Gold local.`);
  }
  const removed = facade.inventory.remove(state.inventory, instanceId);
  if (!removed.ok) return result(state, gold, false, `V02_LOCAL_SELL · ${removed.reason}.`);
  return result({...state, inventory: removed.state.inventory, selectedId: null}, gold + price, true, `V02_LOCAL_SELL · ${item.definitionCode} vendido por ${price} Gold local.`);
}
