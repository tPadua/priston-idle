/**
 * Stateless command surface shared by manual input and the Auto Hunt
 * orchestrator. Implementations are the runtime's existing authority and
 * movement entry points; this adapter stores no gameplay state.
 */
export const PLAYER_GAMEPLAY_COMMAND_NAMES = Object.freeze([
  'selectMonster',
  'resolveMonsterClick',
  'resolveMonsterApproachProgress',
  'startBasicAttack',
  'issuePlayerMove',
  'stopPlayerMovement',
  'cancelMonsterApproach',
  'resolveGroundLootApproachProgress',
  'planGroundLootApproach',
  'requestGroundLootPickup',
  'cancelGroundLootApproach',
  'cancelActions',
  'cancelTargetAction',
  'cancelLootAction',
  'approachTarget',
  'engageTarget',
  'approachLoot',
  'pickupLoot',
  'returnHome',
  'returnComplete'
]);

const commandNames = new Set(PLAYER_GAMEPLAY_COMMAND_NAMES);

export function createPlayerGameplayCommandAdapter(operations = {}) {
  const adapter = {};
  for (const name of PLAYER_GAMEPLAY_COMMAND_NAMES) {
    adapter[name] = (...args) => dispatchPlayerGameplayCommand(operations, name, ...args);
  }
  return Object.freeze(adapter);
}

export function dispatchPlayerGameplayCommand(operations, name, ...args) {
  if (!commandNames.has(name)) return {status:'UNKNOWN_PLAYER_GAMEPLAY_COMMAND',command:name};
  const operation = operations?.[name];
  return typeof operation === 'function'
    ? operation(...args)
    : {status:'PLAYER_GAMEPLAY_COMMAND_UNAVAILABLE',command:name};
}
