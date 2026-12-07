import {useId, type SVGProps} from 'react';

// Ícones de linha originais do PadaviumPT (24×24, traço). Desenhados para o projeto; não vêm do jogo.

const PATHS = {
  user: ['M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z', 'M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6'],
  lock: ['M6 11h12a1 1 0 0 1 1 1v8a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1v-8a1 1 0 0 1 1-1Z', 'M8 11V8a4 4 0 0 1 8 0v3', 'M12 15v2'],
  eye: ['M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z', 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z'],
  eyeOff: ['M3 3l18 18', 'M10.6 6.1A10 10 0 0 1 12 6c6.4 0 10 6 10 6a17.6 17.6 0 0 1-3.2 3.8', 'M6.6 6.6A17.4 17.4 0 0 0 2 12s3.6 6 10 6a9.8 9.8 0 0 0 5.4-1.6', 'M9.9 9.9a3 3 0 0 0 4.2 4.2'],
  logout: ['M14 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4', 'M9 16l-4-4 4-4', 'M5 12h11'],
  crown: ['M3 18h18', 'M4 18 3 8l5 4 4-7 4 7 5-4-1 10'],
  bag: ['M5.5 8h13l1 12.5h-15L5.5 8Z', 'M9 8V6.5a3 3 0 0 1 6 0V8', 'M9 12h6'],
  coins: ['M12 20a8 8 0 1 0 0-16 8 8 0 0 0 0 16Z', 'M14.6 9.6c-.4-.9-1.4-1.4-2.6-1.4-1.5 0-2.6.7-2.6 1.8 0 2.6 5.3 1.3 5.3 4 0 1.1-1.1 1.8-2.7 1.8-1.3 0-2.3-.5-2.7-1.4', 'M12 6.5v1.7M12 15.8v1.7'],
  shop: ['M4 9 5.5 4h13L20 9', 'M4 9h16v1.5a3 3 0 0 1-5.3 1.9A3 3 0 0 1 12 13.5a3 3 0 0 1-2.7-1.1A3 3 0 0 1 4 10.5V9Z', 'M5.5 13v7h13v-7', 'M10 20v-4h4v4'],
  potion: ['M10 3h4', 'M10.5 3v5L6.6 14.2A5 5 0 0 0 10.9 21h2.2a5 5 0 0 0 4.3-6.8L13.5 8V3', 'M7.5 15h9'],
  portal: ['M12 21c3.3 0 6-4 6-9s-2.7-9-6-9-6 4-6 9 2.7 9 6 9Z', 'M12 17c1.4 0 2.5-2.2 2.5-5S13.4 7 12 7s-2.5 2.2-2.5 5 1.1 5 2.5 5Z'],
  camera: ['M12 19a7 7 0 1 0 0-14 7 7 0 0 0 0 14Z', 'M12 2v3M12 19v3M2 12h3M19 12h3', 'M12 13a1 1 0 1 0 0-2 1 1 0 0 0 0 2Z'],
  close: ['M6 6l12 12', 'M18 6 6 18'],
  plus: ['M12 5v14', 'M5 12h14'],
  check: ['M5 12.5l4.5 4.5L19 7.5'],
  sheet: ['M7 3h10a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z', 'M9 8h6M9 12h6M9 16h3.5'],
  swap: ['M7 7h12l-3.5-3.5', 'M17 17H5l3.5 3.5'],
  skull: ['M12 3a8 8 0 0 0-5 14.2V20a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1v-2.8A8 8 0 0 0 12 3Z', 'M9 13.5a1.6 1.6 0 1 0 0-3.2 1.6 1.6 0 0 0 0 3.2ZM15 13.5a1.6 1.6 0 1 0 0-3.2 1.6 1.6 0 0 0 0 3.2Z', 'M10.5 21v-2.5M13.5 21v-2.5'],
  sparkle: ['M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3Z', 'M19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8L19 16Z'],
  quest: ['M6 3h9l3 3v15H6V3Z', 'M12 8v5', 'M12 16.5v.5'],
  log: ['M4 5h16v11H9l-5 4V5Z', 'M8 9h8M8 12h5'],
  alert: ['M12 3 2 20h20L12 3Z', 'M12 10v4.5', 'M12 17.5v.5'],
  map: ['M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2Z', 'M9 4v14M15 6v14'],
  fullscreen: ['M4 9V4h5', 'M15 4h5v5', 'M20 15v5h-5', 'M9 20H4v-5'],
  chevronDown: ['M6 9l6 6 6-6'],
  chevronUp: ['M6 15l6-6 6 6'],
  male: ['M10 20a5.5 5.5 0 1 0 0-11 5.5 5.5 0 0 0 0 11Z', 'M14 10l6-6', 'M15 4h5v5'],
  female: ['M12 14a5.5 5.5 0 1 0 0-11 5.5 5.5 0 0 0 0 11Z', 'M12 14v7', 'M9 18h6'],
  flame: ['M12 3c3.2 3.8 6 6.2 6 10.2A6 6 0 0 1 6 13.2c0-2.6 1.6-4 2.8-5.8.9 1.8 1.8 2.8 3 3 .2-2.6-.6-4.8.2-7.4Z'],
  moon: ['M20 14.6A8.2 8.2 0 1 1 9.4 4a6.6 6.6 0 0 0 10.6 10.6Z'],
  // classes
  sword: ['M20 4 9.5 14.5', 'M20 4h-4.5M20 4v4.5', 'M6.5 11.5l6 6', 'M9 15l-5 5'],
  gear: ['M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z', 'M19 12a7 7 0 0 0-.1-1.2l2-1.5-2-3.4-2.3.9a7 7 0 0 0-2.1-1.2L14 3h-4l-.5 2.6a7 7 0 0 0-2.1 1.2l-2.3-.9-2 3.4 2 1.5A7 7 0 0 0 5 12c0 .4 0 .8.1 1.2l-2 1.5 2 3.4 2.3-.9a7 7 0 0 0 2.1 1.2L10 21h4l.5-2.6a7 7 0 0 0 2.1-1.2l2.3.9 2-3.4-2-1.5c.1-.4.1-.8.1-1.2Z'],
  bow: ['M6 3c8 2.5 8 15.5 0 18', 'M6 3v18', 'M6 12h14', 'M17 9l3 3-3 3'],
  spear: ['M3 21 15.5 8.5', 'M15.5 8.5 14 4l6-1-1 6-4.5-.5Z', 'M6 15l3 3'],
  shield: ['M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6l8-3Z', 'M12 8v8', 'M8.5 11.5h7'],
  javelin: ['M3 21 19 5', 'M19 5l2-2', 'M14 4.5 19 5l.5 5', 'M5 15.5l3.5 3.5'],
  staff: ['M12 9.5a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4Z', 'M12 9.5V22', 'M8.5 14h7'],
  orb: ['M12 16a6 6 0 1 0 0-12 6 6 0 0 0 0 12Z', 'M8 21h8', 'M9.5 16.5 9 21M14.5 16.5 15 21', 'M10 9.5c.6-1.2 1.6-2 3-2'],
} as const;

export type PvIconName = keyof typeof PATHS;

export const CLASS_ICON: Record<string, PvIconName> = {
  fighter: 'sword',
  mechanician: 'gear',
  archer: 'bow',
  pikeman: 'spear',
  knight: 'shield',
  atalanta: 'javelin',
  priestess: 'staff',
  magician: 'orb',
};

export function PvIcon({name, className, ...rest}: {name: PvIconName} & SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" className={className ? `pv-ico ${className}` : 'pv-ico'} {...rest}>
      {PATHS[name].map(d => <path key={d} d={d} />)}
    </svg>
  );
}

