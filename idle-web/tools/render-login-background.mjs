// Renderiza cenas 3D do próprio jogo (stage GLB gerado) para o fundo da tela de entrada.
// Sobe um servidor local que serve three.js do node_modules e generated-assets/game, abre o Chromium (Playwright),
// carrega o stage e tira fotos de câmeras pré-definidas. Saída em tools/asset-research/output/login-bg/.
// Uso: node tools/render-login-background.mjs [stageId=19] [preset=all]
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const stageId = process.argv[2] ?? '19';
const outDir = path.join(root, 'tools', 'asset-research', 'output', 'login-bg');
fs.mkdirSync(outDir, {recursive: true});
const meta = JSON.parse(fs.readFileSync(path.join(root, 'generated-assets', 'game', 'stages', stageId, 'metadata.json'), 'utf8'));
const {min, max, centroid} = meta.bounds;

const TYPES = {'.js': 'text/javascript', '.png': 'image/png', '.glb': 'model/gltf-binary', '.jpg': 'image/jpeg', '.json': 'application/json', '.bin': 'application/octet-stream'};
const PAGE = `<!doctype html><html><head><meta charset="utf-8"><style>html,body{margin:0;background:#000}canvas{display:block}</style></head><body>
<script type="importmap">{"imports":{"three":"/three/build/three.module.js","three/addons/":"/three/examples/jsm/"}}</script>
<script type="module">
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
const W = Number(new URLSearchParams(location.search).get('w') || 1600), H = Number(new URLSearchParams(location.search).get('h') || 900);
const renderer = new THREE.WebGLRenderer({antialias: true, preserveDrawingBuffer: true});
renderer.setPixelRatio(1);
renderer.setSize(W, H);
renderer.outputColorSpace = THREE.SRGBColorSpace;
document.body.appendChild(renderer.domElement);
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x9fc3d6);
scene.fog = new THREE.Fog(0x9fc3d6, 3000, 26000);
const gltf = await new Promise((resolve, reject) => new GLTFLoader().load('/stage/stage.glb', resolve, undefined, reject));
scene.add(gltf.scene);
scene.add(new THREE.HemisphereLight(0xdfeaff, 0x5a4a30, 2.8));
const sun = new THREE.DirectionalLight(0xfff1d6, 3.4);
sun.position.set(-0.5, 1, 0.3);
scene.add(sun);
window.stats = (() => { let meshes = 0, verts = 0; gltf.scene.traverse(o => { if (o.isMesh) { meshes++; verts += o.geometry.attributes.position.count; } }); return {meshes, verts}; })();
window.shot = (pos, target, fov) => {
  const camera = new THREE.PerspectiveCamera(fov || 50, W / H, 5, 200000);
  camera.position.set(...pos);
  camera.lookAt(...target);
  renderer.render(scene, camera);
  return renderer.domElement.toDataURL('image/jpeg', 0.9);
};
window.ready = true;
</script></body></html>`;

const server = http.createServer((req, res) => {
  const url = decodeURIComponent(req.url.split('?')[0]);
  if (url === '/') { res.writeHead(200, {'Content-Type': 'text/html; charset=utf-8'}); res.end(PAGE); return; }
  let file = null;
  if (url.startsWith('/three/')) file = path.join(root, 'node_modules', 'three', url.slice('/three/'.length));
  else if (url.startsWith('/stage/')) file = path.join(root, 'generated-assets', 'game', 'stages', stageId, url.slice('/stage/'.length) || 'stage.glb');
  if (!file) { res.writeHead(404); res.end(); return; }
  const resolved = path.resolve(file);
  const allowed = [path.join(root, 'node_modules', 'three'), path.join(root, 'generated-assets', 'game', 'stages')];
  if (!allowed.some(base => resolved.startsWith(base))) { res.writeHead(403); res.end(); return; }
  fs.readFile(resolved, (error, data) => {
    if (error) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, {'Content-Type': TYPES[path.extname(resolved)] ?? 'application/octet-stream'});
    res.end(data);
  });
});

// câmeras: centro do mapa em altura, ângulo baixo para ver relevo e água
const cx = centroid[0], cz = centroid[2], topY = max[1], botY = min[1];
const presets = {
  wide: {pos: [cx + 4200, topY * 0.9 + 1200, cz + 4200], target: [cx, botY + (topY - botY) * 0.35, cz], fov: 55},
  low: {pos: [cx - 1200, botY + 500, cz + 2600], target: [cx + 600, botY + 900, cz - 300], fov: 60},
  high: {pos: [cx, topY + 2600, cz + 3800], target: [cx, botY + 300, cz], fov: 60},
  falls: {pos: [cx + 3200, topY + 1400, cz + 1600], target: [cx + 300, botY + 500, cz - 800], fov: 52},
  lake: {pos: [cx - 2400, topY + 2200, cz + 3000], target: [cx, botY + 200, cz - 600], fov: 50},
};
const names = process.env.PRESET ? [process.env.PRESET] : Object.keys(presets);

await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const port = server.address().port;
const browser = await chromium.launch({headless: true, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']});
try {
  const page = await browser.newPage({viewport: {width: 1920, height: 1080}});
  page.on('pageerror', error => console.log('pageerror:', error.message.slice(0, 200)));
  await page.goto(`http://127.0.0.1:${port}/?w=1600&h=900`, {waitUntil: 'load'});
  await page.waitForFunction(() => window.ready === true, null, {timeout: 240000});
  console.log('stats', JSON.stringify(await page.evaluate(() => window.stats)));
  for (const name of names) {
    const p = presets[name];
    const dataUrl = await page.evaluate(args => window.shot(args.pos, args.target, args.fov), p);
    fs.writeFileSync(path.join(outDir, `stage${stageId}-${name}.jpg`), Buffer.from(dataUrl.split(',')[1], 'base64'));
    console.log(`saved stage${stageId}-${name}.jpg`);
  }
} finally {
  await browser.close();
  server.close();
}

