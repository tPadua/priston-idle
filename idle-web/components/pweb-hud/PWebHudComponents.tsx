import type {CSSProperties, ReactNode} from 'react';
import styles from './PWebHudComponents.module.css';

export type PWebResource = {current: number; maximum: number};
export type PWebLoadState = 'loading-stage' | 'loading-player' | 'loading-monsters' | 'ready' | 'error';

export type PWebPlayerStatus = {
  name: string;
  className?: string;
  level?: number;
  hp?: PWebResource;
  mp?: PWebResource;
  evidence?: string;
};

export type PWebTargetStatus = {
  name: string;
  currentHp?: number;
  maxHp?: number;
  selected: boolean;
  evidence?: string;
};

function resourceValue(value: PWebResource) {
  const current = Number.isFinite(value.current) ? Math.max(0, Math.trunc(value.current)) : 0;
  const maximum = Number.isFinite(value.maximum) ? Math.max(0, Math.trunc(value.maximum)) : 0;
  const percent = maximum > 0 ? Math.min(100, current / maximum * 100) : 0;
  return {current, maximum, percent};
}

function ResourceBar({label, value, tone}: {label: string; value?: PWebResource; tone: 'hp' | 'mp'}) {
  if (!value) return null;
  const shown = resourceValue(value);
  return <div className={`${styles.resource} ${styles[`resource_${tone}`]}`} aria-label={`${label} ${shown.current} de ${shown.maximum}`}>
    <div className={styles.resourceLabel}><span>{label}</span><span>{shown.current} / {shown.maximum}</span></div>
    <div className={styles.track} role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={shown.maximum} aria-valuenow={shown.current}>
      <span style={{width: `${shown.percent}%`}}/>
    </div>
  </div>;
}

export function PWebPlayerPanel({player}: {player: PWebPlayerStatus}) {
  return <section className={`${styles.panel} ${styles.playerPanel}`} aria-label="Status do jogador">
    <div className={styles.portrait} aria-hidden="true">{player.name.trim().slice(0, 1).toUpperCase()}</div>
    <div className={styles.playerContent}>
      <div className={styles.playerIdentity}>
        <strong title={player.name}>{player.name}</strong>
        {(player.className || Number.isInteger(player.level)) && <span>{[player.className, Number.isInteger(player.level) ? `Lv. ${player.level}` : undefined].filter(Boolean).join(' · ')}</span>}
      </div>
      <ResourceBar label="HP" value={player.hp} tone="hp"/>
      <ResourceBar label="MP" value={player.mp} tone="mp"/>
      {player.evidence && <small className={styles.evidence}>{player.evidence}</small>}
    </div>
  </section>;
}

export function PWebTargetPanel({target}: {target: PWebTargetStatus}) {
  const currentHpAvailable = Number.isFinite(target.currentHp);
  const hpAvailable = currentHpAvailable && Number.isFinite(target.maxHp) && (target.maxHp ?? 0) > 0;
  const current = currentHpAvailable ? Math.max(0, Math.trunc(target.currentHp!)) : 0;
  const maximum = hpAvailable ? Math.max(0, Math.trunc(target.maxHp!)) : 0;
  const percent = hpAvailable ? Math.min(100, current / maximum * 100) : 0;
  return <section className={`${styles.panel} ${styles.targetPanel} ${target.selected ? styles.targetSelected : ''}`} aria-label={`Alvo${target.selected ? ' selecionado' : ''}`} data-selected={target.selected}>
    <div className={styles.targetMark} aria-hidden="true">✦</div>
    <div className={styles.targetDetails}>
      <div className={styles.targetHeading}><span className={styles.kicker}>ALVO</span><strong title={target.name}>{target.name}</strong></div>
      {hpAvailable && <div className={styles.resource} aria-label={`HP ${current} de ${maximum}`}>
        <div className={styles.track} role="meter" aria-label="HP do alvo" aria-valuemin={0} aria-valuemax={maximum} aria-valuenow={current}><span style={{width: `${percent}%`}}/></div>
        <div className={styles.readout}>{current} / {maximum} HP</div>
      </div>}
      {!hpAvailable && currentHpAvailable && <div className={styles.unknownValue}>{current} HP atual · HP máximo `PWEB_UNKNOWN`</div>}
      {!currentHpAvailable && <div className={styles.unknownValue}>HP indisponível</div>}
      {target.evidence && <small className={styles.evidence}>{target.evidence}</small>}
    </div>
  </section>;
}

