'use client';

import {useCallback, useRef, type PointerEvent as ReactPointerEvent} from 'react';

/** Telas pequenas: as janelas viram painéis fixos embaixo e não arrastam. */
const COMPACT_QUERY = '(max-width: 760px), (max-height: 500px)';

/**
 * Janela arrastável pela barra de título, como nos jogos de PC antigos. Move com a propriedade CSS `translate`
 * (não briga com animações de `transform`) e mantém a barra de título dentro da tela.
 */
export function useDraggable<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const offset = useRef({x: 0, y: 0});

  const onPointerDown = useCallback((event: ReactPointerEvent<HTMLElement>) => {
    if (event.button !== 0) return;
    if ((event.target as HTMLElement).closest('button, a, input, select, textarea, [role="tab"]')) return;
    const element = ref.current;
    if (!element || window.matchMedia(COMPACT_QUERY).matches) return;
    event.preventDefault();
    const start = {x: event.clientX, y: event.clientY, ox: offset.current.x, oy: offset.current.y};
    const rect = element.getBoundingClientRect();
    const bar = (event.currentTarget as HTMLElement).getBoundingClientRect();
    const move = (moveEvent: PointerEvent) => {
      let dx = moveEvent.clientX - start.x;
      let dy = moveEvent.clientY - start.y;
      // a barra de título nunca sai da tela
      dx = Math.min(Math.max(dx, 40 - rect.right), window.innerWidth - 40 - rect.left);
      dy = Math.min(Math.max(dy, -bar.top), window.innerHeight - (bar.bottom - rect.top) - rect.top);
      offset.current = {x: start.ox + dx, y: start.oy + dy};
      element.style.translate = `${offset.current.x}px ${offset.current.y}px`;
    };
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
  }, []);

  return {ref, handleProps: {onPointerDown, 'data-drag': 'true'} as const};
}
