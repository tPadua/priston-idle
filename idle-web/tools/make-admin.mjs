// Torna uma conta local administradora. Não cria senha: a conta precisa existir (criada pela tela de login).
// Uso: node tools/make-admin.mjs <usuario>
import {readFileSync, writeFileSync, renameSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const file = path.join(root, '.local-data', 'accounts.json');
const username = (process.argv[2] ?? '').toLowerCase();
if (!username) {
  console.error('Uso: node tools/make-admin.mjs <usuario>');
  process.exit(1);
}
const store = JSON.parse(readFileSync(file, 'utf8'));
const account = store.accounts?.[username];
if (!account) {
  console.error(`Conta "${username}" não existe em ${file}. Crie a conta pela tela de login primeiro.`);
  process.exit(1);
}
account.role = 'admin';
const tmp = `${file}.${process.pid}.tmp`;
writeFileSync(tmp, JSON.stringify(store, null, 2), 'utf8');
renameSync(tmp, file);
console.log(`Conta "${username}" agora é administradora.`);
