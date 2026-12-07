import pwebSource from '../../game-data/pweb-localization-source.json';
import pwebItemNames from '../../game-data/pweb-item-names-pt-br.json';

/** Camada de apresentação: preserva os nomes técnicos e o snapshot PWeb originais. */
export const CLASS_NAME_PT_BR: Readonly<Record<string,string>> = Object.freeze({
  fighter:'Guerreiro', mechanician:'Mecânico', archer:'Arqueira', pikeman:'Pike',
  knight:'Cavaleiro', atalanta:'Atalanta', priestess:'Sacerdotisa', magician:'Mago',
});

const MAP_NAMES: Readonly<Record<string,string>> = Object.freeze(Object.fromEntries(
  (pwebSource.stages as {slug:string;name:string}[]).map(stage=>[stage.slug,stage.slug==='fore-3'?'Mata das Acácias':stage.name]),
));
export function mapNamePtBr(slug:string,fallback?:string|null):string{return MAP_NAMES[slug]??fallback??slug;}

const NPC_NAMES: Readonly<Record<string,string>> = Object.freeze({
  'Adventurer Jin':'Aventureiro Jin','Adventurer Skadi':'Aventureira Skadi',
  'Andarilho perdido':'Andarilho Perdido',
  'Arcane Moriph':'Moriph Arcano','Bless Castle Controls':'Controles do Castelo Bless',
  'Bless Castle Guard':'Guarda do Castelo Bless','Bridge Guard':'Guarda da Ponte',
  'Cave Guard':'Guarda da Caverna','Centro Comercial, Lynn':'Loja de Variedades, Lynn',
  'Clever Daemon':'Daemon Sábio','Clériga do Templo':'Clériga do Templo',
  'Desert Guard':'Guarda do Deserto','Donate MP':'Doar via Mercado Pago','Force Master':'Mestre das Forças',
  'Dungeon Keeper':'Guardião da Masmorra','Eura Guard':'Guarda de Eura',
  'Eura Warehouse Keeper':'Guardiã do Armazém de Eura','Event Girl':'Mensageira de Eventos',
  'Eventos & Recompensas':'Eventos e Recompensas','Good boy, Longbo':'Longbo, o bom garoto',
  'Guide Ran':'Guia Ran','Helper Pria':'Ajudante Pria','Helper Stonia':'Ajudante Stonia',
  'Helper Tairee':'Ajudante Tairee','Hunter Owen':'Caçador Owen',
  'Inventor of Warpgate':'Inventor do Portal Dimensional','Lauren store':'Loja Lauren',
  'Loja mágica, 2ª Filial':'Loja Mágica, 2ª Filial',
  'LoneWanderer':'Andarilho Solitário','MarketPlace':'Mercado','Miscellaneous Store':'Loja de Variedades',
  'Miscellaneous Store, Byant':'Loja de Variedades, Byant','Miscellaneous Store, Lynn':'Loja de Variedades, Lynn',
  'Miscellaneous Store, Pillia':'Loja de Variedades de Pillai','Messenger Ian':'Mensageiro Ian',
  'Messenger Rucia':'Mensageira Rucia','Navisko Guard':'Guarda de Navisko',
  'Mestre dos Clans':'Mestre dos Clãs','Newter, o Sabio':'Newter, o Sábio',
  'Phillai Guard':'Guarda de Pillai','Pillai Guard':'Guarda de Pillai',
  'Pitchman Dela':'Vendedor Dela','Precious Item Shop':'Loja de Itens Raros',
  'Royalmage Ray':'Mago Real Ray','Ruinen Kiosk':'Quiosque de Ruinen',
  'Salon, a artesa':'Artesão Shalon','Secretary Karina':'Secretária Karina',
  'Smelting Master Arad':'Mestre de Fundição Arad','Steward Anders':'Mordomo Anders',
  'Teleport BC':'Teleporte para o Castelo Bless','Warehouse Dunkun':'Armazém Dunkun',
  'Warehouse Keeper, Lavendar':'Guardiã do Armazém, Lavendar',
  'Warehouse keeper, Arent':'Vigia Arent','Warehouse keeper, Omidor':'Vigia Omidor',
});

const NPC_NAMES_BY_ID: Readonly<Record<string,string>> = Object.freeze(Object.fromEntries(
  (pwebSource.stages as {npcs:{id:number;name:string}[]}[]).flatMap(stage=>stage.npcs.map(npc=>[
    String(npc.id),NPC_NAMES[npc.name]??npc.name,
  ])),
));
export function npcNamePtBr(id:string,fallback?:string|null):string{
  const publicId=id.match(/^pweb-(\d+)$/)?.[1];
  if(publicId&&NPC_NAMES_BY_ID[publicId])return NPC_NAMES_BY_ID[publicId];
  const name=fallback?.trim();
  if(name&&NPC_NAMES[name])return NPC_NAMES[name];
  if(name&&/[ᄀ-ᇿ㄰-㆏가-힯]/.test(name))return 'Morador';
  return name||id;
}

