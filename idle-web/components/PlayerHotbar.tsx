'use client';

import {useCallback, useEffect, useRef, useState} from 'react';

const HOTBAR_SLOTS = Object.freeze([1,2,3,4,5,6,7,8]);

export default function PlayerHotbar({slots=[],items=[],itemCatalog=[],onUse}:{slots?:Array<string|null>;items?:any[];itemCatalog?:any[];onUse?:(instanceId:string)=>void}) {
  const [pressed,setPressed]=useState<number|null>(null);
  const pressedTimer=useRef<number|null>(null);
  const flash=useCallback((slot:number)=>{
    setPressed(slot);
    if(pressedTimer.current!==null)window.clearTimeout(pressedTimer.current);
    pressedTimer.current=window.setTimeout(()=>{setPressed(null);pressedTimer.current=null;},160);
  },[]);
  useEffect(()=>{
    const onKeyDown=(event:KeyboardEvent)=>{
      const target=event.target;
      if(target instanceof HTMLElement&&(target.matches('input,textarea,select,[contenteditable="true"],[role="textbox"]')||target.closest('[data-login-form]')))return;
      if(event.repeat||event.ctrlKey||event.metaKey||event.altKey)return;
      const slot=Number(event.key);
      if(Number.isInteger(slot)&&slot>=1&&slot<=8){flash(slot);const instanceId=slots[slot-1];if(instanceId)onUse?.(instanceId);}
    };
    window.addEventListener('keydown',onKeyDown);
    return()=>{window.removeEventListener('keydown',onKeyDown);if(pressedTimer.current!==null)window.clearTimeout(pressedTimer.current);};
  },[flash,onUse,slots]);
  const byInstance=new Map(items.map(item=>[item.instanceId,item]));
  const byCode=new Map(itemCatalog.map(item=>[item.code,item]));
  return <div className="player-hotbar" role="toolbar" aria-label="Hotbar" data-testid="player-hotbar">
    {HOTBAR_SLOTS.map(key=>{const instanceId=slots[key-1]??null,item=instanceId?byInstance.get(instanceId):null,definition=item?byCode.get(item.itemCode):null;
      const label=item?`${definition?.displayName??definition?.name??item.itemCode} · key ${key} · quantity ${item.quantity}`:`Empty hotbar slot ${key}`;
      return <button type="button" disabled={!item} title={label} className={`player-hotbar__slot${item?' player-hotbar__slot--occupied':''}${pressed===key?' player-hotbar__slot--pressed':''}`} onClick={()=>{flash(key);if(instanceId)onUse?.(instanceId);}} key={key} data-hotbar-slot={key} aria-label={label}>
        {item&&<><img src={`/api/item-icons/${encodeURIComponent(item.itemCode)}`} alt="" onError={event=>{event.currentTarget.style.display='none';}}/><span className="player-hotbar__quantity">{item.quantity}</span></>}
        <kbd>{key}</kbd>
      </button>;
    })}
  </div>;
}
