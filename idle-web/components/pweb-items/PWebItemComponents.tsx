'use client';

import {useRef, useState, type DragEvent} from 'react';
import {PWEB_EQUIPMENT_SLOTS, type PWebEquipmentSlot, type PWebInventoryItemState} from '@/lib/pweb-items/item-system';
import {itemNamePtBr} from '@/lib/ui/localization-pt-br';
import styles from './PWebItemComponents.module.css';

export type PWebItemDefinition = {
  code: string;
  name: string;
  family?: string;
  slot?: string;
  w?: number;
  h?: number;
  image?: string;
  price?: number;
  weight?: number;
  damage?: number[];
  durability?: number[];
  attackRating?: number[];
  attackSpeed?: number;
  critical?: number;
  block?: number[];
  defense?: number[];
  absorb?: number[];
  moveSpeed?: number;
  range?: number;
  potionSpace?: number;
  restore?: Record<string, number | number[]>;
  req?: Record<string, number>;
};

export type PWebInventoryItem = PWebInventoryItemState;

const CDN = 'https://cdn.pweb.world/assets/';
export type {PWebEquipmentSlot};
const labels: Record<PWebEquipmentSlot, string> = {
  weapon: 'Weapon', shield: 'Shield', armor: 'Armor', costume: 'Costume', amulet: 'Amulet', ring1: 'Ring 1', ring2: 'Ring 2', sheltom: 'Sheltom', bracelets: 'Bracelets', gloves: 'Gloves', boots: 'Boots',
};

function assetUrl(path?: string) {
  if (!path) return undefined;
  return `${CDN}${path.replace(/^\/+/, '')}`;
}

export function PWebItemIcon({definition, className}: {definition: PWebItemDefinition; className?: string}) {
  const [assetStatus, setAssetStatus] = useState<'PENDING' | 'LOADED' | 'FAILED'>('PENDING');
  const url = assetUrl(definition.image);
  const failed = assetStatus === 'FAILED';
  const missing = !url || failed;
  return <span className={`${styles.icon} ${className ?? ''}`} aria-hidden="true" data-asset-status={missing ? 'PUBLIC_ICON_MISSING' : assetStatus} data-diagnostic={missing ? 'PUBLIC_ICON_MISSING' : undefined} title={missing ? `${definition.code}: PUBLIC_ICON_MISSING` : undefined}>
    {url && !failed ? <img src={url} alt="" draggable={false} onLoad={() => setAssetStatus('LOADED')} onError={() => setAssetStatus('FAILED')}/> : <span>ICON MISSING</span>}
  </span>;
}

export function PWebItemTooltip({definition, visible = true, placement = 'overlay'}: {definition: PWebItemDefinition; visible?: boolean; placement?: 'overlay' | 'inline'}) {
  if (!visible) return null;
  const statFields = [
    ['damage', 'Poder de Ataque'], ['attackRating', 'Taxa de Ataque'], ['attackSpeed', 'Velocidade de Ataque'],
    ['range', 'Alcance'], ['critical', 'Crítico'], ['defense', 'Defesa'], ['durability', 'Integridade'],
    ['absorb', 'Absorção'], ['block', 'Bloqueio'], ['moveSpeed', 'Movimento'], ['potionSpace', 'Espaço para poção'],
  ] as const;
  const formatValue = (value: unknown): string => Array.isArray(value)
    ? value.length === 4 ? `${value[0]} – ${value[1]} · ${value[2]} – ${value[3]}` : value.join(' – ')
    : value && typeof value === 'object' ? Object.entries(value).map(([key, part]) => `${key}: ${formatValue(part)}`).join(', ')
      : String(value);
  const stats: Array<[string, string, unknown]> = [];
  for (const [key, label] of statFields) {
    const value = definition[key];
    if (value !== undefined) stats.push([key, label, value]);
  }
  if (definition.restore !== undefined) stats.push(['restore', 'Restauração', definition.restore]);
  const requirementLabels: Record<string, string> = {level:'Level',str:'STR',spi:'SPI',tal:'TAL',dex:'DEX',health:'HEALTH'};
  const requirementOrder = ['level','str','spi','tal','dex','health'] as const;
  const requirements = requirementOrder.flatMap(stat=>definition.req?.[stat]===undefined?[]:[[stat,definition.req[stat]] as const]);
  return <div className={`${styles.tooltip} ${placement === 'inline' ? styles.tooltipInline : ''}`} role="tooltip" data-testid="pweb-item-tooltip">
    <strong>{itemNamePtBr(definition.code,definition.name)}</strong>
    <span className={styles.muted}>{definition.code}{definition.slot ? ` · ${definition.slot}` : ''}</span>
    {stats.length > 0 && <section><b>Atributos do catálogo</b>{stats.map(([key, label, value]) => <div key={key}><span>{label}</span><strong>{formatValue(value)}</strong></div>)}</section>}
    {requirements.length > 0 && <section><b>Requisitos PWeb</b>{requirements.map(([key, value]) => <div key={key}><span>{requirementLabels[key]}</span><strong>{value}</strong></div>)}</section>}
    {(definition.weight !== undefined || definition.price !== undefined) && <section>{definition.weight !== undefined && <div><span>Peso</span><strong>{definition.weight}</strong></div>}{definition.price !== undefined && <div><span>Preço de venda</span><strong>{definition.price}</strong></div>}</section>}
  </div>;
}

