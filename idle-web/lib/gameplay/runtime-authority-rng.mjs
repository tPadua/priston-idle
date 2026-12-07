import {createAuthorityRngFromAdapter} from './runtime-authority-core.mjs';

// Production callers cannot provide a seed, roll, byte source, or callback.
// Each request consumes fresh browser/Node cryptographic entropy internally.
export function createProductionAuthorityRng() {
  const cryptoApi=globalThis.crypto;
  if (!cryptoApi?.getRandomValues) throw new Error('Cryptographic runtime RNG is unavailable');
  const buffer=new Uint32Array(1);
  return createAuthorityRngFromAdapter(()=>{cryptoApi.getRandomValues(buffer);return buffer[0];});
}
