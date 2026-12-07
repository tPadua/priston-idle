'use client';

import {useCallback, useEffect, useRef, useState} from 'react';
import {PRISONIDLE_MINIMAP_RANGE_PRESETS, PRISONIDLE_MINIMAP_RANGE_V1, PRISONIDLE_MINIMAP_UPDATE_HZ, projectAutoHuntHomeMarker, projectMinimapDirection, projectMinimapHeading, projectMinimapSnapshot} from '../lib/gameplay/minimap-projection.mjs';

type Props = {snapshotRef:{current:any};mapName:string;expanded:boolean;visible:boolean;onToggleExpanded:()=>void};

export default function PlayerMinimap({snapshotRef,mapName,expanded,visible,onToggleExpanded}:Props) {
  const canvasRef=useRef<HTMLCanvasElement>(null);
  const coordinateRef=useRef<HTMLSpanElement>(null);
  const [rangeIndex,setRangeIndex]=useState(PRISONIDLE_MINIMAP_RANGE_PRESETS.indexOf(PRISONIDLE_MINIMAP_RANGE_V1));
  const range=PRISONIDLE_MINIMAP_RANGE_PRESETS[rangeIndex]??PRISONIDLE_MINIMAP_RANGE_V1;
  const changeRange=useCallback((step:number)=>setRangeIndex(index=>Math.max(0,Math.min(PRISONIDLE_MINIMAP_RANGE_PRESETS.length-1,index+step))),[]);
  const onWheel=(event:React.WheelEvent<HTMLElement>)=>{
    event.preventDefault();event.stopPropagation();
    if(event.deltaY!==0)changeRange(event.deltaY>0?1:-1);
  };

  useEffect(()=>{
    if(!visible)return;
    const canvas=canvasRef.current;
    const coordinates=coordinateRef.current;
    const context=canvas?.getContext('2d');
    if(!canvas||!context)return;
    const draw=()=>{
      if(!visible||!canvas.isConnected)return;
      const rect=canvas.getBoundingClientRect();
      const size=Math.min(rect.width,rect.height);
      if(size<1)return;
      const dpr=Math.min(window.devicePixelRatio||1,2);
      const pixels=Math.max(1,Math.round(size*dpr));
      if(canvas.width!==pixels||canvas.height!==pixels){canvas.width=pixels;canvas.height=pixels;}
      context.setTransform(dpr,0,0,dpr,0,0);
      context.clearRect(0,0,size,size);
      const center=size/2,radius=center-7;
      context.save();
      context.beginPath();context.arc(center,center,radius,0,Math.PI*2);context.clip();
      const background=context.createRadialGradient(center,center,center*.08,center,center,radius);
      background.addColorStop(0,'#242923');background.addColorStop(.72,'#1b201d');background.addColorStop(1,'#101513');
      context.fillStyle=background;context.fillRect(0,0,size,size);
      context.strokeStyle='rgba(183,151,94,.20)';context.lineWidth=1;
      for(const fraction of [.25,.5,.75,1]){context.beginPath();context.arc(center,center,radius*fraction,0,Math.PI*2);context.stroke();}
      context.beginPath();context.moveTo(center-radius,center);context.lineTo(center+radius,center);context.moveTo(center,center-radius);context.lineTo(center,center+radius);context.stroke();
      const frame=snapshotRef.current;
      const projected=projectMinimapSnapshot(frame,{range,size});
      const autoHunt=frame?.autoHunt;
      const homeMarker=autoHunt?.enabled&&autoHunt.homeWorldPosition
        ?projectAutoHuntHomeMarker(autoHunt.homeWorldPosition,frame.playerPosition,{range,size,homeRadius:autoHunt.homeRadius??540}):null;
      if(expanded&&homeMarker?.withinRange){
        context.beginPath();context.arc(homeMarker.x,homeMarker.y,homeMarker.radiusPx,0,Math.PI*2);
        context.fillStyle='rgba(91,154,185,.055)';context.strokeStyle='rgba(117,190,218,.58)';context.lineWidth=1.5;
        context.fill();context.stroke();
      }
      for(const item of projected.groundItems){
        context.save();context.translate(item.x,item.y);context.rotate(Math.PI/4);context.fillStyle='#d3a54f';context.strokeStyle='#f0d491';context.lineWidth=1;
        context.fillRect(-3,-3,6,6);context.strokeRect(-3,-3,6,6);context.restore();
      }
      for(const money of projected.groundMoney){
        context.beginPath();context.arc(money.x,money.y,3,0,Math.PI*2);context.fillStyle='#f0c54e';context.strokeStyle='#fff0a7';context.lineWidth=1.2;
        context.fill();context.stroke();context.beginPath();context.arc(money.x,money.y,1,0,Math.PI*2);context.fillStyle='#8b5b1e';context.fill();
      }
      for(const marker of projected.monsters){
        const starter=marker.classification==='PRISONIDLE_GAMEPLAY_ENCOUNTERS';
        context.beginPath();context.arc(marker.x,marker.y,marker.isTarget?7:starter?4.5:4,0,Math.PI*2);
        context.fillStyle=marker.isTarget?'#f07862':starter?'#a23833':'#773c39';
        context.strokeStyle=marker.isTarget?'#ffe1a3':starter?'#d36b58':'#c07a63';context.lineWidth=marker.isTarget?2:1;
        context.fill();context.stroke();
        if(marker.isTarget){context.beginPath();context.arc(marker.x,marker.y,10,0,Math.PI*2);context.strokeStyle='rgba(255,214,144,.82)';context.lineWidth=1.5;context.stroke();}
      }
      if(projected.targetEdge){
        const edge=projected.targetEdge;
        context.save();context.translate(edge.x,edge.y);context.rotate(Math.atan2(edge.directionY,edge.directionX)+Math.PI/2);
        context.beginPath();context.moveTo(0,-8);context.lineTo(6,6);context.lineTo(0,3);context.lineTo(-6,6);context.closePath();
        context.fillStyle='#f07862';context.strokeStyle='#ffe1a3';context.lineWidth=1;context.fill();context.stroke();context.restore();
      }
      if(homeMarker){
        context.beginPath();context.arc(homeMarker.x,homeMarker.y,5,0,Math.PI*2);
        context.fillStyle='#70b6d5';context.strokeStyle='#f2d58e';context.lineWidth=1.5;context.fill();context.stroke();
        context.beginPath();context.arc(homeMarker.x,homeMarker.y,1.6,0,Math.PI*2);context.fillStyle='#fff1c7';context.fill();
      }
      const camera=frame?.cameraDirection;
      if(camera&&Number.isFinite(camera.x)&&Number.isFinite(camera.z)){
        const cameraPoint=projectMinimapDirection(camera,size,radius*.22);
        if(cameraPoint){context.beginPath();context.moveTo(center,center);context.lineTo(cameraPoint.x,cameraPoint.y);
          context.strokeStyle='rgba(170,193,202,.82)';context.lineWidth=2.5;context.lineCap='round';context.stroke();}
      }
      const heading=frame?.facingDirection?projectMinimapDirection(frame.facingDirection,size,Math.min(20,radius*.22)):
        projectMinimapHeading(frame?.heading??0,size,Math.min(20,radius*.22));
      if(heading&&heading.angle!==null){
        const facingAngle=heading.angle;
        context.save();context.translate(center,center);context.rotate(facingAngle);
        context.beginPath();context.moveTo(0,-13);context.lineTo(8,9);context.lineTo(0,5);context.lineTo(-8,9);context.closePath();
        context.fillStyle='#f1d58f';context.strokeStyle='#fff1cf';context.lineWidth=1;context.fill();context.stroke();context.restore();
      }
      context.fillStyle='rgba(0,0,0,.52)';context.fillRect(center-31,center+radius-19,62,15);
      context.font='10px ui-monospace, monospace';context.textAlign='center';context.textBaseline='middle';context.fillStyle='#d7c9aa';
      context.fillText(`R ${range}`,center,center+radius-11);
      context.restore();
      context.beginPath();context.arc(center,center,radius,0,Math.PI*2);context.strokeStyle='#a9854f';context.lineWidth=2;context.stroke();
      context.beginPath();context.arc(center,center,radius-3,0,Math.PI*2);context.strokeStyle='rgba(221,191,131,.32)';context.lineWidth=1;context.stroke();
      context.font='600 10px Georgia, serif';context.textAlign='center';context.textBaseline='middle';context.fillStyle='#dfcfaa';
      context.fillText('N',center,13);context.fillText('E',size-13,center);context.fillText('S',center,size-13);context.fillText('W',13,center);
      if(coordinates){const position=frame?.playerPosition;coordinates.textContent=position?`X ${Math.round(position.x)} · Z ${Math.round(position.z)}`:'X — · Z —';}
    };
    draw();
    const timer=window.setInterval(draw,1000/PRISONIDLE_MINIMAP_UPDATE_HZ);
    return()=>window.clearInterval(timer);
  },[range,snapshotRef,visible,expanded]);

  return <>
  {expanded&&visible&&<div className="player-minimap-backdrop" aria-hidden="true"/>}
  <aside className={`player-minimap${expanded?' player-minimap--expanded':''}`} hidden={!visible} aria-label={`${expanded?'Mapa expandido':'Minimapa'}: ${mapName}`} data-range={range} onWheel={onWheel}>
    <header className="player-minimap__header"><div><small>MAPA · NORTH UP</small><strong>{mapName}</strong></div><div className="player-minimap__actions">
      <button type="button" aria-label="Diminuir alcance do minimapa" disabled={rangeIndex===0} onClick={()=>changeRange(-1)}>−</button>
      <button type="button" aria-label="Aumentar alcance do minimapa" disabled={rangeIndex===PRISONIDLE_MINIMAP_RANGE_PRESETS.length-1} onClick={()=>changeRange(1)}>+</button>
      <button type="button" aria-label={expanded?'Fechar mapa expandido':'Expandir minimapa'} onClick={onToggleExpanded}>{expanded?'−':'↗'}</button>
    </div></header>
    <div className="player-minimap__viewport"><canvas ref={canvasRef} aria-label="Radar 2D com jogador, casa do Auto Hunt, monstros, alvo, itens e Ouro no chão"/><div className="player-minimap__coordinates" aria-live="off"><span ref={coordinateRef}>X — · Z —</span></div></div>
    <footer className="player-minimap__legend"><span><i className="player-minimap__legend-monster"/>Monstro</span><span><i className="player-minimap__legend-loot"/>Item</span><span><i className="player-minimap__legend-money"/>Ouro</span><span><i className="player-minimap__legend-home"/>Home</span><span><i className="player-minimap__legend-facing"/>Frente</span><span><i className="player-minimap__legend-camera"/>Câmera</span></footer>
  </aside>
  </>;
}
