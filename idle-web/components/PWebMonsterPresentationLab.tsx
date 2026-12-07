'use client';

import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import type {ReactNode} from 'react';
import {useEffect, useMemo, useRef, useState} from 'react';
import {
  getPlayableMonsterPackage,
  getPlayableMonsterPackages,
  V01_GOLDEN_MONSTERS,
  type PlayableMonsterIdentity,
} from '../lib/playable-v01/monster-catalog';
import {createPlayableMonsterManager, type PlayableMonsterInstance, type PlayableMonsterManager} from '../lib/playable-v01/monster-manager';
import {PWebMonsterPresentationController, type MonsterPresentationDamage} from '../lib/playable-v01/monster-presentation-controller';
import {createPWebMonsterDamageVisual, renderPWebMonsterDamageVisual} from '../lib/playable-v01/monster-damage-presentation';
import {PWEB_MONSTER_DAMAGE_REVIEW_CASES, PWEB_MONSTER_MANUAL_REVIEW_CATALOG, PWEB_MONSTER_PRESENTATION_GOLDEN_SET, PWEB_MONSTER_TARGET_REVIEW_CASES} from '../lib/playable-v01/monster-manual-review-catalog';
import PWebMonsterPresentationHud from './PWebMonsterPresentationHud';
import styles from './PWebMonsterPresentationLab.module.css';
import {forwardPWebReviewQueueKey} from '../lib/playable-v01/pweb-review-ui';

function describeError(error: unknown): string {return error instanceof Error ? error.message : String(error);}

type ReviewMonster = {instance: PlayableMonsterInstance; presentation: PWebMonsterPresentationController};
type ReviewRuntime = {manager: PlayableMonsterManager; instances: ReviewMonster[]; camera: THREE.PerspectiveCamera; damageLayer: HTMLDivElement; damageAnimations: Map<HTMLElement, Animation>; controls: OrbitControls | null};

function Evidence({status, children}: {status: 'PWEB_DIRECT' | 'PWEB_PARTIAL' | 'PWEB_UNKNOWN'; children: ReactNode}) {
  return <div className={styles.evidence}><span className={`${styles.badge} ${styles[status]}`}>{status}</span><span>{children}</span></div>;
}

