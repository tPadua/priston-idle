'use client';

import {useMemo, useState} from 'react';
import itemCatalog from '@/public/data/pweb-items-v1.json';
import dropModels from '@/public/data/pweb-item-drop-models-v1.json';
import {PWebEquipment, PWebInventory, PWebItemIcon, PWebItemPreview, PWebItemTooltip, PWebGroundItem, type PWebEquipmentSlot, type PWebInventoryItem, type PWebItemDefinition} from './PWebItemComponents';
import {PWebWorldGroundItemRenderer} from './PWebWorldGroundItemRenderer';
import {dropItemLocalReplay, equipItemLocalReplay, moveInventoryItemLocalReplay, pickupItemLocalReplay, unequipItemLocalReplay, type PWebGroundItemState} from '@/lib/pweb-items/item-system';
import {applyEquipmentVisual} from '@/lib/pweb-items/equipment-visual-handoff';
import styles from './PWebItemsLab.module.css';
import {itemNamePtBr} from '@/lib/ui/localization-pt-br';

const definitions = itemCatalog as PWebItemDefinition[];
const byCode = Object.fromEntries(definitions.map(definition => [definition.code, definition]));
const dropMap = dropModels as Record<string, string>;
const exactGroundModelCount = definitions.filter(definition => Boolean(dropMap[definition.code])).length;
const initialInventory: PWebInventoryItem[] = [
  {instanceId: 'LOCAL-UID-01', definitionCode: 'WA101', count: 1, cellX: 0, cellY: 0},
  {instanceId: 'LOCAL-UID-02', definitionCode: 'PM101', count: 5, cellX: 2, cellY: 0},
  {instanceId: 'LOCAL-UID-03', definitionCode: 'DS101', count: 1, cellX: 4, cellY: 0},
];

