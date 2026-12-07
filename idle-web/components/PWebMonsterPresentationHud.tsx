'use client';

import styles from './PWebMonsterPresentationHud.module.css';

export type PWebMonsterPresentationHudProps = {
  readonly name?: string | null;
  readonly level?: number | null;
  readonly currentHp?: number | null;
  /** Caller supplied only. The PWeb Monster world contract does not prove max HP. */
  readonly maxHp?: number | null;
  readonly selected?: boolean;
};

/** Target-panel information; the HP ratio is withheld until an external max HP is supplied. */
export default function PWebMonsterPresentationHud({name, level, currentHp, maxHp, selected = true}: PWebMonsterPresentationHudProps) {
  if (!selected) return null;
  const validCurrent = typeof currentHp === 'number' && Number.isFinite(currentHp) && currentHp >= 0 ? currentHp : null;
  const validMax = typeof maxHp === 'number' && Number.isFinite(maxHp) && maxHp > 0 ? maxHp : null;
  const ratio = validCurrent !== null && validMax !== null ? Math.max(0, Math.min(1, validCurrent / validMax)) : null;
  return <section className={styles.panel} aria-label="Monster target panel">
    <header className={styles.heading}>
      <span className={styles.name}>{name?.trim() || 'Target selected'}</span>
      {Number.isFinite(level) && <span className={styles.level}>Lv. {level}</span>}
    </header>
    {validCurrent !== null && <div className={styles.health}>
      {ratio !== null && <div className={styles.track} role="meter" aria-label="HP" aria-valuemin={0} aria-valuemax={validMax!} aria-valuenow={Math.min(validCurrent, validMax!)}>
        <span className={styles.fill} style={{width: `${ratio * 100}%`}}/>
      </div>}
      <div className={styles.readout}>
        <span>{validCurrent}{validMax !== null ? ` / ${validMax}` : ''} HP</span>
        {ratio === null && <span className={styles.unknown}>max HP unknown</span>}
      </div>
    </div>}
  </section>;
}
