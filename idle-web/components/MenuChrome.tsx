'use client';

import type { ReactNode } from 'react';
import { MENU_BRANDING, menuAssetPath } from '../lib/menu/menu-branding.mjs';
import { playMenuSound } from '../lib/menu/menu-audio.mjs';

const visibleLabels: Record<string, string> = {
  Login: 'ENTRAR',
  'New account': 'CRIAR CONTA',
  Exit: 'SAIR',
  Connect: 'CONECTAR',
  Select: 'ENTRAR NO MUNDO',
  'New character': 'NOVO PERSONAGEM',
  Delete: 'EXCLUIR',
  Back: 'VOLTAR',
  OK: 'CONTINUAR',
  Confirm: 'CONFIRMAR',
  Cancel: 'CANCELAR'
};

const soundsForAction: Record<string, keyof typeof MENU_BRANDING.buttonSfx> = {
  Login: 'confirm',
  'New account': 'create',
  Exit: 'back',
  Connect: 'default',
  Select: 'default',
  'New character': 'create',
  Delete: 'delete',
  Back: 'back',
  OK: 'default',
  Confirm: 'default',
  Cancel: 'default'
};

export function MenuBrandMark({ size = 'compact', className = '' }: { size?: 'hero' | 'compact'; className?: string }) {
  return (
    <div className={`brand-mark brand-mark-${size} ${className}`.trim()} aria-label={`${MENU_BRANDING.gameName} logo`}>
      {MENU_BRANDING.openingLogo ? <img src={MENU_BRANDING.openingLogo} alt="" draggable={false} /> : null}
      <span className="brand-wordmark">{MENU_BRANDING.gameName}</span>
      {size === 'hero' && <span className="brand-mark-rule" aria-hidden="true" />}
    </div>
  );
}

export function MenuActionButton({
  asset,
  active = false,
  disabled = false,
  onClick,
  label,
  type = 'button',
  soundId,
  className = '',
  focusKey
}: {
  asset?: string;
  active?: boolean;
  disabled?: boolean;
  onClick?: () => void;
  label: string;
  type?: 'button' | 'submit';
  soundId?: number;
  className?: string;
  focusKey?: string;
}) {
  const sound = soundId ?? MENU_BRANDING.buttonSfx[soundsForAction[label] ?? 'default'];
  return (
    <button
      type={type}
      className={`menu-action ${active ? 'is-selected' : ''} ${className}`.trim()}
      {...(focusKey ? { 'data-menu-focus': focusKey } : {})}
      disabled={disabled}
      onClick={() => { playMenuSound(sound); onClick?.(); }}
      aria-label={label}
    >
      {asset ? <img src={menuAssetPath(asset)} alt="" draggable={false} /> : <span>{visibleLabels[label] ?? label}</span>}
      <span className="menu-action-edge" aria-hidden="true" />
    </button>
  );
}

export function MenuNavigationButtons({ confirm, back }: { confirm: () => void; back: () => void }) {
  return (
    <div className="create-nav">
      <MenuActionButton label="OK" onClick={confirm} />
      <MenuActionButton label="Back" onClick={back} />
    </div>
  );
}

export function MenuConfirmDialog({
  title,
  text,
  confirm,
  cancel,
  destructive = false
}: {
  title: string;
  text: ReactNode;
  confirm: () => void;
  cancel: () => void;
  destructive?: boolean;
}) {
  return (
    <div className="dialog-backdrop" onClick={event => event.stopPropagation()}>
      <section className={`confirm-box ${destructive ? 'is-destructive' : ''}`} role="dialog" aria-modal="true" aria-labelledby="menu-dialog-title">
        <span className="panel-kicker">{MENU_BRANDING.gameName} · CONFIRMAÇÃO</span>
        <h2 id="menu-dialog-title">{title}</h2>
        <p>{text}</p>
        {destructive && <p className="dialog-warning">Esta ação não pode ser desfeita.</p>}
        <div className="dialog-actions">
          <MenuActionButton label="Confirm" onClick={confirm} />
          <MenuActionButton label="Cancel" onClick={cancel} />
        </div>
      </section>
    </div>
  );
}
