export const MENU_DIAGNOSTIC_COUNTERS = Object.freeze([
  'consoleErrors',
  'uncaughtExceptions',
  'unhandledRejections',
  'transitionRaceEvents',
  'duplicateCharacterRoots',
  'duplicateSceneRoots',
  'duplicateAudioEvents',
  'staleSelectionEvents',
  'stalePreviewEvents',
  'wrongBootstrapClassEvents',
  'brokenHitboxEvents',
  'blankScreenEvents'
]);

export const MENU_RESOURCE_COUNTERS = Object.freeze([
  'webglContexts',
  'canvases',
  'activeRafLoops',
  'activeAudioNodes',
  'characterRoots',
  'sceneRoots',
  'eventListeners',
  'runtimeAssetFailures'
]);

const diagnosticEvents = Object.fromEntries(MENU_DIAGNOSTIC_COUNTERS.map(name => [name, 0]));
const resources = Object.fromEntries(MENU_RESOURCE_COUNTERS.map(name => [name, 0]));
const state = {
  profile: 'SOURCE_ORIGINAL',
  menuState: 'BOOT',
  sessionAdapter: 'LOCAL_QA_SESSION',
  selectedCharacterId: null,
  selectedClassId: null,
  lastAssetState: 'NOT_REQUESTED'
};

function publish() {
  if (typeof window === 'undefined') return;
  const snapshot = getMenuTelemetry();
  window.__MENU_TELEMETRY__ = snapshot;
  window.dispatchEvent(new CustomEvent('menu-telemetry', { detail: snapshot }));
}

export function recordMenuEvent(name, amount = 1) {
  if (!(name in diagnosticEvents)) return;
  diagnosticEvents[name] += amount;
  publish();
}

export function adjustMenuResource(name, amount) {
  if (!(name in resources)) return;
  resources[name] = Math.max(0, resources[name] + amount);
  publish();
}

export function setMenuResource(name, value) {
  if (!(name in resources)) return;
  resources[name] = Math.max(0, Number(value) || 0);
  publish();
}

export function setMenuTelemetryState(update) {
  Object.assign(state, update);
  publish();
}

export function getMenuTelemetry() {
  return {
    events: { ...diagnosticEvents },
    resources: { ...resources },
    state: { ...state }
  };
}
