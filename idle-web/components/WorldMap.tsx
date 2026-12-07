'use client';

import {useCallback, useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent, type RefObject} from 'react';
import * as THREE from 'three';
import type {PlayableSession} from '../lib/playable-v01/playable-session';
import {stageDisplayName} from './PlayableMinimap';
import {V02_LOCAL_PORTAL_STAGE_SLUGS} from '../lib/playable-v01/playable-v02-local-gameplay';
import {fieldMapHeading, fieldMapPoint, fieldMapWorld, getFieldMap, readFieldThumb, subscribeFieldMaps, type FieldMap} from '../lib/ui/field-map';
import {useDraggable} from '../lib/ui/use-draggable';
import {npcDisplayName} from '../lib/playable-v01/npc-display-names';
import styles from './WorldMap.module.css';

// Mapa (tecla M). Duas abas:
//  · Região: o terreno do Stage atual visto de cima (lib/ui/field-map.ts) em tom de pergaminho, com quadrícula
//    A–H × 1–8, NPCs com nome, monstros, o personagem e o destino. Clicar num ponto faz o personagem andar até lá.
//  · Mundo: as regiões de viagem desta versão como rotas a partir de Ricarten. Cada região mostra a miniatura do
//    terreno depois de visitada; dá para viajar dali. O desenho das rotas é do PadaviumPT, não um mapa do jogo.

const GRID = 8;
const COLUMNS = 'ABCDEFGH';
const ZOOMS = [1, 2, 4] as const;

type Place = {id: string; name: string; x: number; z: number};
type AtlasNode ={slug: string; x: number; y: number; route: 'town' | 'forest' | 'ruin' | 'fall'};
/** Posições no pergaminho (0–1000 × 0–600). */
const ATLAS: AtlasNode[] = [
  {slug: 'ricarten', x: 130, y: 300, route: 'town'},
  {slug: 'pilai', x: 110, y: 520, route: 'town'},
  {slug: 'fore-1', x: 300, y: 175, route: 'forest'},
  {slug: 'fore-2', x: 470, y: 115, route: 'forest'},
  {slug: 'fore-3', x: 650, y: 95, route: 'forest'},
  {slug: 'ruin-4', x: 340, y: 300, route: 'ruin'},
  {slug: 'ruin-3', x: 510, y: 285, route: 'ruin'},
  {slug: 'ruin-2', x: 680, y: 270, route: 'ruin'},
  {slug: 'ruin-1', x: 850, y: 250, route: 'ruin'},
  {slug: 'forever-fall-01', x: 300, y: 430, route: 'fall'},
  {slug: 'forever-fall-02', x: 470, y: 485, route: 'fall'},
  {slug: 'forever-fall-03', x: 650, y: 495, route: 'fall'},
  {slug: 'forever-fall-04', x: 830, y: 455, route: 'fall'},
];
const ROUTES: {route: AtlasNode['route']; label: string}[] = [
  {route: 'forest', label: 'Rota das florestas'},
  {route: 'ruin', label: 'Rota das ruínas'},
  {route: 'fall', label: 'Rota da queda eterna'},
];

function regionName(slug: string): string {
  return stageDisplayName(slug);
}

function isTyping(target: EventTarget | null): boolean {
  return target instanceof HTMLElement && (target.isContentEditable || !!target.closest('input, textarea, select, [contenteditable="true"]'));
}

