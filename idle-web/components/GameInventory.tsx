'use client';

import {useEffect, useState, type SyntheticEvent} from 'react';
import itemCatalog from '@/public/data/item-inventory-catalog.json';
import {PvIcon, type PvIconName} from './ui/PvIcon';
import {useDraggable} from '../lib/ui/use-draggable';
import {HOTBAR_DRAG_MIME, writeHotbarDrag} from '../lib/ui/hotbar';
import {itemNamePtBr} from '../lib/ui/localization-pt-br';
import styles from './GameInventory.module.css';

// Itens do jogo: a bolsa e o equipamento vêm do servidor local (lib/local-accounts.ts).
// O catálogo só dá nome, ícone, requisitos e atributos de cada código.

type Definition = {
  code: string;
  name: string;
  slot?: string;
  image?: string;
  price?: number;
  damage?: number[];
  defense?: number[];
  absorb?: number[];
  attackRating?: number[];
  block?: number[];
  req?: Record<string, number>;
  restore?: Record<string, number | number[]>;
};

const CATALOG = new Map((itemCatalog as Definition[]).map(definition => [definition.code, definition]));
const CDN = '/pweb-assets/';
export const BAG_PAGE_SIZE = 24;

export type BagItem = Readonly<{code: string; name: string; category: string | null; qty: number; equipped: boolean;instanceId?:string;durability?:Readonly<{current:number;max:number}>}>;
export type PlayerBag = Readonly<{items: readonly BagItem[]; gold: number; status: string | null}>;
export type BagAction = 'equipItem' | 'unequipItem' | 'usePotion' | 'useCrystal';

const CATEGORY_LABEL: Record<string, string> = {WEAPON: 'Arma', ARMOR: 'Armadura', SHIELD: 'Escudo', RING: 'Anel', AMULET: 'Amuleto', POTION: 'Poção', ECORE: 'Cristal', MISC: 'Diversos'};
const CATEGORY_ICON: Record<string, PvIconName> = {WEAPON: 'sword', ARMOR: 'shield', SHIELD: 'shield', RING: 'sparkle', AMULET: 'sparkle', POTION: 'potion', MISC: 'bag'};
/** Espaços de equipamento sempre visíveis; os demais equipados aparecem depois deles. */
const EQUIP_SLOTS = ['WEAPON', 'SHIELD', 'ARMOR', 'AMULET', 'RING'] as const;
const STAT_LABEL: Record<string, string> = {level: 'Nível', str: 'Força', spi: 'Espírito', tal: 'Talento', dex: 'Agilidade', health: 'Saúde'};

export function isPotion(item: BagItem): boolean {
  const definition = CATALOG.get(item.code);
  return item.category === 'POTION' || !!definition?.restore;
}
const itemDisplayName=(item:Pick<BagItem,'code'|'name'>):string=>itemNamePtBr(item.code,item.name);
function isCrystal(item:BagItem):boolean{return item.code==='GP101'||item.code==='GP102';}
function useAction(item:BagItem):BagAction{return isPotion(item)?'usePotion':isCrystal(item)?'useCrystal':'equipItem';}

function range(values?: number[]): string | null {
  if (!values || values.length === 0) return null;
  return values.length > 1 ? `${values[0]}–${values[values.length - 1]}` : `${values[0]}`;
}

/**
 * Ícone do item. As imagens do catálogo são desenhadas em casas de 22 px (arma 1×3, armadura 3×4...),
 * então no boneco de equipamento (`fit`) a imagem cresce sem deformar até caber na casa, no máximo 2×.
 */