/** Selo do PadaviumPT: o portão sob o sol escuro, desenhado em linha (versão em código do iron-gate-sigil.svg). */
export function PvSigil({className, title}: {className?: string; title?: string}) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const gold = `pv-sigil-gold-${uid}`, sun = `pv-sigil-sun-${uid}`;
  return (
    <svg viewBox="0 0 96 112" className={className} role={title ? 'img' : undefined} aria-hidden={title ? undefined : true} aria-label={title} fill="none">
      <defs>
        <linearGradient id={gold} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#F7DEA1" />
          <stop offset="1" stopColor="#B58B55" />
        </linearGradient>
        <radialGradient id={sun} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#FFB271" />
          <stop offset="1" stopColor="#E2703A" stopOpacity="0" />
        </radialGradient>
      </defs>
      <path d="M48 4 84 17v33c0 27-13 45-36 58C31 95 12 77 12 50V17L48 4Z" fill="rgba(8,8,11,.55)" stroke={`url(#${gold})`} strokeWidth="3" />
      <circle cx="48" cy="27" r="13" fill={`url(#${sun})`} opacity=".55" />
      <path d="M27 69V53a21 21 0 0 1 42 0v25L48 91 27 78V69Z" stroke="#C99A5C" strokeWidth="2.5" />
      <path d="M36 50v26M48 46v37M60 50v26M28 64h40" stroke={`url(#${gold})`} strokeWidth="2" strokeLinecap="square" />
      <circle cx="48" cy="27" r="5" fill="#E9B46E" />
      <path d="M48 18v-6M48 43v-4M39 27h-6M63 27h-6M42 21l-4-4M58 21l4-4" stroke="#9A6C2C" strokeWidth="2" />
    </svg>
  );
}
