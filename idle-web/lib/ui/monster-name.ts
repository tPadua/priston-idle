import names from './pweb-monster-names.json';
import {localizeGameTextPtBr} from './localization-pt-br';
const SOURCE_NAME_PT_BR:Readonly<Record<string,string>>=Object.freeze({
  '16_mutanttree.inf':'Árvore Mutante','17_hauntingmaple.inf':'Árvore Assombrada',
  '28_devilishtree.inf':'Árvore Diabólica','28_plantlord.inf':'Senhor das Plantas',
  '8_bigghost.inf':'Fantasma Gigante',
});
/**
 * Nome legível do monstro para o jogador.
 * O `name` dos spawns do servidor vem em coreano; o id do .inf traz o nome do arquivo (ex.: "5_MushroomGhost.inf"),
 * que vira "Mushroom Ghost". Sem spawn, usa o slug do pacote sem o prefixo técnico "mon".
 */
export function monsterNameFromId(monsterId: string | null | undefined): string | null {
  if (!monsterId) return null;
  const published=(names.byMonsterId as Record<string,string>)[monsterId];if(published)return localizeGameTextPtBr(published);
  const file = monsterId.split(/[\\/]/).pop() ?? '';
  if(SOURCE_NAME_PT_BR[file.toLowerCase()])return SOURCE_NAME_PT_BR[file.toLowerCase()];
  const base = file.replace(/\.inf$/i, '').replace(/^\d+_/, '').trim();
  if (!base) return null;
  const spaced = base.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/[_-]+/g, ' ').replace(/\s+/g, ' ').trim();
  return localizeGameTextPtBr(spaced
    .split(' ')
    .map(word => (word === word.toUpperCase() && word.length > 1 ? word.charAt(0) + word.slice(1).toLowerCase() : word.charAt(0).toUpperCase() + word.slice(1)))
    .join(' '));
}

/** Use the captured PWeb display name for public `dn-monster-*` identities; those IDs are not Original `.inf` paths. */
export function monsterNameFromSpawn(spawn:{monsterId:string;pwebMonsterId?:string;name?:string}|null|undefined):string|null{
  if(!spawn)return null;
  if(spawn.pwebMonsterId&&spawn.monsterId===spawn.pwebMonsterId&&spawn.name?.trim())return localizeGameTextPtBr(spawn.name);
  return monsterNameFromId(spawn.monsterId);
}

export function monsterNameFromSlug(slug: string): string {
  const published=(names.bySlug as Record<string,string>)[slug.toLowerCase()];if(published)return localizeGameTextPtBr(published);
  const clean = slug.replace(/^mon(?=[a-z])/i, '').replace(/[-_]+/g, ' ').trim();
  return localizeGameTextPtBr(clean.charAt(0).toUpperCase() + clean.slice(1));
}

export function monsterNameFromPackage(slug:string,pkg?:string):string{
  return localizeGameTextPtBr(pkg?(names.byPackage as Record<string,string>)[`${slug}/${pkg}`.toLowerCase()]??monsterNameFromSlug(slug):monsterNameFromSlug(slug));
}
