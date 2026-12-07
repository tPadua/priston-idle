// Backwards-compatible entry point; the generalized source builder also captures fore-3.
process.argv[2] ??= 'fore-2';
await import('./build-pweb-stage-monsters.mjs');