export default function PWebMonsterPresentationLab() {
  const host = useRef<HTMLDivElement>(null);
  const runtime = useRef<ReviewRuntime | null>(null);
  const samples = useMemo(() => getPlayableMonsterPackages(), []);
  const [identity, setIdentity] = useState<PlayableMonsterIdentity>(V01_GOLDEN_MONSTERS[0]);
  const [runtimeStatus, setRuntimeStatus] = useState('Loading PWeb Monster package');
  const [error, setError] = useState('');
  const [selected, setSelected] = useState(false);
  const [targetShown, setTargetShown] = useState(false);
  const [hovering, setHovering] = useState(false);
  const [currentHp, setCurrentHp] = useState('80');
  const [targetName, setTargetName] = useState('');
  const [targetLevel, setTargetLevel] = useState('');
  const [targetMaxHp, setTargetMaxHp] = useState('');
  const [damageAmount, setDamageAmount] = useState('12');
  const [damageOutput, setDamageOutput] = useState<MonsterPresentationDamage | null>(null);
  const [actionLabel, setActionLabel] = useState('No action requested');
  const [deathLabel, setDeathLabel] = useState('No death request');
  const [revision, setRevision] = useState(0);
  const [instanceCount, setInstanceCount] = useState(0);
  const [reviewContext, setReviewContext] = useState<{id: string; title: string; steps: readonly string[]} | null>(null);
  const [reviewPresentation, setReviewPresentation] = useState(false);
  const [reviewDetailedScenario, setReviewDetailedScenario] = useState(false);

  const catalogEntry = useMemo(() => PWEB_MONSTER_MANUAL_REVIEW_CATALOG.find(entry => entry.slug === identity.slug && entry.package === identity.package), [identity.slug, identity.package]);
  const motionStateNames = ['stand', 'walk', 'run', 'attack', 'skill', 'damage', 'dead'] as const;

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    setReviewPresentation(params.get('reviewUI') === '1');
    setReviewDetailedScenario(!!params.get('reviewScenario'));
    const slug = params.get('slug');
    const packageName = params.get('package');
    if (slug && packageName && getPlayableMonsterPackage(slug, packageName)) setIdentity({slug, package: packageName});
    const caseId = params.get('reviewCase');
    const golden = PWEB_MONSTER_PRESENTATION_GOLDEN_SET.find(entry => entry.id === caseId);
    if (golden) setReviewContext({id: golden.id, title: `${golden.coverage} · ${golden.relation}`, steps: [golden.evidence, `Review: ${golden.states.join(', ')}.`, 'Record a human vote only after inspecting the rendered package.']});
    const scenarioId = params.get('reviewScenario');
    const damage = PWEB_MONSTER_DAMAGE_REVIEW_CASES.find(entry => entry.id === scenarioId);
    const target = PWEB_MONSTER_TARGET_REVIEW_CASES.find(entry => entry.id === scenarioId);
    if (damage) setReviewContext({id: damage.id, title: `Damage review · ${damage.label}`, steps: damage.steps});
    if (target) setReviewContext({id: target.id, title: `Target review · ${target.label}`, steps: [target.behavior, target.mobileRing]});
  }, []);

  useEffect(() => {
    if (!reviewPresentation) return;
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target;
      if (event.altKey || event.ctrlKey || event.metaKey || target instanceof HTMLElement && (target.isContentEditable || target.closest('input, textarea, select, [contenteditable="true"]'))) return;
      if (forwardPWebReviewQueueKey(event.key)) event.preventDefault();
    };
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin || event.source !== window.parent || event.data?.type !== 'PRISONIDLE_ACCEPTANCE_CAMERA_RESET') return;
      const active = runtime.current;
      const first = active?.instances[0]?.instance;
      if (!active || !first) return;
      const sphere = first.boundsWorld.getBoundingSphere(new THREE.Sphere());
      const radius = Math.max(sphere.radius, 1);
      active.controls?.target.copy(sphere.center);
      active.camera.position.set(sphere.center.x + radius * 2.3, sphere.center.y + radius * .72, sphere.center.z + radius * 2.3);
      active.camera.near = Math.max(radius / 1000, .01);
      active.camera.far = Math.max(radius * 30, 100);
      active.camera.updateProjectionMatrix();
      active.controls?.update();
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('message', onMessage);
    return () => {window.removeEventListener('keydown', onKeyDown);window.removeEventListener('message', onMessage);};
  }, [reviewPresentation]);

  useEffect(() => {
    const element = host.current;
    if (!element) return;
    let active = true;
    let raf = 0;
    let lastFrame = performance.now();
    let renderer: THREE.WebGLRenderer | null = null;
    let controls: OrbitControls | null = null;
    let manager: PlayableMonsterManager | null = null;
    let damageLayer: HTMLDivElement | null = null;
    const presentations: ReviewMonster[] = [];
    setRuntimeStatus(`Loading ${identity.slug}/${identity.package}`);
    setError('');
    setSelected(false);
    setTargetShown(false);
    setHovering(false);
    setDamageOutput(null);
    setActionLabel('No action requested');
    setDeathLabel('No death request');

    try {
      renderer = new THREE.WebGLRenderer({antialias: true, alpha: false, powerPreference: 'high-performance'});
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
      renderer.setClearColor(0x141c20, 1);
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      damageLayer = document.createElement('div');
      damageLayer.className = styles.damageLayer;
      element.replaceChildren(renderer.domElement, damageLayer);
      manager = createPlayableMonsterManager();
    } catch (cause) {
      setRuntimeStatus('WEBGL UNAVAILABLE');
      setError(describeError(cause));
      return;
    }

    const scene = manager.scene;
    scene.background = new THREE.Color(0x141c20);
    scene.add(new THREE.HemisphereLight(0xdde3e8, 0x38342d, 1.25));
    const key = new THREE.DirectionalLight(0xf2e8d4, 1.5);
    key.position.set(-2.5, 3.5, 4);
    scene.add(key);
    const camera = new THREE.PerspectiveCamera(34, 1, .01, 100000);
    const resize = () => {
      if (!renderer) return;
      const width = Math.max(1, element.clientWidth);
      const height = Math.max(1, element.clientHeight);
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    };
    const observer = new ResizeObserver(resize);
    observer.observe(element);
    resize();

    const load = async () => {
      try {
        const instance = await manager!.spawn({...identity, x: 0, y: 0, z: 0});
        if (!active) {manager!.remove(instance.id);return;}
        const presentation = new PWebMonsterPresentationController(instance);
        presentations.push({instance, presentation});
        const bounds = instance.boundsWorld;
        const sphere = bounds.getBoundingSphere(new THREE.Sphere());
        const radius = Math.max(sphere.radius, 1);
        controls = new OrbitControls(camera, renderer!.domElement);
        controls.target.copy(sphere.center);
        camera.position.set(sphere.center.x + radius * 2.3, sphere.center.y + radius * .72, sphere.center.z + radius * 2.3);
        camera.near = Math.max(radius / 1000, .01);
        camera.far = Math.max(radius * 30, 100);
        camera.updateProjectionMatrix();
        controls.update();
        runtime.current = {manager: manager!, instances: presentations, camera, damageLayer: damageLayer!, damageAnimations: new Map(), controls};
        setInstanceCount(1);
        setRuntimeStatus(`${instance.entity.asset.metadata.bones} bones · ${instance.entity.asset.metadata.vertexCount} vertices · ${instance.identity.slug}/${instance.identity.package}`);
      } catch (cause) {
        if (active) {setRuntimeStatus('PACKAGE LOAD FAILED');setError(describeError(cause));}
      }
    };
    void load();

    const animate = (now: number) => {
      if (!active || !renderer) return;
      raf = requestAnimationFrame(animate);
      const delta = Math.min(.1, Math.max(0, (now - lastFrame) / 1000));
      lastFrame = now;
      for (const reviewMonster of [...presentations]) {
        reviewMonster.presentation.update(delta);
        if (!reviewMonster.presentation.isRemovalComplete) continue;
        reviewMonster.presentation.dispose();
        manager?.remove(reviewMonster.instance.id);
        presentations.splice(presentations.indexOf(reviewMonster), 1);
        setInstanceCount(presentations.length);
        setRuntimeStatus(`Dead visual removed after the 2.4s PWeb retention window · ${presentations.length} active`);
        if (presentations.length === 0) setTargetShown(false);
      }
      controls?.update();
      renderer.render(scene, camera);
      if (Math.floor(now / 200) !== Math.floor((now - delta * 1000) / 200)) setRevision(value => value + 1);
    };
    raf = requestAnimationFrame(animate);

    return () => {
      active = false;
      cancelAnimationFrame(raf);
      observer.disconnect();
      controls?.dispose();
      for (const reviewMonster of presentations) reviewMonster.presentation.dispose();
      for (const [element, animation] of runtime.current?.damageAnimations ?? []) {animation.cancel();element.remove();}
      runtime.current?.damageAnimations.clear();
      runtime.current = null;
      manager?.dispose();
      renderer?.dispose();
      renderer?.domElement.remove();
    };
  }, [identity.slug, identity.package]);

  useEffect(() => {
    runtime.current?.instances[0]?.presentation.setHovered(hovering);
  }, [hovering, runtimeStatus]);

  void revision;
  const control = runtime.current?.instances[0]?.presentation;

  const requestAction = (kind: 'attack' | 'skill') => {
    const active = runtime.current?.instances[0]?.presentation;
    if (!active) return;
    const result = active.requestAction(kind);
    const evidence = catalogEntry?.motions[kind];
    setActionLabel(`${kind}: ${result.transitionApplied ? result.clip : 'not applied'} · ${evidence?.status ?? 'UNKNOWN'} · completion ${result.nextStateKnown ? 'direct' : 'unknown'}`);
  };

  const playPackageState = (state: 'stand' | 'walk' | 'run') => {
    const active = runtime.current?.instances[0]?.presentation;
    if (!active) return;
    const evidence = catalogEntry?.motions[state];
    if (state === 'run') {
      const result = active.applyWorldMotion('run');
      setActionLabel(`run: ${result.selectedClip ?? 'no declared fallback clip'} · ${evidence?.status ?? 'UNKNOWN'} · resolver ${result.fallback}`);
      return;
    }
    const played = active.requestTechnicalClip(state);
    setActionLabel(`${state}: ${played ? 'declared technical clip' : 'clip unavailable'} · ${evidence?.status ?? 'UNKNOWN'} · technical playback only`);
  };

  const playStand = () => {
    playPackageState('stand');
  };

  const applyDamage = () => {
    const activeRuntime = runtime.current;
    if (!activeRuntime?.instances.length) return;
    const hp = Number(currentHp), amount = Number(damageAmount);
    try {
      const maxHp = targetMaxHp.trim() ? Number(targetMaxHp) : null;
      const damageResults = activeRuntime.instances.map(({instance, presentation}, index) => {
        const nextSequence = Number(instance.root.userData.presentationDamageSequence ?? 0) + 1;
        instance.root.userData.presentationDamageSequence = nextSequence;
        presentation.setCurrentHp(hp, maxHp);
        const result = presentation.applyDamage({t: 'damage', from: 0, to: index + 1, amount, kind: 'normal', hp, mseq: nextSequence});
        const position = instance.root.getWorldPosition(new THREE.Vector3());
        const visual = createPWebMonsterDamageVisual({position, camera: activeRuntime.camera, viewportWidth: activeRuntime.damageLayer.clientWidth, viewportHeight: activeRuntime.damageLayer.clientHeight, kind: 'normal', amount});
        if (visual) {
          const element = renderPWebMonsterDamageVisual(activeRuntime.damageLayer, visual);
          const animation = element.getAnimations()[0];
          if (animation) {
            activeRuntime.damageAnimations.set(element, animation);
            animation.onfinish = () => {element.remove();activeRuntime.damageAnimations.delete(element);};
          }
        }
        return result;
      });
      const firstResult = damageResults[0] ?? null;
      setDamageOutput(firstResult);
      setActionLabel(firstResult?.flinchRequested ? `damage: ${firstResult.flinchClip ?? 'no declared clip'} · ${catalogEntry?.motions.damage.status ?? 'UNKNOWN'}` : 'HP updated; no flinch requested');
    } catch (cause) {setError(describeError(cause));}
  };

  const toggleSelection = (value: boolean) => {
    setSelected(value);
    runtime.current?.instances[0]?.presentation.setSelected(value);
  };

  const toggleHover = (value: boolean) => {
    setHovering(value);
    runtime.current?.instances[0]?.presentation.setHovered(value);
  };

  const requestDeath = () => {
    const active = runtime.current?.instances[0]?.presentation;
    if (!active) return;
    const result = active.beginDeathPresentation();
    active.beginRemovalFade(true);
    setSelected(false);
    setTargetShown(false);
    setDeathLabel(`${catalogEntry?.motions.dead.status ?? 'UNKNOWN'} · ${result.classification} · ${result.deadClipPlayed ? 'declared dead clip' : 'stand fallback'} · removal after ${result.retentionSeconds}s`);
  };

  const removeVisual = () => {
    const active = runtime.current;
    if (!active) return;
    for (const reviewMonster of active.instances) reviewMonster.presentation.dispose();
    for (const [element, animation] of active.damageAnimations) {animation.cancel();element.remove();}
    active.damageAnimations.clear();
    active.manager.disposeAll();
    active.damageLayer.replaceChildren();
    active.instances.splice(0);
    runtime.current = null;
    setInstanceCount(0);
    setRuntimeStatus('Visual removed and managed resources released');
    setTargetShown(false);
  };

  const addSecondInstance = async () => {
    const active = runtime.current;
    const first = active?.instances[0]?.instance;
    if (!active || !first || active.instances.length > 1) return;
    try {
      const radius = Math.max(first.boundsWorld.getBoundingSphere(new THREE.Sphere()).radius, 1);
      const instance = await active.manager.spawn({...identity, x: radius * 1.45, y: 0, z: 0});
      active.instances.push({instance, presentation: new PWebMonsterPresentationController(instance)});
      const offset = radius * .72;
      active.controls?.target.set(offset, active.controls.target.y, active.controls.target.z);
      active.camera.position.x += offset;
      active.camera.position.z *= 1.3;
      active.camera.updateProjectionMatrix();
      active.controls?.update();
      setInstanceCount(active.instances.length);
      setRuntimeStatus(`${active.instances.length} instances · same package · distinct runtime IDs`);
    } catch (cause) {setError(describeError(cause));}
  };

  return <main className={`${styles.page} ${reviewPresentation ? styles.reviewPresentation : ''} ${reviewDetailedScenario ? styles.reviewDetailedScenario : ''}`}>
    <header className={styles.header}>
      <div><p className={styles.eyebrow}>{reviewPresentation ? 'MONSTER REVIEW' : 'PWEB MONSTER PRESENTATION · EVIDENCE LAB'}</p><h1>{reviewPresentation ? `${identity.slug} / ${identity.package}` : 'Monster presentation parity'}</h1>{!reviewPresentation && <p>Isolated consumer checks over the existing runtime; no gameplay or MonsterManager changes.</p>}</div>
      {!reviewPresentation && <strong className={styles.status}>{runtimeStatus}</strong>}
    </header>
    {!reviewPresentation && <div className={styles.toolbar}>
      <label>Validated package <select value={`${identity.slug}/${identity.package}`} onChange={event => {
        const choice = samples.find(sample => `${sample.slug}/${sample.package}` === event.target.value);
        if (choice) setIdentity(choice);
      }}>{samples.map(sample => <option key={`${sample.slug}/${sample.package}`} value={`${sample.slug}/${sample.package}`}>{sample.slug} / {sample.package} · {sample.bones} bones</option>)}</select></label>
      <span>{samples.length} PWeb package relations · current instances {instanceCount} · slug + package identity</span>
    </div>}
    {reviewContext && <section className={styles.reviewContext} aria-label="Human review scenario"><strong>{reviewContext.id} · {reviewContext.title}</strong><ol>{reviewContext.steps.map((step, index) => <li key={`${reviewContext.id}:${index}`}>{step}</li>)}</ol><span>Human vote is pending in Core Certification; this lab never records PASS automatically.</span></section>}
    <div className={styles.layout}>
      <section className={styles.visualPanel}>
        <div className={styles.canvas} ref={host} onPointerEnter={() => toggleHover(true)} onPointerLeave={() => toggleHover(false)}/>
        <div className={styles.actions}>
          <button onClick={playStand}>Stand</button>
          <button onClick={() => playPackageState('walk')} disabled={!catalogEntry?.clipIds.some(clip => clip === 'walk')}>Walk</button>
          <button onClick={() => playPackageState('run')} disabled={!catalogEntry?.clipIds.some(clip => clip === 'run') && !catalogEntry?.clipIds.some(clip => clip === 'walk')}>Run</button>
          <button onClick={() => requestAction('attack')}>Attack</button>
          <button onClick={() => requestAction('skill')}>Skill</button>
          <button onClick={applyDamage}>Damage</button>
          <button onClick={requestDeath}>Dead</button>
          <button onClick={() => void addSecondInstance()} disabled={instanceCount !== 1}>Add same-package instance</button>
          <label className={styles.toggle}><input type="checkbox" checked={selected} onChange={event => toggleSelection(event.target.checked)}/> Selected</label>
          <label className={styles.toggle}><input type="checkbox" checked={targetShown} onChange={event => setTargetShown(event.target.checked)}/> Target panel</label>
        </div>
        <div className={styles.motionMatrix} aria-label="Recorded semantic status per motion">
          {motionStateNames.map(state => {
            const evidence = catalogEntry?.motions[state];
            return <span key={state} data-evidence={evidence?.status ?? 'UNKNOWN'}><strong>{state}</strong><b>{evidence?.status ?? 'UNKNOWN'}</b><small>{evidence?.selectedClip ? `clip ${evidence.selectedClip}` : evidence?.technicalClipAvailable ? 'technical clip only' : 'no declared mapping'}</small></span>;
          })}
        </div>
        <p className={styles.runtimeLine}>{actionLabel}</p>
        <div className={styles.eventInput}>
          <label>QA target name<input value={targetName} placeholder="world name" onChange={event => setTargetName(event.target.value)}/></label>
          <label>QA target level<input value={targetLevel} placeholder="world level" inputMode="numeric" onChange={event => setTargetLevel(event.target.value)}/></label>
          <label>QA max HP<input value={targetMaxHp} placeholder="unknown" inputMode="decimal" onChange={event => setTargetMaxHp(event.target.value)}/></label>
          <label>QA current HP<input value={currentHp} inputMode="decimal" onChange={event => setCurrentHp(event.target.value)}/></label>
          <label>QA damage amount<input value={damageAmount} inputMode="decimal" onChange={event => setDamageAmount(event.target.value)}/></label>
          <button onClick={applyDamage}>Apply damage event</button>
          <button onClick={requestDeath}>Begin death presentation</button>
          <button onClick={removeVisual}>Stage clear / dispose all</button>
          <button className={styles.remove} onClick={removeVisual}>Remove visual</button>
        </div>
        <p className={styles.runtimeLine}>{deathLabel}</p>
        {damageOutput && <p className={styles.damageOutput}>Damage label: <strong>{damageOutput.label}</strong> · message HP={damageOutput.currentHp} · caller max HP={control?.maxHp ?? 'unknown'} · flinch={damageOutput.flinchClip ?? 'none'}</p>}
        {error && <pre className={styles.error}>{error}</pre>}
      </section>
      {!reviewPresentation && <aside className={styles.evidencePanel}>
        <h2>Consumer evidence</h2>
        <Evidence status="PWEB_DIRECT">World state supplies name and level; liveMonsters can relabel both. Overhead nameplate creation remains unknown.</Evidence>
        {targetShown && <div className={styles.targetProxy} aria-label="Local QA target proxy">
          <strong>Local target proxy · QA</strong>
          <span>{identity.slug}/{identity.package}</span>
          <span>runtime IDs: {runtime.current?.instances.map(item => item.instance.id).join(', ') ?? 'loading'}</span>
          <span>root↔ID: {control?.object ? 'linked' : 'pending'} · {selected ? 'selected' : 'unselected'}</span>
          <PWebMonsterPresentationHud name={targetName || null} level={targetLevel.trim() ? Number(targetLevel) : null} currentHp={control?.currentHp} maxHp={control?.maxHp} selected={selected}/>
        </div>}
        <Evidence status="PWEB_DIRECT">Monster hover sets tint RGB(40,60,60)/256 and clears the previous hovered model. Pointer is {hovering ? 'inside' : 'outside'} the canvas.</Evidence>
        <Evidence status="PWEB_PARTIAL">The panel below is a local QA target proxy using the PWeb fields. A selected 3D ring or outline has no PWeb Monster evidence and is not rendered here. Mobile ring behavior is conditional on the applicable mobile target path.</Evidence>
        <Evidence status="PWEB_DIRECT">Attack/skill resolve through model.json motions and declared clips. This package's completion status is reported by the action result.</Evidence>
        <Evidence status="PWEB_PARTIAL">Damage event updates current HP and may play the declared damage clip for a new mseq. The overlay uses the recorded DOM fallback; pixel parity with the public pooled canvas remains untested.</Evidence>
        <Evidence status="PWEB_PARTIAL">Current HP is public. max HP and ratio are shown only when supplied by the QA caller; blank max HP keeps the bar hidden.</Evidence>
        <Evidence status="PWEB_DIRECT">The world resolver uses a declared dead clip or requests stand; removed dead visuals fall and dissolve conditionally during the 2.4s retention. This control exercises that fade, then releases the managed instance.</Evidence>
        <Evidence status="PWEB_PARTIAL">Attack/skill FX require runtime FX metadata. No synthetic effects are generated by this lab.</Evidence>
        <Evidence status="PWEB_DIRECT">The manager keeps each slug/package relation and runtime ID distinct. This view selects from all 184 catalog relations and can display two same-package instances for label/target review.</Evidence>
        <Evidence status="PWEB_PARTIAL">Strict, Enhanced Neutral, Vivid, and Crisp run through the shared Stage renderer only in the integrated gameplay scene. This isolated renderer has no Monster-specific grade; review modes in Playable V02.</Evidence>
        <Evidence status="PWEB_PARTIAL">Generated thumbnails and automated semantic labels do not cast human votes.</Evidence>
      </aside>}
    </div>
  </main>;
}
