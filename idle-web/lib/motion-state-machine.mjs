export const STATE_PRIORITY = ['DEAD', 'DAMAGE', 'ATTACK', 'RUN', 'WALK', 'IDLE'];
export const STATE_MOTION = { IDLE: 'Stand', WALK: 'Walk', RUN: 'Run', ATTACK: 'Attack', DAMAGE: 'Damage', DEAD: 'Dead' };
const locomotion = new Set(['IDLE', 'WALK', 'RUN']);

export function createMotionStateMachine() {
  let state = 'IDLE', previousLocomotion = 'IDLE', deadLocked = false, oneShotActive = false, events = [];
  const emit = (type, value) => events.push({ type, value });
  const snapshot = () => ({ state, previousLocomotion, deadLocked, oneShotActive, motion: STATE_MOTION[state], events: [...events] });
  const enter = next => { if (state !== next) emit('onStateExit', state); state = next; oneShotActive = next === 'ATTACK' || next === 'DAMAGE' || next === 'DEAD'; emit('onStateEnter', next); emit('onMotionStart', STATE_MOTION[next]); return snapshot(); };
  return {
    request(next) {
      if (!STATE_MOTION[next]) throw Error(`unknown animation state: ${next}`);
      if (deadLocked) return snapshot();
      if (next === 'DEAD') { deadLocked = true; return enter('DEAD'); }
      if (locomotion.has(next)) return enter(next);
      if (next === 'ATTACK') { if (locomotion.has(state)) previousLocomotion = state; return enter('ATTACK'); }
      return enter('DAMAGE');
    },
    complete() {
      emit('onMotionEnd', STATE_MOTION[state]);
      if (state === 'ATTACK') return enter(previousLocomotion);
      if (state === 'DAMAGE') return enter('IDLE');
      if (state === 'DEAD') { oneShotActive = false; return snapshot(); }
      return snapshot();
    },
    reset() { state = 'IDLE'; previousLocomotion = 'IDLE'; deadLocked = false; oneShotActive = false; events = []; emit('onStateEnter', state); emit('onMotionStart', STATE_MOTION[state]); return snapshot(); },
    snapshot
  };
}
