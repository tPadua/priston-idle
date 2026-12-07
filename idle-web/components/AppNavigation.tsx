'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

export default function AppNavigation() {
  const pathname = usePathname();
  // o jogo (mundo local) não mostra a navegação do laboratório
  if (pathname === '/' || pathname === '/lab/menu-runtime' || pathname.startsWith('/playable-v02')) return null;

  return (
    <header data-testid="development-navigation">
      <strong>PadaviumPT — DEVELOPMENT LAB</strong>
      <nav>
        <Link href="/">Home</Link>
        <Link href="/lab/menu-runtime">Menu Runtime</Link>
        <Link href="/classes">Classes</Link>
        <Link href="/monsters">Monsters</Link>
        <Link href="/maps">Maps</Link>
        <Link href="/items">Items</Link>
        <Link href="/lab/assets">Assets Lab</Link>
        <Link href="/lab/model-viewer">Model Viewer</Link>
        <Link href="/lab/item-models">Item Models</Link>
        <Link href="/lab/map-runtime">Map Runtime</Link>
        <Link href="/lab/combat">Combat Lab</Link>
      </nav>
    </header>
  );
}
