'use client';

import {useCallback, useEffect, useState, useSyncExternalStore} from 'react';
import * as THREE from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {projectCanonicalInventoryView} from '../lib/gameplay/player-inventory-view.mjs';
import {itemNamePtBr} from '../lib/ui/localization-pt-br';

const EQUIPMENT_SLOTS = [
  ['RHAND', 'Right hand'],
  ['LHAND', 'Left hand'],
  ['ARMOR', 'Armor']
] as const;

type InventoryViewItem = {instanceId:string; definitionId:string; itemCode:string; name:string; category:string; iconAvailable:boolean; quantity:number; ownerCharacterId:string; inventorySlotIndex:number|null; rolledStats:any; location:string};
type EquipmentReference = {instanceId:string; itemCode:string} | null;

function disposePreview(root: THREE.Object3D) {
  root.traverse(node => {
    const mesh = node as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.geometry?.dispose();
    const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const material of materials) {
      for (const value of Object.values(material)) {
        if ((value as THREE.Texture | undefined)?.isTexture) (value as THREE.Texture).dispose();
      }
      material.dispose();
    }
  });
}

let sharedPreviewRenderer: THREE.WebGLRenderer | null = null;
let previewQueue: Promise<void> = Promise.resolve();
const previewSnapshots = new Map<string, Promise<string | null>>();

function ensureSharedPreviewRenderer() {
  if (!sharedPreviewRenderer) {
    sharedPreviewRenderer = new THREE.WebGLRenderer({alpha:true, antialias:true, powerPreference:'low-power'});
    sharedPreviewRenderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.25));
    sharedPreviewRenderer.setSize(128, 128, false);
    sharedPreviewRenderer.setClearColor(0x000000, 0);
    sharedPreviewRenderer.outputColorSpace = THREE.SRGBColorSpace;
    sharedPreviewRenderer.toneMapping = THREE.NoToneMapping;
  }
  return sharedPreviewRenderer;
}

async function renderModelSnapshot(assetUrl:string, framing:'item'|'character'): Promise<string | null> {
  let model: THREE.Object3D | null = null;
  try {
    const response = await fetch(assetUrl);
    if (!response.ok) return null;
    const basePath=assetUrl.slice(0,assetUrl.lastIndexOf('/')+1);
    const gltf = await new GLTFLoader().parseAsync(await response.arrayBuffer(), basePath);
    model = gltf.scene;
    model.updateWorldMatrix(true, true);
    const bounds = new THREE.Box3().setFromObject(model);
    const size = bounds.getSize(new THREE.Vector3());
    const largestDimension = Math.max(size.x, size.y, size.z);
    if (!Number.isFinite(largestDimension) || largestDimension <= 0) return null;
    const center = bounds.getCenter(new THREE.Vector3());
    const scale = (framing==='item'?1.55:1.7) / largestDimension;
    model.scale.setScalar(scale);
    model.position.set(-center.x * scale, -center.y * scale, -center.z * scale);

    const scene = new THREE.Scene();
    scene.add(new THREE.HemisphereLight(0xdde3e8, 0x38342d, 1.6));
    const key = new THREE.DirectionalLight(0xf2e8d4, 1.7);
    key.position.set(-2, 3, 4);
    scene.add(key, model);
    const sphere = new THREE.Box3().setFromObject(model).getBoundingSphere(new THREE.Sphere());
    const camera = new THREE.PerspectiveCamera(32, 1, .01, 100);
    const distance = sphere.radius / Math.sin(THREE.MathUtils.degToRad(camera.fov) / 2) * (framing==='item'?1.12:1.06);
    camera.position.set(framing==='item'?distance*.48:0, framing==='item'?distance*.32:distance*.06, framing==='item'?distance*.82:distance);
    camera.lookAt(0, 0, 0);
    camera.near = Math.max(.01, distance - sphere.radius * 1.5);
    camera.far = distance + sphere.radius * 4;
    camera.updateProjectionMatrix();

    const renderer=ensureSharedPreviewRenderer();
    renderer.render(scene, camera);
    return renderer.domElement.toDataURL('image/png');
  } catch {
    // Some legacy items have neither a source icon nor a rebuilt ground model.
    return null;
  } finally {
    if (model) disposePreview(model);
  }
}

