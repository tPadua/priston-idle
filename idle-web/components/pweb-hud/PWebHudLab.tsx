'use client';

import {useState} from 'react';
import styles from './PWebHudLab.module.css';
import {PWebBasicActions, PWebCursor, PWebDevPanel, PWebLoadingStatus, PWebMapStatus, PWebNameplate, PWebPlayerPanel, PWebTargetPanel, type PWebLoadState} from './PWebHudComponents';

const loadStates: PWebLoadState[] = ['loading-stage', 'loading-player', 'loading-monsters', 'ready', 'error'];

export default function PWebHudLab() {
  const [state, setState] = useState<PWebLoadState>('ready');
  const hasStage = state !== 'loading-stage' && state !== 'error';
  const hasPlayer = hasStage && state !== 'loading-player';
  const hasMonsters = hasPlayer && state !== 'loading-monsters';
  return <PWebCursor>
    <div className={styles.scene} data-load-state={state}>
      <div className={styles.sceneLabel}>UI LAB · DEV · DADOS FICTÍCIOS</div>
      {hasPlayer && <div className={styles.player}><PWebPlayerPanel player={{name: 'Guardião de Teste', className: 'Fighter', level: 35, hp: {current: 820, maximum: 1000}}}/></div>}
      {hasStage && <div className={styles.map}><PWebMapStatus name="Ricarten · laboratório" state="CENA FICTÍCIA"/></div>}
      {hasMonsters && <>
        <div className={styles.target}><PWebTargetPanel target={{name: 'Criatura de teste', currentHp: 64, maxHp: 100, selected: true, evidence: 'HP fixture · DEV'}}/></div>
        <div className={styles.nameplate}><PWebNameplate name="Criatura de teste" level={8} selected/></div>
      </>}
      <PWebLoadingStatus state={state}/>
      {hasPlayer && <PWebBasicActions slots={[{key: '1', label: 'Ação fictícia 1'}, {key: '2', label: 'Ação fictícia 2'}, {key: '3', label: 'Ação fictícia 3'}]}/>}
      <div className={styles.devLabel}>Todos os dados visíveis nesta rota são fixtures DEV e não vêm do runtime.</div>
      <PWebDevPanel data={{stagePackage: 'ricarten · fixture', characterPackage: 'fighter · fixture', monsterSlots: 1, count: 1, debug: `loadState=${state}; sem fonte de gameplay`, evidence: 'layout baseado no bundle CSS público; posição de HUD = parcial'}}>
        <label className={styles.stateSelect}>Estado de carregamento
          <select value={state} onChange={event => setState(event.target.value as PWebLoadState)}>
            {loadStates.map(value => <option value={value} key={value}>{value}</option>)}
          </select>
        </label>
      </PWebDevPanel>
    </div>
  </PWebCursor>;
}
