'use client';

import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

export default function ItemPrototypeViewer() {
  const host = useRef<HTMLDivElement>(null);
  const [model, setModel] = useState<'ground' | 'equipped'>('ground');
  const [debug, setDebug] = useState(false);
  const [wireframe, setWireframe] = useState(false);
  const [status, setStatus] = useState('Loading item prototype…');
  useEffect(() => {
    const element = host.current;
    if (!element) return;
    const scene = new THREE.Scene(); scene.background = new THREE.Color('#111820');
    const camera = new THREE.PerspectiveCamera(45, 1, 1, 100000);
    const renderer = new THREE.WebGLRenderer({ antialias: true }); renderer.outputColorSpace = THREE.SRGBColorSpace;
    element.appendChild(renderer.domElement);
    const controls = new OrbitControls(camera, renderer.domElement); controls.enableDamping = true;
    scene.add(new THREE.AmbientLight(0xffffff, 1)); const light = new THREE.DirectionalLight(0xffffff, 1); light.position.set(3000, 5000, 6000); scene.add(light);
    const grid = new THREE.GridHelper(12000, 24, 0x5b7182, 0x2f3c46); scene.add(grid);
    let frame = 0; let disposed = false;
    const resize = () => { const width = element.clientWidth, height = Math.max(360, element.clientHeight); camera.aspect = width / height; camera.updateProjectionMatrix(); renderer.setSize(width, height, false); };
    const url = `/api/generated-assets/${model === 'ground' ? 'item-wa108-ground.glb' : 'item-wa108-equipped.glb'}`;
    new GLTFLoader().load(url, gltf => { if (disposed) return; gltf.scene.traverse(child => { if (!(child instanceof THREE.Mesh)) return; const material = new THREE.MeshStandardMaterial({ map: (child.material as THREE.MeshStandardMaterial).map ?? null, color: debug ? 0x62b5e5 : 0xffffff, wireframe, side: THREE.DoubleSide }); if (material.map) { material.map.colorSpace = THREE.SRGBColorSpace; material.map.flipY = false; } child.material = material; }); const bounds = new THREE.Box3().setFromObject(gltf.scene), center = bounds.getCenter(new THREE.Vector3()), size = bounds.getSize(new THREE.Vector3()); gltf.scene.position.sub(center); grid.position.y = -size.y / 2; const distance = Math.max(size.x, size.y, size.z) * 1.35; camera.position.set(distance, distance * .55, distance); controls.target.set(0, 0, 0); controls.update(); scene.add(gltf.scene); setStatus(`Loaded WA108 ${model === 'ground' ? 'ground model' : 'equipped weapon model'} in isolation.`); }, undefined, () => setStatus(`Could not load ${url}.`));
    const draw = () => { frame = requestAnimationFrame(draw); controls.update(); renderer.render(scene, camera); }; resize(); window.addEventListener('resize', resize); frame = requestAnimationFrame(draw);
    return () => { disposed = true; cancelAnimationFrame(frame); window.removeEventListener('resize', resize); controls.dispose(); renderer.dispose(); element.removeChild(renderer.domElement); };
  }, [model, debug, wireframe]);
  return <><div className="viewer-controls"><label>Prototype<select aria-label="Item prototype" value={model} onChange={event => setModel(event.target.value as typeof model)}><option value="ground">GROUND</option><option value="equipped">EQUIPPED_MODEL_ONLY</option></select></label><label><input type="checkbox" checked={debug} onChange={event => setDebug(event.target.checked)} /> Material debug</label><label><input type="checkbox" checked={wireframe} onChange={event => setWireframe(event.target.checked)} /> Wireframe</label><span className="muted">No character attachment</span></div><div ref={host} className="model-canvas" aria-label="Item prototype model viewer"/><p className="muted">{status} / drag to orbit / scroll to zoom.</p></>;
}