export function ItemIcon({code, name, size, fit}: {code: string; name: string; size: 'slot' | 'detail'; fit?: {w: number; h: number}}) {
  const [failed, setFailed] = useState(false);
  const [box, setBox] = useState<{w: number; h: number} | null>(null);
  const image = CATALOG.get(code)?.image;
  if (failed) {
    return <span className={`${styles.fallbackIcon} ${size === 'detail' ? styles.fallbackIconLarge : ''}`} aria-hidden="true">{name.slice(0, 2)}</span>;
  }
  const onLoad = fit ? (event: SyntheticEvent<HTMLImageElement>) => {
    const {naturalWidth: w, naturalHeight: h} = event.currentTarget;
    if (w > 0 && h > 0) {
      const scale = Math.min(2, fit.w / w, fit.h / h);
      setBox({w: Math.round(w * scale), h: Math.round(h * scale)});
    }
  } : undefined;
  return <img className={fit ? styles.iconFit : size === 'detail' ? styles.iconLarge : styles.icon} src={`/api/item-icons/${encodeURIComponent(code)}`} alt="" draggable={false}
    style={box ? {width: box.w, height: box.h} : undefined} onLoad={onLoad} onError={() => setFailed(true)}/>;
}

/** Tamanho interno (px) de cada casa do boneco; o CSS usa os mesmos números. */
const DOLL_FIT: Record<(typeof EQUIP_SLOTS)[number], {w: number; h: number}> = {
  WEAPON: {w: 58, h: 122}, SHIELD: {w: 58, h: 122}, ARMOR: {w: 88, h: 122}, AMULET: {w: 40, h: 40}, RING: {w: 40, h: 40},
};