const TERM_TRANSLATIONS: readonly [string,string][] = Object.freeze([
  ['Adventurer Skadi','Aventureira Skadi'],['Adventurer Jin','Aventureiro Jin'],
  ['Desert Guard','Guarda do Deserto'],['Donate MP','Doar via Mercado Pago'],
  ['Inventor of Warpgate','Inventor do Portal Dimensional'],['Warehouse keeper, Arent','Vigia Arent'],
  ['Warehouse Keeper, Lavendar','Guardiã do Armazém, Lavendar'],['Miscellaneous Store, Byant','Loja de Variedades, Byant'],
  ['Miscellaneous Store, Lynn','Loja de Variedades, Lynn'],['Miscellaneous Store, Pillia','Loja de Variedades de Pillai'],
  ['Pillia','Pillai'],
  ['Miscellaneous Store','Loja de Variedades'],
  ['Pitchman Dela','Vendedor Dela'],['Helper Stonia','Ajudante Stonia'],['Helper Tairee','Ajudante Tairee'],
  ['Helper Pria','Ajudante Pria'],['Hunter Owen','Caçador Owen'],['Bridge Guard','Guarda da Ponte'],
  ['Cave Guard','Guarda da Caverna'],['Dungeon Keeper','Guardião da Masmorra'],['Navisko Guard','Guarda de Navisko'],
  ['Eura Warehouse Keeper','Guardiã do Armazém de Eura'],['Force Master','Mestre das Forças'],
  ['Iron Fist','Punhos de Aço'],['Mountain','Montanha'],
  ['Royalmage Ray','Mago Real Ray'],['LoneWanderer','Andarilho Solitário'],['Clever Daemon','Daemon Sábio'],
  ['Ghost','Fantasma'],['Minigue Silver','Minigue Prateado'],['Minigue','Minigue'],['Mutant Tree','Árvore Mutante'],
  ['Haunting Maple','Árvore Assombrada'],['Devilish Tree','Árvore Diabólica'],['PlantLord','Senhor das Plantas'],
  ['Hobgoblin','Duende Macabro'],['King Hopy','Rei Hopi'],['Head Cutter','Decapitador'],['Stone Giant','Gigante de Pedra'],
  ['Stone Golem','Golem de Pedra'],['Hellhound','Cão Infernal'],['Fire Worm','Verme de Fogo'],
  ['Mummy','Múmia'],['Dark Mage','Mago Negro'],['Dark Guard','Guardião Negro'],
  ['Goblin','Duende'],['Muffin','Muffin'],['Hopi','Hopi'],['Coelho','Coelho'],
]);
const TERM_PATTERN=new RegExp(TERM_TRANSLATIONS.map(([from])=>from.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).sort((a,b)=>b.length-a.length).join('|'),'gi');
const TERM_LOOKUP=new Map(TERM_TRANSLATIONS.map(([from,to])=>[from.toLocaleLowerCase('pt-BR'),to]));
export function localizeGameTextPtBr(text:string):string{
  return text.replace(TERM_PATTERN,match=>TERM_LOOKUP.get(match.toLocaleLowerCase('pt-BR'))??match);
}

const ITEM_NAMES_PT_BR = pwebItemNames.items as Readonly<Record<string,{sourceName:string;ptBr:string}>>;
/** Nome de apresentação pt-BR por código; os catálogos-fonte permanecem intactos. */
export function itemNamePtBr(code:string,fallback?:string|null):string{
  const localized=ITEM_NAMES_PT_BR[code.toUpperCase()];
  return localized?.ptBr??localizeGameTextPtBr(fallback?.trim()||code);
}

/** Somente falas presentes no pacote local são traduzidas; não substitui texto-fonte ausente. */
export const NPC_DIALOGUE_PT_BR: Readonly<Record<string,readonly string[]>> = Object.freeze({
  'pweb-21022':['Nasci em uma família de viajantes e tenho um irmão gêmeo. Estou fazendo trabalho voluntário na vila durante estes tempos perigosos.'],
  chocolate:['Os monstros roubaram todos os meus chocolates!','Ainda não encontrou os monstros que roubaram meus chocolates?','Traga 7 chocolates e eu lhe darei um presente.'],
  'sanc-guard':['Poucos entram no covil de Kelvezu, que você vê atrás de mim, e conseguem sair vivos.','Kelvezu é um monstro de poder devastador. Com sua defesa atual, você não sairia vivo de lá.','Por enquanto, não é exagero dizer que Kelvezu, dentro do covil, é invencível.'],
  milter:['Esta torre está repleta de espíritos amaldiçoados. Por favor, quebrem a maldição que nos prende...','A maldição de Igolanos é poderosa demais. Será que nunca encontraremos o descanso eterno?'],
  'navisko-warehouse':['Até isso dá trabalho... apareça por aqui só de vez em quando!'],
  npc_hobsanta:['O Natal está chegando. Por que você está andando sozinho?','Distribuir presentes ou não é decisão minha!','Olhe o nariz do Rudolph... ele já não brilha mais.'],
  npc_rudolf:['...','...','...'],
  'ricarden-civilian2':['Ouvi dizer que muitos guerreiros estão comprando armas e armaduras no mercado negro, pagando por fora. Fico tão aflito quando escuto isso... não consigo deixar de me meter!'],
  'ricarden-civilian3':['Ah! Dizem que os monstros estão cada vez mais fortes. Precisamos encontrar um novo jeito de caçar... Como será que vamos fazer?'],
  salon:['Para fabricar itens, você precisa de uma receita e três tipos de runa.','O tipo de runa usado determina qual item será criado; confira a fórmula antes de começar.','Hoje, sou a única pessoa em todo o continente de Priston capaz de criar o item que você deseja.'],
  snowboard:['Olá! Sou Rudolph, ajudante do Papai Noel.','Traga-me os materiais dos sete trajes de Papai Noel e eu lhe darei um presente.','O ganancioso Homem de Neve fugiu levando todos os materiais dos trajes.','Feliz Natal! Ajude-me nesta tarefa e o Papai Noel lhe dará um ótimo presente.'],
});
export function npcDialoguePtBr(id:string,source:readonly string[]):readonly string[]{
  if(NPC_DIALOGUE_PT_BR[id])return NPC_DIALOGUE_PT_BR[id];
  return source.map(line=>/[ᄀ-ᇿ㄰-㆏가-힯]/.test(line)?'Fala original ainda sem tradução validada.':localizeGameTextPtBr(line));
}