export function PWebItemPreview({definition, modelPath, evidence}: {definition: PWebItemDefinition; modelPath?: string; evidence?: string}) {
  return <article className={styles.preview} data-testid="pweb-item-preview">
    <div className={styles.previewImage}><PWebItemIcon definition={definition}/></div>
    <div className={styles.previewInfo}><strong>{itemNamePtBr(definition.code,definition.name)}</strong><span>{definition.code} · {definition.slot ?? 'sem slot'}</span><span>Tamanho: {definition.w ?? '?'}×{definition.h ?? '?'}</span><span>Modelo 3D: {modelPath ?? 'sem modelo'}</span>{evidence && <small>{evidence}</small>}</div>
  </article>;
}

export function PWebInventory({items, definitions, selectedId, onSelect, onDrop, onDropOutside, onRightClick, onShiftClick, readOnly = false}: {
  items: PWebInventoryItem[];
  definitions: Record<string, PWebItemDefinition>;
  selectedId?: string;
  onSelect?: (item: PWebInventoryItem) => void;
  onDrop?: (item: PWebInventoryItem, cell: {x: number; y: number}) => void;
  onDropOutside?: (item: PWebInventoryItem) => void;
  onRightClick?: (item: PWebInventoryItem) => void;
  onShiftClick?: (item: PWebInventoryItem) => void;
  readOnly?: boolean;
}) {
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const handledDrop = useRef(false);
  const dragging = items.find(item => item.instanceId === draggingId);
  const hovered = items.find(item => item.instanceId === hoveredId);
  const byCell = new Map(items.map(item => [`${item.cellX},${item.cellY}`, item]));
  const occupied = new Set<string>();
  for (const item of items) {
    const definition = definitions[item.definitionCode];
    for (let dy = 0; dy < Math.max(1, definition?.h ?? 1); dy++) for (let dx = 0; dx < Math.max(1, definition?.w ?? 1); dx++) occupied.add(`${item.cellX + dx},${item.cellY + dy}`);
  }
  const cellDrop = (event: DragEvent<HTMLButtonElement>, x: number, y: number) => {
    event.preventDefault();
    handledDrop.current = true;
    if (dragging && !readOnly) onDrop?.(dragging, {x, y});
    setDraggingId(null);
  };
  return <section className={styles.window} aria-label="Inventory" data-testid="pweb-inventory">
    <header className={styles.windowHeader}><h2>Inventário</h2></header>
    <div className={styles.inventoryGrid}>
      {Array.from({length: 72}, (_, index) => {
        const x = index % 12, y = Math.floor(index / 12), item = byCell.get(`${x},${y}`), definition = item ? definitions[item.definitionCode] : undefined;
        if (!item && occupied.has(`${x},${y}`)) return null;
        const width = Math.min(12 - x, Math.max(1, definition?.w ?? 1));
        const height = Math.min(6 - y, Math.max(1, definition?.h ?? 1));
        return <button key={index} type="button" className={`${styles.cell} ${item ? styles.filled : ''} ${selectedId === item?.instanceId ? styles.selected : ''}`} style={{gridColumn: `${x + 1} / span ${item ? width : 1}`, gridRow: `${y + 1} / span ${item ? height : 1}`}} aria-label={item && definition ? `${itemNamePtBr(definition.code,definition.name)}${item.count && item.count > 1 ? ` × ${item.count}` : ''}` : `Inventory cell ${x + 1}, ${y + 1}`} onMouseEnter={() => setHoveredId(item?.instanceId ?? null)} onMouseLeave={() => setHoveredId(null)} onFocus={() => setHoveredId(item?.instanceId ?? null)} onBlur={() => setHoveredId(null)} onClick={event => {if(!item)return;if(event.shiftKey)onShiftClick?.(item);else onSelect?.(item)}} onContextMenu={event => {if(item){event.preventDefault();onRightClick?.(item)}}} draggable={!!item && !readOnly} onDragStart={event => {handledDrop.current=false;if(item){event.dataTransfer.setData('text/plain', item.instanceId);event.dataTransfer.effectAllowed='move';setDraggingId(item.instanceId)}}} onDragEnd={event => {if(!handledDrop.current&&event.dataTransfer.dropEffect==='none'&&dragging&&!readOnly)onDropOutside?.(dragging);setDraggingId(null)}} onDragOver={event => event.preventDefault()} onDrop={event => cellDrop(event, x, y)}>
          {item && definition && <><PWebItemIcon definition={definition} className={styles.gridIcon}/>{item.count && item.count > 1 && <small className={styles.stackCount}>{item.count}</small>}<span className={styles.itemName}>{itemNamePtBr(definition.code,definition.name)}</span></>}
        </button>;
      })}
    </div>
    {hovered && definitions[hovered.definitionCode] && <PWebItemTooltip definition={definitions[hovered.definitionCode]} placement="inline"/>}
    <small className={styles.hint}>{readOnly ? 'Somente leitura' : 'Arraste para organizar ou equipar'}</small>
  </section>;
}