export function GameInventory({bag, page, onPageChange, onAction, onClose, onOpenMerchant,onAssignPotionToHotbar}: {bag: PlayerBag; page:number; onPageChange:(page:number)=>void; onAction: (action: BagAction, code: string,instanceId?:string) => void; onClose: () => void; onOpenMerchant: () => void; onAssignPotionToHotbar?: (code:string)=>number|null}) {
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [hotbarStatus,setHotbarStatus]=useState('');
  const drag = useDraggable<HTMLElement>();
  const itemKey=(item:BagItem,index:number)=>item.instanceId??`${item.code}:${item.equipped?'equipped':'bag'}:${index}`;
  const equipped = bag.items.filter(item => item.equipped);
  const carried = bag.items.filter(item => !item.equipped);
  const pageCount=Math.max(2,Math.ceil(carried.length/BAG_PAGE_SIZE));
  const pageItems=carried.slice(page*BAG_PAGE_SIZE,(page+1)*BAG_PAGE_SIZE);
  useEffect(()=>setSelectedKey(null),[page]);
  const selected = bag.items.find((item,index)=>itemKey(item,index)===selectedKey) ?? null;
  const definition = selected ? CATALOG.get(selected.code) ?? null : null;
  const fixedSlots = EQUIP_SLOTS.map(category => ({category, item: equipped.find(item => item.category === category) ?? null}));
  const extraEquipped = equipped.filter(item => !fixedSlots.some(slot => slot.item?.code === item.code));

  const stats: {label: string; value: string}[] = [];
  if (definition) {
    const damage = range(definition.damage), defense = range(definition.defense), absorb = range(definition.absorb), block = range(definition.block);
    if (damage) stats.push({label: 'Dano', value: damage});
    if (defense) stats.push({label: 'Defesa', value: defense});
    if (absorb) stats.push({label: 'Absorção', value: absorb});
    if (block) stats.push({label: 'Bloqueio', value: block});
    if (definition.attackRating) stats.push({label: 'Acerto', value: range(definition.attackRating) ?? ''});
  }
  const requirements = definition?.req ? Object.entries(definition.req).map(([key, value]) => `${STAT_LABEL[key] ?? key} ${value}`) : [];

  return <section ref={drag.ref} className={`pv-panel pv-ornate pv-anim-pop ${styles.panel}`} aria-label="Inventário">
    <header className="pv-titlebar" {...drag.handleProps}>
      <h2 className="pv-wintitle">Inventário</h2>
      <button type="button" className="pv-close" onClick={onClose} aria-label="Fechar inventário" title="Fechar (I)">×</button>
    </header>

    <div className={`pv-scroll ${styles.body}`}>
      <div className={styles.column}>
        <h3>Equipado</h3>
        {/* boneco: arma à esquerda, escudo à direita, armadura no meio, amuleto em cima e anel embaixo */}
        <div className={styles.doll}>
          {fixedSlots.map(({category, item}) => item
            ? <button key={category} type="button" className={`${styles.dollSlot} ${selectedKey === itemKey(item,bag.items.indexOf(item)) ? styles.slotActive : ''}`} data-slot={category} onClick={() => setSelectedKey(itemKey(item,bag.items.indexOf(item)))}
                onDoubleClick={() => onAction('unequipItem', item.code)} title={`${CATEGORY_LABEL[category]}: ${itemDisplayName(item)}`} aria-label={`${CATEGORY_LABEL[category]}: ${itemDisplayName(item)}`}>
                <ItemIcon code={item.code} name={itemDisplayName(item)} size="slot" fit={DOLL_FIT[category]}/>
              </button>
            : <span key={category} className={`${styles.dollSlot} ${styles.dollEmpty}`} data-slot={category} title={`${CATEGORY_LABEL[category]}: vazio`}>
                <PvIcon name={CATEGORY_ICON[category] ?? 'bag'} />
                <small>{CATEGORY_LABEL[category]}</small>
              </span>)}
        </div>
        {extraEquipped.length > 0 && <div className={styles.extraEquipped}>
          {extraEquipped.map(item => <button key={item.instanceId??item.code} type="button" className={`${styles.slot} ${selectedKey === itemKey(item,bag.items.indexOf(item)) ? styles.slotActive : ''}`} onClick={() => setSelectedKey(itemKey(item,bag.items.indexOf(item)))} title={itemDisplayName(item)}>
            <ItemIcon code={item.code} name={itemDisplayName(item)} size="slot"/>
          </button>)}
        </div>}
        {fixedSlots.some(slot => slot.item) && <p className={styles.dollNames}>
          {fixedSlots.filter(slot => slot.item).map(slot => <span key={slot.category}><small>{CATEGORY_LABEL[slot.category]}</small> {itemDisplayName(slot.item!)}</span>)}
        </p>}

        <h3><span>Bolsa</span><span className={styles.pageControls} aria-label="Páginas da bolsa">
          {Array.from({length:pageCount},(_,index)=>index).map(index=><button key={index} type="button" aria-pressed={page===index} className={styles.pageButton} onClick={()=>onPageChange(index)} title={`Bolsa ${index+1}${index===1?' · atalho E':''}`}>{index+1}</button>)}
          <kbd className="pv-kbd">E</kbd>
        </span><span className={styles.count}>{pageItems.length}/{BAG_PAGE_SIZE}</span></h3>
        <div className={styles.grid} role="listbox" aria-label="Itens na bolsa">
          {pageItems.map((item) => <button key={item.instanceId??item.code} type="button" role="option" aria-selected={selectedKey===itemKey(item,bag.items.indexOf(item))} className={`${styles.slot} ${selectedKey===itemKey(item,bag.items.indexOf(item)) ? styles.slotActive : ''}`} onClick={() => setSelectedKey(itemKey(item,bag.items.indexOf(item)))} onDoubleClick={() => onAction(useAction(item), item.code,item.instanceId)} onContextMenu={isCrystal(item)?event=>{event.preventDefault();onAction('useCrystal',item.code,item.instanceId);}:undefined} title={isPotion(item) ? `${itemDisplayName(item)} · arraste para a barra F1–F8` : isCrystal(item)?`${itemDisplayName(item)} · clique direito ou duplo clique para invocar`:itemDisplayName(item)}
            draggable={isPotion(item)} onDragStart={isPotion(item) ? event => { event.dataTransfer.setData(HOTBAR_DRAG_MIME, writeHotbarDrag({entry: {kind: 'item', code: item.code}})); event.dataTransfer.effectAllowed = 'copy'; } : undefined}>
            <ItemIcon code={item.code} name={itemDisplayName(item)} size="slot"/>
            {item.qty > 1 && <span className={styles.qty}>{item.qty}</span>}
          </button>)}
          {Array.from({length: Math.max(0, BAG_PAGE_SIZE - pageItems.length)}).map((_, index) => <span key={`empty-${page}-${index}`} className={styles.emptySlot} aria-hidden="true"/>)}
        </div>
        <p className={styles.tip}>Página {page+1}/{pageCount} · pressione E para alternar. Dois cliques equipam ou usam; arraste poções para F1–F8.</p>
      </div>

      <aside className={styles.details} aria-live="polite">
        {!selected && <div className={styles.placeholder}><PvIcon name="sparkle" /><p>Selecione um item para ver os detalhes.</p></div>}
        {selected && <>
          <div className={styles.detailHead}>
            <span className={styles.detailArt}><ItemIcon code={selected.code} name={itemDisplayName(selected)} size="detail"/></span>
            <div>
              <strong>{itemDisplayName(selected)}</strong>
              <span>{selected.category ? CATEGORY_LABEL[selected.category] ?? selected.category : 'Item'} · {selected.code}</span>
              {selected.equipped && <span className={styles.badge}><PvIcon name="check" />Equipado</span>}
            </div>
          </div>
          {stats.length > 0 && <dl className={styles.stats}>{stats.map(line => <div key={line.label}><dt>{line.label}</dt><dd>{line.value}</dd></div>)}</dl>}
          {requirements.length > 0 && <p className={styles.req}><strong>Requer</strong> {requirements.join(' · ')}</p>}
          {definition?.price !== undefined && <p className={styles.muted}><PvIcon name="coins" />Valor de referência: {definition.price.toLocaleString('pt-BR')}</p>}
          {selected.durability&&<p className={styles.muted}>Durabilidade: {selected.durability.current}/{selected.durability.max}</p>}
          {selected.qty > 1 && <p className={styles.muted}>Quantidade: {selected.qty}</p>}
          <div className={styles.actions}>
            {selected.equipped
              ? <button type="button" className="pv-btn pv-btn--block" onClick={() => onAction('unequipItem', selected.code,selected.instanceId)}>Desequipar</button>
              : isPotion(selected)
                ? <>
                  <button type="button" className="pv-btn pv-btn--block" onClick={() => {const slot=onAssignPotionToHotbar?.(selected.code);setHotbarStatus(slot===null||slot===undefined?'A barra está cheia. Libere um atalho e tente novamente.':`${itemDisplayName(selected)} colocada no atalho F${slot+1}.`);}}>Colocar no cinto</button>
                  <button type="button" className="pv-btn pv-btn--primary pv-btn--block" onClick={() => onAction('usePotion', selected.code)}>Usar</button>
                </>
                : isCrystal(selected)
                  ? <button type="button" className="pv-btn pv-btn--primary pv-btn--block" onClick={() => onAction('useCrystal', selected.code)}>Invocar</button>
                  : <button type="button" className="pv-btn pv-btn--primary pv-btn--block" onClick={() => onAction('equipItem', selected.code,selected.instanceId)}>Equipar</button>}
          </div>
          {hotbarStatus&&<p className={styles.status} role="status">{hotbarStatus}</p>}
        </>}
        {bag.status && <p className={styles.status} role="status">{bag.status}</p>}
      </aside>
    </div>

    <footer className={styles.footer}>
      <strong className={styles.gold} title="Ouro">{bag.gold.toLocaleString('pt-BR')} <small>ouro</small></strong>
      <button type="button" className="pv-btn pv-btn--sm" onClick={onOpenMerchant}>Mercador <kbd className="pv-kbd">B</kbd></button>
    </footer>
  </section>;
}
