'use client';

import * as THREE from 'three';
import {useCallback, useEffect, useRef, useState} from 'react';
import {PWEB_MONSTER_MANUAL_REVIEW_CATALOG} from '../lib/playable-v01/monster-manual-review-catalog';
import {createPlayableMonsterManager, type PlayableMonsterManager} from '../lib/playable-v01/monster-manager';
import styles from './PWebMonsterContactSheetLab.module.css';

const COLUMNS = 8;
const CELL_WIDTH = 192;
const CELL_HEIGHT = 152;
const RENDER_WIDTH = 180;
const RENDER_HEIGHT = 104;
const SHEET_WIDTH = COLUMNS * CELL_WIDTH;
const SHEET_HEIGHT = Math.ceil(PWEB_MONSTER_MANUAL_REVIEW_CATALOG.length / COLUMNS) * CELL_HEIGHT;

type BrowserReviewWindow = Window & {
  __pwebMonsterContactSheetStatus?: {state: 'RUNNING' | 'COMPLETE' | 'FAILED'; completed: number; failures: number};
  __pwebMonsterContactSheetCanvas?: HTMLCanvasElement;
  __pwebMonsterContactSheetFailures?: readonly string[];
};

function drawPlaceholder(context: CanvasRenderingContext2D, x: number, y: number, title: string): void {
  context.fillStyle = '#402b2b';
  context.fillRect(x + 6, y + 25, CELL_WIDTH - 12, 88);
  context.fillStyle = '#ffb6ad';
  context.font = '12px system-ui, sans-serif';
  context.fillText('LOAD FAILED', x + 12, y + 56);
  context.fillStyle = '#eee';
  context.fillText(title.slice(0, 26), x + 12, y + 76);
}