function getSharedModelSnapshot(cacheKey:string,assetUrl:string,framing:'item'|'character') {
  const existing = previewSnapshots.get(cacheKey);
  if (existing) return existing;
  const task = previewQueue.then(() => renderModelSnapshot(assetUrl,framing)).catch(() => null);
  previewQueue = task.then(() => undefined, () => undefined);
  previewSnapshots.set(cacheKey, task);
  return task;
}

function getGroundItemSnapshot(itemCode:string) {
  return getSharedModelSnapshot(`item:${itemCode}`,`/api/generated-items/${encodeURIComponent(itemCode)}/ground.glb`,'item');
}

export function getCharacterPortraitSnapshot(assetBase:string,modelPath:string) {
  const encodedPath=modelPath.split('/').map(encodeURIComponent).join('/');
  const url=`/api/generated-character/${encodeURIComponent(assetBase)}/${encodedPath}`;
  return getSharedModelSnapshot(`character:${assetBase}:${modelPath}`,url,'character');
}

function GroundItemPreview({itemCode}: {itemCode:string}) {
  const [snapshot, setSnapshot] = useState<string | null>(null);
  useEffect(() => {
    let active = true;
    setSnapshot(null);
    void getGroundItemSnapshot(itemCode).then(value => { if (active) setSnapshot(value); });
    return () => { active = false; };
  }, [itemCode]);
  return snapshot
    ? <img className="player-inventory__preview" src={snapshot} alt="" aria-hidden="true"/>
    : <span className="player-inventory__preview player-inventory__preview--empty" aria-hidden="true"/>;
}

function InventoryItemIcon({item}: {item: InventoryViewItem}) {
  const [useModelPreview, setUseModelPreview] = useState(!item.iconAvailable);
  useEffect(() => setUseModelPreview(!item.iconAvailable), [item.itemCode, item.iconAvailable]);

  if (useModelPreview) return <GroundItemPreview itemCode={item.itemCode}/>;
  return <img src={`/api/item-icons/${encodeURIComponent(item.itemCode)}`} alt="" onError={() => setUseModelPreview(true)}/>;
}

