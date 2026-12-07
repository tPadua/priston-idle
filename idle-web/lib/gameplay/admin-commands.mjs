// Comandos de administrador do mundo local. Funções puras: a conta admin é verificada no servidor
// (lib/local-accounts.ts); aqui só se interpreta o texto e se aplica a mudança no personagem.
import {SOURCE_EXP_LEVEL_THRESHOLDS, SOURCE_CHARACTER_LEVEL_MAX} from './experience-source.mjs';

export const ADMIN_HELP = [
  '/gold <n> — define o ouro',
  '/addgold <n> — soma ouro (negativo tira)',
  '/level <n> — define o nível (EXP vai para o piso do nível)',
  '/exp <n> — define a EXP total',
  '/points <n> — soma pontos de atributo',
  '/give <CÓDIGO> [qtd] — dá item (ex.: /give WA101 1)',
  '/take <CÓDIGO> [qtd] — tira item',
  '/equip <CÓDIGO> — equipa sem checar requisito',
  '/quest reset — apaga as missões (Quest_10State e baixo nível)',
  '/help — lista os comandos',
];

const INT_MAX = 2_000_000_000;

function integer(text, {min, max}) {
  if (!/^-?\d+$/.test(text ?? '')) return null;
  const value = Number(text);
  return Number.isSafeInteger(value) && value >= min && value <= max ? value : null;
}

/** Interpreta um comando. Retorna {type, ...} ou {error}. */
export function parseAdminCommand(input) {
  const text = String(input ?? '').trim();
  if (!text.startsWith('/')) return {error: 'Comando começa com /. Use /help.'};
  const [name, ...args] = text.slice(1).split(/\s+/);
  switch (name.toLowerCase()) {
    case 'help': return {type: 'help'};
    case 'gold': {
      const value = integer(args[0], {min: 0, max: INT_MAX});
      return value === null ? {error: 'Uso: /gold <n> (0 ou mais).'} : {type: 'gold', value};
    }
    case 'addgold': {
      const value = integer(args[0], {min: -INT_MAX, max: INT_MAX});
      return value === null ? {error: 'Uso: /addgold <n>.'} : {type: 'addgold', value};
    }
    case 'level': {
      const value = integer(args[0], {min: 1, max: SOURCE_CHARACTER_LEVEL_MAX});
      return value === null ? {error: `Uso: /level <n> (1 a ${SOURCE_CHARACTER_LEVEL_MAX}).`} : {type: 'level', value};
    }
    case 'exp': {
      const value = integer(args[0], {min: 0, max: Number.MAX_SAFE_INTEGER});
      return value === null ? {error: 'Uso: /exp <n>.'} : {type: 'exp', value};
    }
    case 'points': {
      const value = integer(args[0], {min: -INT_MAX, max: INT_MAX});
      return value === null ? {error: 'Uso: /points <n>.'} : {type: 'points', value};
    }
    case 'give':
    case 'take': {
      const code = (args[0] ?? '').toUpperCase();
      const qty = args[1] === undefined ? 1 : integer(args[1], {min: 1, max: 9999});
      if (!/^[A-Z0-9]{3,16}$/.test(code) || qty === null) return {error: `Uso: /${name.toLowerCase()} <CÓDIGO> [qtd].`};
      return {type: name.toLowerCase(), code, qty};
    }
    case 'equip': {
      const code = (args[0] ?? '').toUpperCase();
      return /^[A-Z0-9]{3,16}$/.test(code) ? {type: 'equip', code} : {error: 'Uso: /equip <CÓDIGO>.'};
    }
    case 'quest':
      return args[0]?.toLowerCase() === 'reset' ? {type: 'questReset'} : {error: 'Uso: /quest reset.'};
    default:
      return {error: `Comando desconhecido: /${name}. Use /help.`};
  }
}

/** Nível -> EXP mínima do nível (piso da tabela do source). */
export function expFloorForLevel(level) {
  return SOURCE_EXP_LEVEL_THRESHOLDS[level - 1];
}

/**
 * Aplica um comando parseado a um personagem. `addItem` e `removeItem` recebem o inventário e devolvem o novo
 * (ou null se a remoção não for possível). Retorna {character, message} ou {error}.
 */
export function applyAdminCommand(character, command, {addItem, removeItem, equipItem, knownItem}) {
  if (command.error) return {error: command.error};
  switch (command.type) {
    case 'help': return {character, message: ADMIN_HELP.join(' · ')};
    case 'gold': return {character: {...character, gold: command.value}, message: `Ouro: ${command.value}`};
    case 'addgold': {
      const gold = Math.min(INT_MAX,Math.max(0, character.gold + command.value));
      return {character: {...character, gold}, message: `Ouro: ${gold}`};
    }
    case 'level': {
      const exp = expFloorForLevel(command.value);
      return {character: {...character, level: command.value, exp}, message: `Nível ${command.value} (EXP ${exp})`};
    }
    case 'exp': {
      let level=1;while(level<SOURCE_CHARACTER_LEVEL_MAX&&SOURCE_EXP_LEVEL_THRESHOLDS[level]<=command.value)level++;
      return {character: {...character,level,exp: command.value}, message: `EXP: ${command.value} · Nível ${level}`};
    }
    case 'points': {
      const statePoints = Math.max(0, character.statePoints + command.value);
      return {character: {...character, statePoints}, message: `Pontos de atributo: ${statePoints}`};
    }
    case 'give': {
      if (!knownItem(command.code)) return {error: `Item desconhecido: ${command.code}.`};
      return {character: {...character, inventory: addItem(character.inventory, command.code, command.qty)}, message: `+${command.qty} ${command.code}`};
    }
    case 'take': {
      const inventory = removeItem(character.inventory, command.code, command.qty);
      if (!inventory) return {error: `Você não tem ${command.qty} ${command.code} na bolsa.`};
      return {character: {...character, inventory}, message: `-${command.qty} ${command.code}`};
    }
    case 'equip': {
      if (!knownItem(command.code)) return {error: `Item desconhecido: ${command.code}.`};
      const inventory = equipItem(character.inventory, command.code);
      if (!inventory) return {error: `${command.code} não está na bolsa ou não é equipável.`};
      return {character: {...character, inventory}, message: `Equipado: ${command.code}`};
    }
    case 'questReset': return {character: {...character, quest: null, lowQuests: undefined,pwebWelcome:undefined}, message: 'Missões apagadas.'};
    default: return {error: 'Comando não suportado.'};
  }
}
