import * as THREE from 'three';
import {formatPWebDamageLabel} from './monster-presentation-controller';

export type PWebMonsterDamageVisual = {
  readonly text: string;
  readonly color: string;
  readonly fontSize: number;
  readonly leftPx: number;
  readonly topPx: number;
  readonly durationMs: 1100;
  readonly easing: 'ease-out';
  readonly transformFrom: 'translate(-50%, -50%)';
  readonly transformTo: 'translate(-50%, -250%)';
  readonly textShadow: '1px 1px 0 #000, -1px -1px 0 #000';
  readonly fontFamily: 'Arial, sans-serif';
};

export type PWebMonsterDamageVisualInput = {
  readonly position: THREE.Vector3;
  readonly camera: THREE.Camera;
  readonly viewportWidth: number;
  readonly viewportHeight: number;
  readonly kind: string;
  readonly amount: number;
  /** The public DOM fallback projects the model origin with y + 40. */
  readonly worldYOffset?: number;
};

/**
 * Builds the public Monster DOM fallback for a damage number. The primary PWeb
 * renderer is its pooled canvas atlas; this helper implements the observed
 * fallback contract used when that renderer is absent or in classic mode.
 */
export function createPWebMonsterDamageVisual(input: PWebMonsterDamageVisualInput): PWebMonsterDamageVisual | null {
  if (!Number.isFinite(input.viewportWidth) || input.viewportWidth <= 0 || !Number.isFinite(input.viewportHeight) || input.viewportHeight <= 0) {
    throw new RangeError('Damage presentation viewport must be positive and finite');
  }
  if (!Number.isFinite(input.amount) || input.amount < 0) throw new RangeError('Damage amount must be non-negative and finite');
  const projected = input.position.clone();
  projected.y += input.worldYOffset ?? 40;
  projected.project(input.camera);
  if (projected.z > 1) return null;

  const critical = input.kind === 'critical';
  const color = critical ? '#ffd040' : input.kind === 'miss' ? '#ccc' : '#fff';
  return {
    text: formatPWebDamageLabel(input.kind, input.amount),
    color,
    fontSize: critical ? 20 : 16,
    leftPx: (projected.x + 1) / 2 * input.viewportWidth,
    topPx: (1 - projected.y) / 2 * input.viewportHeight,
    durationMs: 1100,
    easing: 'ease-out',
    transformFrom: 'translate(-50%, -50%)',
    transformTo: 'translate(-50%, -250%)',
    textShadow: '1px 1px 0 #000, -1px -1px 0 #000',
    fontFamily: 'Arial, sans-serif',
  };
}

/** Creates and animates one fallback element. Canvas presentation can be injected by the caller. */
export function renderPWebMonsterDamageVisual(container: HTMLElement, visual: PWebMonsterDamageVisual): HTMLElement {
  const element = document.createElement('div');
  element.textContent = visual.text;
  Object.assign(element.style, {
    position: 'absolute',
    left: `${visual.leftPx}px`,
    top: `${visual.topPx}px`,
    transform: visual.transformFrom,
    font: `bold ${visual.fontSize}px ${visual.fontFamily}`,
    color: visual.color,
    textShadow: visual.textShadow,
    pointerEvents: 'none',
    whiteSpace: 'nowrap',
  });
  container.appendChild(element);
  const animation = element.animate([
    {transform: visual.transformFrom, opacity: 1},
    {transform: visual.transformTo, opacity: 0},
  ], {duration: visual.durationMs, easing: visual.easing});
  animation.onfinish = () => element.remove();
  return element;
}
