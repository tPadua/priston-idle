'use client';

import {memo, useCallback, useEffect, useRef, useSyncExternalStore} from 'react';
import * as THREE from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import styles from './MonsterTargetHud.module.css';

type MonsterEntity = {id: string; candidateId?: string};
type AuthorityStore = {
  getSnapshot?: () => any;
  subscribe?: (listener: () => void) => () => void;
};

function disposeScene(root: THREE.Object3D) {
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

function MonsterTargetPortrait({candidateId}: {candidateId: string}) {
  const host = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const element = host.current;
    if (!element) return;

    let active = true;
    let renderer: THREE.WebGLRenderer | null = null;
    let loadedScene: THREE.Object3D | null = null;
    let portraitScene: THREE.Scene | null = null;
    let camera: THREE.PerspectiveCamera | null = null;
    let portraitRadius = 1;
    const resize = () => {
      if (!renderer || !portraitScene || !camera) return;
      const width = Math.max(1, element.clientWidth);
      const height = Math.max(1, element.clientHeight);
      camera.aspect = width / height;
      const verticalHalfFov = THREE.MathUtils.degToRad(camera.fov) / 2;
      const horizontalHalfFov = Math.atan(Math.tan(verticalHalfFov) * camera.aspect);
      const distance = portraitRadius / Math.sin(Math.min(verticalHalfFov, horizontalHalfFov)) * 1.14;
      camera.position.set(0, 0, distance);
      camera.near = Math.max(.01, distance - portraitRadius * 1.5);
      camera.far = distance + portraitRadius * 4;
      camera.lookAt(0, 0, 0);
      camera.updateProjectionMatrix();
      renderer.setSize(width, height, false);
      renderer.render(portraitScene, camera);
    };
    const observer = new ResizeObserver(resize);
    observer.observe(element);
    const abort = new AbortController();

    const renderPortrait = async () => {
      try {
        const manifestResponse = await fetch(`/api/generated-monsters/${encodeURIComponent(candidateId)}/asset.json`, {signal: abort.signal});
        if (!manifestResponse.ok) throw new Error(`Monster portrait manifest returned ${manifestResponse.status}`);
        const manifest = await manifestResponse.json();
        const modelPath = manifest.asset?.generatedModel ?? manifest.generatedModel;
        if (typeof modelPath !== 'string' || !modelPath.toLowerCase().endsWith('.glb') || modelPath.split('/').includes('..')) {
          throw new Error('Canonical monster portrait model is unavailable');
        }
        const assetPath = modelPath.split('/').filter(Boolean).map((part: string) => encodeURIComponent(part)).join('/');
        const modelUrl = `/api/generated-monsters/${encodeURIComponent(candidateId)}/${assetPath}`;
        const gltf = await new GLTFLoader().loadAsync(modelUrl);
        if (!active) {
          disposeScene(gltf.scene);
          return;
        }

        const modelClone = gltf.scene.clone(true);
        loadedScene = modelClone;
        modelClone.updateWorldMatrix(true, true);
        const bounds = new THREE.Box3().setFromObject(modelClone);
        const size = bounds.getSize(new THREE.Vector3());
        const largestDimension = Math.max(size.x, size.y, size.z);
        if (!Number.isFinite(largestDimension) || largestDimension <= 0) throw new Error('Canonical monster portrait has invalid bounds');
        const center = bounds.getCenter(new THREE.Vector3());
        const normalizedScale = 1.7 / largestDimension;
        modelClone.scale.setScalar(normalizedScale);
        modelClone.position.set(-center.x * normalizedScale, -center.y * normalizedScale, -center.z * normalizedScale);

        portraitScene = new THREE.Scene();
        portraitScene.add(new THREE.HemisphereLight(0xdde3e8, 0x38342d, 1.65));
        const keyLight = new THREE.DirectionalLight(0xf2e8d4, 1.9);
        keyLight.position.set(-2.5, 3.5, 4);
        portraitScene.add(keyLight);
        const fillLight = new THREE.DirectionalLight(0x9baabe, .7);
        fillLight.position.set(3, 1, -2);
        portraitScene.add(fillLight);
        portraitScene.add(modelClone);
        portraitRadius = new THREE.Box3().setFromObject(modelClone).getBoundingSphere(new THREE.Sphere()).radius;
        if (!Number.isFinite(portraitRadius) || portraitRadius <= 0) throw new Error('Canonical monster portrait has invalid framing bounds');

        camera = new THREE.PerspectiveCamera(28, 1, 0.01, 100);

        renderer = new THREE.WebGLRenderer({alpha: true, antialias: true, powerPreference: 'low-power'});
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
        renderer.setClearColor(0x000000, 0);
        renderer.outputColorSpace = THREE.SRGBColorSpace;
        renderer.toneMapping = THREE.NoToneMapping;
        renderer.domElement.className = styles.portraitCanvas;
        renderer.domElement.setAttribute('aria-hidden', 'true');
        element.replaceChildren(renderer.domElement);
        resize();
      } catch (error) {
        if (active && !(error instanceof DOMException && error.name === 'AbortError')) {
          console.warn('[monster-target-hud] canonical portrait unavailable', error);
        }
      }
    };

    void renderPortrait();
    return () => {
      active = false;
      abort.abort();
      observer.disconnect();
      if (renderer) {
        renderer.dispose();
        renderer.domElement.remove();
      }
      if (loadedScene) disposeScene(loadedScene);
    };
  }, [candidateId]);

  return <div className={styles.portraitFrame} aria-hidden="true"><div className={styles.portraitViewport} ref={host}/></div>;
}

