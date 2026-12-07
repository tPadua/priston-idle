'use client';

import {useEffect, useRef, useState, type RefObject} from 'react';
import * as THREE from 'three';
import styles from './PlayableMinimap.module.css';
import type {PlayableSession} from '../lib/playable-v01/playable-session';
import {V01_SAFE_STAGE_SET} from '../lib/playable-v01/stage-catalog';
import {fieldMapHeading, fieldMapPoint, getFieldMap, subscribeFieldMaps} from '../lib/ui/field-map';
import {mapNamePtBr} from '../lib/ui/localization-pt-br';
import {V02_LOCAL_PORTAL_STAGE_SLUGS} from '../lib/playable-v01/playable-v02-local-gameplay';

// Minimapa da V0.2: quadrado, norte para cima, centrado no personagem. Ao fundo, o terreno do próprio Stage
// renderizado de cima (lib/ui/field-map.ts); por cima, NPCs, monstros vivos, alvo e o personagem com a frente.

/** Alcance (raio em unidades do mundo) de cada nível de zoom. */
const RANGE_OPTIONS = [450, 1000, 2200] as const;
const UPDATE_HZ = 12;

const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];
/** Regiões sem nome conhecido no catálogo ganham um nome de família + número (ruin-2 → "Ruínas II"), nunca o slug. */
const SLUG_FAMILIES: readonly [RegExp, string][] = [[/^fore-0*(\d+)$/, 'Floresta'], [/^ruin-0*(\d+)$/, 'Ruínas'], [/^forever-fall-0*(\d+)$/, 'Vale da Queda']];

export function stageDisplayName(slug: string | null | undefined): string {
  if (!slug) return '';
  const known = V01_SAFE_STAGE_SET.find(stage => stage.slug === slug)?.displayName;
  if (known) return mapNamePtBr(slug,known);
  for (const [pattern, family] of SLUG_FAMILIES) {
    const match = pattern.exec(slug);
    if (match) return mapNamePtBr(slug,`${family} ${ROMAN[Number(match[1])] ?? match[1]}`);
  }
  return mapNamePtBr(slug,slug);
}