export default function PlayerInventoryPanel({authorityStore, itemCatalog, onClose, onEquipItem, onUnequipSlot, onAssignHotbar}: {authorityStore:any; itemCatalog:any[]; onClose:()=>void; onEquipItem?:(instanceId:string,slot:'RHAND'|'LHAND'|'ARMOR')=>any; onUnequipSlot?:(slot:'RHAND'|'LHAND'|'ARMOR')=>any; onAssignHotbar?:(instanceId:string,slot:number|null)=>void}) {
  const subscribe = useCallback((listener:()=>void) => authorityStore?.subscribe?.(listener) ?? (()=>{}), [authorityStore]);
  const getInventorySnapshot = useCallback(() => {
    const snapshot=authorityStore?.getSnapshot?.();
    return JSON.stringify({inventory:snapshot?.inventory??null,gold:snapshot?.character?.currency?.gold??0});
  }, [authorityStore]);
  const inventorySnapshot = useSyncExternalStore(subscribe, getInventorySnapshot, getInventorySnapshot);
  const authorityView=JSON.parse(inventorySnapshot??'null');
  const walletGold=Number.isSafeInteger(authorityView?.gold)&&authorityView.gold>=0?authorityView.gold:0;
  const formattedGold=new Intl.NumberFormat('pt-BR',{maximumFractionDigits:0}).format(walletGold);
  const view = projectCanonicalInventoryView({inventory:authorityView?.inventory??null}, itemCatalog);
  const items=view.items as InventoryViewItem[];
  const bagItems=items.filter(item=>item.location==='INVENTORY');
  const [selectedInstanceId,setSelectedInstanceId]=useState<string|null>(null);
  const [equipmentFeedback,setEquipmentFeedback]=useState('');
  const [hoveredItem,setHoveredItem]=useState<InventoryViewItem|null>(null);
  const [hotbarSlot,setHotbarSlot]=useState('FIRST_FREE');
  const equipped=view.equipped as Record<'RHAND'|'LHAND'|'ARMOR',EquipmentReference>;
  const byInstanceId = new Map<string,InventoryViewItem>(items.map((item:InventoryViewItem) => [item.instanceId, item]));
  const highestBagIndex=bagItems.reduce((highest,item)=>Math.max(highest,item.inventorySlotIndex??-1),-1);
  const slotCount = Math.max(72, Math.min(view.capacity as number, highestBagIndex+1));
  const bagBySlot=new Map(bagItems.map(item=>[item.inventorySlotIndex,item]));
  const slots:(InventoryViewItem|null)[] = Array.from({length:slotCount}, (_, index) => bagBySlot.get(index) ?? null);
  const selectedItem=items.find(item=>item.instanceId===selectedInstanceId)??null;
  const selectedDefinition=selectedItem?itemCatalog.find(definition=>definition?.id===selectedItem.definitionId)??itemCatalog.find(definition=>definition?.code===selectedItem.itemCode)??null:null;
  const canonicalFields=(value:any)=>value&&typeof value==='object'?Object.entries(value).filter(([,field])=>field!==null&&field!==undefined&&field!==''):[];
  const displayField=(value:any)=>Array.isArray(value)?value.join(' – '):typeof value==='object'?JSON.stringify(value):String(value);
  const selectedSlot=selectedItem?(selectedDefinition?.category==='ARMOR'?'ARMOR':selectedDefinition?.category==='SHIELD'?'LHAND':selectedDefinition?.category==='WEAPON'?(selectedItem.itemCode.startsWith('WS')?'LHAND':'RHAND'):null):null;
  const currentSlotItem=selectedSlot&&equipped[selectedSlot]?byInstanceId.get(equipped[selectedSlot]!.instanceId)??null:null;
  const supportedConsumable=Boolean(selectedItem&&['PL101','PM101'].includes(selectedItem.itemCode)&&selectedItem.category==='POTION');
  const compareRows:any[]=[];
  const comparableStats=[['Damage','damage'],['Defense','defence'],['Absorb','absorption']];
  for(const [label,key] of comparableStats){
    const nextValue=selectedItem?.rolledStats?.[key],currentValue=currentSlotItem?.rolledStats?.[key];
    if(Array.isArray(nextValue)&&Array.isArray(currentValue)&&nextValue.length===currentValue.length&&nextValue.every(Number.isFinite)&&currentValue.every(Number.isFinite)){
      const delta=nextValue.map((value:number,index:number)=>value-currentValue[index]);
      compareRows.push({label,value:nextValue.join('–'),delta});
    }else if(Number.isFinite(nextValue)&&Number.isFinite(currentValue))compareRows.push({label,value:String(nextValue),delta:[nextValue-currentValue]});
  }
  const formatDelta=(value:number)=>`${value>0?'+':''}${Number.isInteger(value)?value:value.toFixed(1)}`;
  const performEquipmentAction=(item:InventoryViewItem)=>{
    const definition=itemCatalog.find(row=>row?.id===item.definitionId)??itemCatalog.find(row=>row?.code===item.itemCode);
    const slot=definition?.category==='ARMOR'?'ARMOR':definition?.category==='SHIELD'?'LHAND':definition?.category==='WEAPON'?(item.itemCode.startsWith('WS')?'LHAND':'RHAND'):null;
    if(!slot)return;
    const isEquipped=equipped[slot]?.instanceId===item.instanceId;
    showEquipmentResult(isEquipped?onUnequipSlot?.(slot):onEquipItem?.(item.instanceId,slot));
  };
  const showEquipmentResult=(result:any)=>{
    const status=String(result?.status??'EQUIPMENT_ACTION_FAILED');
    setEquipmentFeedback(status.startsWith('REQUIREMENT')?'Requisitos não atendidos':status==='INVENTORY_FULL'?'Inventário cheio.':'EQUIPPED'===status||'UNEQUIPPED'===status?'Equipamento atualizado.':status.replaceAll('_',' '));
  };

  return <aside className="player-inventory" data-testid="player-inventory" data-player-inventory-open="true" role="dialog" aria-label="Inventory" onContextMenu={event=>event.preventDefault()}>
    <header className="player-inventory__header">
      <div><span className="player-inventory__eyebrow">PERSONAL EFFECTS</span><h2>Inventory</h2><small className="player-inventory__wallet" data-testid="inventory-wallet"><i aria-hidden="true">●</i> {formattedGold} Ouro</small></div>
      <button type="button" className="player-inventory__sort" onClick={()=>{const result=authorityStore?.sortInventory?.();setEquipmentFeedback(result?.status==='INVENTORY_SORTED'?'Bolsa organizada.':'Não foi possível organizar a bolsa.');}}>ORGANIZAR</button>
      <button type="button" data-testid="inventory-close" aria-label="Close inventory" onClick={onClose}>×</button>
    </header>
    <div className="player-inventory__body">
      <section className="player-inventory__bag" aria-label="Owned items">
        <div className="player-inventory__section-title"><span>Bag</span><span>{bagItems.length} / {view.capacity}</span></div>
        <div className="player-inventory__grid" data-testid="inventory-slots">
          {slots.map((item, index) => item ? <button type="button" className={`player-inventory__slot player-inventory__slot--filled${selectedInstanceId===item.instanceId?' player-inventory__slot--selected':''}`} onClick={()=>setSelectedInstanceId(item.instanceId)} onMouseEnter={()=>setHoveredItem(item)} onMouseLeave={()=>setHoveredItem(null)} onFocus={()=>setHoveredItem(item)} onBlur={()=>setHoveredItem(null)} onDoubleClick={()=>performEquipmentAction(item)} onContextMenu={event=>{event.preventDefault();performEquipmentAction(item);}} key={item.instanceId}
              data-testid="inventory-slot" data-item-instance-id={item.instanceId} data-item-code={item.itemCode}
              title={`${itemNamePtBr(item.itemCode,item.name)} · ${item.itemCode} · quantity ${item.quantity}${['PL101','PM101'].includes(item.itemCode)?' · select to assign to hotbar':['WEAPON','ARMOR','SHIELD'].includes(item.category)?' · double-click or right-click to equip':''}`} aria-label={`${itemNamePtBr(item.itemCode,item.name)}, ${item.itemCode}${item.quantity > 1 ? `, quantity ${item.quantity}` : ''}`} aria-pressed={selectedInstanceId===item.instanceId}>
              <span className="player-inventory__item-art" aria-hidden="true"><InventoryItemIcon item={item}/></span>
              {item.quantity > 1 && <span className="player-inventory__quantity">{item.quantity}</span>}
            </button> : <div className="player-inventory__slot" key={`empty-${index}`} aria-hidden="true" />)}
        </div>
        {hoveredItem&&<div className="player-inventory__tooltip" role="tooltip"><strong>{itemNamePtBr(hoveredItem.itemCode,hoveredItem.name)}</strong><span>{hoveredItem.itemCode}</span></div>}
        <p className="player-inventory__hint">Items shown here come from your current character's inventory.</p>
      </section>
      <section className="player-inventory__details" aria-label="Selected item details" data-testid="inventory-item-details">
        <div className="player-inventory__section-title"><span>Details</span><span>{selectedItem?.itemCode??'Select item'}</span></div>
        {selectedItem?<>
          <div className="player-inventory__detail-icon"><InventoryItemIcon item={selectedItem}/></div>
          <h3>{itemNamePtBr(selectedItem.itemCode,selectedDefinition?.displayName??selectedDefinition?.name??selectedItem.name)}</h3>
          <dl>
            <div><dt>Code</dt><dd>{selectedItem.itemCode}</dd></div>
            <div><dt>Quantity</dt><dd>{selectedItem.quantity}</dd></div>
            <div><dt>Category</dt><dd>{selectedDefinition?.category??selectedItem.category}</dd></div>
            {canonicalFields(selectedDefinition?.requirements).map(([key,value])=><div key={`req-${key}`}><dt>{key}</dt><dd>{displayField(value)}</dd></div>)}
          </dl>
          {canonicalFields(selectedDefinition?.stats).length>0&&<div className="player-inventory__canonical-fields"><strong>Stats</strong>{canonicalFields(selectedDefinition.stats).map(([key,value])=><div key={`stat-${key}`}><span>{key}</span><span>{displayField(value)}</span></div>)}</div>}
          {canonicalFields(selectedDefinition?.statRanges).length>0&&<details className="player-inventory__source-ranges"><summary>Source ranges</summary><div className="player-inventory__canonical-fields">{canonicalFields(selectedDefinition.statRanges).map(([key,value])=><div key={`range-${key}`}><span>{key}</span><span>{displayField(value)}</span></div>)}</div></details>}
          {compareRows.length>0&&<div className="player-inventory__comparison"><strong>Vs equipped · {currentSlotItem?.itemCode}</strong>{compareRows.map(row=>{const better=row.delta.every((value:number)=>value>=0)&&row.delta.some((value:number)=>value>0),worse=row.delta.every((value:number)=>value<=0)&&row.delta.some((value:number)=>value<0);return <div key={row.label}><span>{row.label}</span><span>{row.value} <b className={better?'player-inventory__comparison--better':worse?'player-inventory__comparison--worse':''}>({row.delta.map(formatDelta).join(' / ')})</b></span></div>;})}</div>}
          {selectedSlot&&<div className="player-inventory__equipment-actions">
            {equipped[selectedSlot]?.instanceId===selectedItem.instanceId
              ?<button type="button" onClick={()=>showEquipmentResult(onUnequipSlot?.(selectedSlot))}>Unequip</button>
              :<button type="button" onClick={()=>showEquipmentResult(onEquipItem?.(selectedItem.instanceId,selectedSlot))}>Equip</button>}
            {equipmentFeedback&&<span role="status" aria-live="polite">{equipmentFeedback}</span>}
          </div>}
          {supportedConsumable&&<div className="player-inventory__equipment-actions"><label>Hotbar <select aria-label="Consumable hotbar slot" value={hotbarSlot} onChange={event=>setHotbarSlot(event.target.value)}><option value="FIRST_FREE">Primeiro livre</option>{[1,2,3,4,5,6,7,8].map(slot=><option value={slot} key={slot}>{slot}</option>)}</select></label><button type="button" onClick={()=>onAssignHotbar?.(selectedItem.instanceId,hotbarSlot==='FIRST_FREE'?null:Number(hotbarSlot))}>ASSIGN HOTBAR</button></div>}
        </>:<p className="player-inventory__hint">Choose an item to inspect its source fields.</p>}
        <section className="player-inventory__equipment" aria-label="Equipped items">
          <div className="player-inventory__section-title"><span>Equipment</span><span>Owned gear</span></div>
          {EQUIPMENT_SLOTS.map(([slot, label]) => {
            const instance = equipped[slot];
            const item = instance ? byInstanceId.get(instance.instanceId) : null;
            return <div className="player-inventory__equipment-slot" key={slot} data-testid="inventory-equipment-slot" data-equipment-slot={slot} onDoubleClick={()=>instance&&showEquipmentResult(onUnequipSlot?.(slot))} onContextMenu={event=>{if(instance){event.preventDefault();showEquipmentResult(onUnequipSlot?.(slot));}}}>
              <span>{label}</span>
              <div className="player-inventory__equipment-art" aria-hidden="true">{item?<InventoryItemIcon item={item}/>:<span>—</span>}</div>
              <strong>{item ? `${itemNamePtBr(item.itemCode,item.name)} · ${item.itemCode}` : 'Empty'}</strong>
              {instance&&<button type="button" onClick={()=>showEquipmentResult(onUnequipSlot?.(slot))}>Unequip</button>}
            </div>;
          })}
        </section>
      </section>
    </div>
  </aside>;
}