export function PWebEquipment({equipment, definitions, selectedSlot, onEquip, onUnequip, readOnly = false}: {
  equipment: Partial<Record<PWebEquipmentSlot, PWebInventoryItem>>;
  definitions: Record<string, PWebItemDefinition>;
  selectedSlot?: PWebEquipmentSlot;
  onEquip?: (instanceId: string, slot: PWebEquipmentSlot) => void;
  onUnequip?: (slot: PWebEquipmentSlot) => void;
  readOnly?: boolean;
}) {
  const [hoveredSlot,setHoveredSlot]=useState<PWebEquipmentSlot|null>(null);
  const hoveredItem=hoveredSlot?equipment[hoveredSlot]:undefined;
  const hoveredDefinition=hoveredItem?definitions[hoveredItem.definitionCode]:undefined;
  return <section className={styles.window} aria-label="Equipment" data-testid="pweb-equipment">
    <header className={styles.windowHeader}><h2>Equipamento</h2></header>
    <div className={styles.equipmentGrid}>
      {PWEB_EQUIPMENT_SLOTS.map(slot => {
        const item = equipment[slot], definition = item ? definitions[item.definitionCode] : undefined;
        return <button key={slot} type="button" className={`${styles.equipmentSlot} ${selectedSlot === slot ? styles.selected : ''} ${item ? styles.filled : ''}`} aria-label={`${labels[slot]}${definition ? `: ${itemNamePtBr(definition.code,definition.name)}` : ': empty'}`} onMouseEnter={()=>setHoveredSlot(slot)} onMouseLeave={()=>setHoveredSlot(null)} onFocus={()=>setHoveredSlot(slot)} onBlur={()=>setHoveredSlot(null)} onContextMenu={event => {if(item && !readOnly){event.preventDefault();onUnequip?.(slot)}}} onDragOver={event => event.preventDefault()} onDrop={event => {event.preventDefault();const id=event.dataTransfer.getData('text/plain');if(!readOnly&&id){event.dataTransfer.dropEffect='move';onEquip?.(id,slot)}}}>
          {item && definition ? <span><PWebItemIcon definition={definition}/>{item.count && item.count > 1 && <small className={styles.stackCount}>{item.count}</small>}</span> : <span className={styles.slotLabel}>{labels[slot]}</span>}
        </button>;
      })}
    </div>
    {hoveredDefinition&&<PWebItemTooltip definition={hoveredDefinition} placement="inline"/>}
    <small className={styles.hint}>{readOnly ? 'Read-only equipment view' : 'Right-click/card unequip and drag equip are host callbacks, not local game rules.'}</small>
  </section>;
}

export function PWebGroundItem({instanceId, code, name, iconPath, positionLabel, onPickup, evidence}: {instanceId: string; code: string; name: string; iconPath?: string; positionLabel?: string; onPickup?: (instanceId: string) => void; evidence?: string}) {
  return <button type="button" className={styles.groundItem} data-testid="pweb-ground-item" onClick={() => onPickup?.(instanceId)} aria-label={`Ground item ${name}`}>
    <PWebItemIcon definition={{code, name, image: iconPath}}/><span><strong>{name}</strong><small>{code}{positionLabel ? ` · ${positionLabel}` : ''}</small>{evidence && <small>{evidence}</small>}</span>
  </button>;
}