export function PlayableMinimap({sessionRef,onTravel}: {sessionRef: RefObject<PlayableSession | null>;onTravel:(slug:string)=>void}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rangeRef = useRef<number>(1000);
  const [range, setRange] = useState<number>(1000);
  const [zone, setZone] = useState('');
  const zoneRef = useRef('');
  const coordsRef = useRef<HTMLSpanElement>(null);
  const mapRevision = useRef(0);

  useEffect(() => { rangeRef.current = range; }, [range]);
  useEffect(() => subscribeFieldMaps(() => { mapRevision.current++; }), []);

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext('2d');
    if (!canvas || !context) return;
    const facing = new THREE.Vector3();
    const draw = () => {
      const size = canvas.clientWidth;
      if (size < 1) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      if (canvas.width !== Math.round(size * dpr)) {
        canvas.width = Math.round(size * dpr);
        canvas.height = Math.round(size * dpr);
      }
      context.setTransform(dpr, 0, 0, dpr, 0, 0);
      context.imageSmoothingEnabled = true;

      const session = sessionRef.current;
      const snapshot = session?.snapshot;
      const slug = session?.currentStage?.slug ?? null;
      const name = slug ? stageDisplayName(slug) : '';
      if (name !== zoneRef.current) {
        zoneRef.current = name;
        setZone(name);
      }
      const player = snapshot?.player?.position;
      const px = player?.x ?? 0, pz = player?.z ?? 0;
      const center = size / 2;
      const scale = center / rangeRef.current;

      // fundo: terra escura (aparece fora da malha do mapa)
      context.fillStyle = '#16110b';
      context.fillRect(0, 0, size, size);
      const map = getFieldMap(slug);
      if (map && player) {
        const {u, v} = fieldMapPoint(map.bounds, px, pz);
        const pxPerWorld = map.canvas.width / (map.bounds.maxX - map.bounds.minX);
        const half = rangeRef.current * pxPerWorld;
        const cx = u * map.canvas.width, cy = v * map.canvas.height;
        context.drawImage(map.canvas, cx - half, cy - half, half * 2, half * 2, 0, 0, size, size);
        // leve tom de pergaminho para casar com a moldura
        context.fillStyle = 'rgba(60, 40, 15, 0.12)';
        context.fillRect(0, 0, size, size);
      } else {
        // sem foto do terreno ainda: quadriculado discreto
        context.strokeStyle = 'rgba(167, 132, 80, 0.14)';
        context.lineWidth = 1;
        for (let i = 1; i < 4; i++) {
          const p = Math.round((size / 4) * i) + 0.5;
          context.beginPath();
          context.moveTo(p, 0); context.lineTo(p, size);
          context.moveTo(0, p); context.lineTo(size, p);
          context.stroke();
        }
      }

      // leste fica à direita (-X do mundo): mesma orientação da foto de cima
      const toScreen = (x: number, z: number) => ({x: center - (x - px) * scale, y: center - (z - pz) * scale});
      const inside = (p: {x: number; y: number}) => p.x > 2 && p.y > 2 && p.x < size - 2 && p.y < size - 2;

      // NPCs: quadradinho amarelo com contorno preto
      for (const npc of session?.getNpcObjects() ?? []) {
        const p = toScreen(npc.position.x, npc.position.z);
        if (!inside(p)) continue;
        context.fillStyle = '#000';
        context.fillRect(Math.round(p.x) - 3, Math.round(p.y) - 3, 6, 6);
        context.fillStyle = '#ffe14a';
        context.fillRect(Math.round(p.x) - 2, Math.round(p.y) - 2, 4, 4);
      }

      // monstros vivos: ponto vermelho; alvo pisca com anel branco
      const blink = Math.floor(performance.now() / 300) % 2 === 0;
      for (const monster of snapshot?.monsters ?? []) {
        if (!monster.alive) continue;
        const p = toScreen(monster.position.x, monster.position.z);
        if (!inside(p)) continue;
        const isTarget = snapshot?.selectedTargetId === monster.id;
        context.beginPath();
        context.arc(p.x, p.y, isTarget ? 3.5 : 2.6, 0, Math.PI * 2);
        context.fillStyle = isTarget ? '#ff9a6a' : '#e8281c';
        context.fill();
        context.lineWidth = 1;
        context.strokeStyle = '#000';
        context.stroke();
        if (isTarget && blink) {
          context.beginPath();
          context.arc(p.x, p.y, 7, 0, Math.PI * 2);
          context.strokeStyle = '#fff';
          context.stroke();
        }
      }

      // personagem: seta branca com contorno preto apontando para a frente
      const object = session?.currentPlayer?.object;
      const angle = object ? (object.getWorldDirection(facing), fieldMapHeading(facing.x, facing.z)) : 0;
      context.save();
      context.translate(center, center);
      context.rotate(angle);
      context.beginPath();
      context.moveTo(0, -8);
      context.lineTo(5.5, 6);
      context.lineTo(0, 3);
      context.lineTo(-5.5, 6);
      context.closePath();
      context.fillStyle = '#fff6d0';
      context.strokeStyle = '#000';
      context.lineWidth = 1.5;
      context.fill();
      context.stroke();
      context.restore();

      // vinheta nas bordas
      const vignette = context.createRadialGradient(center, center, center * 0.7, center, center, center * 1.45);
      vignette.addColorStop(0, 'rgba(0,0,0,0)');
      vignette.addColorStop(1, 'rgba(0,0,0,0.55)');
      context.fillStyle = vignette;
      context.fillRect(0, 0, size, size);

      if (coordsRef.current) coordsRef.current.textContent = `${Math.round(px)} , ${Math.round(pz)}`;
    };
    draw();
    const timer = window.setInterval(draw, 1000 / UPDATE_HZ);
    return () => window.clearInterval(timer);
  }, [sessionRef]);

  const index = RANGE_OPTIONS.indexOf(range as (typeof RANGE_OPTIONS)[number]);
  const zoomIn = () => setRange(RANGE_OPTIONS[Math.max(0, index - 1)]);
  const zoomOut = () => setRange(RANGE_OPTIONS[Math.min(RANGE_OPTIONS.length - 1, index + 1)]);
  const openMap = () => window.dispatchEvent(new Event('padavium:toggle-map'));

  return (
    <aside className={styles.minimap} aria-label="Minimapa">
      <select className={styles.zone} aria-label="Selecionar mapa para viajar" title="Selecionar mapa para viajar" value={V02_LOCAL_PORTAL_STAGE_SLUGS.find(slug=>stageDisplayName(slug)===zone)??''} onChange={event=>{if(event.target.value)onTravel(event.target.value);}}>
        <option value="" disabled>{zone || 'Carregando mapa…'}</option>
        {V02_LOCAL_PORTAL_STAGE_SLUGS.map(slug=><option key={slug} value={slug}>{stageDisplayName(slug)}</option>)}
      </select>
      <div className={styles.frame}>
        <canvas ref={canvasRef} className={styles.canvas} onClick={openMap} onWheel={event => (event.deltaY > 0 ? zoomOut() : zoomIn())} title="Abrir o mapa (M)" />
        <span className={styles.north} aria-hidden="true">N</span>
      </div>
      <footer className={styles.footer}>
        <span ref={coordsRef} className={styles.coords} title="Coordenadas X , Z">0 , 0</span>
        <span className={styles.buttons}>
          <button type="button" onClick={zoomIn} disabled={index <= 0} aria-label="Aproximar o minimapa" title="Aproximar">+</button>
          <button type="button" onClick={zoomOut} disabled={index >= RANGE_OPTIONS.length - 1} aria-label="Afastar o minimapa" title="Afastar">−</button>
          <button type="button" onClick={openMap} aria-label="Abrir o mapa (M)" title="Mapa (M)" className={styles.mapButton}>M</button>
        </span>
      </footer>
    </aside>
  );
}
