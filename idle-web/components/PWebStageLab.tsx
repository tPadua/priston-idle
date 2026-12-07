'use client';

import * as THREE from 'three';
import {OrbitControls} from 'three/examples/jsm/controls/OrbitControls.js';
import {useEffect, useRef, useState} from 'react';
import {createPWebStageObjectGeometry, loadPWebStageTexture, parsePWebStageObjectPackage, pwebStageWindClock, type PWebStageObjectPackage} from '../lib/pweb-stage/pweb-stage-loader';
import {loadPlayableRicarten, type PlayableRicartenStage} from '../lib/playable-v01/stage-adapter';
import {createPWebMonsterMaterial, decodePWebMonsterPose, selectPWebMonsterSample} from '../lib/runtime-v2/pweb-monster-runtime';
import {PWebBonePool, type PWebBoneAllocation} from '../lib/runtime-v2/pweb-bone-pool';
import type {PWebMonsterAsset} from '../lib/runtime-v2/pweb-monster-asset';
import {applyPWebStageObjectMaterialState, type PWebStageObjectMaterialInput} from '../lib/stage-session/pweb-stage-object-material';
import styles from './PWebStageLab.module.css';

const apiRoot = '/api/pweb-stage/ricarten';
const objectNames = Array.from({length: 14}, (_, index) => `v-ani${String(index + 1).padStart(2, '0')}`);

function createStageObjectPreviewMaterial(material: PWebStageObjectMaterialInput & {texture?: string}, texture: THREE.Texture, pool: PWebBonePool, allocation: PWebBoneAllocation): THREE.ShaderMaterial {
  // The shared shader supplies bone-texture deformation; PWeb stage-object state owns its material mapping.
  const shader = createPWebMonsterMaterial({...material, blend: 1, opacity: 1} as never, texture, pool, allocation);
  applyPWebStageObjectMaterialState(shader, material);
  return shader;
}

