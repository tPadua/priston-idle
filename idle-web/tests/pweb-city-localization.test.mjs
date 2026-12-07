import test from 'node:test';
import assert from 'node:assert/strict';
import {register} from 'node:module';

register(new URL('./pweb-typescript-extension-loader.mjs',import.meta.url),import.meta.url);
const {localizeGameTextPtBr,npcNamePtBr}=await import('../lib/ui/localization-pt-br.ts');

test('Pillai keeps its canonical spelling in the PWeb NPC and tutorial presentation',()=>{
  assert.equal(npcNamePtBr('pweb-21111','Miscellaneous Store, Pillia'),'Loja de Variedades de Pillai');
  assert.equal(localizeGameTextPtBr('Fale com a loja de Pillai (Pillia)'),'Fale com a loja de Pillai (Pillai)');
  assert.equal(localizeGameTextPtBr('Miscellaneous Store, Pillia em Pillai'),'Loja de Variedades de Pillai em Pillai');
});
