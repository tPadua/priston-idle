// Validação visual dos modelos de chão (ground.glb) de acessórios, consumíveis e missão.
// Sobe um servidor local que serve o three.js do node_modules e os GLB de generated-assets/items,
// renderiza cada modelo com o GLTFLoader no Chromium (Playwright) e grava folhas de contato PNG
// para inspeção visual, além de um JSON com geometria, textura e veredito por item.
// Uso: node tools/validate-ground-models-visual.mjs   (env CATS=RING,POTION para filtrar categorias)
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outDir = path.join(root, 'tools', 'asset-research', 'output', process.env.FIX === '1' ? 'ground-visual-fix' : 'ground-visual');
fs.mkdirSync(outDir, {recursive: true});
const status = JSON.parse(fs.readFileSync(path.join(root, 'game-data', 'item-visual-status.json'), 'utf8'));
const categories = new Set(process.env.CATS ? process.env.CATS.split(',') : ['RING', 'AMULET', 'BRACELET', 'BOOTS', 'GAUNTLETS', 'SHELTOM', 'ORB', 'MISC', 'POTION', 'QUEST']);
const codeFilter = process.env.CODES ? new Set(process.env.CODES.split(',')) : null;
// FIX=1 testa a correção de material (alfa cortado em 0,5 e dupla face) sem alterar os GLB; saída em ground-visual-fix.
const FIX = process.env.FIX === '1';
const items = status.items
  .filter(row => categories.has(row.category) && (!codeFilter || codeFilter.has(row.code)) && fs.existsSync(path.join(root, 'generated-assets', 'items', row.code, 'ground.glb')))
  .map(row => ({code: row.code, category: row.category}));
const BATCH = 60;
// veredito da textura por item (gerado por tools/audit-ground-textures.mjs); sem o arquivo, não reprova por textura
const textureAuditFile = path.join(root, 'tools', 'asset-research', 'output', 'ground-texture-audit.json');
const textureAudit = fs.existsSync(textureAuditFile) ? JSON.parse(fs.readFileSync(textureAuditFile, 'utf8')).items : {};

const TYPES = {'.js': 'text/javascript', '.png': 'image/png', '.glb': 'model/gltf-binary', '.json': 'application/json'};
const PAGE = `<!doctype html><html><head><meta charset="utf-8"></head><body style="margin:0;background:#16130f;color:#e8d9b0;font:12px sans-serif">
<div id="grid" style="display:grid;grid-template-columns:repeat(10,140px);gap:6px;padding:8px;width:1448px;box-sizing:border-box"></div>
<script type="importmap">{"imports":{"three":"/three/build/three.module.js","three/addons/":"/three/examples/jsm/"}}</script>
<script type="module">
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
const renderer = new THREE.WebGLRenderer({antialias: true, preserveDrawingBuffer: true});
renderer.setSize(128, 128);
renderer.setClearColor(0x1d1812, 1);
const FIX = ${FIX};
const loader = new GLTFLoader();
const load = url => new Promise((resolve, reject) => loader.load(url, resolve, undefined, reject));
window.renderBatch = async list => {
  const grid = document.getElementById('grid');
  grid.innerHTML = '';
  const stats = [];
  for (const item of list) {
    const figure = document.createElement('figure');
    figure.style.cssText = 'margin:0;background:#241d15;border:1px solid #3b3022;border-radius:4px;padding:4px;text-align:center';
    const caption = document.createElement('figcaption');
    caption.style.cssText = 'font-size:11px;line-height:1.3;margin-top:2px';
    figure.appendChild(caption);
    grid.appendChild(figure);
    const entry = {code: item.code, category: item.category, verdict: 'ERRO', meshes: 0, vertices: 0, triangles: 0, textured: 0, textureFailures: 0, size: null, error: ''};
    try {
      const gltf = await load('/glb/' + item.code + '/ground.glb');
      const scene = new THREE.Scene();
      scene.add(new THREE.HemisphereLight(0xffffff, 0x443322, 2.2));
      const key = new THREE.DirectionalLight(0xffffff, 2.2);
      key.position.set(1, 2, 1.5);
      scene.add(key);
      scene.add(gltf.scene);
      gltf.scene.traverse(object => {
        if (!object.isMesh) return;
        if (FIX) for (const material of Array.isArray(object.material) ? object.material : [object.material]) { material.side = THREE.DoubleSide; material.alphaTest = 0.5; material.needsUpdate = true; }
        entry.meshes++;
        const geometry = object.geometry;
        const position = geometry.attributes.position;
        entry.vertices += position ? position.count : 0;
        entry.triangles += geometry.index ? geometry.index.count / 3 : (position ? position.count / 3 : 0);
        for (const material of Array.isArray(object.material) ? object.material : [object.material]) {
          if (!material.map) continue;
          entry.textured++;
          if (!material.map.image || !material.map.image.width) entry.textureFailures++;
        }
      });
      const box = new THREE.Box3().setFromObject(gltf.scene);
      const size = box.getSize(new THREE.Vector3());
      const center = box.getCenter(new THREE.Vector3());
      const maxDim = Math.max(size.x, size.y, size.z);
      entry.size = [size.x, size.y, size.z].map(value => Number(value.toFixed(3)));
      const camera = new THREE.PerspectiveCamera(35, 1, 0.01, 1e6);
      const distance = (maxDim / (2 * Math.tan(THREE.MathUtils.degToRad(17.5)))) * 1.3 || 1;
      camera.position.set(center.x + distance * 0.7, center.y + distance * 0.8, center.z + distance * 0.7);
      camera.lookAt(center);
      renderer.render(scene, camera);
      const img = document.createElement('img');
      img.src = renderer.domElement.toDataURL('image/png');
      img.width = 128;
      img.height = 128;
      figure.insertBefore(img, caption);
      if (entry.vertices === 0 || !Number.isFinite(maxDim) || maxDim <= 0) entry.verdict = 'SEM_GEOMETRIA';
      else if (entry.textureFailures > 0) entry.verdict = 'TEXTURA_FALHOU';
      else if (maxDim < 1e-3 || maxDim > 1e5) entry.verdict = 'ESCALA_ESTRANHA';
      else entry.verdict = 'OK';
    } catch (error) {
      entry.error = String(error && error.message ? error.message : error).slice(0, 200);
    }
    const badge = entry.verdict === 'OK' ? '#7fbf6a' : '#d9694f';
    caption.innerHTML = '<b>' + item.code + '</b> · ' + item.category + '<br><span style="color:' + badge + '">' + entry.verdict + '</span><br>v ' + entry.vertices + ' · tex ' + entry.textured + (entry.error ? '<br><span style="color:#d9694f">' + entry.error + '</span>' : '');
    stats.push(entry);
  }
  return stats;
};
window.ready = true;
</script></body></html>`;

