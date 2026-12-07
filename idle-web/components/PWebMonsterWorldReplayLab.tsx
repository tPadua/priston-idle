'use client';

import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {useEffect, useRef, useState, type CSSProperties} from 'react';
import {PlayableMonsterManager} from '../lib/playable-v01/monster-manager';
import {PWebMonsterWorldVisualBridge} from '../lib/playable-v01/monster-world-visual-bridge';
import {PWEB_MONSTER_WORLD_REPLAY_V1} from '../lib/playable-v01/monster-world-replay-fixture';
import {PWebMonsterReplaySource} from '../lib/playable-v01/monster-world-replay';

type ReplaySnapshot = {position: number; total: number; logical: number; visuals: number; targetable: number; assets: number; textures: number; bones: number; lastEvent: string; errors: number};

const cell: CSSProperties = {padding: '10px 12px', borderBottom: '1px solid #34414c', textAlign: 'left'};
const button: CSSProperties = {background: '#2b4757', border: '1px solid #507285', borderRadius: 5, color: '#f0f5f7', padding: '9px 15px', cursor: 'pointer'};

export default function PWebMonsterWorldReplayLab() {
  const host = useRef<HTMLDivElement>(null);
  const source = useRef<PWebMonsterReplaySource | null>(null);
  const [speed, setSpeed] = useState(1);
  const [status, setStatus] = useState('READY · PRESS PLAY');
  const [snapshot, setSnapshot] = useState<ReplaySnapshot>({position: 0, total: PWEB_MONSTER_WORLD_REPLAY_V1.length, logical: 0, visuals: 0, targetable: 0, assets: 0, textures: 0, bones: 0, lastEvent: '—', errors: 0});

  useEffect(() => {
    const root = host.current;
    if (!root) return;
    let alive = true;
    let raf = 0;
    let renderer: THREE.WebGLRenderer | null = null;
    let controls: OrbitControls | null = null;
    let bridge: PWebMonsterWorldVisualBridge | null = null;
    let manager: PlayableMonsterManager | null = null;
    let grid: THREE.GridHelper | null = null;
    let lastFrame = performance.now();
    let lastMetrics = 0;
    let lastEvent = '—';
    let errors = 0;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#111820');
    scene.add(new THREE.HemisphereLight(0xc5e6ff, 0x35452e, 2.0));
    const keyLight = new THREE.DirectionalLight(0xfff0d8, 3.0);
    keyLight.position.set(-80, 180, 100);
    scene.add(keyLight);
    grid = new THREE.GridHelper(600, 30, 0x52616b, 0x2d3942);
    scene.add(grid);
    const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 50000);
    camera.position.set(0, 130, 430);

    try {
      renderer = new THREE.WebGLRenderer({antialias: true, alpha: false, powerPreference: 'high-performance'});
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
      renderer.setSize(root.clientWidth || 800, root.clientHeight || 520, false);
      root.appendChild(renderer.domElement);
      controls = new OrbitControls(camera, renderer.domElement);
      controls.target.set(0, 40, 0);
      controls.update();
    } catch (cause) {
      setStatus(`WEBGL_UNAVAILABLE · ${cause instanceof Error ? cause.message : String(cause)}`);
      return;
    }

    const resize = () => {
      if (!renderer) return;
      const width = Math.max(1, root.clientWidth), height = Math.max(1, root.clientHeight);
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    };
    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(root);
    manager = new PlayableMonsterManager({scene});
    bridge = new PWebMonsterWorldVisualBridge(manager, {
      serverScope: 'v01-world-replay-lab',
      debug: true,
      onDebugEvent(event) {
        lastEvent = `${event.eventType}${event.worldId === undefined ? '' : ` #${event.worldId}`} · ${event.classification} · ${event.reason}`;
        if (!event.accepted && event.reason === 'EVENT_ERROR') errors++;
      },
      onError() {errors++;},
    });
    const localBridge = bridge;
    const replay = new PWebMonsterReplaySource(PWEB_MONSTER_WORLD_REPLAY_V1, {eventsPerSecond: 2, onReset: () => {localBridge.clear();}});
    source.current = replay;
    const unsubscribe = replay.subscribe(async event => {
      setStatus('REPLAYING PUBLIC CONTRACT FIXTURE · V0.1 RUNTIME SAFETY');
      await localBridge.applySafe(event);
    });

    const animate = (now: number) => {
      if (!alive || !renderer || !bridge || !manager) return;
      raf = requestAnimationFrame(animate);
      const delta = Math.min(Math.max(0, (now - lastFrame) / 1000), 0.1);
      lastFrame = now;
      void replay.advance(delta).catch(cause => {errors++;setStatus(`REPLAY ERROR · ${cause instanceof Error ? cause.message : String(cause)}`);});
      bridge.update(delta);
      controls?.update();
      renderer.render(scene, camera);
      if (now - lastMetrics > 250) {
        lastMetrics = now;
        const stats = manager.resources.stats;
        setSnapshot({position: replay.position, total: replay.total, logical: bridge.registry.size, visuals: manager.size, targetable: bridge.targetable().length, assets: stats.assetEntries, textures: stats.textureEntries, bones: manager.pool.usedBoneSlots, lastEvent, errors});
        if (!replay.playing && replay.position === replay.total) setStatus('REPLAY COMPLETE · RESET TO RUN AGAIN');
      }
    };
    raf = requestAnimationFrame(animate);

    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      replay.pause();
      unsubscribe();
      source.current = null;
      resizeObserver.disconnect();
      bridge?.dispose();
      manager?.dispose();
      controls?.dispose();
      grid?.geometry.dispose();
      const gridMaterial = grid?.material;
      if (Array.isArray(gridMaterial)) gridMaterial.forEach(material => material.dispose()); else gridMaterial?.dispose();
      renderer?.dispose();
      renderer?.domElement.remove();
    };
  }, []);

  const setPlaybackSpeed = (next: number) => {
    setSpeed(next);
    source.current?.setSpeed(next);
  };

  return <main style={{maxWidth: 1200, padding: 28, margin: '0 auto', color: '#e8edf0'}}>
    <header style={{display: 'flex', justifyContent: 'space-between', gap: 16, alignItems: 'center', flexWrap: 'wrap'}}>
      <div><p style={{color: '#a8b6bf', marginBottom: 4}}>DEV-ONLY · PUBLIC WORLD EVENT REPLAY</p><h1 style={{marginTop: 0}}>Monster world integration harness</h1></div>
      <a href="/lab/pweb-monsters" style={{color: '#90cbea'}}>Monster asset lab</a>
    </header>
    <section style={{background: '#1d2933', border: '1px solid #34414c', borderRadius: 8, padding: 16, margin: '16px 0'}}>
      <strong>REPLAY_FIXTURE · NOT_LIVE_RUNTIME</strong>
      <p>The fixture exercises the public event envelope against locally validated V0.1 Monster packages. Its coordinates and sequence are test inputs, not PWeb spawn guidance. The lab creates no gameplay, AI, combat, or drops.</p>
      <div style={{display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center'}}>
        <button style={button} onClick={() => {source.current?.play();setStatus('REPLAY PLAYING');}}>Play</button>
        <button style={button} onClick={() => {source.current?.pause();setStatus('REPLAY PAUSED');}}>Pause</button>
        <button style={button} onClick={() => {void source.current?.step().then(() => setStatus('STEPPED ONE EVENT'));}}>Step</button>
        <button style={button} onClick={() => {void source.current?.reset().then(() => setStatus('REPLAY RESET'));}}>Reset</button>
        <label>Speed <select value={speed} onChange={event => setPlaybackSpeed(Number(event.target.value))}>{[0.25, 0.5, 1, 2, 4].map(value => <option key={value} value={value}>{value}×</option>)}</select></label>
        <strong style={{color: '#91e1bd'}}>{status}</strong>
      </div>
    </section>
    <div ref={host} aria-label="Monster world replay view" style={{width: '100%', height: 520, border: '1px solid #34414c', borderRadius: 8, overflow: 'hidden', background: '#111820'}}/>
    <section style={{background: '#1d2933', border: '1px solid #34414c', borderRadius: 8, padding: 16, margin: '16px 0'}}>
      <h2>Runtime counters</h2>
      <table style={{width: '100%', borderCollapse: 'collapse'}}><tbody>
        {[["Replay events", `${snapshot.position} / ${snapshot.total}`], ["Logical entities", snapshot.logical], ["Visual instances", snapshot.visuals], ["Targetable IDs", snapshot.targetable], ["Cached packages / textures", `${snapshot.assets} / ${snapshot.textures}`], ["Bone slots", snapshot.bones], ["Event errors", snapshot.errors], ["Last event", snapshot.lastEvent]].map(([label, value]) => <tr key={String(label)}><th style={cell}>{label}</th><td style={cell}>{value}</td></tr>)}
      </tbody></table>
      <p style={{color: '#a8b6bf'}}>Expected target keys before removal: 91001, 91002, 91003. Dead retention is 2.4 s after remove; teleport clears the world scope. Use the automated tests for 10k logical events and 10/25/50 simultaneous visuals.</p>
    </section>
  </main>;
}