export default function PWebStageLab() {
  const stageHost = useRef<HTMLDivElement>(null);
  const objectHost = useRef<HTMLDivElement>(null);
  const stageHandle = useRef<PlayableRicartenStage | null>(null);
  const groundGrid = useRef<THREE.GridHelper | null>(null);
  const objectResources = useRef<{geometry: THREE.BufferGeometry; materials: THREE.ShaderMaterial[]; textures: THREE.Texture[]; package: PWebStageObjectPackage; runtimeAsset: PWebMonsterAsset; pool: PWebBonePool; allocation: PWebBoneAllocation} | null>(null);
  const [status, setStatus] = useState('Waiting for load');
  const [metrics, setMetrics] = useState<Record<string, string>>({});
  const [objectStatus, setObjectStatus] = useState('Object packages not loaded');
  const [selectedObject, setSelectedObject] = useState(objectNames[0]);
  const [objectSample, setObjectSample] = useState(0);
  const [wireframe, setWireframe] = useState(false);
  const [showGrid, setShowGrid] = useState(false);
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    const host = stageHost.current;
    if (!host) return;
    let disposed = false;
    let raf = 0;
    let handle: PlayableRicartenStage | null = null;
    const scene = new THREE.Scene(); scene.background = null;
    const camera = new THREE.PerspectiveCamera(45, 1, 1, 100000);
    // PWeb clears the field scene and renders its sky in a separate scene. Native antialiasing stays enabled here because the PWeb custom MSAA pass is not part of this lab.
    const renderer = new THREE.WebGLRenderer({antialias: true, alpha: true, powerPreference: 'high-performance'});
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
    renderer.setClearAlpha(1);
    host.replaceChildren(renderer.domElement);
    const controls = new OrbitControls(camera, renderer.domElement); controls.enableDamping = true; controls.dampingFactor = 0.08;
    const grid = new THREE.GridHelper(12000, 60, 0x82909c, 0x384650); grid.visible = showGrid; groundGrid.current = grid; scene.add(grid);
    const resize = () => {const width = Math.max(1, host.clientWidth), height = Math.max(1, host.clientHeight); camera.aspect = width / height; camera.updateProjectionMatrix(); renderer.setSize(width, height, false);};
    resize(); window.addEventListener('resize', resize);
    setStatus('Loading final PWeb Ricarten meshes, textures and collision…');
    void loadPlayableRicarten({apiRoot}).then(loaded => {
      if (disposed) {loaded.dispose(); return;}
      handle = loaded; stageHandle.current = loaded; scene.add(loaded.object);
      const mesh = loaded.object.children.find(child => child instanceof THREE.Mesh) as THREE.Mesh | undefined;
      if (!mesh) throw new Error('stage adapter returned no mesh object');
      const geometry = mesh.geometry;
      const bounds = geometry.boundingBox ?? new THREE.Box3();
      const center = bounds.getCenter(new THREE.Vector3()); const size = bounds.getSize(new THREE.Vector3());
      controls.target.copy(center); const span = Math.max(size.x, size.y, size.z) || 1000;
      camera.position.set(center.x + span * 1.15, center.y + span * 0.9, center.z + span * 1.15);
      camera.near = Math.max(0.1, span / 10000); camera.far = span * 30; camera.updateProjectionMatrix(); controls.update();
      grid.position.y = bounds.min.y - 4;
      groundGrid.current = grid;
      const groundHeight = loaded.getGroundHeight(center.x, center.z);
      const probeHeight = loaded.getGroundHeight(0, 17500);
      const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      setMetrics({
        'Stage': 'ricarten · PWeb world ID 3',
        'Records / expanded triangles': `${geometry.getAttribute('position').count.toLocaleString()} / ${Number((geometry.userData.pwebStage as {expandedTriangles?: number} | undefined)?.expandedTriangles ?? 0).toLocaleString()}`,
        'Vertex stride': `${String((geometry.userData.pwebStage as {stride?: number} | undefined)?.stride ?? 'unknown')} bytes`,
        'Materials / groups': `${materials.length} / ${geometry.groups.length}`,
        'Referenced textures': `${materials.filter(material => material instanceof THREE.ShaderMaterial && material.uniforms.hasMap?.value).length} base-material maps present`,
        'Ground at stage center': groundHeight === null ? 'no triangle at center' : `(${center.x.toFixed(1)}, ${center.z.toFixed(1)}) → Y ${groundHeight.toFixed(2)}`,
        'Ground probe': probeHeight === null ? '(0, 17500) → no triangle' : `(0, 17500) → Y ${probeHeight.toFixed(2)}`,
        'Bounds': bounds.min.toArray().map(v => v.toFixed(1)).join(', ') + ' → ' + bounds.max.toArray().map(v => v.toFixed(1)).join(', '),
      });
      materials.forEach(material => {if (material instanceof THREE.ShaderMaterial) {material.wireframe = wireframe; material.needsUpdate = true;}});
      setStatus('Loaded Ricarten through the playable stage adapter; ground query is ready');
    }).catch(error => {if (!disposed) setStatus(`Load failed: ${error instanceof Error ? error.message : String(error)}`);});
    const draw = (now: number) => {
      if (disposed) return;
      raf = requestAnimationFrame(draw); controls.update();
      const time = now / 1000, clock = pwebStageWindClock(time);
      for (const child of handle?.object.children ?? []) if (child instanceof THREE.Mesh) {
        const materials = Array.isArray(child.material) ? child.material : [child.material];
        for (const material of materials) if (material instanceof THREE.ShaderMaterial && material.uniforms.stageTime) {
          material.uniforms.stageTime.value = time; material.uniforms.windCos.value = clock.windCos; material.uniforms.waterCycle.value = clock.waterCycle;
        }
      }
      renderer.render(scene, camera);
    };
    raf = requestAnimationFrame(draw);
    return () => {disposed = true; cancelAnimationFrame(raf); window.removeEventListener('resize', resize); controls.dispose(); if (handle) {scene.remove(handle.object); handle.dispose();} if (stageHandle.current === handle) stageHandle.current = null; if (groundGrid.current === grid) groundGrid.current = null; renderer.dispose(); host.replaceChildren();};
  }, [revision]);

  useEffect(() => {
    const host = objectHost.current;
    if (!host) return;
    let disposed = false, raf = 0;
    let resources: {geometry: THREE.BufferGeometry; materials: THREE.ShaderMaterial[]; textures: THREE.Texture[]; package: PWebStageObjectPackage; runtimeAsset: PWebMonsterAsset; pool: PWebBonePool; allocation: PWebBoneAllocation} | null = null;
    const scene = new THREE.Scene(); scene.background = new THREE.Color('#151d24');
    const camera = new THREE.PerspectiveCamera(40, 1, 0.01, 100000);
    const renderer = new THREE.WebGLRenderer({antialias: true}); renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2)); renderer.outputColorSpace = THREE.SRGBColorSpace;
    host.replaceChildren(renderer.domElement);
    const controls = new OrbitControls(camera, renderer.domElement); controls.enableDamping = true;
    scene.add(new THREE.HemisphereLight(0xffffff, 0x48505a, 2));
    const resize = () => {const width = Math.max(1, host.clientWidth), height = Math.max(1, host.clientHeight); camera.aspect = width / height; camera.updateProjectionMatrix(); renderer.setSize(width, height, false);};
    resize(); window.addEventListener('resize', resize);
    setObjectStatus(`Loading final PWeb model package: ${selectedObject}…`);
    void (async () => {
      const prefix = `${apiRoot}/models/field/ricarten/${selectedObject}.model`;
      const [jsonResponse, binResponse] = await Promise.all([fetch(`${prefix}.json`), fetch(`${prefix}.bin`)]);
      if (!jsonResponse.ok || !binResponse.ok) throw new Error(`object fetch failed (${jsonResponse.status}/${binResponse.status})`);
      const [jsonBytes, binBytes] = await Promise.all([jsonResponse.arrayBuffer(), binResponse.arrayBuffer()]);
      const pkg = parsePWebStageObjectPackage(`field/ricarten/${selectedObject}`, jsonBytes, binBytes);
      const runtimeAsset = {identity: {slug: selectedObject, package: `field/ricarten/${selectedObject}`}, metadata: pkg.json, jsonBytes: jsonBytes.byteLength, modelBytes: pkg.bin.byteLength, geometryBytes: pkg.geometryBytes, bytes: pkg.bin, textureRefs: [...new Set(pkg.json.materials.map(material => material.texture).filter((value): value is string => typeof value === 'string'))]} as PWebMonsterAsset;
      const objectGeometry = createPWebStageObjectGeometry(pkg);
      if (disposed) {objectGeometry.dispose(); return;}
      const bounds = objectGeometry.boundingBox ?? new THREE.Box3(); const center = bounds.getCenter(new THREE.Vector3());
      const span = Math.max(...bounds.getSize(new THREE.Vector3()).toArray()) || 1;
      objectGeometry.translate(-center.x, -center.y, -center.z); objectGeometry.scale(900 / span, 900 / span, 900 / span);
      const textureResults = await Promise.allSettled(pkg.json.materials.map(material => {
        if (typeof material.texture !== 'string') throw new Error('PWeb object material texture is missing');
        return loadPWebStageTexture(material.texture, apiRoot);
      }));
      if (disposed) {objectGeometry.dispose(); for (const result of textureResults) if (result.status === 'fulfilled') {result.value.texture.dispose(); (result.value.texture.image as ImageBitmap | null)?.close?.();} return;}
      const textures = textureResults.flatMap(result => result.status === 'fulfilled' ? [result.value.texture] : []);
      const pool = new PWebBonePool(); const allocation = pool.allocate(pkg.json.bones, `lab-${selectedObject}`);
      const mats = pkg.json.materials.map((material, index) => {
        const result = textureResults[index]; if (result.status !== 'fulfilled') throw new Error(`object material texture failed: ${material.texture}`);
        return createStageObjectPreviewMaterial({
          blend: Number(material.blend ?? 1), opacity: Number(material.opacity ?? 1),
          twoSide: material.twoSide === true, selfIllum: Number(material.selfIllum ?? 0), texture: material.texture,
        }, result.value.texture, pool, allocation);
      });
      const clip = Object.values(pkg.json.clips ?? {})[0];
      if (!clip) throw new Error('object package has no inline clip to sample');
      const initialPose = decodePWebMonsterPose(runtimeAsset, clip, selectPWebMonsterSample(clip, 0));
      pool.write(allocation, initialPose);
      pool.flushUploads();
      const mesh = new THREE.Mesh(objectGeometry, mats);
      // Three.js cannot see bone-texture displacement when computing this plain Mesh's bounds.
      mesh.frustumCulled = false;
      mesh.renderOrder = pkg.json.materials.some(material => Number(material.blend ?? 1) > 1 || Number(material.opacity ?? 1) < 1) ? 10 : 0;
      scene.add(mesh);
      const fit = new THREE.Box3().setFromObject(mesh); const size = fit.getSize(new THREE.Vector3());
      // PWeb's first bone pose carries the world-scale root offset for these listed map objects.
      // Center the isolated preview on that pose instead of the normalized local geometry origin.
      const rootPoseTarget = new THREE.Vector3(initialPose[3], initialPose[7], initialPose[11]);
      controls.target.copy(rootPoseTarget);
      camera.position.copy(rootPoseTarget).add(new THREE.Vector3(size.x * 1.5 + 1, size.y * 1.2 + 1, size.z * 1.5 + 1));
      camera.near = .01; camera.far = 100000; camera.updateProjectionMatrix(); controls.update();
      resources = {geometry: objectGeometry, materials: mats, textures, package: pkg, runtimeAsset, pool, allocation}; objectResources.current = resources;
      const missingTextures = textureResults.filter(result => result.status === 'rejected').length;
      setObjectSample(0);
      setObjectStatus(`${selectedObject}: PWeb package · ${pkg.json.vertexCount.toLocaleString()} records · ${pkg.json.bones} bones · ${Object.keys(pkg.json.clips ?? {}).length} inline clips · ${textures.length}/${pkg.json.materials.length} textures · direct GPU bone-texture sample. Placement remains unknown.`);
    })().catch(error => {if (!disposed) setObjectStatus(`Object load failed: ${error instanceof Error ? error.message : String(error)}`);});
    const draw = () => {if (disposed) return; raf = requestAnimationFrame(draw); controls.update(); renderer.render(scene, camera);}; raf = requestAnimationFrame(draw);
    return () => {disposed = true; cancelAnimationFrame(raf); window.removeEventListener('resize', resize); controls.dispose(); resources?.geometry.dispose(); resources?.materials.forEach(material => material.dispose()); resources?.textures.forEach(texture => {texture.dispose(); (texture.image as ImageBitmap | null)?.close?.();}); if (resources) {resources.pool.release(resources.allocation); resources.pool.dispose();} if (objectResources.current === resources) objectResources.current = null; renderer.dispose(); host.replaceChildren();};
  }, [selectedObject]);

  useEffect(() => {
    const resources = objectResources.current;
    const clip = Object.values(resources?.package.json.clips ?? {})[0];
    if (!resources || !clip) return;
    resources.pool.write(resources.allocation, decodePWebMonsterPose(resources.runtimeAsset, clip, selectPWebMonsterSample(clip, objectSample)));
    resources.pool.flushUploads();
  }, [objectSample]);

  useEffect(() => {
    if (groundGrid.current) groundGrid.current.visible = showGrid;
    for (const child of stageHandle.current?.object.children ?? []) if (child instanceof THREE.Mesh) {
      const materials = Array.isArray(child.material) ? child.material : [child.material];
      for (const material of materials) if (material instanceof THREE.ShaderMaterial) material.wireframe = wireframe;
    }
  }, [wireframe, showGrid]);

  async function loadAllObjects() {
    setObjectStatus('Validating all 14 final PWeb object packages…');
    try {
      const results = await Promise.all(objectNames.map(async name => {
        const prefix = `${apiRoot}/models/field/ricarten/${name}.model`;
        const [j, b] = await Promise.all([fetch(`${prefix}.json`), fetch(`${prefix}.bin`)]);
        if (!j.ok || !b.ok) throw new Error(`${name}: HTTP ${j.status}/${b.status}`);
        const [json, bin] = await Promise.all([j.arrayBuffer(), b.arrayBuffer()]);
        return parsePWebStageObjectPackage(`field/ricarten/${name}`, json, bin);
      }));
      setObjectStatus(`Validated ${results.length}/14 PWeb model packages · ${results.reduce((n, x) => n + x.json.vertexCount, 0).toLocaleString()} object vertices total · inline clips preserved and range-checked.`);
    } catch (error) {setObjectStatus(`Object validation failed: ${error instanceof Error ? error.message : String(error)}`);}
  }

  return <main className={styles.page}>
    <header className={styles.header}><div><p className={styles.eyebrow}>PWEB RUNTIME PARITY · ISOLATED MAP LAB</p><h1>Ricarten stage package</h1><p className={styles.subtitle}>Directly reads the preserved public PWeb map, mesh, materials and textures. No gameplay entities.</p></div><div className={styles.actions}><button onClick={() => setRevision(value => value + 1)}>Dispose / reload stage</button><label><input type="checkbox" checked={wireframe} onChange={event => setWireframe(event.target.checked)}/> Wireframe</label><label><input type="checkbox" checked={showGrid} onChange={event => setShowGrid(event.target.checked)}/> Ground grid</label></div></header>
    <section className={styles.stagePanel}><div className={styles.viewport} ref={stageHost}/><aside className={styles.sidebar}><strong>Stage loader</strong><p>{status}</p><dl>{Object.entries(metrics).map(([key, value]) => <div key={key}><dt>{key}</dt><dd>{value}</dd></div>)}</dl><p className={styles.note}>Camera framing and grid are lab aids. They are not claimed as captured PWeb camera/world placement.</p></aside></section>
    <section className={styles.objects}><div className={styles.objectHeading}><div><h2>Ricarten object packages</h2><p>OBJECTS_V01 = DEFERRED. The standalone preview is not part of the playable stage adapter; world placement remains PWEB_UNKNOWN.</p></div><button onClick={loadAllObjects}>Validate all 14 packages</button></div><div className={styles.objectBody}><div className={styles.objectList}>{objectNames.map(name => <button className={selectedObject === name ? styles.selected : ''} key={name} onClick={() => setSelectedObject(name)}>{name}</button>)}<p>{objectStatus}</p><label className={styles.scrubber}>Inline clip sample <input type="range" min="0" max={Math.max(0, ((objectResources.current?.package.json.clips?.timeline?.samples ?? 1) - 1) * (objectResources.current?.package.json.clips?.timeline?.step ?? 1))} value={objectSample} onChange={event => setObjectSample(Number(event.target.value))}/><span>{objectSample}</span></label></div><div className={styles.objectViewport} ref={objectHost}/><p className={styles.note}>Standalone inspection recenters the camera on the first PWeb bone pose's root translation. Mesh scaling remains an inspection aid; map placement and timing are still PWEB_UNKNOWN.</p></div></section>
    <footer>The stage adapter loads Ricarten collision independently from the visual mesh and exposes its PWeb ground-height query.</footer>
  </main>;
}
