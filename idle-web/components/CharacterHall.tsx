'use client';

import {useEffect, useRef, useState} from 'react';
import * as THREE from 'three';
import {createPlayablePlayer, type PlayablePlayer} from '../lib/playable-v01/player-adapter';
import {LOCAL_CLASS_IDS, LOCAL_FACE_COUNT, LOCAL_GENDERS, LOCAL_MAX_CHARACTERS, LOCAL_TRIBES, type LocalClassId, type LocalGender, type LocalTribe} from '../lib/local-character-rules';
import {expProgress} from '../lib/ui/exp-progress';
import {CLASS_ICON, PvIcon, PvSigil, type PvIconName} from './ui/PvIcon';
import styles from './CharacterHall.module.css';
import {getPWebClassProfile} from '../lib/playable-v01/pweb-class-profiles.mjs';
import {createLocalStarterKit} from '../lib/local-character-rules';
import {SOURCE_JOBS} from '../lib/gameplay/player-stats-source.mjs';

export type HallCharacter = {
  id: string;
  name: string;
  classId: LocalClassId;
  face?:number;
  classLabel: string;
  tribeLabel: string;
  level: number;
  exp: number;
  gold: number;
  /** Arma e armadura equipadas (códigos do inventário), para o modelo do slot sair com o visual certo. */
  weaponCode: string | null;
  armorCode: string | null;
};

export type HallDraft = {name: string; gender: LocalGender; tribe: LocalTribe; classId: LocalClassId; face: number};

type Props = {
  mode: 'select' | 'create';
  accountName: string;
  characters: readonly HallCharacter[];
  draft: HallDraft;
  busy: boolean;
  error: string;
  classLabels: Record<LocalClassId, string>;
  tribeLabels: Record<LocalTribe, string>;
  onDraft: (patch: Partial<HallDraft>) => void;
  onNewCharacter: () => void;
  onCreate: () => void;
  onBack: () => void;
  onEnter: (id: string) => void;
  onLogout: () => void;
  onAdmin?: () => void;
};

const GENDER_LABEL: Record<LocalGender, string> = {male: 'Masculino', female: 'Feminino'};
const GENDER_ICON: Record<LocalGender, PvIconName> = {male: 'male', female: 'female'};
const TRIBE_ICON: Record<LocalTribe, PvIconName> = {tempskron: 'flame', morion: 'moon'};
/** Kit inicial (LOCAL_STARTER_KIT): arma e armadura que aparecem no modelo de criação. */
const KIT_WEAPON = 'WA101';
const SLOT_SPACING = 62;
const FRONT_Z = 52;
const BACK_Z = -14;
const WALK_MS = 1100;
/** Entrada: a câmera dá zoom no personagem, ele ataca e só então a tela escurece e o mundo carrega. */
const ENTER_MS = 2600;
const ENTER_FADE_DELAY_MS = 1500;
const NAME_RE = /^[A-Za-z0-9]{3,17}$/;

type Slot = {
  group: THREE.Group;
  ring: THREE.Mesh;
  player: PlayablePlayer | null;
  plateTop: number;
  /** Quando remedir a altura (ms): logo após o carregamento o esqueleto ainda está na pose de origem. */
  measureAt: number;
  walkUntil: number;
  scale: number;
};

type Runtime = {
  renderer: THREE.WebGLRenderer;
  camera: THREE.PerspectiveCamera;
  scene: THREE.Scene;
  slots: Slot[];
  activeX: number;
};

/** Tira o modelo do slot da cena e libera seus recursos. */
function removePlayer(slot: Slot) {
  if (!slot.player) return;
  slot.group.remove(slot.player.object);
  slot.player.dispose();
  slot.player = null;
}

/** Enquadra os slots lado a lado: a câmera se afasta até caber a largura da tela. */
function fitCamera(camera: THREE.PerspectiveCamera, width: number, height: number, count: number) {
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  const vfov = THREE.MathUtils.degToRad(camera.fov);
  const hfov = 2 * Math.atan(Math.tan(vfov / 2) * camera.aspect);
  // Include pedestal width and the active character's forward step, not just slot centres.
  const halfSpan = SLOT_SPACING * (count - 1) / 2 + 32;
  return FRONT_Z + Math.max(140, halfSpan / Math.tan(hfov / 2), 50 / Math.tan(vfov / 2));
}