export default function PWebItemsLab() {
  const [inventory, setInventory] = useState(initialInventory);
  const [equipment, setEquipment] = useState<Partial<Record<PWebEquipmentSlot, PWebInventoryItem>>>({});
  const [ground, setGround] = useState<PWebGroundItemState | null>(null);
  const [groundSelected,setGroundSelected]=useState(false);
  const [selectedId, setSelectedId] = useState(initialInventory[0].instanceId);
  const [selectedCode, setSelectedCode] = useState('WA101');
  const [selectedSlot, setSelectedSlot] = useState<PWebEquipmentSlot>('weapon');
  const [bagCellX, setBagCellX] = useState(0);
  const [bagCellY, setBagCellY] = useState(0);
  const [query, setQuery] = useState('');
  const [catalogCategory, setCatalogCategory] = useState('ALL');
  const [log, setLog] = useState<string[]>(['V02_LOCAL_REPLAY · inventory fixture mounted']);
  const selectedItem = inventory.find(item => item.instanceId === selectedId);
  const selectedDefinition = byCode[selectedCode];
  const equippedVisual = selectedDefinition ? applyEquipmentVisual({family:'M1'}, {instanceId:'DEV-PREVIEW',definitionCode:selectedDefinition.code}) : null;
  const categoryMatches = (item: PWebItemDefinition) => {
    if (catalogCategory === 'ALL') return true;
    if (catalogCategory === 'WEAPON') return item.slot === 'WEAPON_ONE' || item.slot === 'WEAPON_TWO';
    if (catalogCategory === 'ARMOR') return item.slot === 'ARMOR';
    if (catalogCategory === 'SHIELD') return item.slot === 'SHIELDS';
    if (catalogCategory === 'POTION') return item.slot === 'POTION';
    return !['WEAPON_ONE','WEAPON_TWO','ARMOR','SHIELDS','POTION'].includes(item.slot ?? '');
  };
  const matchingItems = useMemo(() => definitions.filter(item => categoryMatches(item) && (!query || `${item.code} ${item.name} ${item.slot}`.toLowerCase().includes(query.toLowerCase()))), [query, catalogCategory]);
  const visibleItems = matchingItems.slice(0, 80);
  const record = (message: string) => setLog(current => [message, ...current].slice(0, 5));

  const localEquip = (instanceId: string, slot: PWebEquipmentSlot) => {
    const result = equipItemLocalReplay({items: inventory}, equipment, instanceId, slot, byCode);
    if (!result.ok) {record(`V02_LOCAL_REPLAY equip rejected · ${result.reason}`);return;}
    setInventory([...result.state.inventory.items]);
    setEquipment(result.state.equipment);
    setSelectedId('');
    record(`V02_LOCAL_REPLAY equip request · uid=${instanceId} slot=${slot}`);
  };
  const localUnequip = (slot: PWebEquipmentSlot) => {
    const result = unequipItemLocalReplay({items: inventory}, equipment, slot, {x: bagCellX, y: bagCellY}, byCode);
    if (!result.ok) {record(`V02_LOCAL_REPLAY unequip rejected · ${result.reason}`);return;}
    setEquipment(result.state.equipment);
    setInventory([...result.state.inventory.items]);
    setSelectedId(result.state.inventory.items.at(-1)?.instanceId ?? '');
    record(`V02_LOCAL_REPLAY unequip request · slot=${slot}`);
  };
  const moveInBag = (item: PWebInventoryItem, cell: {x: number; y: number}) => {
    const result = moveInventoryItemLocalReplay({items: inventory}, item.instanceId, cell, byCode);
    if (!result.ok) {record(`V02_LOCAL_REPLAY bag move rejected · ${result.reason}`);return;}
    setInventory([...result.state.items]);
    record(`V02_LOCAL_REPLAY bag drag · uid=${item.instanceId} cell=${cell.x},${cell.y}`);
  };
  const localDrop = (item: PWebInventoryItem) => {
    const result = dropItemLocalReplay({items: inventory}, item.instanceId, {x: 0, y: 0, z: 0}, byCode, equipment);
    if (!result.ok) {record(`V02_LOCAL_REPLAY drop rejected · ${result.reason}`);return;}
    setInventory([...result.state.inventory.items]);
    setGround(result.state.groundItem);
    setGroundSelected(false);
    setSelectedId('');
    record(`V02_LOCAL_REPLAY ground item created · uid=${item.instanceId}`);
  };
  const localPickup = (instanceId: string) => {
    if (!ground || ground.instanceId !== instanceId) return;
    const result = pickupItemLocalReplay({items: inventory}, ground, {x: 0, z: 0}, {x: bagCellX, y: bagCellY}, byCode);
    if (!result.ok) {record(`V02_LOCAL_REPLAY pickup rejected · ${result.reason}`);return;}
    setInventory([...result.state.inventory.items]);
    setSelectedId(instanceId);
    setGround(null);
    setGroundSelected(false);
    record(`V02_LOCAL_REPLAY pickup applied locally · uid=${instanceId}`);
  };
  const mountStressInventory = () => {
    const stressItems = Array.from({length: 72}, (_, index) => ({instanceId: `DEV-STRESS-${index + 1}`, definitionCode: 'PM101', count: index % 5 + 1, cellX: index % 12, cellY: Math.floor(index / 12)}));
    setInventory(stressItems);
    setEquipment({});
    setGround(null);
    setSelectedId(stressItems[0].instanceId);
    setSelectedCode('PM101');
    record('DEV STRESS FIXTURE · 72 one-cell items mounted');
  };

  return <main className={styles.page}>
    <header className={styles.header}><div><span className={styles.kicker}>PWEB ITEM PARITY · ISOLATED UI</span><h1>Inventory & Equipment</h1><p>Public asset catalog + callbacks; this route does not connect to a game session.</p></div><span className={styles.localBadge}>V02_LOCAL_REPLAY · FAKE DEV FIXTURES</span></header>
    <div className={styles.layout}>
      <PWebInventory items={inventory} definitions={byCode} selectedId={selectedId} onSelect={item => {setSelectedId(item.instanceId);setSelectedCode(item.definitionCode)}} onShiftClick={item=>{const definition=byCode[item.definitionCode];if(definition?.slot==='POTION')record(`USE_REQUESTED_LOCAL · ${item.definitionCode} · no effect simulated`);else record(`SHIFT_ACTION_UNRESOLVED_LOCAL · ${item.definitionCode}`)}} onDrop={moveInBag} onDropOutside={localDrop}/>
      <PWebEquipment equipment={equipment} definitions={byCode} onEquip={localEquip} onUnequip={localUnequip}/>
      <section className={styles.previewColumn}>
        {selectedDefinition && <><PWebItemPreview definition={selectedDefinition} modelPath={dropMap[selectedDefinition.code] ? `models/drop/${dropMap[selectedDefinition.code]}.model.json` : undefined} evidence="Definition + model path are public CDN references; instance data below is local fixture."/><details><summary>Equipped visual mapping · {equippedVisual?.status}</summary><p>{equippedVisual?.operation}{equippedVisual?.asset ? ` · ${equippedVisual.asset}` : ''}{equippedVisual?.attachment ? ` · ${equippedVisual.attachment.mountName} / bone ${equippedVisual.attachment.bone}` : ''}</p><small>{equippedVisual?.evidence}</small></details><PWebItemTooltip definition={selectedDefinition} placement="inline"/></>}
        <section className={styles.catalog}>
          <label>Public item catalog<input value={query} onChange={event => setQuery(event.target.value)} placeholder="Search code, name or exact slot"/></label>
          <label className={styles.categoryFilter}>Catalog group<select value={catalogCategory} onChange={event => setCatalogCategory(event.target.value)}><option value="ALL">All templates</option><option value="WEAPON">Weapon slots</option><option value="ARMOR">Body armor</option><option value="SHIELD">Shields</option><option value="POTION">Potions</option><option value="OTHER">Other / exact slot retained</option></select></label>
          <div className={styles.catalogResults}>{visibleItems.map(item => <button key={item.code} type="button" onClick={() => {setSelectedCode(item.code);setBagCellX(0);setBagCellY(0)}} className={selectedCode === item.code ? styles.active : ''}><PWebItemIcon definition={item} className={styles.catalogIcon}/><span className={styles.catalogText}>{itemNamePtBr(item.code,item.name)}</span><small>{item.code} · {item.slot}</small></button>)}</div>
          <small>Showing {visibleItems.length} of {matchingItems.length} matches; catalog contains {definitions.length} templates. Results use direct public icon refs.</small>
        </section>
      </section>
    </div>
    <section className={styles.replay}>
      <div><span className={styles.kicker}>LOCAL REPLAY CONTROLS</span><h2>State transitions (DEV only)</h2></div>
      <div className={styles.actions}><label>Equip slot<select value={selectedSlot} onChange={event => setSelectedSlot(event.target.value as PWebEquipmentSlot)}>{['weapon','shield','armor','costume','amulet','ring1','ring2','sheltom','bracelets','gloves','boots'].map(slot => <option key={slot}>{slot}</option>)}</select></label><label>Local bag cell X<input type="number" min="0" max="11" value={bagCellX} onChange={event => setBagCellX(Number(event.target.value))}/></label><label>Local bag cell Y<input type="number" min="0" max="5" value={bagCellY} onChange={event => setBagCellY(Number(event.target.value))}/></label><button type="button" onClick={mountStressInventory}>Mount 72 item DEV stress grid</button><button type="button" disabled={!selectedItem} onClick={() => selectedItem && localEquip(selectedItem.instanceId, selectedSlot)}>Equip selected local item</button><button type="button" disabled={!equipment[selectedSlot]} onClick={() => localUnequip(selectedSlot)}>Unequip selected local slot</button><button type="button" disabled={!selectedItem} onClick={() => selectedItem && localDrop(selectedItem)}>Drop selected local item</button><button type="button" disabled={!ground} onClick={() => ground && localPickup(ground.instanceId)}>Apply local pickup</button></div>
      <div className={styles.ground}><strong>Ground fixture</strong>{ground ? <><PWebWorldGroundItemRenderer item={ground} groundHeight={ground.position.y??0} selected={groundSelected} onSelect={instanceId=>{setGroundSelected(true);record(`V02_LOCAL_REPLAY ground item selected · uid=${instanceId}`)}}/><PWebGroundItem instanceId={ground.instanceId} code={ground.definitionCode} name={byCode[ground.definitionCode]?.name ?? ground.definitionCode} iconPath={byCode[ground.definitionCode]?.image} positionLabel={`x=${ground.position.x} z=${ground.position.z}`} onPickup={localPickup} evidence="V02_LOCAL_REPLAY"/></> : <span>No local ground item</span>}</div>
      <ol className={styles.log}>{log.map((entry, index) => <li key={`${entry}-${index}`}>{entry}</li>)}</ol>
      <p className={styles.contractNote}>These buttons mutate only this React fixture. They do not send PWeb protocol messages, validate item eligibility, persist inventory, or prove server-side pickup/equip behavior.</p>
    </section>
    <footer className={styles.footer}>PWEB CDN public snapshots · item definitions: {definitions.length} unique codes · exact ground models: {exactGroundModelCount} · no authenticated state loaded</footer>
  </main>;
}
