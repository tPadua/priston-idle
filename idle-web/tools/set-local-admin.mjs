// Execute com o servidor local encerrado para evitar disputa com a fila em memória.
import fs from 'node:fs';import path from 'node:path';
const username=process.argv[2]?.toLowerCase(),revoke=process.argv.includes('--revoke');
if(!username||!/^[a-z0-9_]{3,17}$/.test(username))throw new Error('Uso: node tools/set-local-admin.mjs USUARIO [--revoke]');
const file=path.resolve('.local-data/accounts.json'),store=JSON.parse(fs.readFileSync(file,'utf8'));
if(!Object.hasOwn(store.accounts,username))throw new Error('Conta local não encontrada. Crie a conta pelo jogo primeiro.');
fs.copyFileSync(file,`${file}.admin-backup-${Date.now()}`);
if(revoke)delete store.accounts[username].role;else store.accounts[username].role='admin';
const temp=`${file}.${process.pid}.tmp`;fs.writeFileSync(temp,JSON.stringify(store,null,2));fs.renameSync(temp,file);
console.log(`${username}: ${revoke?'admin revogado':'admin concedido'}. Entre novamente no jogo.`);