function readTargetHudSnapshot(authorityStore:AuthorityStore|undefined,monsters:MonsterEntity[]) {
  const snapshot=authorityStore?.getSnapshot?.();
  const authorityTargetId=snapshot?.targetAuthorityInstanceId;
  const target=authorityTargetId?snapshot?.monsters?.find((monster:any)=>monster.authorityInstanceId===authorityTargetId)??null:null;
  const entity=target?monsters.find(monster=>monster.id===target.entityId):null;
  if(!target||!entity?.candidateId)return JSON.stringify(null);
  return JSON.stringify({authorityInstanceId:target.authorityInstanceId,entityId:target.entityId,candidateId:entity.candidateId,
    displayName:target.displayName,monsterCode:target.monsterCode,level:target.level,currentHp:target.currentHp,maxHp:target.maxHp,state:target.state});
}

function MonsterTargetHud({authorityStore, monsters}: {authorityStore?: AuthorityStore; monsters: MonsterEntity[]}) {
  const subscribe = useCallback((listener: () => void) => authorityStore?.subscribe?.(listener) ?? (() => {}), [authorityStore]);
  const getSnapshot = useCallback(() => readTargetHudSnapshot(authorityStore,monsters), [authorityStore,monsters]);
  const serialized = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
  const target = JSON.parse(serialized??'null');
  if (!target) return null;

  const maxHp = Number.isFinite(target.maxHp) && target.maxHp > 0 ? Math.trunc(target.maxHp) : 0;
  const currentHp = Number.isFinite(target.currentHp) ? Math.max(0, Math.trunc(target.currentHp)) : 0;
  const healthPercent = maxHp > 0 ? Math.max(0, Math.min(1, currentHp / maxHp)) * 100 : 0;
  const displayName = target.displayName || target.monsterCode?.split('/').at(-1) || 'Creature';
  const defeated = target.state === 'DYING' || target.state === 'DEAD';

  return <div className={`${styles.hud} ${defeated ? styles.defeated : ''}`} role="status" aria-live="polite" aria-label={`${displayName}, ${currentHp} of ${maxHp} HP`}>
    <MonsterTargetPortrait candidateId={target.candidateId}/>
    <div className={styles.details}>
      <div className={styles.heading}>
        <div className={styles.identity}>
          <span className={styles.eyebrow}>ALVO</span>
          <span className={styles.name}>{displayName}</span>
        </div>
        {Number.isInteger(target.level) && <span className={styles.level}>Lv. {target.level}</span>}
      </div>
      <div className={styles.healthBlock}>
        <div className={styles.healthTrack} aria-hidden="true">
          <div className={styles.healthFill} style={{width: `${healthPercent}%`}}/>
        </div>
        <div className={styles.healthReadout}>
          <span>{currentHp} / {maxHp} HP</span>
          {defeated && <span className={styles.defeatedLabel}>DERROTADO</span>}
        </div>
      </div>
    </div>
  </div>;
}

export default memo(MonsterTargetHud);