export function PWebMapStatus({name, state}: {name: string; state?: string}) {
  return <section className={`${styles.panel} ${styles.mapPanel}`} aria-label="Mapa e estado">
    <span className={styles.kicker}>MAPA</span><strong title={name}>{name}</strong>
    {state && <span className={styles.mapState}>{state}</span>}
  </section>;
}

const loadLabels: Record<PWebLoadState, {title: string; detail: string; tone: string}> = {
  'loading-stage': {title: 'Preparando o cenário', detail: 'Carregando mapa e recursos do stage…', tone: 'busy'},
  'loading-player': {title: 'Preparando personagem', detail: 'Carregando os dados disponíveis do jogador…', tone: 'busy'},
  'loading-monsters': {title: 'Preparando criaturas', detail: 'Carregando os monstros do cenário…', tone: 'busy'},
  ready: {title: 'Pronto', detail: 'Cenário disponível.', tone: 'ready'},
  error: {title: 'Não foi possível carregar', detail: 'Revise o diagnóstico no painel DEV.', tone: 'error'}
};

export function PWebLoadingStatus({state}: {state: PWebLoadState}) {
  const value = loadLabels[state];
  return <div className={`${styles.loading} ${styles[`loading_${value.tone}`]}`} role={state === 'error' ? 'alert' : 'status'} aria-live="polite" data-load-state={state}>
    <span className={styles.loadingGlyph} aria-hidden="true">{state === 'ready' ? '◆' : state === 'error' ? '!' : '◈'}</span>
    <span><strong>{value.title}</strong><small>{value.detail}</small></span>
  </div>;
}

export type PWebNameplateProps = {name: string; level?: number; portraitUrl?: string; selected?: boolean};
export function PWebNameplate({name, level, portraitUrl, selected = false}: PWebNameplateProps) {
  const portraitStyle = portraitUrl ? {backgroundImage: `url("${portraitUrl.replace(/["\\]/g, '')}")`} as CSSProperties : undefined;
  return <div className={`${styles.nameplate} ${selected ? styles.nameplateSelected : ''}`} data-selected={selected}>
    <span className={styles.nameplatePortrait} aria-hidden="true" style={portraitStyle}>{!portraitUrl && name.trim().slice(0, 1).toUpperCase()}</span>
    <strong>{name}</strong>{Number.isInteger(level) && <small>Lv. {level}</small>}
  </div>;
}

export type PWebDevEvidence = {stagePackage?: string; characterPackage?: string; monsterSlots?: number; count?: number; debug?: string; evidence?: string};
export function PWebDevPanel({data, children}: {data: PWebDevEvidence; children?: ReactNode}) {
  const rows: [string, string | number | undefined][] = [
    ['Stage package', data.stagePackage], ['Character package', data.characterPackage],
    ['Monster slots', data.monsterSlots], ['Count', data.count], ['Debug', data.debug], ['Evidence', data.evidence]
  ];
  return <details className={styles.devPanel}>
    <summary>Painel DEV <span>pacotes · contagem · evidência</span></summary>
    <dl>{rows.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value ?? '—'}</dd></div>)}</dl>
    {children}
  </details>;
}

export type PWebActionSlot = {key: string; label?: string; iconUrl?: string};
export function PWebBasicActions({slots = []}: {slots?: PWebActionSlot[]}) {
  if (!slots.length) return null;
  return <nav className={styles.actions} aria-label="Ações">
    {slots.map((slot, index) => <div className={styles.actionSlot} key={`${slot.key}-${index}`} title={slot.label}>
      {slot.iconUrl && <img src={slot.iconUrl} alt=""/>}<kbd>{slot.key}</kbd>
    </div>)}
  </nav>;
}

export function PWebCursor({children}: {children: ReactNode}) {
  return <div className={styles.pwebCursor} data-pweb-cursor="default">{children}</div>;
}
