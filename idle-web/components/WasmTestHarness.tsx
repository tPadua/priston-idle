'use client';

import {useCallback, useEffect, useState} from 'react';
import {createRicartenGroundHeightQuery} from '../lib/playable-v01/stage-adapter';

type Status = 'NOT_STARTED' | 'PARTIAL' | 'PASS' | 'BLOCKED';
type Subsystem = 'Math' | 'Character' | 'Animation' | 'Stage' | 'Monster' | 'Items' | 'Inventory' | 'Equipment' | 'Combat' | 'Skills';
type WasmApi = {
  memory: WebAssembly.Memory;
  abi_version(): number;
  memory_bytes(): number;
  collision_input_ptr(): number;
  collision_input_capacity(): number;
  create_world(stageId: number, characterId: number, monsterId: number): number;
  load_stage_collision(handle: number, byteLength: number): number;
  run_golden_vertical_slice(handle: number): number;
  destroy_world(handle: number): number;
  state_ptr(): number;
  state_len(): number;
  query_input_ptr(): number;
  query_output_ptr(): number;
  query_ground_batch(count: number): number;
};
type Proof = {
  schema: 'PWEB_WASM_BROWSER_PROOF_V2';
  generatedAt: string;
  wasmLoaded: boolean;
  instantiated: boolean;
  exportsAvailable: boolean;
  abiVersion: number;
  moduleBytes: number;
  moduleSha256: string;
  memoryBytes: number;
  memoryPages: number;
  goldenSlice: 'PASS';
  groundParity: Array<{x: number; z: number; current: number | null; wasm: number | null; equal: boolean}>;
  originalCpp: {loaded: boolean; bytes: number; matrixEqual: boolean; output: number[]};
  browser: string;
};

const initial: Record<Subsystem, Status> = {
  Math: 'NOT_STARTED', Character: 'NOT_STARTED', Animation: 'NOT_STARTED', Stage: 'NOT_STARTED',
  Monster: 'NOT_STARTED', Items: 'NOT_STARTED', Inventory: 'NOT_STARTED', Equipment: 'NOT_STARTED',
  Combat: 'NOT_STARTED', Skills: 'NOT_STARTED',
};
const probes = [[0, 17500], [3.25, 17507.5], [0, 18000], [0, 17500 + 175 / 256]] as const;
const requiredExports = ['memory', 'abi_version', 'memory_bytes', 'collision_input_ptr', 'collision_input_capacity', 'create_world', 'load_stage_collision', 'run_golden_vertical_slice', 'destroy_world', 'state_ptr', 'state_len', 'query_input_ptr', 'query_output_ptr', 'query_ground_batch', 'world_tick_batch', 'world_tick_input_ptr', 'world_tick_output_ptr', 'world_tick_capacity'];
const hex = (bytes: ArrayBuffer) => [...new Uint8Array(bytes)].map(value => value.toString(16).padStart(2, '0')).join('');