export default function PWebMonsterContactSheetLab() {
  const host = useRef<HTMLDivElement>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const managerRef = useRef<PlayableMonsterManager | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const sheetRef = useRef<HTMLCanvasElement | null>(null);
  const running = useRef(false);
  const cancelled = useRef(false);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [failures, setFailures] = useState<string[]>([]);
  const [message, setMessage] = useState('Contact sheet not generated. Generation never assigns human PASS.');

  useEffect(() => {
    const container = host.current;
    if (!container) return;
    let renderer: THREE.WebGLRenderer;
    let manager: PlayableMonsterManager;
    try {
      renderer = new THREE.WebGLRenderer({antialias: true, alpha: false, preserveDrawingBuffer: true, powerPreference: 'high-performance'});
      renderer.setSize(RENDER_WIDTH, RENDER_HEIGHT, false);
      renderer.setPixelRatio(1);
      renderer.setClearColor(0x182126, 1);
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      container.replaceChildren(renderer.domElement);
      manager = createPlayableMonsterManager();
    } catch (error) {
      setMessage(`Headless/WebGL renderer unavailable: ${error instanceof Error ? error.message : String(error)}`);
      return;
    }
    const scene = manager.scene;
    scene.background = new THREE.Color(0x182126);
    scene.add(new THREE.HemisphereLight(0xdde7ec, 0x342e28, 1.35));
    const key = new THREE.DirectionalLight(0xf7e8d0, 1.55);
    key.position.set(-2.5, 4, 3.5);
    scene.add(key);
    const camera = new THREE.PerspectiveCamera(36, RENDER_WIDTH / RENDER_HEIGHT, .01, 100000);
    rendererRef.current = renderer;
    managerRef.current = manager;
    cameraRef.current = camera;
    setReady(true);
    const query = new URLSearchParams(window.location.search);
    if (query.get('auto') === '1') window.setTimeout(() => void generateRef.current?.(), 200);
    return () => {
      cancelled.current = true;
      manager.dispose();
      renderer.dispose();
      renderer.domElement.remove();
      rendererRef.current = null;
      managerRef.current = null;
      cameraRef.current = null;
    };
  }, []);

  const generateRef = useRef<(() => Promise<void>) | null>(null);
  const generate = useCallback(async () => {
    if (running.current) return;
    const renderer = rendererRef.current;
    const manager = managerRef.current;
    const camera = cameraRef.current;
    if (!renderer || !manager || !camera) {setMessage('Renderer is not ready.');return;}
    running.current = true;
    cancelled.current = false;
    setBusy(true);
    setProgress(0);
    setFailures([]);
    setMessage(`Generating ${PWEB_MONSTER_MANUAL_REVIEW_CATALOG.length} contact thumbnails from the existing slug/package catalog…`);
    const sheet = document.createElement('canvas');
    sheet.width = SHEET_WIDTH;
    sheet.height = SHEET_HEIGHT;
    const context = sheet.getContext('2d');
    if (!context) {running.current = false;setBusy(false);setMessage('2D contact sheet canvas is unavailable.');return;}
    sheetRef.current = sheet;
    context.fillStyle = '#10171b';
    context.fillRect(0, 0, sheet.width, sheet.height);
    context.font = '11px system-ui, sans-serif';
    context.textBaseline = 'alphabetic';
    const errors: string[] = [];
    let completed = 0;
    (window as BrowserReviewWindow).__pwebMonsterContactSheetCanvas = sheet;
    (window as BrowserReviewWindow).__pwebMonsterContactSheetFailures = [];
    (window as BrowserReviewWindow).__pwebMonsterContactSheetStatus = {state: 'RUNNING', completed: 0, failures: 0};
    try {
      for (let index = 0; index < PWEB_MONSTER_MANUAL_REVIEW_CATALOG.length; index++) {
        if (cancelled.current) break;
        const entry = PWEB_MONSTER_MANUAL_REVIEW_CATALOG[index];
        const column = index % COLUMNS;
        const row = Math.floor(index / COLUMNS);
        const x = column * CELL_WIDTH;
        const y = row * CELL_HEIGHT;
        context.fillStyle = '#1b272d';
        context.fillRect(x + 1, y + 1, CELL_WIDTH - 2, CELL_HEIGHT - 2);
        try {
          const instance = await manager.spawn({slug: entry.slug, package: entry.package, x: 0, y: 0, z: 0});
          if (entry.clipIds.includes('stand')) instance.setTechnicalClip('stand');
          instance.update(1 / 35);
          const sphere = instance.boundsWorld.getBoundingSphere(new THREE.Sphere());
          const radius = Math.max(sphere.radius, .05);
          camera.aspect = RENDER_WIDTH / RENDER_HEIGHT;
          camera.position.set(sphere.center.x + radius * 2.4, sphere.center.y + radius * .72, sphere.center.z + radius * 2.4);
          camera.lookAt(sphere.center);
          camera.near = Math.max(radius / 1000, .01);
          camera.far = Math.max(radius * 30, 100);
          camera.updateProjectionMatrix();
          renderer.render(manager.scene, camera);
          context.drawImage(renderer.domElement, x + 6, y + 25, CELL_WIDTH - 12, 88);
          manager.remove(instance.id);
        } catch (error) {
          const reason = `${entry.identity}: ${error instanceof Error ? error.message : String(error)}`;
          errors.push(reason);
          drawPlaceholder(context, x, y, entry.identity);
          manager.disposeAll();
        }
        const abbreviations = {stand: 'S', walk: 'W', run: 'R', attack: 'A', skill: 'K', damage: 'D', dead: 'X'} as const;
        const statusLine = (Object.entries(abbreviations) as [keyof typeof abbreviations, string][])
          .map(([state, short]) => `${short}:${entry.motions[state].status[0]}`).join(' ');
        context.fillStyle = '#e8f2f2';
        context.font = 'bold 10px system-ui, sans-serif';
        context.fillText(entry.identity.slice(0, 31), x + 7, y + 126);
        context.fillStyle = '#a9bec6';
        context.font = '9px system-ui, sans-serif';
        context.fillText(`skeleton root: ${entry.skeletonRoot ?? 'not declared locally'} · ${entry.bones} bones`, x + 7, y + 139);
        context.fillText(statusLine, x + 7, y + 149);
        context.fillStyle = '#ffcf72';
        context.font = 'bold 9px system-ui, sans-serif';
        context.fillText('NOT REVIEWED', x + CELL_WIDTH - 76, y + 13);
        completed = index + 1;
        setProgress(completed);
        if ((index + 1) % 4 === 0) {
          setFailures([...errors]);
          (window as BrowserReviewWindow).__pwebMonsterContactSheetStatus = {state: 'RUNNING', completed, failures: errors.length};
          setMessage(`Rendered ${index + 1}/${PWEB_MONSTER_MANUAL_REVIEW_CATALOG.length}; ${errors.length} isolated package failures.`);
        }
      }
      setFailures(errors);
      (window as BrowserReviewWindow).__pwebMonsterContactSheetFailures = errors;
      const stopped = cancelled.current;
      const state = errors.length || stopped ? 'FAILED' : 'COMPLETE';
      (window as BrowserReviewWindow).__pwebMonsterContactSheetStatus = {state, completed, failures: errors.length};
      setMessage(stopped
        ? `Stopped by request after ${completed}/${PWEB_MONSTER_MANUAL_REVIEW_CATALOG.length}. Partial sheet is downloadable; no votes were assigned.`
        : `Contact sheet generated: ${PWEB_MONSTER_MANUAL_REVIEW_CATALOG.length} relations, ${errors.length} failed thumbnail(s). All entries remain NOT REVIEWED.`);
      (window as BrowserReviewWindow).__pwebMonsterContactSheetStatus = {state, completed, failures: errors.length};
    } catch (error) {
      (window as BrowserReviewWindow).__pwebMonsterContactSheetStatus = {state: 'FAILED', completed, failures: errors.length + 1};
      setMessage(`Contact sheet generation stopped: ${error instanceof Error ? error.message : String(error)}`);
    } finally {
      running.current = false;
      setBusy(false);
    }
  }, []);
  generateRef.current = generate;

  const download = useCallback(() => {
    const sheet = sheetRef.current;
    if (!sheet) return;
    sheet.toBlob(blob => {
      if (!blob) {setMessage('PNG encoding failed.');return;}
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'PWEB_MONSTER_CONTACT_SHEET_V1.png';
      link.click();
      URL.revokeObjectURL(url);
    }, 'image/png');
  }, []);

  const cancel = () => {cancelled.current = true;setMessage('Stop requested; current package will finish before cleanup.');};

  return <main className={styles.page}>
    <header className={styles.header}><div><p className={styles.eyebrow}>PWEB MONSTER · TECHNICAL CONTACT SHEET</p><h1>184 package visual thumbnails</h1><p>Loads each locally cataloged slug/package through the existing Monster manager and captures its declared stand pose. This is a navigation aid only: geometry visibility, materials, textures, and motion semantics still require a human vote.</p></div><strong className={styles.status}>NO AUTO PASS</strong></header>
    <div className={styles.toolbar}><button type="button" onClick={() => void generate()} disabled={!ready || busy}>{busy ? 'Generating…' : 'Generate contact sheet'}</button><button type="button" onClick={cancel} disabled={!busy}>Stop after current package</button><button type="button" onClick={download} disabled={!sheetRef.current}>Download PNG</button><span className={styles.progress}>{progress}/{PWEB_MONSTER_MANUAL_REVIEW_CATALOG.length} · {failures.length} errors</span></div>
    <div className={styles.canvasWrap} ref={host} aria-label="Headless-capable WebGL thumbnail renderer" />
    <p className={styles.report} role="status"><strong>Runner:</strong> {message}</p>
    <p className={styles.report}><strong>Tile legend:</strong> S stand · W walk · R run · A attack · K skill · D damage · X dead; status letters D DIRECT · G GENERIC · U UNKNOWN · F FALLBACK. Skeleton root appears only when `boneNames[0]` exists in local `model.json`. The image cannot set PASS/FAIL.</p>
    {failures.length > 0 && <details className={styles.report}><summary>Thumbnail failures ({failures.length})</summary><ul>{failures.map(error => <li key={error}>{error}</li>)}</ul></details>}
  </main>;
}