/** Máscara radial do piso: opaco no centro, some nas bordas e deixa ver a arte de fundo. */
function makeFloorAlpha(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const context = canvas.getContext('2d')!;
  const gradient = context.createRadialGradient(128, 128, 10, 128, 128, 128);
  gradient.addColorStop(0, '#ffffff');
  gradient.addColorStop(0.45, '#d8d8d8');
  gradient.addColorStop(1, '#000000');
  context.fillStyle = gradient;
  context.fillRect(0, 0, 256, 256);
  return new THREE.CanvasTexture(canvas);
}

export function CharacterHall(props: Props) {
  const {mode, accountName, characters, draft, busy, error, classLabels, tribeLabels, onDraft, onNewCharacter, onCreate, onBack, onEnter, onLogout, onAdmin} = props;
  const slotCount = LOCAL_MAX_CHARACTERS;
  const createIndex = characters.length;
  const [activeIndex, setActiveIndex] = useState(0);
  const [sceneState, setSceneState] = useState<'LOADING' | 'READY' | 'FAILED'>('LOADING');
  const [transitioning, setTransitioning] = useState(false);
  const [entering, setEntering] = useState(false);
  const [modelsLoading, setModelsLoading] = useState(true);
  const [rotation, setRotation] = useState(0);
  const rotationRef = useRef(0);
  rotationRef.current = rotation * Math.PI / 180;
  const rotationDrag = useRef<{id:number;x:number;angle:number}|null>(null);
  const enteringRef = useRef(false);
  const host = useRef<HTMLDivElement>(null);
  const plates = useRef<(HTMLDivElement | null)[]>([]);
  const fade = useRef<HTMLDivElement>(null);
  const runtime = useRef<Runtime | null>(null);
  const activeRef = useRef(activeIndex);
  activeRef.current = activeIndex;
  const modeRef = useRef(mode);
  modeRef.current = mode;
  const firstMode = useRef(true);

  // Cena 3D: criada uma vez. Cada slot é um grupo com pedestal, anel de luz e o modelo do personagem.
  useEffect(() => {
    const element = host.current;
    if (!element) return;
    let disposed = false;
    let raf = 0;
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(34, 1, 0.5, 6000);
    const renderer = new THREE.WebGLRenderer({antialias: true, alpha: true, powerPreference: 'high-performance'});
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.setClearColor(0x000000, 0);
    element.appendChild(renderer.domElement);
    scene.add(new THREE.HemisphereLight(0xfff2dc, 0x2a2230, 1.7));
    const key = new THREE.DirectionalLight(0xfff0d0, 2);
    key.position.set(300, 600, 400);
    scene.add(key);
    // luz de brasa por trás: contorno quente nos personagens, como a luz do eclipse da arte de fundo
    const rim = new THREE.DirectionalLight(0xff8a4a, 1.4);
    rim.position.set(-260, 260, -420);
    scene.add(rim);

    const slots: Slot[] = [];
    for (let i = 0; i < slotCount; i++) {
      const group = new THREE.Group();
      group.position.set((i - (slotCount - 1) / 2) * SLOT_SPACING, 0, BACK_Z);
      const pedestal = new THREE.Mesh(
        new THREE.CylinderGeometry(24, 27, 4, 48),
        new THREE.MeshStandardMaterial({color: 0x26212c, roughness: 0.8, metalness: 0.15}),
      );
      pedestal.position.y = -3;
      group.add(pedestal);
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(20, 24, 56),
        new THREE.MeshBasicMaterial({color: 0xffb35c, transparent: true, opacity: 0.3, side: THREE.DoubleSide, depthWrite: false}),
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.5;
      group.add(ring);
      scene.add(group);
      slots.push({group, ring, player: null, plateTop: 0, measureAt: 0, walkUntil: 0, scale: 0.93});
    }
    runtime.current = {renderer, camera, scene, slots, activeX: 0};

    // Salão limpo: o stage Login.smd original tinha a geometria da câmera dentro dele e aparecia como lixo visual;
    // aqui fica um piso escuro que some nas bordas sobre a arte original do projeto.
    const floorAlpha = makeFloorAlpha();
    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(260, 64),
      new THREE.MeshBasicMaterial({color: 0x10151d, opacity: 0.88, transparent: true, alphaMap: floorAlpha, depthWrite: false, fog: false}),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -6.5;
    scene.add(floor);
    scene.fog = new THREE.Fog(0x07070a, 320, 900);
    setSceneState('READY');

    let baseDistance = 0;
    const resize = () => {
      const width = element.clientWidth || 1, height = element.clientHeight || 1;
      renderer.setSize(width, height, false);
      const distance = fitCamera(camera, width, height, modeRef.current === 'create' || width < 600 ? 1 : slotCount);
      baseDistance = distance;
      camera.position.set(0, 74, distance);
    };
    const observer = new ResizeObserver(resize);
    observer.observe(element);
    resize();

    const clock = new THREE.Clock();
    const tmp = new THREE.Vector3();
    let zoom = 0;
    const draw = () => {
      if (disposed) return;
      const dt = Math.min(clock.getDelta(), 0.05);
      const now = performance.now();
      const ease = 1 - Math.exp(-dt * 4);
      const width = element.clientWidth || 1, height = element.clientHeight || 1;
      const active = activeRef.current;
      slots.forEach((slot, i) => {
        const isActive = i === active;
        const singlePreview = modeRef.current === 'create' || width < 600;
        slot.group.visible = !singlePreview || isActive;
        const desiredSlotX = singlePreview ? 0 : (i - (slotCount - 1) / 2) * SLOT_SPACING;
        slot.group.position.x = desiredSlotX;
        slot.group.position.z += ((isActive ? FRONT_Z : BACK_Z) - slot.group.position.z) * ease;
        slot.scale += ((isActive ? 1 : 0.93) - slot.scale) * ease;
        slot.group.scale.setScalar(slot.scale);
        if (slot.walkUntil && now > slot.walkUntil) {
          slot.walkUntil = 0;
          slot.player?.setLocomotionState('IDLE');
        }
        slot.player?.update(dt);
        if (slot.player) slot.player.object.rotation.y = isActive ? rotationRef.current : 0;
        if (slot.player && slot.measureAt && now > slot.measureAt) {
          // altura real do modelo já animado (vértices com os ossos aplicados), para a etiqueta ficar acima da cabeça
          slot.measureAt = 0;
          slot.player.object.updateMatrixWorld(true);
          const box = new THREE.Box3().setFromObject(slot.player.object, true);
          const top = (box.max.y - slot.group.position.y) / (slot.scale || 1);
          if (Number.isFinite(top) && top > 20) slot.plateTop = top;
        }
        const pulse = 0.5 + 0.5 * Math.sin(now / 420);
        (slot.ring.material as THREE.MeshBasicMaterial).opacity = isActive ? 0.45 + pulse * 0.3 : 0.12;
        // etiqueta com o nome sobre a cabeça
        const plate = plates.current[i];
        if (plate) {
          tmp.set(slot.group.position.x, slot.group.position.y + slot.plateTop * slot.scale + 24, slot.group.position.z);
          tmp.project(camera);
          const x = (tmp.x * 0.5 + 0.5) * width;
          const y = (-tmp.y * 0.5 + 0.5) * height;
          plate.style.transform = `translate(${Math.round(x + element.offsetLeft)}px, ${Math.round(y + element.offsetTop)}px) translate(-50%, -100%)`;
          plate.style.maxWidth = `${Math.min(210, singlePreview ? width - 24 : width / slotCount - 12)}px`;
          plate.style.opacity = tmp.z > 1 || !slot.player || !slot.group.visible ? '0' : '1';
        }
      });
      // câmera acompanha o slot ativo, sem sair do enquadramento
      // na criação o formulário fica à direita: a câmera desloca a cena para a esquerda, deixando o modelo visível;
      // na seleção a ficha fica à esquerda: a cena vai para a direita. No celular os painéis ficam embaixo (sem desvio).
      // The canvas owns the space beside the panel; keep the entire lineup in its frustum.
      const targetX = modeRef.current === 'create' ? 0 : slots[active]?.group.position.x ?? 0;
      const desiredX = enteringRef.current ? targetX : 0;
      runtime.current!.activeX += (desiredX - runtime.current!.activeX) * ease;
      camera.position.x = runtime.current!.activeX;
      // zoom de entrada: aproxima a câmera do personagem escolhido (ease-out)
      zoom += ((enteringRef.current ? 1 : 0) - zoom) * (1 - Math.exp(-dt * 2.6));
      const closeZ = FRONT_Z + 160, closeY = 50;
      camera.position.y = 74 + (closeY - 74) * zoom;
      camera.position.z = baseDistance + (closeZ - baseDistance) * zoom;
      camera.lookAt(runtime.current!.activeX, 36 + 6 * zoom, 0);
      renderer.render(scene, camera);
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);

    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      observer.disconnect();
      slots.forEach(slot => slot.player?.dispose());
      floorAlpha.dispose();
      runtime.current = null;
      renderer.dispose();
      renderer.forceContextLoss();
      renderer.domElement.remove();
    };
  }, [slotCount]);

  // Modelos: refeitos quando muda a lista de personagens (ou o slot de criação). Mostram arma e armadura reais.
  const sceneKey = `${characters.map(c => `${c.id}:${c.classId}:${c.face}:${c.weaponCode}:${c.armorCode}`).join('|')}#${mode === 'create' ? `${createIndex}:${draft.classId}:${draft.face}` : -1}`;
  useEffect(() => {
    setRotation(0);
    const rt = runtime.current;
    if (!rt) return;
    let cancelled = false;
    let pending = Math.min(characters.length, slotCount) + (mode === 'create' && createIndex < slotCount ? 1 : 0);
    setModelsLoading(pending > 0);
    setSceneState('READY');
    const spawn = (index: number, weaponCode: string, armorCode: string | null,classId:LocalClassId,face=1) => {
      const slot = rt.slots[index];
      createPlayablePlayer({packageCode:getPWebClassProfile(classId,face)!.bodyPackage,classId,face,presentationProfile:'V02'}).then(player => {
        if (cancelled) {
          player.dispose();
          return;
        }
        removePlayer(slot);
        slot.player = player;
        player.object.position.set(0, 0, 0);
        slot.group.add(player.object);
        const box = new THREE.Box3().setFromObject(player.object);
        slot.plateTop = Number.isFinite(box.max.y) ? box.max.y : 120;
        slot.measureAt = performance.now() + 800;
        void player.equipPWebItemVisual?.('weapon', weaponCode, 'field').catch(() => null);
        if (armorCode) void player.equipPWebArmorVisual?.('armor', armorCode, 'field').catch(() => null);
        if (index === activeRef.current) player.setLocomotionState('IDLE');
      }).catch(() => {if (!cancelled) setSceneState('FAILED');}).finally(() => {
        if (!cancelled && --pending === 0) setModelsLoading(false);
      });
    };
    rt.slots.forEach(slot => removePlayer(slot));
    characters.forEach((character, index) => {
      if (index < slotCount) spawn(index, character.weaponCode ?? KIT_WEAPON, character.armorCode,character.classId,character.face);
    });
    if (mode === 'create' && createIndex < slotCount){const kit=createLocalStarterKit(draft.classId);spawn(createIndex,kit[0].code,kit[1].code,draft.classId,draft.face);}
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sceneKey]);

  // Ativo: o slot escolhido avança e anda; o anterior volta para trás.
  useEffect(() => {
    setRotation(0);
    const rt = runtime.current;
    if (!rt) return;
    rt.slots.forEach((slot, index) => {
      if (index === activeIndex) {
        slot.player?.setLocomotionState('WALK');
        slot.walkUntil = performance.now() + WALK_MS;
      } else {
        slot.player?.setLocomotionState('IDLE');
        slot.walkUntil = 0;
      }
    });
  }, [activeIndex, sceneKey]);

  // Modo: criar abre o slot vazio; voltar para seleção ativa o primeiro. Troca de modo passa pela porta.
  useEffect(() => {
    setActiveIndex(mode === 'create' ? createIndex : 0);
  }, [mode, createIndex]);

  useEffect(() => {
    if (firstMode.current) {
      firstMode.current = false;
      return;
    }
    setTransitioning(true);
    const timer = window.setTimeout(() => setTransitioning(false), 1300);
    return () => window.clearTimeout(timer);
  }, [mode]);

  function clickSlot(index: number) {
    if (entering || busy) return;
    if (mode === 'create') return;
    if (index < characters.length) {
      setActiveIndex(index);
      return;
    }
    if (index === characters.length && characters.length < slotCount) onNewCharacter();
  }

  function enter(id: string) {
    if (entering || busy) return;
    setEntering(true);
    enteringRef.current = true;
    const index = characters.findIndex(character => character.id === id);
    const slot = runtime.current?.slots[index];
    slot?.player?.setLocomotionState('IDLE');
    slot?.player?.playPWebPlayerAction?.('ATTACK');
    // espera o zoom e o golpe antes de escurecer; só então entra no mundo
    window.setTimeout(() => {if (fade.current) fade.current.style.opacity = '1';}, ENTER_FADE_DELAY_MS);
    window.setTimeout(() => onEnter(id), ENTER_MS);
  }

  const activeCharacter = characters[activeIndex] ?? null;
  const activeXp = activeCharacter ? expProgress(activeCharacter.level, activeCharacter.exp) : null;
  const trimmedName = draft.name.trim();
  const nameOK = NAME_RE.test(trimmedName);

  return (
    <section className={styles.hall} data-mode={mode} data-entering={entering ? 'true' : 'false'} aria-label={mode === 'create' ? 'Criar personagem' : 'Escolha seu personagem'}>
      <div ref={host} className={styles.stage} data-scene-state={sceneState} data-rotation={rotation}
        onPointerDown={event=>{if(event.button!==0||entering)return;rotationDrag.current={id:event.pointerId,x:event.clientX,angle:rotation};event.currentTarget.setPointerCapture(event.pointerId);}}
        onPointerMove={event=>{const drag=rotationDrag.current;if(drag?.id===event.pointerId)setRotation(Math.max(-180,Math.min(180,drag.angle+(event.clientX-drag.x)*.65)));}}
        onPointerUp={event=>{rotationDrag.current=null;if(event.currentTarget.hasPointerCapture(event.pointerId))event.currentTarget.releasePointerCapture(event.pointerId);}}
        onPointerCancel={()=>{rotationDrag.current=null;}} />
      <div className={styles.rotationControls} role="group" aria-label="Rotação do personagem">
        <button type="button" onClick={()=>setRotation(n=>Math.max(-180,n-30))} disabled={entering} aria-label="Girar para a esquerda">↶</button>
        <input type="range" min="-180" max="180" value={rotation} disabled={entering} onChange={event=>setRotation(Number(event.target.value))} aria-label="Girar personagem" />
        <button type="button" onClick={()=>setRotation(n=>Math.min(180,n+30))} disabled={entering} aria-label="Girar para a direita">↷</button>
        <button type="button" onClick={()=>setRotation(0)} disabled={entering} className={styles.rotationReset}>Frente</button>
      </div>
      {(sceneState !== 'READY' || modelsLoading) && (
        <p className={styles.sceneNote} role="status">{sceneState === 'FAILED' ? 'Não foi possível carregar um dos modelos.' : 'Preparando seus personagens…'}</p>
      )}

      <div className={styles.sceneCaption} aria-hidden="true">
        <span>{mode === 'create' ? 'Uma nova história' : 'Seus heróis'}</span>
        <small>{mode === 'create' ? 'Escolha a classe e o rosto do seu personagem.' : 'Escolha quem vai continuar a jornada.'}</small>
      </div>

      {Array.from({length: slotCount}, (_unused, index) => {
        const character = characters[index] ?? null;
        const isDraft = mode === 'create' && index === createIndex;
        const label = character ? character.name : isDraft ? (trimmedName || 'Seu herói') : null;
        return (
          <div
            key={index}
            ref={el => { plates.current[index] = el; }}
            className={`${styles.plate} ${isDraft ? styles.plateDraft : ''} ${index === activeIndex ? styles.plateActive : ''}`}
            aria-hidden="true"
            style={{opacity: label ? 1 : 0}}
          >
            <span className={styles.plateName}>{label}</span>
            {character && <small>Nv. {character.level}</small>}
          </div>
        );
      })}

      <header className={styles.top}>
        <div className={styles.brand}>
          <PvSigil className={styles.brandSigil} />
          <span className="pv-metal">Padavium<em>PT</em></span>
        </div>
        <div className={styles.heading}>
          <h2 className={styles.headingTitle}>{mode === 'create' ? 'Criação de Personagem' : 'Seleção de Personagem'}</h2>
          <span className={styles.headingSub}>{mode === 'create' ? `Slot ${createIndex + 1} de ${slotCount}` : 'Seu próximo capítulo começa aqui'}</span>
        </div>
        <div className={styles.topButtons}>
          <span className={styles.account} title="Conta conectada">Conta: <b>{accountName}</b></span>
          {onAdmin && <button type="button" className="pv-btn pv-btn--sm pv-btn--danger" onClick={onAdmin}>Admin</button>}
          <button type="button" className={styles.logout} onClick={onLogout} disabled={busy || entering}><PvIcon name="logout" />Sair</button>
        </div>
      </header>

      <nav className={styles.slots} aria-label="Slots de personagem">
        {Array.from({length: slotCount}, (_unused, index) => {
          const character = characters[index] ?? null;
          const isDraft = mode === 'create' && index === createIndex;
          const isActive = index === activeIndex;
          const empty = !character && !isDraft;
          const canCreateHere = empty && index === characters.length && mode === 'select';
          const icon: PvIconName = character ? CLASS_ICON[character.classId] ?? 'sword' : isDraft ? CLASS_ICON[draft.classId] ?? 'sword' : 'plus';
          return (
            <button
              key={index}
              type="button"
              className={`${styles.slot} ${isActive ? styles.slotActive : ''} ${empty ? styles.slotEmpty : ''} ${canCreateHere ? styles.slotCreate : ''}`}
              onClick={() => clickSlot(index)}
              onDoubleClick={() => { if (character && mode === 'select') enter(character.id); }}
              disabled={entering || busy || (mode === 'create' && !isDraft) || (empty && !canCreateHere)}
              aria-pressed={isActive}
            >
              <span className={styles.slotIcon}><PvIcon name={icon} /></span>
              <span className={styles.slotText}>
                <span className={styles.slotNumber}>{String(index + 1).padStart(2, '0')}{isActive && <i>Selecionado</i>}</span>
                {character && (
                  <>
                    <strong>{character.name}</strong>
                    <span>{character.classLabel} · Lv {character.level}</span>
                  </>
                )}
                {isDraft && <><strong>{trimmedName || 'Novo herói'}</strong><span>{classLabels[draft.classId]}</span></>}
                {empty && <><strong className={styles.plus}>{canCreateHere ? 'Criar personagem' : 'Slot disponível'}</strong><span>{canCreateHere ? 'Começar uma nova jornada' : 'Crie no slot anterior'}</span></>}
              </span>
            </button>
          );
        })}
      </nav>

      <footer className={styles.footer}>
        <span>{characters.length} de {slotCount} personagens</span>
        <span>Dois cliques no personagem da lista para entrar</span>
      </footer>

      {mode === 'select' && activeCharacter && activeXp && (
        <aside className={styles.info} key={activeCharacter.id}>
          <header className={styles.infoTitle}><span />Personagem selecionado<span /></header>
          <div className={styles.infoBody}>
            <div className={styles.infoHead}>
              <span className={styles.infoMedal}><PvIcon name={CLASS_ICON[activeCharacter.classId] ?? 'sword'} /></span>
              <div>
                <span className={styles.tribeBadge}>{activeCharacter.tribeLabel}</span>
                <strong className={styles.infoName}>{activeCharacter.name}</strong>
                <span className={styles.infoClass}>{activeCharacter.classLabel} · {activeCharacter.tribeLabel}</span>
              </div>
            </div>
            <dl className={styles.infoStats}>
              <div><dt>Nível</dt><dd>{activeCharacter.level}</dd></div>
              <div><dt>Ouro</dt><dd>{activeCharacter.gold.toLocaleString('pt-BR')}</dd></div>
              <div><dt>EXP total</dt><dd>{activeCharacter.exp.toLocaleString('pt-BR')}</dd></div>
              <div><dt>Próximo nível</dt><dd>{activeXp.max ? 'máximo' : `${activeXp.percent.toFixed(2)}%`}</dd></div>
            </dl>
            <div className={`pv-bar pv-bar--xp ${styles.infoXp}`} role="progressbar" aria-label="Progresso do nível" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(activeXp.percent)}>
              <i style={{width: `${activeXp.percent}%`}} />
            </div>
            <button type="button" className={styles.enter} onClick={() => enter(activeCharacter.id)} disabled={entering || busy}>
              <PvIcon name="portal" />{entering ? 'Entrando…' : 'Entrar no mundo'}
            </button>
          </div>
        </aside>
      )}

      {mode === 'select' && characters.length === 0 && (
        <aside className={`${styles.info} ${styles.emptyInfo}`}>
          <header className={styles.infoTitle}><span />Sua jornada<span /></header>
          <div className={styles.infoBody}>
            <strong className={styles.infoName}>Nenhum personagem</strong>
            <p className={styles.infoHint}>Esta conta ainda não tem personagens. Crie um para entrar no mundo.</p>
            <button type="button" className={styles.enter} onClick={onNewCharacter} disabled={busy}><PvIcon name="plus" />Criar personagem</button>
          </div>
        </aside>
      )}

      {mode === 'create' && (
        <form className={`pv-panel pv-ornate pv-scroll ${styles.create}`} onSubmit={event => { event.preventDefault(); if (nameOK) onCreate(); }} noValidate>
          <header className={`pv-titlebar ${styles.createHead}`}>
            <h3 className="pv-wintitle">Criar personagem</h3>
          </header>

          <div className={styles.field}>
            <label htmlFor="hall-name">Nome do herói</label>
            <div className={styles.nameControl}>
              <input
                id="hall-name"
                className="pv-input"
                value={draft.name}
                maxLength={17}
                onChange={event => onDraft({name: event.target.value.replace(/[^A-Za-z0-9]/g, '')})}
                autoComplete="off"
                spellCheck={false}
                placeholder="Ex.: Aldren"
              />
              <span className={styles.counter} data-ok={nameOK}>{trimmedName.length}/17</span>
            </div>
            <small className={draft.name && !nameOK ? styles.hintBad : styles.hint}>3 a 17 letras ou números, sem espaços.</small>
          </div>

          <fieldset className={styles.seg}>
            <legend>Gênero</legend>
            {LOCAL_GENDERS.map(value => (
              <label key={value} className={draft.gender === value ? styles.segOn : ''}>
                <input type="radio" name="gender" value={value} checked={draft.gender === value} onChange={() => onDraft({gender: value})} />
                <PvIcon name={GENDER_ICON[value]} />
                {GENDER_LABEL[value]}
              </label>
            ))}
          </fieldset>

          <fieldset className={styles.seg}>
            <legend>Tribo</legend>
            {LOCAL_TRIBES.map(value => (
              <label key={value} className={draft.tribe === value ? styles.segOn : ''}>
                <input type="radio" name="tribe" value={value} checked={draft.tribe === value} onChange={() => onDraft({tribe:value,...(SOURCE_JOBS[draft.classId].brood!==value?{classId:value==='tempskron'?'fighter':'knight'}:{})})} />
                <PvIcon name={TRIBE_ICON[value]} />
                {tribeLabels[value]}
              </label>
            ))}
          </fieldset>

          <fieldset className={styles.classGrid}>
            <legend>Classe</legend>
            {LOCAL_CLASS_IDS.map(value => (
              <label key={value} className={draft.classId === value ? styles.classOn : ''} title={classLabels[value]}>
                <input type="radio" name="classId" value={value} checked={draft.classId === value} onChange={() => onDraft({classId:value,tribe:SOURCE_JOBS[value].brood})} />
                <PvIcon name={CLASS_ICON[value] ?? 'sword'} />
                <span>{classLabels[value]}</span>
              </label>
            ))}
          </fieldset>

          <fieldset className={styles.faceGrid}>
            <legend>Rosto</legend>
            {Array.from({length: LOCAL_FACE_COUNT}, (_unused, index) => index + 1).map(value => (
              <label key={value} className={draft.face === value ? styles.faceOn : ''}>
                <input type="radio" name="face" value={value} checked={draft.face === value} onChange={() => onDraft({face: value})} />
                <span aria-hidden="true">{['I', 'II', 'III', 'IV', 'V', 'VI'][value - 1] ?? value}</span>
                <small>Rosto {value}</small>
              </label>
            ))}
          </fieldset>

          {error && <p role="alert" className={styles.error}><PvIcon name="alert" />{error}</p>}

          <div className={styles.actions}>
            <button type="button" className="pv-btn" onClick={onBack} disabled={busy}>Voltar</button>
            <button type="submit" className="pv-btn pv-btn--primary" disabled={busy || !nameOK}>{busy ? 'Criando…' : 'Criar personagem'}</button>
          </div>
        </form>
      )}

      <div className={styles.doors} data-run={transitioning ? 'true' : 'false'} aria-hidden="true">
        <div className={styles.leafL} />
        <div className={styles.leafR} />
        <div className={styles.fog} />
      </div>
      <div ref={fade} className={styles.fade} style={{opacity: 0}} aria-hidden="true" />
    </section>
  );
}