const server = http.createServer((req, res) => {
  const url = decodeURIComponent(req.url.split('?')[0]);
  if (url === '/') { res.writeHead(200, {'Content-Type': 'text/html; charset=utf-8'}); res.end(PAGE); return; }
  let file = null;
  if (url.startsWith('/three/')) file = path.join(root, 'node_modules', 'three', url.slice('/three/'.length));
  else if (url.startsWith('/glb/')) file = path.join(root, 'generated-assets', 'items', url.slice('/glb/'.length));
  if (!file) { res.writeHead(404); res.end(); return; }
  const resolved = path.resolve(file);
  const allowed = [path.join(root, 'node_modules', 'three'), path.join(root, 'generated-assets', 'items')];
  if (!allowed.some(base => resolved.startsWith(base))) { res.writeHead(403); res.end(); return; }
  fs.readFile(resolved, (error, data) => {
    if (error) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, {'Content-Type': TYPES[path.extname(resolved)] ?? 'application/octet-stream'});
    res.end(data);
  });
});

await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const port = server.address().port;
const browser = await chromium.launch({headless: true, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']});
const all = [];
try {
  const page = await browser.newPage({viewport: {width: 1500, height: 900}});
  page.on('pageerror', error => console.log('pageerror:', error.message.slice(0, 200)));
  await page.goto(`http://127.0.0.1:${port}/`, {waitUntil: 'load'});
  await page.waitForFunction(() => window.ready === true, null, {timeout: 60000});
  let sheet = 0;
  for (let start = 0; start < items.length; start += BATCH) {
    const batch = items.slice(start, start + BATCH);
    const stats = await page.evaluate(list => window.renderBatch(list), batch);
    // auditoria das texturas embutidas (tools/audit-ground-textures.mjs): textura vazia ou fundo branco opaco reprova
    for (const row of stats) if (row.verdict === 'OK' && textureAudit[row.code] && textureAudit[row.code].verdict !== 'OK') row.verdict = textureAudit[row.code].verdict;
    all.push(...stats);
    sheet++;
    const name = `sheet-${String(sheet).padStart(2, '0')}.png`;
    await page.locator('#grid').screenshot({path: path.join(outDir, name)});
    console.log(`${name}: ${stats.length} itens, OK=${stats.filter(s => s.verdict === 'OK').length}`);
  }
} finally {
  await browser.close();
  server.close();
}

const summary = {};
for (const row of all) { const key = `${row.category}|${row.verdict}`; summary[key] = (summary[key] ?? 0) + 1; }
const report = {schema: 'GROUND_MODEL_VISUAL_VALIDATION_V1', date: new Date().toISOString(), total: all.length, summary, results: all};
fs.writeFileSync(path.join(outDir, 'ground-visual-validation.json'), JSON.stringify(report, null, 1));
console.log(JSON.stringify({total: all.length, summary}, null, 1));
