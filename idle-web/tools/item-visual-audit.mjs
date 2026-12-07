// Auditoria somente leitura: para cada item do game-data/items.json diz se já tem modelo gerado,
// se o source tem o modelo de drop, se está excluído e qual é o status (VALIDADO / PENDENTE / LACUNA / EXCLUÍDO).
// Não escreve em generated-assets. Saída: game-data/item-visual-status.json e .csv.
// Uso: node tools/item-visual-audit.mjs
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const repo = path.resolve(root, '..');
const items = JSON.parse(fs.readFileSync(path.join(root, 'game-data', 'items.json'), 'utf8'));
const generatedRoot = path.join(root, 'generated-assets', 'items');
const dropRoot = path.join(repo, 'bin', 'Client', 'image', 'Sinimage', 'Items', 'DropItem');
const exclusions = new Set(JSON.parse(fs.readFileSync(path.join(repo, 'tools', 'asset-research', 'output', 'item-mass-conversion-exclusions.json'), 'utf8')).items.map(entry => entry.item));

const generated = new Set(fs.existsSync(generatedRoot) ? fs.readdirSync(generatedRoot, {withFileTypes: true}).filter(entry => entry.isDirectory()).map(entry => entry.name) : []);
const dropModels = new Set();
if (fs.existsSync(dropRoot)) for (const file of fs.readdirSync(dropRoot)) {
  const match = /^it([a-z]{2}\d{3})\.(smd|ase)$/i.exec(file);
  if (match) dropModels.add(match[1].toUpperCase());
}

const rows = items.map(item => {
  const code = item.code;
  const hasGenerated = generated.has(code);
  const hasGround = hasGenerated && fs.existsSync(path.join(generatedRoot, code, 'ground.glb'));
  const hasEquipped = hasGenerated && fs.existsSync(path.join(generatedRoot, code, 'equipped.glb'));
  const sourceModel = dropModels.has(code);
  let status;
  if (exclusions.has(code)) status = 'EXCLUIDO';
  else if (hasGround) status = 'PENDENTE_VALIDACAO_VISUAL';
  else if (sourceModel) status = 'PENDENTE_CONVERSAO';
  else status = 'LACUNA_SEM_MODELO_NO_SOURCE';
  return {code, name: item.name, category: item.category, hasGround, hasEquipped, sourceModel, excluded: exclusions.has(code), status};
});

const summary = rows.reduce((acc, row) => { acc[row.status] = (acc[row.status] ?? 0) + 1; return acc; }, {});
fs.writeFileSync(path.join(root, 'game-data', 'item-visual-status.json'), JSON.stringify({schema: 'ITEM_VISUAL_STATUS_V1', total: rows.length, summary, items: rows}, null, 1));
const csv = ['code,name,category,hasGround,hasEquipped,sourceModel,excluded,status', ...rows.map(row => [row.code, JSON.stringify(row.name), row.category, row.hasGround, row.hasEquipped, row.sourceModel, row.excluded, row.status].join(','))];
fs.writeFileSync(path.join(root, 'game-data', 'item-visual-status.csv'), csv.join('\n') + '\n');
console.log(JSON.stringify({total: rows.length, summary}, null, 1));