export default function WasmTestHarness() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [proofStatus, setProofStatus] = useState<'NOT_STARTED' | 'RUNNING' | 'PASS' | 'FAIL'>('NOT_STARTED');
  const [subsystems, setSubsystems] = useState(initial);
  const [proof, setProof] = useState<Proof | null>(null);

  const runGolden = useCallback(async () => {
    setBusy(true);
    setError('');
    setProof(null);
    setProofStatus('RUNNING');
    setSubsystems(initial);
    let wasmLoaded = false;
    let wasmInstantiated = false;
    let exportsAvailable = false;
    try {
      const [moduleResponse, collisionResponse, cppResponse] = await Promise.all([
        fetch('/wasm-test/pweb_world_core.wasm', {cache: 'no-store'}),
        fetch('/api/pweb-stage/ricarten/meshes/ricarten.collide.bin', {cache: 'no-store'}),
        fetch('/wasm-test/original_sm_math.wasm', {cache: 'no-store'}),
      ]);
      if (!moduleResponse.ok) throw new Error(`WASM HTTP ${moduleResponse.status}`);
      if (!collisionResponse.ok) throw new Error(`Ricarten collide.bin HTTP ${collisionResponse.status}`);
      if (!cppResponse.ok) throw new Error(`Original C++ WASM HTTP ${cppResponse.status}`);
      wasmLoaded = true;
      const [moduleBytes, collisionBytes, cppBytes] = await Promise.all([moduleResponse.arrayBuffer(), collisionResponse.arrayBuffer(), cppResponse.arrayBuffer()]);
      const moduleSha256 = hex(await crypto.subtle.digest('SHA-256', moduleBytes));
      const [{instance}, cppResult] = await Promise.all([
        WebAssembly.instantiate(moduleBytes, {env: {abort: (message: number, file: number, line: number, column: number) => { throw new Error(`WASM abort ${message}:${file}:${line}:${column}`); }}}),
        WebAssembly.instantiate(cppBytes, {}),
      ]);
      wasmInstantiated = true;
      const wasm = instance.exports as unknown as WasmApi;
      exportsAvailable = requiredExports.every(name => name in instance.exports);
      if (!exportsAvailable) throw new Error('Faltam exports obrigatórios do world core.');

      const jsGround = createRicartenGroundHeightQuery(new Uint8Array(collisionBytes));
      const handle = wasm.create_world(3, 1, 1);
      if (handle === 0) throw new Error('WASM não criou a fixture Ricarten/b001/bguardian.');
      if (collisionBytes.byteLength > wasm.collision_input_capacity()) throw new Error('collision.bin excede a capacidade de staging do módulo.');
      new Uint8Array(wasm.memory.buffer, wasm.collision_input_ptr(), collisionBytes.byteLength).set(new Uint8Array(collisionBytes));
      const loadStatus = wasm.load_stage_collision(handle, collisionBytes.byteLength);
      if (loadStatus !== 0) throw new Error(`WASM recusou collide.bin (status ${loadStatus}).`);

      const queryInput = new Float64Array(wasm.memory.buffer, wasm.query_input_ptr(), probes.length * 2);
      probes.forEach(([x, z], index) => { queryInput[index * 2] = x; queryInput[index * 2 + 1] = z; });
      if (wasm.query_ground_batch(probes.length) !== probes.length) throw new Error('WASM ground batch retornou contagem inesperada.');
      const queryOutput = new Float64Array(wasm.memory.buffer, wasm.query_output_ptr(), probes.length);
      const groundParity = probes.map(([x, z], index) => {
        const current = jsGround.getGroundHeight(x, z);
        const value = queryOutput[index];
        const wasmValue = value < -1e200 ? null : value;
        return {x, z, current, wasm: wasmValue, equal: current === null ? wasmValue === null : wasmValue !== null && Math.abs(current - wasmValue) <= 1e-9};
      });
      if (groundParity.some(row => !row.equal)) throw new Error(`Ground query parity falhou: ${JSON.stringify(groundParity)}`);
      const sliceStatus = wasm.run_golden_vertical_slice(handle);
      if (sliceStatus !== 0) throw new Error(`Vertical slice falhou (status ${sliceStatus}).`);
      const state = [...new Int32Array(wasm.memory.buffer, wasm.state_ptr(), wasm.state_len())];
      const memoryBytes = wasm.memory_bytes();
      const memoryPages = wasm.memory.buffer.byteLength / 65536;
      if (wasm.destroy_world(handle) !== 0) throw new Error('destroy_world recusou o handle da fixture.');

      const cpp = cppResult.instance.exports as unknown as {memory: WebAssembly.Memory; pweb_sm_matrix_mult(left: number, right: number, out: number): void};
      const left = new Int32Array([256, 1, -2, 3, 4, 256, 5, -6, 7, 8, 256, 9, -10, 11, 12, 256]);
      const right = new Int32Array([256, -3, 2, 1, 5, 256, -7, 4, 9, 6, 256, -8, 11, -10, 12, 256]);
      const expected = new Int32Array(16);
      for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) for (let k = 0; k < 4; k++) expected[4 * j + i] += (Math.imul(left[4 * j + k], right[4 * k + i]) >> 8);
      const cppLeftPtr = 1024, cppRightPtr = 1088, cppOutPtr = 1152;
      const cppMemory = cpp.memory.buffer;
      new Int32Array(cppMemory, cppLeftPtr, 16).set(left);
      new Int32Array(cppMemory, cppRightPtr, 16).set(right);
      cpp.pweb_sm_matrix_mult(cppLeftPtr, cppRightPtr, cppOutPtr);
      const cppOutput = [...new Int32Array(cpp.memory.buffer, cppOutPtr, 16)];
      const matrixEqual = cppOutput.every((value, index) => value === expected[index]);
      if (!matrixEqual) throw new Error('smMatrixMult original compilado em WASM divergiu no browser.');

      const result: Proof = {
        schema: 'PWEB_WASM_BROWSER_PROOF_V2', generatedAt: new Date().toISOString(), wasmLoaded, instantiated: wasmInstantiated,
        exportsAvailable, abiVersion: wasm.abi_version(), moduleBytes: moduleBytes.byteLength, moduleSha256, memoryBytes, memoryPages,
        goldenSlice: 'PASS', groundParity, originalCpp: {loaded: true, bytes: cppBytes.byteLength, matrixEqual, output: cppOutput}, browser: navigator.userAgent,
      };
      setProof(result);
      setSubsystems({Math: 'PASS', Character: 'PARTIAL', Animation: 'NOT_STARTED', Stage: 'PASS', Monster: 'PARTIAL', Items: 'PARTIAL', Inventory: 'PASS', Equipment: 'PARTIAL', Combat: 'PARTIAL', Skills: 'NOT_STARTED'});
      setProofStatus('PASS');
      document.documentElement.dataset.wasmProof = 'pass';
      // Retained in the page for independent headless-browser evidence collection.
      const proofNode = document.querySelector<HTMLElement>('[data-testid="wasm-proof-json"]');
      if (proofNode) proofNode.textContent = JSON.stringify(result);
      void state;
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause));
      setProofStatus('FAIL');
      document.documentElement.dataset.wasmProof = 'fail';
    } finally {
      setBusy(false);
    }
  }, []);

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get('autoplay') === '1') void runGolden();
  }, [runGolden]);

  function downloadProof() {
    if (!proof) return;
    const blob = new Blob([`${JSON.stringify(proof, null, 2)}\n`], {type: 'application/json'});
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'pweb-wasm-browser-proof-v2.json';
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <section data-testid="wasm-harness" data-wasm-loaded={String(Boolean(proof?.wasmLoaded))} data-wasm-instantiated={String(Boolean(proof?.instantiated))} data-exports-available={String(Boolean(proof?.exportsAvailable))} data-memory-pages={String(proof?.memoryPages ?? 0)} data-test-started={String(proofStatus !== 'NOT_STARTED')} data-test-finished={String(proofStatus === 'PASS' || proofStatus === 'FAIL')} data-parity-pass={String(proof?.groundParity.every(row => row.equal) === true && proof?.originalCpp.matrixEqual === true)} data-parity-fail={String(proofStatus === 'FAIL')} data-ground-query-result={JSON.stringify(proof?.groundParity ?? [])} data-module-hash={proof?.moduleSha256 ?? ''} style={{maxWidth: 920, margin: '32px auto', padding: 24, color: '#edf2f7', background: '#141922', border: '1px solid #344052', borderRadius: 12, fontFamily: 'var(--font-prisonidle-ui, sans-serif)'}}>
      <p style={{margin: 0, color: '#8fd3ff', letterSpacing: '.12em', textTransform: 'uppercase', fontSize: 12}}>WASM_TEST · experimento isolado</p>
      <h1 style={{margin: '8px 0'}}>PWEB World Core</h1>
      <p style={{color: '#b9c3d0', lineHeight: 1.5}}>Carrega o world core WASM, o módulo de funções C++ originais compiladas e a colisão PWEB real de Ricarten. Executa a fixture local b001/bguardian e compara queries de chão no JavaScript atual com o WASM.</p>
      <button type="button" onClick={() => void runGolden()} disabled={busy} style={{padding: '10px 16px', borderRadius: 7, border: 0, color: '#10202a', background: busy ? '#8295a4' : '#8fd3ff', fontWeight: 700, cursor: busy ? 'wait' : 'pointer'}}>
        {busy ? 'Carregando e executando…' : 'Executar vertical slice'}
      </button>
      {proof && <button type="button" onClick={downloadProof} style={{padding: '10px 16px', marginLeft: 8, borderRadius: 7, border: '1px solid #60758a', color: '#d4e8f8', background: '#202937', fontWeight: 700, cursor: 'pointer'}}>Exportar prova JSON</button>}
      <p style={{color: '#9aa8b8', fontSize: 13}}>Modo: WASM experimental · runtime atual preservado · renderer Three.js/WebGL continua JavaScript · dano V01_TEST e itens V02_LOCAL não representam autoridade de servidor.</p>
      <div style={{display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(145px, 1fr))', gap: 8, marginTop: 20}}>
        {(Object.entries(subsystems) as [Subsystem, Status][]).map(([name, status]) => (
          <div key={name} style={{padding: 10, borderRadius: 7, background: '#202937'}}><strong>{name}</strong><div style={{color: status === 'PASS' ? '#89e0ad' : status === 'PARTIAL' ? '#ffd27d' : '#aab6c5', fontSize: 12, marginTop: 4}}>{status}</div></div>
        ))}
      </div>
      <output data-testid="wasm-proof-state" data-status={proofStatus} style={{display: 'block', marginTop: 16, color: proofStatus === 'PASS' ? '#89e0ad' : proofStatus === 'FAIL' ? '#ff9e9e' : '#b9c3d0'}}>Proof state: {proofStatus}</output>
      <pre data-testid="wasm-proof-json" style={{display: 'none'}}>{proof ? JSON.stringify(proof) : ''}</pre>
      {proof && <div style={{marginTop: 18, padding: 14, borderRadius: 8, background: '#0d1219', overflowWrap: 'anywhere'}}>
        <strong>WASM loaded · ABI {proof.abiVersion}</strong>
        <p style={{margin: '8px 0', color: '#b9c3d0'}}>Módulo raw: {proof.moduleBytes.toLocaleString()} bytes · memória linear: {proof.memoryBytes.toLocaleString()} bytes · C++ original→WASM: {proof.originalCpp.bytes.toLocaleString()} bytes</p>
        <p style={{margin: '8px 0', color: '#b9c3d0'}}>SHA-256: <code>{proof.moduleSha256}</code></p>
        <details><summary>Paridade de ground queries</summary><code style={{display: 'block', whiteSpace: 'pre-wrap', marginTop: 8}}>{JSON.stringify(proof.groundParity, null, 2)}</code></details>
      </div>}
      {error && <p role="alert" style={{color: '#ff9e9e', marginTop: 16}}>Falha no laboratório: {error}</p>}
    </section>
  );
}
