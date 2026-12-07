export function tutorialRouteStallAction(state: {
  hasGroundRoute: boolean;
  hasPendingNpc: boolean;
  objectiveKind?: 'hunt' | 'npc' | 'reach' | 'other';
  groundRouteTargetId?: string | null;
  nowMs: number;
  lastMoveAtMs: number;
  timeoutMs?: number;
}): 'NONE' | 'RESELECT_HUNT_TARGET' | 'STOP';
