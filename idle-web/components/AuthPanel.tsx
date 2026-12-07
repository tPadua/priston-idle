'use client';

import {useEffect, useId, useMemo, useState, type FormEvent, type KeyboardEvent} from 'react';
import {PvIcon} from './ui/PvIcon';
import styles from './AuthPanel.module.css';

export type AuthMode = 'login' | 'register';

type Props = {
  busy: boolean;
  /** Erro vindo do servidor (ex.: usuário já existe). Mostrado junto do formulário. */
  error: string;
  onSubmit: (mode: AuthMode, values: {username: string; password: string}) => void;
};

/** Só o nome de usuário fica guardado neste navegador (nunca a senha). */
const REMEMBER_KEY = 'padavium:last-login';

/** Força da senha só como orientação para quem cria a conta; o servidor continua sendo a regra. */
function passwordStrength(password: string): {level: 0 | 1 | 2 | 3; label: string} {
  if (!password) return {level: 0, label: ''};
  const classes = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter(pattern => pattern.test(password)).length;
  if (password.length >= 12 && classes >= 3) return {level: 3, label: 'forte'};
  if (password.length >= 8 && classes >= 2) return {level: 2, label: 'média'};
  return {level: 1, label: 'fraca'};
}

/** Caixa de conexão no estilo dos clientes antigos: rótulo à esquerda, campo fundo, dois botões embaixo. */
export default function AuthPanel({busy, error, onSubmit}: Props) {
  const [mode, setMode] = useState<AuthMode>('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [remember, setRemember] = useState(false);
  const [capsLock, setCapsLock] = useState(false);
  const [localError, setLocalError] = useState('');
  const uid = useId();
  const strength = useMemo(() => passwordStrength(password), [password]);
  const isRegister = mode === 'register';
  const shownError = localError || error;

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(REMEMBER_KEY);
      if (saved) {
        setUsername(current => current || saved);
        setRemember(true);
      }
    } catch {
      // armazenamento indisponível (aba privada): segue sem lembrar
    }
  }, []);

  function switchMode(next: AuthMode) {
    setMode(next);
    setLocalError('');
    setConfirm('');
  }

  function trackCaps(event: KeyboardEvent<HTMLInputElement>) {
    setCapsLock(event.getModifierState?.('CapsLock') ?? false);
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (isRegister && password !== confirm) {
      setLocalError('As senhas não conferem.');
      return;
    }
    setLocalError('');
    const trimmed = username.trim();
    try {
      if (remember && trimmed) window.localStorage.setItem(REMEMBER_KEY, trimmed);
      else window.localStorage.removeItem(REMEMBER_KEY);
    } catch {
      // sem armazenamento: o login funciona do mesmo jeito
    }
    onSubmit(mode, {username: trimmed, password});
  }

  return (
    <section className={`pv-panel pv-ornate ${styles.box}`} aria-labelledby={`${uid}-title`} data-mode={mode}>
      <header className="pv-titlebar">
        <h2 id={`${uid}-title`} className="pv-wintitle">{isRegister ? 'Nova conta' : 'Conectar'}</h2>
      </header>

      <form onSubmit={handleSubmit} className={styles.form} noValidate>
        <div className={styles.row}>
          <label htmlFor={`${uid}-user`}>Usuário</label>
          <input
            id={`${uid}-user`}
            className="pv-input"
            value={username}
            onChange={event => setUsername(event.target.value)}
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            maxLength={17}
            required
          />
        </div>

        <div className={styles.row}>
          <label htmlFor={`${uid}-pass`}>Senha</label>
          <div className={styles.passWrap}>
            <input
              id={`${uid}-pass`}
              className="pv-input"
              type={showPassword ? 'text' : 'password'}
              value={password}
              onChange={event => setPassword(event.target.value)}
              onKeyUp={trackCaps}
              onKeyDown={trackCaps}
              autoComplete={isRegister ? 'new-password' : 'current-password'}
              required
            />
            <button type="button" className={styles.eye} aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'} aria-pressed={showPassword} onClick={() => setShowPassword(value => !value)} title={showPassword ? 'Ocultar senha' : 'Mostrar senha'}>
              <PvIcon name={showPassword ? 'eyeOff' : 'eye'} />
            </button>
          </div>
        </div>

        {isRegister && (
          <div className={styles.row}>
            <label htmlFor={`${uid}-confirm`}>Confirmar</label>
            <div className={styles.passWrap}>
              <input
                id={`${uid}-confirm`}
                className="pv-input"
                type={showPassword ? 'text' : 'password'}
                value={confirm}
                onChange={event => setConfirm(event.target.value)}
                autoComplete="new-password"
                required
              />
              {confirm && <span className={styles.match} data-ok={confirm === password} aria-label={confirm === password ? 'Senhas iguais' : 'Senhas diferentes'}>{confirm === password ? '✓' : '✗'}</span>}
            </div>
          </div>
        )}

        {capsLock && <p className={styles.caps}>CAPS LOCK está ligado</p>}

        {isRegister && (
          <div className={styles.notes}>
            <p>Usuário: 3 a 17 letras, números ou _</p>
            {password && (
              <p className={styles.strength} data-level={strength.level} aria-live="polite">
                Segurança da senha: <span className={styles.meter} aria-hidden="true"><i /><i /><i /></span> <b>{strength.label}</b>
              </p>
            )}
          </div>
        )}

        {!isRegister && (
          <label className={styles.remember}>
            <input type="checkbox" checked={remember} onChange={event => setRemember(event.target.checked)} />
            Lembrar login neste computador
          </label>
        )}

        {shownError && <p role="alert" className={styles.error}>{shownError}</p>}

        <div className={styles.buttons}>
          <button type="submit" disabled={busy} className="pv-btn pv-btn--primary pv-btn--lg">
            {busy ? 'Aguarde…' : isRegister ? 'Criar conta' : 'Conectar'}
          </button>
          <button type="button" className="pv-btn pv-btn--lg" onClick={() => switchMode(isRegister ? 'login' : 'register')} disabled={busy}>
            {isRegister ? 'Voltar' : 'Nova conta'}
          </button>
        </div>
      </form>
    </section>
  );
}