export function WorldMap({sessionRef, onTravel, onOpen}: {sessionRef: RefObject<PlayableSession | null>; onTravel: (slug: string) => void; onOpen?: () => void | Promise<unknown>}) {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<'region' | 'world'>('region');
  const [slug, setSlug] = useState<string | null>(null);
  const {ref, handleProps} = useDraggable<HTMLElement>();
  const onOpenRef = useRef(onOpen);
  onOpenRef.current = onOpen;

  useEffect(() => {
    if (open) void onOpenRef.current?.();
  }, [open]);

  useEffect(() => {
    const toggle = () => setOpen(value => !value);
    const onKey = (event: KeyboardEvent) => {
      if (isTyping(event.target) || event.altKey || event.ctrlKey || event.metaKey) return;
      if (event.key.toLowerCase() === 'm' && !event.repeat) {event.preventDefault();toggle();}
      else if (event.key === 'Escape' || event.code === 'Escape') setOpen(value => (value ? false : value));
    };
    window.addEventListener('padavium:toggle-map', toggle);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('padavium:toggle-map', toggle);
      window.removeEventListener('keydown', onKey);
    };
  }, []);

  // região atual (o Stage pode trocar com o mapa aberto)
  useEffect(() => {
    if (!open) return;
    const read = () => setSlug(sessionRef.current?.currentStage?.slug ?? null);
    read();
    const timer = window.setInterval(read, 500);
    return () => window.clearInterval(timer);
  }, [open, sessionRef]);

  if (!open) return null;
  return (
    <section ref={ref} className={`pv-panel pv-ornate pv-anim-pop ${styles.window}`} aria-label="Mapa">
      <header className="pv-titlebar" {...handleProps}>
        <h2 className="pv-wintitle">Mapa{slug ? ` · ${regionName(slug)}` : ''}</h2>
        <button type="button" className="pv-close" onClick={() => setOpen(false)} aria-label="Fechar o mapa" title="Fechar (M)">×</button>
      </header>
      <nav className="pv-tabs" role="tablist" aria-label="Tipo de mapa">
        <button type="button" role="tab" aria-selected={tab === 'region'} onClick={() => setTab('region')}>Região</button>
        <button type="button" role="tab" aria-selected={tab === 'world'} onClick={() => setTab('world')}>Mundo</button>
        <a href={`/reference/pweb?stage=${encodeURIComponent(slug??'ricarten')}`} target="_blank" rel="noreferrer">Guia do PWeb</a>
      </nav>
      {tab === 'region'
        ? <RegionMap sessionRef={sessionRef} slug={slug} />
        : <WorldAtlas current={slug} onTravel={target => { setOpen(false); onTravel(target); }} />}
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Região                                                             */
/* ------------------------------------------------------------------ */

function RegionMap({sessionRef, slug}: {sessionRef: RefObject<PlayableSession | null>; slug: string | null}) {
  const hostRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [map, setMap] = useState<FieldMap | null>(() => getFieldMap(slug));
  const [zoom, setZoom] = useState<(typeof ZOOMS)[number]>(1);
  const [hover, setHover] = useState<{x: number; z: number; cell: string; left: number; top: number} | null>(null);
  const destination = useRef<{x: number; z: number} | null>(null);
  const view = useRef<{ox: number; oy: number; scale: number; gutter: number}>({ox: 0, oy: 0, scale: 1, gutter: 18});
  const [places, setPlaces] = useState<readonly Place[]>([]);
  const [highlight, setHighlight] = useState<string | null>(null);
  const [, setTick] = useState(0);
  const highlightRef = useRef<string | null>(null);
  useEffect(() => { highlightRef.current = highlight; }, [highlight]);

  useEffect(() => {
    setMap(getFieldMap(slug));
    return subscribeFieldMaps(() => setMap(getFieldMap(slug)));
  }, [slug]);

  // NPCs desta região para a lista ao lado (carregam depois do Stage, por isso a leitura repete)
  useEffect(() => {
    let lastKey = '';
    const read = () => {
      const list = (sessionRef.current?.getNpcObjects() ?? [])
        .map(npc => {const id=String(npc.userData.npcId??npc.uuid);return {id,name:npcDisplayName(id,String(npc.userData.npcName??'NPC')),x:npc.position.x,z:npc.position.z};})
        .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
      const key = list.map(place => place.id).join('|');
      if (key !== lastKey) { lastKey = key; setPlaces(list); }
      setTick(value => value + 1); // atualiza "Você" e a contagem de monstros
    };
    read();
    const timer = window.setInterval(read, 1000);
    return () => window.clearInterval(timer);
  }, [sessionRef, slug]);

  useEffect(() => {
    const canvas = canvasRef.current, host = hostRef.current;
    const context = canvas?.getContext('2d');
    if (!canvas || !host || !context) return;
    const facing = new THREE.Vector3();
    let raf = 0;
    const draw = () => {
      const width = host.clientWidth, height = host.clientHeight;
      if (width < 10 || height < 10) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      if (canvas.width !== Math.round(width * dpr) || canvas.height !== Math.round(height * dpr)) {
        canvas.width = Math.round(width * dpr);
        canvas.height = Math.round(height * dpr);
      }
      context.setTransform(dpr, 0, 0, dpr, 0, 0);
      context.clearRect(0, 0, width, height);
      const session = sessionRef.current;
      const snapshot = session?.snapshot;
      const player = snapshot?.player?.position ?? null;
      const gutter = 18;
      if (!map) {
        context.fillStyle = '#5b4526';
        context.font = '700 13px "Palatino Linotype", "Book Antiqua", Georgia, serif';
        context.textAlign = 'center';
        context.fillText('Desenhando o mapa desta região…', width / 2, height / 2);
        return;
      }
      // encaixa a imagem (com zoom) na área útil, centrada no personagem quando há zoom
      const areaW = width - gutter * 2, areaH = height - gutter * 2;
      const fit = Math.min(areaW / map.canvas.width, areaH / map.canvas.height);
      const scale = fit * zoom;
      const imageW = map.canvas.width * scale, imageH = map.canvas.height * scale;
      let ox = gutter + (areaW - imageW) / 2, oy = gutter + (areaH - imageH) / 2;
      if (zoom > 1 && player) {
        const {u, v} = fieldMapPoint(map.bounds, player.x, player.z);
        ox = gutter + areaW / 2 - u * imageW;
        oy = gutter + areaH / 2 - v * imageH;
        ox = Math.min(gutter, Math.max(gutter + areaW - imageW, ox));
        oy = Math.min(gutter, Math.max(gutter + areaH - imageH, oy));
      }
      view.current = {ox, oy, scale, gutter};
      const toScreen = (x: number, z: number) => {
        const {u, v} = fieldMapPoint(map.bounds, x, z);
        return {x: ox + u * imageW, y: oy + v * imageH};
      };

      context.save();
      context.beginPath();
      context.rect(gutter, gutter, areaW, areaH);
      context.clip();
      // terreno em tom de mapa antigo
      context.filter = 'sepia(0.55) saturate(0.8) contrast(1.08) brightness(0.92)';
      context.globalAlpha = 0.92;
      context.drawImage(map.canvas, ox, oy, imageW, imageH);
      context.filter = 'none';
      context.globalAlpha = 1;

      // quadrícula A–H × 1–8 sobre a área do mapa
      context.strokeStyle = 'rgba(60, 38, 14, 0.45)';
      context.lineWidth = 1;
      context.setLineDash([4, 4]);
      for (let i = 1; i < GRID; i++) {
        const gx = Math.round(ox + (imageW / GRID) * i) + 0.5, gy = Math.round(oy + (imageH / GRID) * i) + 0.5;
        context.beginPath();
        context.moveTo(gx, oy); context.lineTo(gx, oy + imageH);
        context.moveTo(ox, gy); context.lineTo(ox + imageW, gy);
        context.stroke();
      }
      context.setLineDash([]);

      // NPCs: losango amarelo e nome
      context.font = '700 11px Tahoma, Verdana, sans-serif';
      context.textAlign = 'left';
      context.textBaseline = 'middle';
      for (const npc of session?.getNpcObjects() ?? []) {
        const p = toScreen(npc.position.x, npc.position.z);
        const lit = highlightRef.current !== null && highlightRef.current === String(npc.userData.npcId ?? npc.uuid);
        if (lit) {
          // NPC apontado na lista: anel pulsando em volta
          const pulse = (performance.now() % 900) / 900;
          context.beginPath();
          context.arc(p.x, p.y, 8 + pulse * 10, 0, Math.PI * 2);
          context.strokeStyle = `rgba(163, 40, 26, ${1 - pulse})`;
          context.lineWidth = 2;
          context.stroke();
        }
        context.save();
        context.translate(p.x, p.y);
        context.rotate(Math.PI / 4);
        context.fillStyle = '#000';
        context.fillRect(-4.5, -4.5, 9, 9);
        context.fillStyle = lit ? '#ffffff' : '#ffd84a';
        context.fillRect(-3, -3, 6, 6);
        context.restore();
        const label = String(npc.userData.npcName ?? '');
        if (label && (zoom >= 2 || lit)) {
          context.lineWidth = 3;
          context.strokeStyle = 'rgba(0,0,0,0.85)';
          context.strokeText(label, p.x + 8, p.y);
          context.fillStyle = '#ffe9a0';
          context.fillText(label, p.x + 8, p.y);
        }
      }

      // monstros vivos
      for (const monster of snapshot?.monsters ?? []) {
        if (!monster.alive) continue;
        const p = toScreen(monster.position.x, monster.position.z);
        const isTarget = snapshot?.selectedTargetId === monster.id;
        context.beginPath();
        context.arc(p.x, p.y, isTarget ? 4 : 3, 0, Math.PI * 2);
        context.fillStyle = isTarget ? '#ff9a6a' : '#c41a10';
        context.fill();
        context.lineWidth = 1;
        context.strokeStyle = '#000';
        context.stroke();
      }

      // destino escolhido no mapa: X vermelho até chegar perto
      const goal = destination.current;
      if (goal && player) {
        if (Math.hypot(goal.x - player.x, goal.z - player.z) < 60) destination.current = null;
        else {
          const p = toScreen(goal.x, goal.z);
          context.lineWidth = 3;
          context.strokeStyle = '#000';
          context.beginPath();
          context.moveTo(p.x - 6, p.y - 6); context.lineTo(p.x + 6, p.y + 6);
          context.moveTo(p.x + 6, p.y - 6); context.lineTo(p.x - 6, p.y + 6);
          context.stroke();
          context.lineWidth = 1.5;
          context.strokeStyle = '#ff3a20';
          context.stroke();
          const from = toScreen(player.x, player.z);
          context.setLineDash([3, 4]);
          context.strokeStyle = 'rgba(160, 20, 10, 0.8)';
          context.beginPath();
          context.moveTo(from.x, from.y); context.lineTo(p.x, p.y);
          context.stroke();
          context.setLineDash([]);
        }
      }

      // personagem: seta clara com contorno e anel
      if (player) {
        const p = toScreen(player.x, player.z);
        const object = session?.currentPlayer?.object;
        const angle = object ? (object.getWorldDirection(facing), fieldMapHeading(facing.x, facing.z)) : 0;
        context.beginPath();
        context.arc(p.x, p.y, 11, 0, Math.PI * 2);
        context.strokeStyle = Math.floor(performance.now() / 400) % 2 ? 'rgba(255,255,255,0.9)' : 'rgba(255,255,255,0.35)';
        context.lineWidth = 1.5;
        context.stroke();
        context.save();
        context.translate(p.x, p.y);
        context.rotate(angle);
        context.beginPath();
        context.moveTo(0, -9); context.lineTo(6, 7); context.lineTo(0, 3.5); context.lineTo(-6, 7);
        context.closePath();
        context.fillStyle = '#fff6d0';
        context.strokeStyle = '#000';
        context.lineWidth = 1.5;
        context.fill();
        context.stroke();
        context.restore();
      }
      context.restore();

      // moldura fina em volta do mapa e rótulos da quadrícula colados nela
      const frameLeft = Math.max(gutter, ox), frameTop = Math.max(gutter, oy);
      const frameRight = Math.min(gutter + areaW, ox + imageW), frameBottom = Math.min(gutter + areaH, oy + imageH);
      context.strokeStyle = '#4a3214';
      context.lineWidth = 1;
      context.strokeRect(Math.round(frameLeft) - 0.5, Math.round(frameTop) - 0.5, Math.round(frameRight - frameLeft) + 1, Math.round(frameBottom - frameTop) + 1);
      context.fillStyle = '#4a3214';
      context.font = '700 11px "Palatino Linotype", "Book Antiqua", Georgia, serif';
      context.textAlign = 'center';
      context.textBaseline = 'middle';
      const labelTop = frameTop - 9, labelBottom = frameBottom + 9, labelLeft = frameLeft - 9, labelRight = frameRight + 9;
      for (let i = 0; i < GRID; i++) {
        const cx = ox + (imageW / GRID) * (i + 0.5), cy = oy + (imageH / GRID) * (i + 0.5);
        if (cx > frameLeft && cx < frameRight) {
          context.fillText(COLUMNS[i], cx, labelTop + 1);
          context.fillText(COLUMNS[i], cx, labelBottom);
        }
        if (cy > frameTop && cy < frameBottom) {
          context.fillText(String(i + 1), labelLeft, cy);
          context.fillText(String(i + 1), labelRight, cy);
        }
      }
    };
    const loop = () => {
      draw();
      raf = window.setTimeout(loop, 1000 / (highlightRef.current ? 24 : 10)) as unknown as number;
    };
    loop();
    return () => window.clearTimeout(raf);
  }, [map, zoom, sessionRef]);

  const pointToWorld = useCallback((event: ReactPointerEvent<HTMLCanvasElement>) => {
    if (!map) return null;
    const rect = event.currentTarget.getBoundingClientRect();
    const sx = event.clientX - rect.left, sy = event.clientY - rect.top;
    const {ox, oy, scale} = view.current;
    const u = (sx - ox) / (map.canvas.width * scale), v = (sy - oy) / (map.canvas.height * scale);
    if (u < 0 || v < 0 || u > 1 || v > 1) return null;
    const world = fieldMapWorld(map.bounds, u, v);
    const cell = `${COLUMNS[Math.min(GRID - 1, Math.floor(u * GRID))]}${Math.min(GRID, Math.floor(v * GRID) + 1)}`;
    return {...world, cell, left: sx, top: sy};
  }, [map]);

  const walk = (event: ReactPointerEvent<HTMLCanvasElement>) => {
    const point = pointToWorld(event);
    if (!point) return;
    destination.current = {x: point.x, z: point.z};
    window.dispatchEvent(new CustomEvent('padavium:map-walk', {detail: {x: point.x, z: point.z}}));
  };

  const zoomIndex = ZOOMS.indexOf(zoom);
  const cellOf = (x: number, z: number) => {
    if (!map) return '';
    const {u, v} = fieldMapPoint(map.bounds, x, z);
    if (u < 0 || v < 0 || u > 1 || v > 1) return '';
    return `${COLUMNS[Math.min(GRID - 1, Math.floor(u * GRID))]}${Math.min(GRID, Math.floor(v * GRID) + 1)}`;
  };
  const playerPosition = sessionRef.current?.snapshot?.player?.position ?? null;
  const aliveMonsters = sessionRef.current?.snapshot?.monsters.filter(monster => monster.alive).length ?? 0;
  return (
    <div className={styles.regionWrap}>
      <aside className={styles.places} aria-label="Locais desta região">
        <h3 className={styles.placesTitle}>Nesta região</h3>
        {places.length === 0
          ? <p className={styles.placesEmpty}>Nenhum morador por aqui.</p>
          : <ul className={`pv-scroll ${styles.placesList}`}>
              {places.map(place => (
                <li key={place.id}>
                  <button type="button" data-lit={highlight === place.id}
                    onPointerEnter={() => setHighlight(place.id)} onPointerLeave={() => setHighlight(current => (current === place.id ? null : current))}
                    onFocus={() => setHighlight(place.id)} onBlur={() => setHighlight(current => (current === place.id ? null : current))}
                    onClick={() => window.dispatchEvent(new CustomEvent('prisonidle:npc-interact', {detail: {npcId: place.id}}))}
                    title={`Ir até ${place.name} e conversar`}>
                    <i aria-hidden="true" />
                    <span>{place.name}</span>
                    <small>{cellOf(place.x, place.z)}</small>
                  </button>
                </li>
              ))}
            </ul>}
        <dl className={styles.placesFacts}>
          <div><dt>Você</dt><dd>{playerPosition ? cellOf(playerPosition.x, playerPosition.z) || '—' : '—'}</dd></div>
          <div><dt>Monstros</dt><dd>{aliveMonsters}</dd></div>
        </dl>
      </aside>
      <div ref={hostRef} className={styles.parchment}>
        <canvas
          ref={canvasRef}
          className={styles.regionCanvas}
          onPointerMove={event => setHover(pointToWorld(event))}
          onPointerLeave={() => setHover(null)}
          onClick={walk}
          onWheel={event => setZoom(ZOOMS[Math.max(0, Math.min(ZOOMS.length - 1, zoomIndex + (event.deltaY > 0 ? -1 : 1)))])}
          aria-label="Mapa da região: clique num ponto para andar até lá"
        />
        {hover && <span className={styles.hoverTip} style={{left: hover.left, top: hover.top}}>{hover.cell} · {Math.round(hover.x)} , {Math.round(hover.z)}</span>}
        <span className={styles.compass} aria-hidden="true">
          <svg viewBox="0 0 64 64"><path d="M32 4 38 32 32 60 26 32Z" fill="#4a3214" /><path d="M32 4 38 32H26Z" fill="#a3281a" /><path d="M4 32 32 27 60 32 32 37Z" fill="#6b4c22" /><circle cx="32" cy="32" r="3.5" fill="#e9d29a" stroke="#4a3214" /></svg>
          <b>N</b>
        </span>
      </div>
      <footer className={styles.regionBar}>
        <span className={styles.legend}>
          <i className={styles.keyPlayer} />Você
          <i className={styles.keyNpc} />NPC
          <i className={styles.keyMob} />Monstro
          <i className={styles.keyGoal}>×</i>Destino
        </span>
        <span className={styles.hint}>Clique no mapa para andar até o ponto.</span>
        <span className={styles.zoom}>
          <button type="button" className="pv-btn pv-btn--sm" onClick={() => setZoom(ZOOMS[Math.max(0, zoomIndex - 1)])} disabled={zoomIndex <= 0} aria-label="Afastar o mapa">−</button>
          <span>{zoom}×</span>
          <button type="button" className="pv-btn pv-btn--sm" onClick={() => setZoom(ZOOMS[Math.min(ZOOMS.length - 1, zoomIndex + 1)])} disabled={zoomIndex >= ZOOMS.length - 1} aria-label="Aproximar o mapa">+</button>
        </span>
      </footer>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Mundo                                                              */
/* ------------------------------------------------------------------ */

/** Gerador determinístico (mulberry32): os desenhos do atlas caem sempre no mesmo lugar. */
function seeded(seed: number) {
  let state = seed | 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Glyph = {kind: 'tree' | 'ruin' | 'peak' | 'hill'; x: number; y: number; s: number};
const GLYPH_OF: Record<AtlasNode['route'], Glyph['kind']> = {town: 'hill', forest: 'tree', ruin: 'ruin', fall: 'peak'};
/** Caminho do rio (coordenadas do pergaminho 1000 × 600), passando entre as regiões. */
const RIVER = 'M770 0C790 60 740 110 772 165S800 240 762 300 720 380 745 440 700 540 718 600';

/** Árvores perto das florestas, colunas quebradas perto das ruínas, picos perto do vale; colinas soltas no resto. */
function atlasGlyphs(nodes: readonly AtlasNode[]): Glyph[] {
  const rand = seeded(1979);
  const glyphs: Glyph[] = [];
  const free = (x: number, y: number, spacing: number) =>
    x > 34 && x < 966 && y > 44 && y < 566
    && Math.abs(x - (745 + Math.sin(y / 60) * 22)) > 26 // longe do rio
    && nodes.every(node => {
      const dx = x - node.x, dy = y - node.y;
      return Math.hypot(dx, dy * 1.2) > 56 && !(Math.abs(dx) < 72 && dy > 16 && dy < 64); // longe da medalha e do nome
    })
    && glyphs.every(glyph => Math.hypot(glyph.x - x, glyph.y - y) > spacing);
  for (const node of nodes) {
    if (node.route === 'town') continue;
    const wanted = node.route === 'forest' ? 13 : 6;
    for (let placed = 0, tries = 0; placed < wanted && tries < 120; tries++) {
      const angle = rand() * Math.PI * 2, distance = 48 + rand() * 66;
      const x = node.x + Math.cos(angle) * distance, y = node.y + Math.sin(angle) * distance * 0.75;
      if (!free(x, y, node.route === 'forest' ? 15 : 22)) continue;
      glyphs.push({kind: GLYPH_OF[node.route], x, y, s: 0.8 + rand() * 0.5});
      placed++;
    }
  }
  for (let placed = 0, tries = 0; placed < 16 && tries < 400; tries++) {
    const x = 40 + rand() * 920, y = 50 + rand() * 510;
    if (!free(x, y, 42)) continue;
    glyphs.push({kind: 'hill', x, y, s: 0.8 + rand() * 0.6});
    placed++;
  }
  return glyphs;
}

const INK = '#4a3214';
function GlyphShape({kind}: {kind: Glyph['kind']}) {
  if (kind === 'tree') return <><path d="M0-11C6-11 8-4 5-1 8 2 5 7 0 6-5 7-8 2-5-1-8-4-6-11 0-11Z" fill="rgba(78,96,40,.32)" stroke={INK} strokeWidth="1" /><path d="M0 6v5" stroke={INK} strokeWidth="1.2" /></>;
  if (kind === 'ruin') return <><path d="M-7 8V-3l2-4 2 3V8M2 8V-8l2 2 2-3V8" fill="rgba(120,96,60,.25)" stroke={INK} strokeWidth="1" /><path d="M-10 8h20" stroke={INK} strokeWidth="1.2" /></>;
  if (kind === 'peak') return <><path d="M-13 8-3-11 2-3 6-7 14 8Z" fill="rgba(110,80,40,.22)" stroke={INK} strokeWidth="1" strokeLinejoin="round" /><path d="M-3-11 0 8M6-7 8 8" stroke={INK} strokeWidth=".7" opacity=".55" /></>;
  return <path d="M-10 4Q0-6 10 4" fill="none" stroke="#6b4c22" strokeWidth="1" opacity=".55" />;
}

/** Curva suave entre as regiões de uma rota (cada trecho dobra para um lado). */
function routePath(chain: readonly AtlasNode[]): string {
  return chain.map((node, index) => {
    if (index === 0) return `M${node.x} ${node.y}`;
    const from = chain[index - 1];
    const mx = (from.x + node.x) / 2, my = (from.y + node.y) / 2;
    const length = Math.hypot(node.x - from.x, node.y - from.y) || 1;
    const bend = (index % 2 ? 1 : -1) * 16;
    return `Q${(mx - ((node.y - from.y) / length) * bend).toFixed(1)} ${(my + ((node.x - from.x) / length) * bend).toFixed(1)} ${node.x} ${node.y}`;
  }).join(' ');
}

function WorldAtlas({current, onTravel}: {current: string | null; onTravel: (slug: string) => void}) {
  const [selected, setSelected] = useState<string>(current ?? 'ricarten');
  const [revision, setRevision] = useState(0);
  useEffect(() => subscribeFieldMaps(() => setRevision(value => value + 1)), []);
  // miniaturas: do armazenamento do navegador (regiões visitadas antes) ou do mapa desta sessão
  const thumbs = useMemo(() => {
    const result = new Map<string, string>();
    for (const node of ATLAS) {
      const saved = readFieldThumb(node.slug);
      if (saved) result.set(node.slug, saved.dataUrl);
    }
    return result;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [revision]);
  const nodes = ATLAS.filter(node => (V02_LOCAL_PORTAL_STAGE_SLUGS as readonly string[]).includes(node.slug));
  const byRoute = (route: AtlasNode['route']) => nodes.filter(node => node.route === route);
  const town = nodes.find(node => node.route === 'town');
  const chosen = nodes.find(node => node.slug === selected) ?? null;
  const visited = (slug: string) => thumbs.has(slug) || slug === current;
  const glyphs = useMemo(() => atlasGlyphs(nodes), [nodes.length]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className={styles.atlasWrap}>
      <div className={styles.atlasStage}>
      <div className={styles.atlas}>
        <svg className={styles.routes} viewBox="0 0 1000 600" preserveAspectRatio="none" aria-hidden="true">
          {/* moldura dupla do pergaminho */}
          <rect x="7" y="7" width="986" height="586" fill="none" stroke={INK} strokeWidth="2" />
          <rect x="13" y="13" width="974" height="574" fill="none" stroke={INK} strokeWidth=".8" />
          {/* rio */}
          <path d={RIVER} fill="none" stroke={INK} strokeWidth="10" strokeLinecap="round" opacity=".35" />
          <path d={RIVER} fill="none" stroke="#8aa3a6" strokeWidth="7" strokeLinecap="round" opacity=".75" />
          <path d={RIVER} fill="none" stroke="#d9e2d6" strokeWidth="1" strokeDasharray="6 10" opacity=".7" />
          {glyphs.map((glyph, index) => <g key={index} transform={`translate(${glyph.x.toFixed(1)} ${glyph.y.toFixed(1)}) scale(${glyph.s.toFixed(2)})`}><GlyphShape kind={glyph.kind} /></g>)}
          {/* estradas: traço claro por baixo, tracejado de tinta por cima */}
          {town && ROUTES.map(({route}) => {
            const origin=route==='fall'?(nodes.find(node=>node.slug==='pilai')??town):town;
            const d = routePath([origin, ...byRoute(route)]);
            return <g key={route}>
              <path d={d} fill="none" stroke="#efe0b8" strokeWidth="7" strokeLinecap="round" opacity=".7" />
              <path d={d} fill="none" stroke="#5b3d17" strokeWidth="2.5" strokeDasharray="9 6" strokeLinecap="round" />
            </g>;
          })}
          {/* rosa dos ventos */}
          <g transform="translate(925 520)" opacity=".85">
            <circle r="30" fill="none" stroke={INK} strokeWidth=".8" />
            <path d="M0-40 6 0 0 40-6 0Z" fill={INK} />
            <path d="M0-40 6 0H-6Z" fill="#a3281a" />
            <path d="M-40 0 0-5 40 0 0 5Z" fill="#6b4c22" />
            <text y="-46" textAnchor="middle" fill={INK} fontSize="13" fontWeight="700" fontFamily="'Palatino Linotype','Book Antiqua',Georgia,serif">N</text>
          </g>
        </svg>
        {nodes.map(node => {
          const thumb = thumbs.get(node.slug);
          const isCurrent = node.slug === current;
          return (
            <button
              key={node.slug}
              type="button"
              className={styles.node}
              data-town={node.route === 'town'}
              data-current={isCurrent}
              data-selected={node.slug === selected}
              data-seen={!!thumb}
              style={{left: `${node.x / 10}%`, top: `${node.y / 6}%`}}
              onClick={() => setSelected(node.slug)}
              onDoubleClick={() => { if (!isCurrent) onTravel(node.slug); }}
              aria-label={`${regionName(node.slug)}${isCurrent ? ' (você está aqui)' : ''}`}
              title={regionName(node.slug)}
            >
              <span className={styles.nodeArt} style={thumb ? {backgroundImage: `url(${thumb})`} : undefined}>
                {!thumb && <svg viewBox="-16 -14 32 28" aria-hidden="true"><GlyphShape kind={node.route === 'town' ? 'ruin' : GLYPH_OF[node.route]} /></svg>}
              </span>
              <span className={styles.nodeName}>{regionName(node.slug)}</span>
              {isCurrent && <span className={styles.here} aria-hidden="true" />}
            </button>
          );
        })}
        <span className={styles.atlasTitle} aria-hidden="true">Terras de Padavium</span>
      </div>
      </div>
      <aside className={styles.atlasInfo}>
        {chosen ? <>
          <strong className={styles.infoName}>{regionName(chosen.slug)}</strong>
          {visited(chosen.slug) && thumbs.get(chosen.slug) && <span className={styles.infoArt} style={{backgroundImage: `url(${thumbs.get(chosen.slug)})`}} aria-hidden="true" />}
          <span className={styles.infoMeta}>{chosen.route === 'town' ? 'Cidade · ponto de partida' : ROUTES.find(entry => entry.route === chosen.route)?.label}</span>
          <span className={styles.infoState} data-state={chosen.slug === current ? 'here' : visited(chosen.slug) ? 'seen' : 'fog'}>
            {chosen.slug === current ? 'Você está aqui' : visited(chosen.slug) ? 'Região visitada' : 'Região inexplorada'}
          </span>
          <button type="button" className="pv-btn pv-btn--primary" disabled={chosen.slug === current} onClick={() => onTravel(chosen.slug)}>
            {chosen.slug === current ? 'Você já está aqui' : 'Viajar para cá'}
          </button>
        </> : <span className={styles.infoMeta}>Escolha uma região no mapa.</span>}
        <small className={styles.infoNote}>Dois cliques numa região também viajam. As miniaturas aparecem depois da primeira visita.</small>
      </aside>
    </div>
  );
}
