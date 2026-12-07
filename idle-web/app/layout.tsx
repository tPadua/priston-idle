import type { Metadata } from 'next';
import type { CSSProperties } from 'react';
import localFont from 'next/font/local';
import './globals.css';
import './lab/menu-runtime/menu.css';
import './player-gameplay.css';
import './padavium-ui.css';
import AppNavigation from '../components/AppNavigation';
import { MENU_BRANDING } from '../lib/menu/menu-branding.mjs';
import { menuAssetPath } from '../lib/menu/menu-branding.mjs';

const brandDisplay = localFont({
  src: '../public/brand/prisonidle/fonts/CormorantGaramond-Variable.ttf',
  variable: '--font-prisonidle-display',
  weight: '300 700',
  display: 'swap',
  preload: true
});

const brandUi = localFont({
  src: '../public/brand/prisonidle/fonts/SourceSans3-Variable.ttf',
  variable: '--font-prisonidle-ui',
  weight: '200 900',
  display: 'swap',
  preload: true
});

const kebab = (name: string) => name.replace(/[A-Z]/g, letter => `-${letter.toLowerCase()}`);
const brandVariables = {
  ...Object.fromEntries(Object.entries(MENU_BRANDING.colorTokens).map(([name, value]) => [`--brand-${kebab(name)}`, value])),
  ...Object.fromEntries(MENU_BRANDING.geometryTokens.spacing.map(value => [`--brand-space-${value}`, `${value}px`])),
  ...Object.fromEntries(MENU_BRANDING.geometryTokens.radius.map(value => [`--brand-radius-${value}`, `${value}px`])),
  '--brand-font-display': brandDisplay.style.fontFamily,
  '--brand-font-ui': brandUi.style.fontFamily
} as CSSProperties;

export const metadata: Metadata = {
  title: MENU_BRANDING.documentTitle,
  description: `${MENU_BRANDING.gameName} · ${MENU_BRANDING.footerMetadata.environmentLabel ?? 'mundo de fantasia'}`,
  ...(MENU_BRANDING.favicon ? { icons: { icon: menuAssetPath(MENU_BRANDING.favicon) } } : {})
};

export default function Layout({ children }: { children: React.ReactNode }) {
  const materialClass = `brand-material-${MENU_BRANDING.uiTextureFamily.name.toLowerCase().replaceAll('_', '-')}`;
  return (
    <html lang="pt-BR">
      <body className={`${brandDisplay.variable} ${brandUi.variable} ${materialClass}`} style={brandVariables}>
        <AppNavigation />
        <main>{children}</main>
      </body>
    </html>
  );
}
