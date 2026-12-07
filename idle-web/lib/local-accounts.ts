import {randomBytes, randomInt, scryptSync, timingSafeEqual} from 'node:crypto';
import {mkdir, readFile, rename, writeFile} from 'node:fs/promises';
import path from 'node:path';
import {applySourceExperienceAward, calculateSourceSinglePlayerMonsterExperience} from './gameplay/experience-source.mjs';
import {sourceRespawnPenalty} from './gameplay/death-source.mjs';
import {calculateSourceSellPrice,rollSourceDurability} from './gameplay/repair-source.mjs';
import {supportsOriginalEquipmentRepair} from './gameplay/npc-shop-services.mjs';
import {equippedLimit, isEquippableCategory} from './gameplay/item-equip-rules.mjs';
import {findClassSkill,skillLearningCheck,skillPlan} from './gameplay/class-skills.mjs';
import {acceptLowQuest, recordLowQuestKill, turnInLowQuest,validateLowQuestEligibility} from './gameplay/low-level-quests-source.mjs';
import {QUEST_10_STATE, recordQuestKill, startQuest, talkToRay, turnInQuest} from './gameplay/quest-source.mjs';
import {SOURCE_JOBS, levelUpGrants} from './gameplay/player-stats-source.mjs';
import {
  LOCAL_CLASS_IDS,
  LOCAL_FACE_COUNT,
  LOCAL_MAX_CHARACTERS,
  LOCAL_STARTER_KIT,
  createLocalStarterKit,
  LOCAL_STARTING_GOLD,
  LOCAL_STAT_KEYS,
  LOCAL_GENDERS,
  LOCAL_TRIBES,
  type LocalAttributes,
  type LocalCharacter,
  type LocalClassId,
  type LocalInventoryItem,
  type LocalStatKey,
  type LocalGender,
  type LocalTribe,
} from './local-character-rules';
import {readFileSync} from 'node:fs';
import {equipmentBonuses} from './gameplay/equipment-source.mjs';
import {V02_LOCAL_GAMEPLAY_CONFIG, getV02LocalBuyPrice, getV02LocalSellPrice} from './playable-v01/playable-v02-local-gameplay';
import {applyAdminCommand, parseAdminCommand} from './gameplay/admin-commands.mjs';
import {transferWarehouse} from './gameplay/warehouse.mjs';
import {advancePwebTutorial,completePwebTutorial,createPwebTutorialState,currentPwebTutorial,selectTutorial,PWEB_INITIAL_TUTORIAL,PWEB_TUTORIAL_MAP_BY_STAGE} from './gameplay/pweb-initial-tutorial.mjs';
import {SOURCE_EXP_LEVEL_THRESHOLDS} from './gameplay/experience-source.mjs';
import {acceptPwebWorldQuest,advancePwebWorldQuests,gatePwebQuestOnlyDrops,loadPwebWorldQuest,pwebClassPromotionTarget,pwebQuestOnlyDropCodes,pwebQuestOnlyItemCodes,pwebQuestScopedEventDrop,pwebWorldQuestTurnInItems,turnInPwebWorldQuest} from './gameplay/pweb-world-quests.mjs';
import {getPWebWorldMinuteOfDay} from './gameplay/pweb-world-clock-server';
import {crystalSummonProfile} from './gameplay/crystal-summon.mjs';
import {applySourceRepair} from './gameplay/repair-source.mjs';
import {rollSourcePotionRestore} from './gameplay/potion-source.mjs';
import pwebNpcServices from '../game-data/pweb-npc-services.json';
import pilaiMerchant from '../public/data/npcs/pweb-21111.json';
import pilaiWarehouse from '../public/data/npcs/pweb-21196.json';
import pwebEventQuestDrops from '../game-data/pweb-event-quest-drops.json';
import pilaiMaster from '../public/data/npcs/pweb-21200.json';

// Contas e personagens LOCAIS (um arquivo JSON na pasta do projeto). Não são o banco do servidor Priston:
// servem para testar o fluxo de login, seleção e criação de personagem sem servidor de jogo.

// Personagens gravados antes dos atributos existirem não têm esses campos; `normalizeCharacter` os completa.
type StoredCharacter = Omit<LocalCharacter, 'attributes' | 'statePoints' | 'skillPoints' | 'skillPoints4' | 'inventory' | 'gold'> &
  Partial<Pick<LocalCharacter, 'attributes' | 'statePoints' | 'skillPoints' | 'skillPoints4' | 'inventory' | 'gold'>>;

type ItemRecord = {code: string; name: string; category: string; subtype?: string;requirements?:Record<string,number>;pweb?:{restore?:Record<string,number[]>;price?:number;durability?:number[]};original?:{price:number|null;durability:number[]|null;sourceFile:string}; stats?: {attackSpeed?: number | null; critical?: number}; statRanges: {attack?: number[]; defense?: number[]; attackRating?: number[]}};
type CrystalSummonProfile = {ok:true;itemCode:string;kind:string;name:string;petLevel:number;damage:number[];attackRating:number;defence:number;maxHp:number;absorption:number;attackRange:number;durationMs:number}|{ok:false;error:string;requiredLevel?:number};
let itemTable: Map<string, ItemRecord> | null = null;

// Dados de itens do source (game-data/items.json), lidos uma vez no servidor.
function getItem(code: string): ItemRecord | undefined {
  if (!itemTable) {
    const records = JSON.parse(readFileSync(path.join(/*turbopackIgnore: true*/ process.cwd(), 'game-data', 'item-runtime-catalog.json'), 'utf8')) as ItemRecord[];
    const original=JSON.parse(readFileSync(path.join(/*turbopackIgnore: true*/process.cwd(),'game-data','original-item-economy.json'),'utf8')) as {items:{code:string;fileCode:string;price:number|null;durability:number[]|null;sourceFile:string}[]};
    const originalByCode=new Map(original.items.filter(item=>item.code===item.fileCode).map(item=>[item.code,item]));
    itemTable = new Map(records.map(record => [record.code, {...record,original:originalByCode.get(record.code)}]));
  }
  return itemTable.get(code);
}

function sourceDurabilityRange(code:string):number[]|null{
  const item=getItem(code);
  const range=Array.isArray(item?.pweb?.durability)?item.pweb.durability:item?.original?.durability;
  return Array.isArray(range)&&range.length>=2&&Number.isSafeInteger(range[0])&&Number.isSafeInteger(range[1])&&range[0]>=0&&range[1]>=range[0]?range:null;
}

function sourceItemPrice(code:string):number|null{
  const item=getItem(code),price=item?.pweb?.price??item?.original?.price;
  return Number.isSafeInteger(price)&&price!>=0?price!:null;
}

function sourceDurabilityMaximum(code:string):number|null{
  const maximum=sourceDurabilityRange(code)?.[1];return Number.isSafeInteger(maximum)&&maximum!>0?maximum!:null;
}

function normalizeInventory(entries:readonly LocalInventoryItem[],characterId:string):LocalInventoryItem[]{
  const normalized:LocalInventoryItem[]=[];
  entries.forEach((entry,index)=>{
    const maximum=sourceDurabilityMaximum(entry.code);
    if(maximum===null){normalized.push(entry);return;}
    const qty=Math.max(1,Math.min(99,Number.isSafeInteger(entry.qty)?entry.qty:1));
    for(let unit=0;unit<qty;unit++){
      const durability=unit===0&&entry.durability&&Number.isSafeInteger(entry.durability.current)&&Number.isSafeInteger(entry.durability.max)&&entry.durability.max>0
        ?{current:Math.max(0,Math.min(entry.durability.current,entry.durability.max)),max:entry.durability.max}
        :{current:maximum,max:maximum};
      normalized.push({code:entry.code,qty:1,equipped:entry.equipped,instanceId:entry.instanceId&&unit===0?entry.instanceId:`${characterId}:${index}:${unit}:${entry.code}`,durability});
    }
  });
  return normalized;
}

/** Equipamento efetivo e lista de itens, para a tela. Sem item válido, o slot fica vazio. */
function summarizeInventory(inventory: readonly LocalInventoryItem[]) {
  const equipped = inventory.filter(entry => entry.equipped).map(entry => ({entry, item: getItem(entry.code)}));
  const weaponItem = equipped.find(({item}) => item?.category === 'WEAPON')?.item;
  const armorItem = equipped.find(({item}) => item?.category === 'ARMOR')?.item;
  const bonuses = equipmentBonuses({
    weaponAttackRange: weaponItem?.statRanges.attack,
    weaponAttackRatingRange: weaponItem?.statRanges.attackRating,
    weaponCritical: weaponItem?.stats?.critical,
    armorDefenseRange: armorItem?.statRanges.defense,
  }) as {weapon: {min: number; max: number} | null; armorDefence: number; attackRating: number; critical: number};
  return {
    equipment: {weapon: bonuses.weapon, armorDefence: bonuses.armorDefence, attackSpeed: weaponItem?.stats?.attackSpeed ?? 0, weaponClass:weaponItem?.code.startsWith('WM')?3:/^(WS1|WT1)/.test(weaponItem?.code??'')?2:1,twoHand: weaponItem?.subtype === 'ITEM_CLASS_WEAPON_TWO',attackRating:bonuses.attackRating,critical:bonuses.critical},
    items: inventory.map(entry => ({code: entry.code, name: getItem(entry.code)?.name ?? entry.code, category: getItem(entry.code)?.category ?? null, qty: entry.qty, equipped: entry.equipped,instanceId:entry.instanceId,durability:entry.durability,sourcePrice:sourceItemPrice(entry.code)})),
  };
}
export type LocalWarehouse = {gold:number;items:readonly LocalInventoryItem[]};
type StoredAccount = {salt: string; hash: string; characters: StoredCharacter[]; role?: 'admin';warehouse?:LocalWarehouse;warehouseOperations?:{id:string;signature:string}[]};
type StoredFile = {accounts: Record<string, StoredAccount>};

/** Personagem como a tela recebe: os dados gravados mais o equipamento e os itens já resolvidos. */
export type LocalCharacterView = LocalCharacter & ReturnType<typeof summarizeInventory>;
export type LocalAccountView = Readonly<{username: string; characters: readonly LocalCharacterView[]; role?: 'admin';warehouse:LocalWarehouse}>;

const DATA_DIR = process.env.PRISTON_LOCAL_DATA_DIR
  ? path.resolve(/*turbopackIgnore: true*/ process.env.PRISTON_LOCAL_DATA_DIR)
  : path.join(/*turbopackIgnore: true*/ process.cwd(), '.local-data');
const DATA_FILE = path.join(DATA_DIR, 'accounts.json');

function normalizeWarehouse(warehouse:LocalWarehouse|undefined,identity:string):LocalWarehouse{
  const value=warehouse??{gold:0,items:[]};
  return {...value,items:normalizeInventory(value.items,`warehouse:${identity}`).map(item=>({...item,equipped:false}))};
}

const USERNAME_RE = /^[A-Za-z0-9_]{3,17}$/;
const CHARACTER_NAME_RE = /^[A-Za-z0-9]{3,17}$/;

async function readStore(): Promise<StoredFile> {
  try {
    const parsed = JSON.parse(await readFile(DATA_FILE, 'utf8')) as StoredFile;
    return parsed && typeof parsed === 'object' && parsed.accounts ? parsed : {accounts: {}};
  } catch {
    return {accounts: {}};
  }
}

async function writeStore(store: StoredFile): Promise<void> {
  await mkdir(DATA_DIR, {recursive: true});
  const tmp = `${DATA_FILE}.${process.pid}.${randomBytes(6).toString('hex')}.tmp`;
  await writeFile(tmp, JSON.stringify(store, null, 2), 'utf8');
  await rename(tmp, DATA_FILE);
}

// Fila de exclusão: cada mutação do arquivo de contas roda inteira antes da próxima. Sem isso, duas requisições
// que chegam juntas leem o mesmo estado e a segunda escrita apaga a alteração da primeira.
// Regra: uma função travada não chama outra função travada (a fila esperaria a si mesma).
let storeQueue: Promise<unknown> = Promise.resolve();
function exclusive<T>(task: () => Promise<T>): Promise<T> {
  const run = storeQueue.then(task, task);
  storeQueue = run.catch(() => undefined);
  return run;
}

function mutateCharacter(...args: Parameters<typeof mutateCharacterUnlocked>) {
  return exclusive(() => mutateCharacterUnlocked(...args));
}
export function registerAccount(...args: Parameters<typeof registerAccountUnlocked>) {
  return exclusive(() => registerAccountUnlocked(...args));
}
export function awardExperience(...args: Parameters<typeof awardExperienceUnlocked>) {
  return exclusive(() => awardExperienceUnlocked(...args));
}

/** Called only after the local party service verifies membership, proximity and resources. */
export function resurrectLocalAlly(username:string,password:string,casterId:string,targetUsername:string,targetId:string) {
  return exclusive(async()=>{
    const store=await readStore(),account=store.accounts[username.toLowerCase()],targetAccount=store.accounts[targetUsername.toLowerCase()];
    if(!account||!samePassword(password,account))return {ok:false as const,error:'Usuário ou senha incorretos.'};
    const caster=account.characters.find(c=>c.id===casterId),target=targetAccount?.characters.find(c=>c.id===targetId);
    const point=caster?.skillLevels?.SKILL_RESURRECTION??0;
    if(!caster||caster.dead||caster.classId!=='priestess'||point<1||!target||!target.dead||target.id===casterId)return {ok:false as const,error:'Ressurreição indisponível para este alvo.'};
    const chance=[40,47,54,61,67,73,79,84,89,94][Math.min(9,point-1)];
    const revived=randomInt(100)<chance;
    if(revived){targetAccount.characters=targetAccount.characters.map(c=>c.id===target.id?{...c,dead:false,pendingRebirth:false}:c);await writeStore(store);}
    return {ok:true as const,revived};
  });
}
export function createCharacter(...args: Parameters<typeof createCharacterUnlocked>) {
  return exclusive(() => createCharacterUnlocked(...args));
}
export function spendStatPoint(...args: Parameters<typeof spendStatPointUnlocked>) {
  return exclusive(() => spendStatPointUnlocked(...args));
}
export function adminCommand(...args: Parameters<typeof adminCommandUnlocked>) {
  return exclusive(() => adminCommandUnlocked(...args));
}

function hashPassword(password: string, saltHex: string): string {
  return scryptSync(password, Buffer.from(saltHex, 'hex'), 64).toString('hex');
}

function samePassword(password: string, account: StoredAccount): boolean {
  const expected = Buffer.from(account.hash, 'hex');
  const actual = Buffer.from(hashPassword(password, account.salt), 'hex');
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

function initialAttributes(classId: LocalClassId): LocalAttributes {
  return {...SOURCE_JOBS[classId].initialAttributes} as LocalAttributes;
}

function normalizeCharacter(entry: StoredCharacter): LocalCharacter {
  return {
    ...entry,
    changeJob: Number.isSafeInteger(entry.changeJob) ? Math.min(3,Math.max(0,entry.changeJob as number)) : 0,
    attributes: entry.attributes ?? initialAttributes(entry.classId),
    statePoints: entry.statePoints ?? 0,
    skillPoints: entry.skillPoints ?? 0,
    skillPoints4: entry.skillPoints4 ?? 0,
    // personagens antigos ganham o kit inicial na primeira leitura (e ficam gravados na próxima escrita)
    inventory: normalizeInventory(entry.inventory ?? LOCAL_STARTER_KIT.map(item => ({...item})),entry.id),
    gold: entry.gold ?? V02_LOCAL_GAMEPLAY_CONFIG.economy.startingGold,
  };
}

function view(username: string, account: StoredAccount): LocalAccountView {
  return {
    username,
    role: account.role,
    warehouse:normalizeWarehouse(account.warehouse,username.toLowerCase()),
    characters: account.characters.map(entry => {
      const character = normalizeCharacter(entry);
      return {...character, ...summarizeInventory(character.inventory)};
    }),
  };
}

export function validateUsername(username: string): string | null {
  return USERNAME_RE.test(username) ? null : 'Usuário: 3 a 17 letras, números ou _.';
}

export function validatePassword(password: string): string | null {
  return password.length >= 4 && password.length <= 64 ? null : 'Senha: entre 4 e 64 caracteres.';
}

async function registerAccountUnlocked(username: string, password: string): Promise<{ok: true; account: LocalAccountView} | {ok: false; error: string}> {
  const usernameError = validateUsername(username) ?? validatePassword(password);
  if (usernameError) return {ok: false, error: usernameError};
  const store = await readStore();
  const key = username.toLowerCase();
  if (store.accounts[key]) return {ok: false, error: 'Esse usuário já existe.'};
  const salt = randomBytes(16).toString('hex');
  const account: StoredAccount = {salt, hash: hashPassword(password, salt), characters: []};
  store.accounts[key] = account;
  await writeStore(store);
  return {ok: true, account: view(username, account)};
}

export async function loginAccount(username: string, password: string): Promise<{ok: true; account: LocalAccountView} | {ok: false; error: string}> {
  const store = await readStore();
  const account = store.accounts[username.toLowerCase()];
  if (!account || !samePassword(password, account)) return {ok: false, error: 'Usuário ou senha incorretos.'};
  return {ok: true, account: view(username, account)};
}

type MonsterRecord = {id: string; level: number; exp: number};
let monsterTable: Map<string, MonsterRecord> | null = null;

// EXP vem do servidor (monsters.json, derivado do source), nunca do cliente.
async function getMonster(monsterId: string): Promise<MonsterRecord | undefined> {
  if (!monsterTable) {
    const file = path.join(/*turbopackIgnore: true*/ process.cwd(), 'game-data', 'monsters.json');
    const records = JSON.parse(await readFile(file, 'utf8')) as MonsterRecord[];
    monsterTable = new Map(records.map(record => [record.id, record]));
  }
  return monsterTable.get(monsterId);
}

export type MonsterDrop =
  | {kind: 'none'}
  | {kind: 'gold'; amount: number}
  | {kind: 'item'; code: string; name: string};
type PwebEventQuestDropRow=(typeof pwebEventQuestDrops.entries)[number];

/** Evento separado da rolagem comum: o servidor Original executa dwEventItem além do loot normal. */
function rollPwebEventQuestDrop(monsterId:string,pwebMonsterId:string,mapId:number,allowedQuestOnlyCodes:ReadonlySet<string>,states:LocalCharacter['pwebWorldQuests'],minuteOfDay:number):MonsterDrop{
  const scoped=pwebQuestScopedEventDrop(states,{monsterId,pwebMonsterId,mapId,minuteOfDay});
  if(scoped&&allowedQuestOnlyCodes.has(scoped.itemCode)){
    if(randomInt(scoped.total)>=scoped.weight)return {kind:'none'};
    return {kind:'item',code:scoped.itemCode,name:getItem(scoped.itemCode)?.name??scoped.itemCode};
  }
  if(!allowedQuestOnlyCodes.size)return {kind:'none'};
  const normalized=monsterId.replace(/\\/g,'/').toLowerCase();
  const row=(pwebEventQuestDrops.entries as readonly PwebEventQuestDropRow[]).find(entry=>entry.monsterId.toLowerCase()===normalized&&entry.pwebMonsterId===pwebMonsterId&&entry.mapId===mapId);
  if(!row||!allowedQuestOnlyCodes.has(row.itemCode))return {kind:'none'};
  // Source: rand()%100 <= 20. This is 21 outcomes out of 100, as written in the Original server.
  if(row.itemCode==='QT113'&&randomInt(100)>20)return {kind:'none'};
  return {kind:'item',code:row.itemCode,name:getItem(row.itemCode)?.name??row.itemCode};
}

type DropEntry = {weight: number; kind: 'none'} | {weight: number; kind: 'gold'; min: number; max: number} | {weight: number; kind: 'item'; code: string};
let dropTable: Record<string, {total: number; entries: DropEntry[]}> | null = null;

function getDropTable(monsterId: string): {total: number; entries: DropEntry[]} | undefined {
  if (!dropTable) {
    const file = JSON.parse(readFileSync(path.join(/*turbopackIgnore: true*/ process.cwd(), 'game-data', 'monster-drops.json'), 'utf8')) as {monsters: typeof dropTable};
    dropTable = file.monsters ?? {};
  }
  return dropTable[monsterId];
}

/**
 * Uma rolagem por morte, como no source: r em [0, total); cai a entrada cuja faixa acumulada contém r.
 * Pesos e faixas de ouro são os do source (game-data/monster-drops.json); o sorteio usa crypto.randomInt.
 */
function rollMonsterDrop(monsterId: string, allowedQuestOnlyCodes:ReadonlySet<string>=new Set(),sourceEvent?:{mapId:number|null;monsterId:string;pwebMonsterId:string}): MonsterDrop {
  const table = getDropTable(monsterId);
  if (!table || table.total <= 0) return {kind: 'none'};
  const questOnly=pwebQuestOnlyItemCodes();
  const entries=gatePwebQuestOnlyDrops(table.entries,questOnly,allowedQuestOnlyCodes,sourceEvent) as DropEntry[];
  let roll = randomInt(table.total);
  for (const entry of entries) {
    if (roll < entry.weight) {
      if (entry.kind === 'none') return {kind: 'none'};
      if (entry.kind === 'gold') return {kind: 'gold', amount: entry.min + randomInt(Math.max(1, entry.max - entry.min + 1))};
      return {kind: 'item', code: entry.code, name: getItem(entry.code)?.name ?? entry.code};
    }
    roll -= entry.weight;
  }
  return {kind: 'none'};
}

export type AwardResult =
  | {ok: true; account: LocalAccountView; characterId: string; gained: number; levelUp: boolean; drop: MonsterDrop; eventDrop:MonsterDrop}
  | {ok: false; error: string};

/** Dá EXP pela morte de um monstro do campo, com a fórmula do source (modificador por diferença de level). */
async function awardExperienceUnlocked(username: string, password: string, characterId: string, monsterId: string, stageSlug='',pwebMonsterId='',spawnInstanceId=''): Promise<AwardResult> {
  const store = await readStore();
  const account = store.accounts[username.toLowerCase()];
  if (!account || !samePassword(password, account)) return {ok: false, error: 'Usuário ou senha incorretos.'};
  const stored = account.characters.find(entry => entry.id === characterId);
  if (!stored) return {ok: false, error: 'Personagem não encontrado.'};
  const character = normalizeCharacter(stored);
  const monster = await getMonster(monsterId);
  if (!monster) return {ok: false, error: 'Monstro desconhecido.'};

  // os módulos .mjs do source não têm tipos; o status é verificado antes de usar cada campo
  const gain = calculateSourceSinglePlayerMonsterExperience({baseExperience: monster.exp, monsterLevel: monster.level, playerLevel: character.level}) as
    {status: string; finalExperience?: number};
  if (gain.status !== 'SOURCE_EXP_CALCULATED' || typeof gain.finalExperience !== 'number') return {ok: false, error: 'EXP inválida para este monstro.'};
  const applied = applySourceExperienceAward({level: character.level, experience: character.exp, award: gain.finalExperience}) as
    {status: string; newLevel?: number; newExperience?: number; levelUpTriggered?: boolean};
  if (applied.status !== 'EXPERIENCE_APPLIED' || typeof applied.newLevel !== 'number' || typeof applied.newExperience !== 'number') {
    return {ok: false, error: 'Não foi possível aplicar a EXP.'};
  }

  const newLevel = applied.newLevel, newExperience = applied.newExperience;
  // Subir de nível dá pontos de atributo (+5 por nível) e de skill (CheckLevel, sinCharStatus.cpp:1092-1127).
  const grants = levelUpGrants(character.level, newLevel) as {statePoints: number; skillPoints: number; skillPoints4: number};
  const pwebMapId=publicPwebMapId(stageSlug);
  const pwebMinuteOfDay=getPWebWorldMinuteOfDay();
  const questDropCodes=pwebMapId===null?new Set<string>():pwebQuestOnlyDropCodes(character.pwebWorldQuests,{mapId:pwebMapId,monsterId,pwebMonsterId,minuteOfDay:pwebMinuteOfDay});
  const drop = rollMonsterDrop(monsterId,questDropCodes,{mapId:pwebMapId,monsterId,pwebMonsterId});
  const eventDrop=pwebMapId===null?{kind:'none'} as const:rollPwebEventQuestDrop(monsterId,pwebMonsterId,pwebMapId,questDropCodes,character.pwebWorldQuests,pwebMinuteOfDay);
  let pwebTutorial=character.pwebTutorial??createPwebTutorialState();
  const mapId=PWEB_TUTORIAL_MAP_BY_STAGE[stageSlug as keyof typeof PWEB_TUTORIAL_MAP_BY_STAGE]??null;
  const killed=advancePwebTutorial(pwebTutorial,{kind:'kill',mapId,monsterId,tribe:character.tribe,level:newLevel});
  if(killed.changed)pwebTutorial=killed.state;
  // Local loot enters the wallet/bag atomically. Remember every actual receipt, including before kill 3.
  if(drop.kind!=='none'||eventDrop.kind!=='none'){
    const picked=advancePwebTutorial(pwebTutorial,{kind:'pickup',mapId,tribe:character.tribe,level:newLevel});
    if(picked.changed)pwebTutorial=picked.state;
  }
  let worldQuestStates=character.pwebWorldQuests??{};
  if(pwebMonsterId){const event=advancePwebWorldQuests(worldQuestStates,{kind:'kill',monsterId:pwebMonsterId,mapId:pwebMapId,race:character.tribe,spawnInstanceId,minuteOfDay:pwebMinuteOfDay});worldQuestStates=event.states;}
  if(drop.kind==='item'&&pwebMonsterId&&pwebMapId!==null){const event=advancePwebWorldQuests(worldQuestStates,{kind:'collect',itemCode:drop.code,monsterId:pwebMonsterId,mapId:pwebMapId,race:character.tribe,minuteOfDay:pwebMinuteOfDay});worldQuestStates=event.states;}
  if(eventDrop.kind==='item'&&pwebMonsterId&&pwebMapId!==null){const event=advancePwebWorldQuests(worldQuestStates,{kind:'collect',itemCode:eventDrop.code,monsterId:pwebMonsterId,mapId:pwebMapId,race:character.tribe,minuteOfDay:pwebMinuteOfDay});worldQuestStates=event.states;}
  let nextCharacter:LocalCharacter={
    ...character,
    level: newLevel,
    exp: newExperience,
    statePoints: character.statePoints + grants.statePoints,
    skillPoints: character.skillPoints + grants.skillPoints,
    skillPoints4: character.skillPoints4 + grants.skillPoints4,
    gold: drop.kind === 'gold' ? character.gold + drop.amount : character.gold,
    inventory: eventDrop.kind==='item'?addItem(drop.kind==='item'?addItem(character.inventory,drop.code,1):character.inventory,eventDrop.code,1):drop.kind==='item'?addItem(character.inventory,drop.code,1):character.inventory,
    quest: recordQuestKill(character.quest ?? null, monsterId) as LocalCharacter['quest'],
    lowQuests: recordLowQuestKill(character.lowQuests ?? undefined, character.tribe, monsterId) as LocalCharacter['lowQuests'],
    pwebTutorial,
    pwebWorldQuests:worldQuestStates,
  };
  const completedWorldQuests:string[]=[];
  for(const questId of Object.keys(worldQuestStates)){
    if(worldQuestStates[questId]?.stage!=='READY')continue;
    const completed=turnInPwebWorldQuest(worldQuestStates,questId,{race:character.tribe,auto:true});
    if(!completed.ok)continue;
    const granted=grantPwebWorldQuestRewards(nextCharacter,completed.quest);
    if(!granted.ok)return {ok:false,error:granted.error};
    worldQuestStates=completed.states;nextCharacter={...granted.character,pwebWorldQuests:worldQuestStates};
    completedWorldQuests.push(questId==='journey.j021'?'Caça automática':completed.quest.title);
  }
  account.characters = account.characters.map(entry => entry.id === characterId ? nextCharacter : entry);
  await writeStore(store);
  return {ok: true, account: view(username, account), characterId, gained: gain.finalExperience, levelUp: applied.levelUpTriggered === true, drop,eventDrop,...(completedWorldQuests.length?{completedWorldQuest:completedWorldQuests.join(' · ')}:{})};
}

// ---------- missão Quest_10State (texto do source; ver lib/gameplay/quest-source.mjs) ----------

export type QuestResult = EconomyResult;

/** Ações da missão: accept (aceitar), talk (falar com Ray), turnIn (entregar a Ray, +pontos de atributo). */
export function questAction(username: string, password: string, characterId: string, action: 'accept' | 'talk' | 'turnIn', target?: string): Promise<QuestResult> {
  return mutateCharacter(username, password, characterId, character => {
    const current = character.quest ?? null;
    if (action === 'accept') {
      if (current && current.stage !== 'DONE') return {error: 'Missão já em andamento.'};
      if (current?.stage === 'DONE') return {error: 'Missão já concluída.'};
      const started = startQuest(character.level, target);
      if (!started.ok) return {error: started.reason === 'LEVEL_TOO_LOW' ? `Missão exige nível ${QUEST_10_STATE.minLevel}.` : 'Alvo de missão desconhecido.'};
      return {character: {...character, quest: started.quest as LocalCharacter['quest']}};
    }
    if (action === 'talk') {
      const next = talkToRay(current);
      if (!next.ok) return {error: 'Você não está pronto para falar com Ray.'};
      return {character: {...character, quest: next.quest as LocalCharacter['quest']}};
    }
    // a recompensa depende do nível na entrega (3 pontos por nível a partir do 90; quest-source.mjs)
    const turned = turnInQuest(current, character.level);
    if (!turned.ok) return {error: turned.reason === 'LEVEL_TOO_LOW' ? `Missão exige nível ${QUEST_10_STATE.minLevel}.` : 'Os monstros ainda não foram todos derrotados.'};
    return {character: {...character, quest: turned.quest as LocalCharacter['quest'], statePoints: character.statePoints + (turned.rewardStatePoints ?? 0)}};
  });
}

// ---------- missões de baixo nível (HaQuest; ver lib/gameplay/low-level-quests-source.mjs) ----------

/** Ações: accept (aceitar a missão) e turnIn (entregar e receber os itens do texto do source). */
export function lowQuestAction(username: string, password: string, characterId: string, action: 'accept' | 'turnIn', questId: string): Promise<QuestResult> {
  return mutateCharacter(username, password, characterId, character => {
    const eligible=validateLowQuestEligibility(character.lowQuests,questId,{level:character.level,otherQuest:character.quest??null,action:'accept'});
    if(!eligible.ok)return {error:eligible.reason==='MISSING_PREDECESSORS'?'Conclua as missões anteriores da sequência.':eligible.reason==='LEVEL_TOO_HIGH'?'Estas missões são para personagens até o nível 39.':eligible.reason==='OTHER_QUEST_ACTIVE'?'Conclua a missão em andamento.':eligible.reason==='NOT_IMPLEMENTED'?'A etapa de entrega desta missão ainda não está disponível.':'Missão indisponível para este personagem.'};
    if (action === 'accept') {
      const accepted = acceptLowQuest(character.lowQuests, questId);
      if (!accepted.ok) return {error: accepted.reason === 'UNKNOWN_QUEST' ? 'Missão desconhecida.' : accepted.reason === 'ALREADY_DONE' ? 'Missão já concluída.' : 'Missão já aceita.'};
      return {character: {...character, lowQuests: accepted.quests as LocalCharacter['lowQuests']}};
    }
    const turned = turnInLowQuest(character.lowQuests, questId);
    if (!turned.ok) return {error: turned.reason === 'UNKNOWN_QUEST' ? 'Missão desconhecida.' : 'Os monstros ainda não foram todos derrotados.'};
    const inventory = (turned.rewardItems ?? []).reduce((items: LocalInventoryItem[], reward: {code: string; qty: number}) => addItem(items, reward.code, reward.qty), [...character.inventory]);
    return {character: {...character, inventory, lowQuests: turned.quests as LocalCharacter['lowQuests']}};
  });
}

// ---------- morte e respawn (playsub.cpp DeadPlayerExp / GetDeathPenalty; character.cpp:4650-4665) ----------

const REBIRTH_SCROLL_CODE = 'BI104'; // sinBI1|sin04 no source

export type DeathResult = {ok: true; account: LocalAccountView; gold: number; rebirthUsed: boolean} | {ok: false; error: string};

/** Morte do personagem: consome Rebirth Scroll se houver (sem penalidade) e aplica a penalidade de item de envelhecimento. */
export async function registerDeath(username: string, password: string, characterId: string): Promise<DeathResult> {
  let rebirthUsed = false;
  const result = await mutateCharacter(username, password, characterId, character => {
    if (character.dead) {rebirthUsed = character.pendingRebirth === true;return {character};}
    const hasScroll = character.inventory.some(item => item.code === REBIRTH_SCROLL_CODE && !item.equipped && item.qty > 0);
    rebirthUsed = hasScroll;
    const inventory = hasScroll ? removeItem(character.inventory, REBIRTH_SCROLL_CODE, 1) ?? character.inventory : character.inventory;
    // Penalidade de item de envelhecimento (sinOR2|sin01 + ITEM_KIND_AGING, playsub.cpp:1604) não existe nos dados locais:
    // sem esse item o divisor do source é 0 e DeadPlayerExp não tira EXP nem ouro.
    const pwebWorldQuests=Object.fromEntries(Object.entries(character.pwebWorldQuests??{}).map(([id,quest])=>{const next={...quest};delete next.skillEffectSinceAt;delete next.skillEffectUntilAt;return [id,next];}));
    return {character: {...character, inventory, pendingRebirth: hasScroll, dead: true,pwebWorldQuests}};
  });
  return result.ok ? {...result, rebirthUsed} : result;
}

export type RespawnResult = {ok: true; account: LocalAccountView; gold: number; expLost: number; goldLost: number} | {ok: false; error: string};

/**
 * Respawn na área (RESTART_FEILD): sem Rebirth Scroll, nível 11+ perde 1% do intervalo do nível em EXP
 * (sem descer do piso do nível) e 1% do ouro (ContGameExp, playsub.cpp:1941-1987).
 */
export async function registerRespawn(username: string, password: string, characterId: string, mode: 'field' | 'town' = 'field'): Promise<RespawnResult> {
  if (mode !== 'field' && mode !== 'town') return {ok: false, error: 'Modo de retorno inválido.'};
  let expLost = 0, goldLost = 0;
  const result = await mutateCharacter(username, password, characterId, character => {
    if (!character.dead) return {character};
    const penalty = sourceRespawnPenalty({level: character.level, exp: character.exp, gold: character.gold, rebirth: character.pendingRebirth === true}, mode);
    expLost = penalty.expLost;
    goldLost = penalty.goldLost;
    const pwebWorldQuests=Object.fromEntries(Object.entries(character.pwebWorldQuests??{}).map(([id,quest])=>{const next={...quest};delete next.skillEffectSinceAt;delete next.skillEffectUntilAt;return [id,next];}));
    return {character: {...character, exp: penalty.exp, gold: penalty.gold, pendingRebirth: false, dead: false,pwebWorldQuests}};
  });
  return result.ok ? {...result, expLost, goldLost} : result;
}

// ---------- ouro, poções, compra e venda ----------

// Valores locais de economia (V02_LOCAL_GAMEPLAY_CONFIG.economy / .potion): não são regras do servidor PWeb/Priston.
type NpcRecord = {id: string; kind: string | null; name: string | null; sourceFile?:string;services?:readonly string[]; sells: {weapons: string[]; armors: string[]; potions: string[]}};
let npcTable: Map<string, NpcRecord> | null = null;

// Lojas do source (game-data/npcs.json, de bin/Server/GameServer/NPC). O que um NPC vende vem daqui.
function getNpc(npcId: string): NpcRecord | undefined {
  if (!npcTable) {
    const file = JSON.parse(readFileSync(path.join(/*turbopackIgnore: true*/ process.cwd(), 'game-data', 'npcs.json'), 'utf8')) as {npcs: Record<string, NpcRecord>};
    npcTable = new Map(Object.values(file.npcs).map(npc => [npc.id, npc]));
    for(const row of pwebNpcServices.rows)for(const id of row.aliases){const original=npcTable.get(id);npcTable.set(id,{...original,...row,id,sourceFile:original?.sourceFile});}
    for(const payload of [pilaiMerchant,pilaiWarehouse,pilaiMaster]){const npc=payload.npc;npcTable.set(npc.id,{id:npc.id,name:npc.name,kind:npc.pweb.kind,services:npc.pweb.services,sells:npc.sells});}
  }
  return npcTable.get(npcId);
}

/** Verdadeiro se o NPC vende este código (lista do source, sem diferenciar maiúsculas). */
function npcSells(npc: NpcRecord, code: string): boolean {
  const upper = code.toUpperCase();
  return [...npc.sells.potions, ...npc.sells.weapons, ...npc.sells.armors].some(entry => entry.toUpperCase() === upper);
}

const POTION_RESTORE: Record<string, {hp?: number; mp?: number; sp?: number}> = V02_LOCAL_GAMEPLAY_CONFIG.potion.restore;

export type EconomyResult = {ok: true; account: LocalAccountView; gold: number; restored?: {hp: number; mp: number; sp: number};summon?:{itemCode:string;kind:string;name:string;petLevel:number;damage:number[];attackRating:number;defence:number;maxHp:number;absorption:number;attackRange:number;durationMs:number}} | {ok: false; error: string};

async function mutateCharacterUnlocked(
  username: string,
  password: string,
  characterId: string,
  change: (character: LocalCharacter, account: StoredAccount) => {character: LocalCharacter} | {error: string},
): Promise<EconomyResult> {
  const store = await readStore();
  const account = store.accounts[username.toLowerCase()];
  if (!account || !samePassword(password, account)) return {ok: false, error: 'Usuário ou senha incorretos.'};
  const stored = account.characters.find(entry => entry.id === characterId);
  if (!stored) return {ok: false, error: 'Personagem não encontrado.'};
  const outcome = change(normalizeCharacter(stored), account);
  if ('error' in outcome) return {ok: false, error: outcome.error};
  account.characters = account.characters.map(entry => entry.id === characterId ? outcome.character : entry);
  await writeStore(store);
  return {ok: true, account: view(username, account), gold: outcome.character.gold};
}

function addItem(inventory: readonly LocalInventoryItem[], code: string, qty: number): LocalInventoryItem[] {
  const range=sourceDurabilityRange(code);
  if(range){
    const rows=Array.from({length:qty},()=>{const rolled=rollSourceDurability(range,randomInt);if(rolled.status!=='SOURCE_DURABILITY_ROLLED')throw new Error('Invalid source durability range for '+code);return {code,qty:1,equipped:false,instanceId:randomBytes(8).toString('hex'),durability:rolled.durability};});
    return [...inventory,...rows];
  }
  const existing = inventory.find(item => item.code === code && !item.equipped);
  if (!existing) return [...inventory, {code, qty, equipped: false}];
  return inventory.map(item => item === existing ? {...item, qty: item.qty + qty} : item);
}

function addInventoryInstance(inventory:readonly LocalInventoryItem[],instance:LocalInventoryItem,equipped=false):LocalInventoryItem[]{
  if(instance.durability||sourceDurabilityMaximum(instance.code)!==null)return [...inventory,{...instance,qty:1,equipped,instanceId:instance.instanceId??randomBytes(8).toString('hex')}];
  const existing=inventory.find(item=>item.code===instance.code&&!item.equipped&&!item.durability);
  return existing?inventory.map(item=>item===existing?{...item,qty:item.qty+instance.qty}:item):[...inventory,{...instance,equipped}];
}

function grantPwebWorldQuestRewards(character:LocalCharacter,quest:any){
  const promotionTarget=pwebClassPromotionTarget(quest);
  if(quest.rewards?.extra?.length&&!promotionTarget)return {ok:false as const,error:'A recompensa inclui um efeito de personagem sem regra validada.'};
  if(promotionTarget&&(character.changeJob??0)!==promotionTarget-1)return {ok:false as const,error:'A promoção anterior do personagem não corresponde a esta recompensa.'};
  const rewards=quest.rewards??{},items=Array.isArray(rewards.items)?rewards.items:[];
  for(const item of items)if(!getItem(item.code)||!Number.isSafeInteger(item.count)||item.count<1)return {ok:false as const,error:`Recompensa sem item validado: ${item.code??'código ausente'}.`};
  if(rewards.gold!==undefined&&(!Number.isSafeInteger(rewards.gold)||rewards.gold<0))return {ok:false as const,error:'Valor de ouro da recompensa é inválido.'};
  let level=character.level,exp=character.exp,statePoints=character.statePoints,skillPoints=character.skillPoints,skillPoints4=character.skillPoints4;
  const cap=Number(rewards.expCapLevel),pct=Number(rewards.expPct);
  if(Number.isInteger(cap)&&cap>=level&&Number.isFinite(pct)&&pct>0){
    const threshold=SOURCE_EXP_LEVEL_THRESHOLDS[level]??0,previous=SOURCE_EXP_LEVEL_THRESHOLDS[level-1]??0,capExclusive=SOURCE_EXP_LEVEL_THRESHOLDS[cap]??Number.MAX_SAFE_INTEGER;
    const award=Math.min(Math.floor((threshold-previous)*pct/100),Math.max(0,capExclusive-1-exp));
    if(award>0){const applied=applySourceExperienceAward({level,experience:exp,award}) as {newLevel:number;newExperience:number};const grants=levelUpGrants(level,applied.newLevel) as {statePoints:number;skillPoints:number;skillPoints4:number};level=applied.newLevel;exp=applied.newExperience;statePoints+=grants.statePoints;skillPoints+=grants.skillPoints;skillPoints4+=grants.skillPoints4;}
  }
  const inventory:LocalInventoryItem[]=items.reduce((rows:LocalInventoryItem[],item:{code:string;count:number})=>addItem(rows,item.code,item.count),[...character.inventory]);
  return {ok:true as const,character:{...character,changeJob:promotionTarget??character.changeJob??0,level,exp,statePoints,skillPoints,skillPoints4,gold:character.gold+(rewards.gold??0),inventory}};
}

function tutorialProgress(character:LocalCharacter,kind:string,value='',stageSlug='') {
  return advancePwebTutorial(character.pwebTutorial??createPwebTutorialState(),{kind,value,tribe:character.tribe,level:character.level,mapId:PWEB_TUTORIAL_MAP_BY_STAGE[stageSlug]??null}).state;
}

const pwebStageIdCache=new Map<string,number|null>();
function publicPwebMapId(stageSlug:string):number|null{
  if(!/^[a-z0-9_-]+$/.test(stageSlug))return null;
  if(pwebStageIdCache.has(stageSlug))return pwebStageIdCache.get(stageSlug)??null;
  try{
    const snapshot=JSON.parse(readFileSync(path.join(/*turbopackIgnore: true*/process.cwd(),'public','data','pweb','stages',`${stageSlug}.json`),'utf8'));
    const id=snapshot?.field?.id;
    const result=Number.isInteger(id)&&id>=0?id:null;pwebStageIdCache.set(stageSlug,result);return result;
  }catch{pwebStageIdCache.set(stageSlug,null);return null;}
}

function removeItem(inventory: readonly LocalInventoryItem[], code: string, qty: number): LocalInventoryItem[] | null {
  const available=inventory.filter(item=>item.code===code&&!item.equipped);
  if(available.reduce((sum,item)=>sum+item.qty,0)<qty)return null;
  let remaining=qty;
  return inventory.flatMap(item=>{
    if(item.code!==code||item.equipped||remaining<=0)return [item];
    const take=Math.min(item.qty,remaining);remaining-=take;
    return item.qty>take?[{...item,qty:item.qty-take}]:[];
  });
}

/** A single queued account mutation moves items/money without creating or losing value. */
export function warehouseTransfer(username:string,password:string,characterId:string,npcId:string,direction:string,code:string,qty:number,operationId:string):Promise<EconomyResult>{
  if(!getNpc(npcId)?.services?.includes('warehouse'))return Promise.resolve({ok:false,error:'Este NPC não oferece armazém.'});
  if(!/^[a-zA-Z0-9_-]{16,80}$/.test(operationId))return Promise.resolve({ok:false,error:'Operação de armazém inválida.'});
  return mutateCharacter(username,password,characterId,(character,account)=>{
    const signature=JSON.stringify([characterId,npcId,direction,code,qty]);
    const previous=account.warehouseOperations?.find(row=>row.id===operationId);
    if(previous)return previous.signature===signature?{character}:{error:'Identificador já utilizado em outra operação.'};
    if(code!=='GOLD'&&!getItem(code))return {error:'Item desconhecido.'};
    account.warehouse=normalizeWarehouse(account.warehouse,username.toLowerCase());
    const result=transferWarehouse({inventory:character.inventory,gold:character.gold,warehouse:account.warehouse},{direction,code,qty});
    if(!result.ok)return {error:result.error??'Não foi possível transferir.'};
    account.warehouse=result.warehouse;
    account.warehouseOperations=[...(account.warehouseOperations??[]),{id:operationId,signature}].slice(-128);
    return {character:{...character,inventory:result.inventory,gold:result.gold,pwebTutorial:code!=='GOLD'?tutorialProgress(character,direction==='deposit'?'deposit':'withdraw',npcId):character.pwebTutorial}};
  });
}

export function usePotion(username: string, password: string, characterId: string, code: string,fromHotbar=false): Promise<EconomyResult> {
  const definition=getItem(code);
  if (!definition?.pweb?.restore&&!(code in POTION_RESTORE)) return Promise.resolve({ok: false, error: 'Este item não é uma poção usável.'});
  return mutateCharacter(username, password, characterId, character => {
    const inventory = removeItem(character.inventory, code, 1);
    if (!inventory) return {error: 'Você não tem essa poção.'};
    const tutorial=fromHotbar?advancePwebTutorial(character.pwebTutorial??createPwebTutorialState(),{kind:'use',value:code,tribe:character.tribe,level:character.level}):{changed:false,state:character.pwebTutorial};
    return {character: {...character, inventory,pwebTutorial:tutorial.changed?tutorial.state:character.pwebTutorial}};
  }).then(result => result.ok ? {...result, restored: restoreAmount(code)} : result);
}

/** Consome um cristal confirmado e devolve um companheiro temporário com parâmetros públicos de fonte. */
export async function useCrystal(username:string,password:string,characterId:string,code:string):Promise<EconomyResult>{
  let summon:Extract<CrystalSummonProfile,{ok:true}>|undefined;
  const result=await mutateCharacter(username,password,characterId,character=>{
    const profile=crystalSummonProfile(code,character.level) as CrystalSummonProfile;
    if(!profile.ok)return {error:profile.error==='LEVEL_TOO_LOW'?`Cristal exige nível ${profile.requiredLevel}.`:'Este cristal ainda não tem uso implementado.'};
    if(!getItem(profile.itemCode))return {error:'Cristal sem definição de item local validada.'};
    const inventory=removeItem(character.inventory,profile.itemCode,1);
    if(!inventory)return {error:'Você não tem esse cristal.'};
    summon=profile;
    const event=advancePwebWorldQuests(character.pwebWorldQuests,{kind:'summon',itemCode:profile.itemCode});
    return {character:{...character,inventory,pwebWorldQuests:event.changed?event.states:character.pwebWorldQuests}};
  });
  return result.ok&&summon?{...result,summon}:result;
}

function restoreAmount(code: string): {hp: number; mp: number; sp: number} {
  const published=getItem(code)?.pweb?.restore;
  if(published){const value=(key:string)=>rollSourcePotionRestore(published[key]??[],maximum=>randomInt(maximum));return {hp:value('life'),mp:value('mana'),sp:value('stamina')};}
  const restore = POTION_RESTORE[code] ?? {};
  return {hp: restore.hp ?? 0, mp: restore.mp ?? 0, sp: restore.sp ?? 0};
}

export function buyItem(username: string, password: string, characterId: string, npcId: string, code: string, qty: number): Promise<EconomyResult> {
  const npc = getNpc(npcId);
  if (!npc) return Promise.resolve({ok: false, error: 'NPC desconhecido.'});
  if (!npcSells(npc, code)) return Promise.resolve({ok: false, error: `${npc.name ?? npcId} não vende este item.`});
  if (!Number.isInteger(qty) || qty < 1 || qty > 99) return Promise.resolve({ok: false, error: 'Quantidade inválida (1 a 99).'});
  const price = getV02LocalBuyPrice(code.toUpperCase());
  if (price === null) return Promise.resolve({ok: false, error: 'Sem preço local para este item (não definido no jogo local).'});
  return mutateCharacter(username, password, characterId, character => {
    const total = price * qty;
    if (character.gold < total) return {error: `Ouro insuficiente: precisa de ${total}, tem ${character.gold}.`};
    const quest=advancePwebWorldQuests(character.pwebWorldQuests??{},{kind:'shop-buy'});
    return {character: {...character, gold: character.gold - total, inventory: addItem(character.inventory, code.toUpperCase(), qty),pwebTutorial:tutorialProgress(character,'buy',npcId),pwebWorldQuests:quest.changed?quest.states:character.pwebWorldQuests}};
  });
}



/** Equipa 1 unidade de arma ou armadura do inventário; o item equipado antes da mesma categoria volta ao inventário. */
export function equipItem(username: string, password: string, characterId: string, code: string,instanceId=''): Promise<EconomyResult> {
  const item = getItem(code.toUpperCase());
  if (!item) return Promise.resolve({ok: false, error: 'Item desconhecido.'});
  if (!isEquippableCategory(item.category)) return Promise.resolve({ok: false, error: 'Este item não pode ser equipado.'});
  return mutateCharacter(username, password, characterId, character => {
    const required = (item as ItemRecord & {requirements?: {level?: number | null}}).requirements?.level ?? 0;
    if (character.level < required) return {error: `Nível insuficiente: precisa de ${required}.`};
    const keys={strength:'str',spirit:'spirit',talent:'talent',agility:'dex',health:'health'} as const;
    for(const [requirement,key] of Object.entries(keys)){const minimum=item.requirements?.[requirement]??0;if(character.attributes[key as keyof LocalAttributes]<minimum)return {error:`Atributo insuficiente: ${requirement} ${minimum}.`};}
    const selectedInstance=character.inventory.find(row=>!row.equipped&&row.code===item.code&&(!instanceId||row.instanceId===instanceId));
    if(instanceId&&!selectedInstance)return {error:'Esta instância do item não está na bolsa.'};
    const spare = selectedInstance&&instanceId?character.inventory.filter(row=>row.instanceId!==instanceId):removeItem(character.inventory, item.code, 1);
    if (!spare) return {error: 'Você não tem esse item no inventário.'};
    let inventory = [...spare];
    // categoria cheia (1 slot, ou 2 para anel): desequipa o mais antigo dela
    const equippedSameCategory = character.inventory.filter(row => row.equipped && getItem(row.code)?.category === item.category);
    const overflow = equippedSameCategory.length - equippedLimit(item.category) + 1;
    for (const entry of equippedSameCategory.slice(0, Math.max(0, overflow))) {
      inventory = addInventoryInstance(inventory.filter(row => row.instanceId!==entry.instanceId),{...entry,equipped:false},false);
    }
    inventory = addInventoryInstance(inventory,selectedInstance??{code:item.code,qty:1,equipped:false},true);
    const tutorial=advancePwebTutorial(character.pwebTutorial??createPwebTutorialState(),{kind:'equip',tribe:character.tribe,level:character.level});
    return {character: {...character, inventory,pwebTutorial:tutorial.changed?tutorial.state:character.pwebTutorial}};
  });
}

/** Desequipa 1 unidade equipada e devolve ao inventário. */
export function unequipItem(username: string, password: string, characterId: string, code: string,instanceId=''): Promise<EconomyResult> {
  return mutateCharacter(username, password, characterId, character => {
    const equipped = character.inventory.find(row => row.equipped && row.code === code.toUpperCase()&&(!instanceId||row.instanceId===instanceId));
    if (!equipped) return {error: 'Este item não está equipado.'};
    const without = character.inventory.filter(row => row.instanceId?row.instanceId!==equipped.instanceId:row!==equipped);
    return {character: {...character, inventory: addInventoryInstance(without,{...equipped,equipped:false},false)}};
  });
}

export function repairInventoryItem(username:string,password:string,characterId:string,npcId:string,code:string,instanceId:string):Promise<EconomyResult>{
  const npc=getNpc(npcId);
  if(!npc||!supportsOriginalEquipmentRepair(npc.sourceFile,npc.kind)||!(npc.sells.weapons.length||npc.sells.armors.length))return Promise.resolve({ok:false,error:'Este NPC não oferece reparo de equipamento.'});
  const normalizedCode=code.toUpperCase(),definition=getItem(normalizedCode);
  const itemPrice=sourceItemPrice(normalizedCode);
  if(!definition||!sourceDurabilityMaximum(normalizedCode)||itemPrice===null)return Promise.resolve({ok:false,error:'Item sem preço/durabilidade Original verificados.'});
  if(!instanceId)return Promise.resolve({ok:false,error:'Instância de equipamento inválida.'});
  return mutateCharacter(username,password,characterId,character=>{
    const selected=character.inventory.find(row=>row.code===normalizedCode&&row.instanceId===instanceId);
    if(!selected?.durability)return {error:'Esta instância durável não está no inventário.'};
    const result=applySourceRepair({price:itemPrice,current:selected.durability.current,max:selected.durability.max,gold:character.gold}) as {status:string;cost?:number;currentAfter?:number;goldRemaining?:number};
    if(result.status==='ITEM_ALREADY_REPAIRED')return {error:'Este item já está com durabilidade máxima.'};
    if(result.status==='INSUFFICIENT_GOLD')return {error:`Ouro insuficiente. O reparo custa ${result.cost??'?'}.`};
    if(result.status!=='SOURCE_REPAIR_APPLIED'||result.currentAfter===undefined||result.goldRemaining===undefined)return {error:'Não foi possível reparar esta instância.'};
    const inventory=character.inventory.map(row=>row.instanceId===instanceId?{...row,durability:{current:result.currentAfter!,max:row.durability!.max}}:row);
    return {character:{...character,inventory,gold:result.goldRemaining}};
  });
}

export function sellItem(username: string, password: string, characterId: string, npcId: string, code: string, qty: number,instanceId=''): Promise<EconomyResult> {
  const npc = getNpc(npcId);
  if (!npc) return Promise.resolve({ok: false, error: 'NPC desconhecido.'});
  if (!Number.isInteger(qty) || qty < 1 || qty > 99) return Promise.resolve({ok: false, error: 'Quantidade inválida (1 a 99).'});
  if (!npcSells(npc, code)) return Promise.resolve({ok: false, error: `${npc.name ?? npcId} não compra este item.`});
  const normalizedCode=code.toUpperCase(),localPrice=getV02LocalSellPrice(normalizedCode);
  if (localPrice === null&&!sourceDurabilityRange(normalizedCode)) return Promise.resolve({ok: false, error: 'Sem preço local de venda para este item.'});
  return mutateCharacter(username, password, characterId, character => {
    const available=character.inventory.filter(row=>row.code===normalizedCode&&!row.equipped);
    if(instanceId){
      if(qty!==1)return {error:'Venda por instância exige quantidade 1.'};
      const selected=available.find(row=>row.instanceId===instanceId);
      if(!selected)return {error:'Esta instância do item não está na bolsa.'};
      let price=localPrice;
      if(selected.durability){
        const sourcePrice=sourceItemPrice(normalizedCode);
        if(sourcePrice===null||!selected.durability.max)return {error:'Preço ou durabilidade Original indisponível para esta instância.'};
        const result=calculateSourceSellPrice({price:sourcePrice,current:selected.durability.current,max:selected.durability.max});
        const saleValue=result.sellPrice;
        if(result.status!=='SOURCE_SELL_PRICE_CALCULATED'||typeof saleValue!=='number'||!Number.isSafeInteger(saleValue))return {error:'Não foi possível calcular o valor desta instância.'};
        price=saleValue;
      }
      if(price===null)return {error:'Sem preço local de venda para este item.'};
      const quest=advancePwebWorldQuests(character.pwebWorldQuests??{},{kind:'shop-sell'});
      let removed=false;
      const inventory=character.inventory.flatMap(row=>{
        if(removed||row.instanceId!==instanceId)return [row];
        removed=true;
        return row.qty>1?[{...row,qty:row.qty-1}]:[];
      });
      return {character:{...character,gold:character.gold+price,inventory,pwebTutorial:tutorialProgress(character,'sell',npcId),pwebWorldQuests:quest.changed?quest.states:character.pwebWorldQuests}};
    }
    if(available.reduce((sum,row)=>sum+row.qty,0)<qty)return {error:'Você não tem essa quantidade para vender.'};
    let remaining=qty,total=0;
    for(const row of available){
      if(remaining<=0)break;
      const take=Math.min(row.qty,remaining);remaining-=take;
      if(row.durability){
        const sourcePrice=sourceItemPrice(normalizedCode);
        if(sourcePrice===null||!row.durability.max)return {error:'Preço ou durabilidade Original indisponível para esta instância.'};
        const result=calculateSourceSellPrice({price:sourcePrice,current:row.durability.current,max:row.durability.max});
        const saleValue=result.sellPrice;
        if(result.status!=='SOURCE_SELL_PRICE_CALCULATED'||typeof saleValue!=='number'||!Number.isSafeInteger(saleValue))return {error:'Não foi possível calcular o valor desta instância.'};
        total+=saleValue*take;
      }else if(localPrice!==null)total+=localPrice*take;
      else return {error:'Sem preço local de venda para este item.'};
    }
    const inventory=removeItem(character.inventory,normalizedCode,qty);
    if(!inventory)return {error:'Você não tem essa quantidade para vender.'};
    const quest=advancePwebWorldQuests(character.pwebWorldQuests??{},{kind:'shop-sell'});
    return {character:{...character,gold:character.gold+total,inventory,pwebTutorial:tutorialProgress(character,'sell',npcId),pwebWorldQuests:quest.changed?quest.states:character.pwebWorldQuests}};
  });
}

export type CreateCharacterInput = Readonly<{name: string; tribe: string; classId: string; face: number; gender?: string}>;

async function createCharacterUnlocked(
  username: string,
  password: string,
  input: CreateCharacterInput,
): Promise<{ok: true; account: LocalAccountView} | {ok: false; error: string}> {
  const store = await readStore();
  const key = username.toLowerCase();
  const account = store.accounts[key];
  if (!account || !samePassword(password, account)) return {ok: false, error: 'Usuário ou senha incorretos.'};
  if (account.characters.length >= LOCAL_MAX_CHARACTERS) return {ok: false, error: `Limite de ${LOCAL_MAX_CHARACTERS} personagens por conta.`};
  if (!CHARACTER_NAME_RE.test(input.name)) return {ok: false, error: 'Nome: 3 a 17 letras ou números, sem espaços.'};
  const nameTaken = Object.values(store.accounts).some(entry => entry.characters.some(c => c.name.toLowerCase() === input.name.toLowerCase()));
  if (nameTaken) return {ok: false, error: 'Esse nome já está em uso.'};
  if (!(LOCAL_TRIBES as readonly string[]).includes(input.tribe)) return {ok: false, error: 'Tribo inválida.'};
  if (!(LOCAL_CLASS_IDS as readonly string[]).includes(input.classId)) return {ok: false, error: 'Classe inválida.'};
  if(SOURCE_JOBS[input.classId as LocalClassId].brood!==input.tribe)return {ok:false,error:'Classe incompatível com a tribo selecionada.'};
  if (!Number.isInteger(input.face) || input.face < 1 || input.face > LOCAL_FACE_COUNT) return {ok: false, error: 'Rosto inválido.'};
  const gender = input.gender ?? 'male';
  if (!(LOCAL_GENDERS as readonly string[]).includes(gender)) return {ok: false, error: 'Gênero inválido.'};
  const character: LocalCharacter = {
    id: randomBytes(8).toString('hex'),
    name: input.name,
    tribe: input.tribe as LocalTribe,
    classId: input.classId as LocalClassId,
    gender: gender as LocalGender,
    face: input.face,
    level: 1,
    exp: 0,
    changeJob: 0,
    attributes: initialAttributes(input.classId as LocalClassId),
    statePoints: 0,
    skillPoints: 0,
    skillPoints4: 0,
    inventory: createLocalStarterKit(input.classId as LocalClassId),
    gold: LOCAL_STARTING_GOLD,
    createdAt: new Date().toISOString(),
    pwebTutorial:createPwebTutorialState(),
  };
  account.characters = [...account.characters, character];
  await writeStore(store);
  return {ok: true, account: view(username, account)};
}

/** Gasta 1 ponto de atributo livre (sinCharStatus.cpp: cada clique soma 1 ao atributo e subtrai 1 de StatePoint). */
async function spendStatPointUnlocked(
  username: string,
  password: string,
  characterId: string,
  stat: string,
): Promise<{ok: true; account: LocalAccountView} | {ok: false; error: string}> {
  if (!(LOCAL_STAT_KEYS as readonly string[]).includes(stat)) return {ok: false, error: 'Atributo inválido.'};
  const store = await readStore();
  const account = store.accounts[username.toLowerCase()];
  if (!account || !samePassword(password, account)) return {ok: false, error: 'Usuário ou senha incorretos.'};
  const stored = account.characters.find(entry => entry.id === characterId);
  if (!stored) return {ok: false, error: 'Personagem não encontrado.'};
  const character = normalizeCharacter(stored);
  if (character.statePoints < 1) return {ok: false, error: 'Sem pontos de atributo livres.'};
  const key = stat as LocalStatKey;
  const tutorial=advancePwebTutorial(character.pwebTutorial??createPwebTutorialState(),{kind:'status-point',tribe:character.tribe,level:character.level});
  account.characters = account.characters.map(entry => entry.id === characterId ? {
    ...character,
    attributes: {...character.attributes, [key]: character.attributes[key] + 1},
    statePoints: character.statePoints - 1,
    pwebTutorial:tutorial.changed?tutorial.state:character.pwebTutorial,
  } : entry);
  await writeStore(store);
  return {ok: true, account: view(username, account)};
}

/** Class ownership, tier points, rank and level are enforced before persisting a learned skill. */
export function learnSkill(username: string, password: string, characterId: string, skillCode: string): Promise<EconomyResult> {
  return mutateCharacter(username,password,characterId,character=>{
    const skill=findClassSkill(character.classId,skillCode),currentPoint=character.skillLevels?.[skillCode]??0;
    const check=skillLearningCheck({classId:character.classId,skill,level:character.level,skillPoints:character.skillPoints,skillPoints4:character.skillPoints4,currentPoint,changeJob:character.changeJob??0});
    if(!check.ok)return {error:check.reason??'Não é possível aprender esta habilidade.'};
    const pool=check.pool as 'skillPoints'|'skillPoints4';
    const worldEvent=advancePwebWorldQuests(character.pwebWorldQuests,{kind:'skill-learn',skillCode,classId:character.classId});
    return {character:{...character,[pool]:character[pool]-1,skillLevels:{...character.skillLevels,[skillCode]:currentPoint+1},pwebTutorial:tutorialProgress(character,'learn',skillCode),pwebWorldQuests:worldEvent.changed?worldEvent.states:character.pwebWorldQuests}};
  });
}

// ---------- administração (conta com papel admin; comandos em lib/gameplay/admin-commands.mjs) ----------

function isAdmin(account: StoredAccount | undefined, password: string): account is StoredAccount {
  return !!account && samePassword(password, account) && account.role === 'admin';
}

export type AdminAccountsResult =
  | {ok: true; accounts: readonly {username: string; characters: readonly {id: string; name: string; level: number; classId: string; gold: number}[]}[]}
  | {ok: false; error: string};

/** Lista contas e personagens para o painel admin. Só com senha e papel admin. */
export async function adminListAccounts(username: string, password: string): Promise<AdminAccountsResult> {
  const store = await readStore();
  const admin = store.accounts[username.toLowerCase()];
  if (!admin || !samePassword(password, admin)) return {ok: false, error: 'Usuário ou senha incorretos.'};
  if (admin.role !== 'admin') return {ok: false, error: 'Sem permissão de administrador.'};
  return {
    ok: true,
    accounts: Object.entries(store.accounts).map(([name, account]) => ({
      username: name,
      characters: account.characters.map(entry => {
        const character = normalizeCharacter(entry);
        return {id: character.id, name: character.name, level: character.level, classId: character.classId, gold: character.gold};
      }),
    })),
  };
}

/** O catálogo administrativo só é entregue após autenticação e verificação de papel. */
export async function adminItems(username:string,password:string){
  const store=await readStore();
  if(!isAdmin(store.accounts[username.toLowerCase()],password))return {ok:false,error:'Sem permissão de administrador.'};
  getItem('WA101');
  return {ok:true,items:[...itemTable!.values()].map(item=>({code:item.code,name:item.name,category:item.category}))};
}

/** Tutorial público tutorial.01-bem-vindo: conversa e conclusão manual, uma vez. */
export function pwebWelcome(username:string,password:string,characterId:string,action:string,npcId:string){
  return mutateCharacter(username,password,characterId,character=>{
    if(character.pwebTutorial)return {error:'Use o Guia de Missões para concluir esta missão.'};
    if(character.pwebWelcome==='DONE')return {error:'Esta missão já foi concluída.'};
    if(action==='talk'){
      const mentorId=character.tribe==='tempskron'?21022:21095;
      const row=(JSON.parse(readFileSync(path.join(process.cwd(),'game-data/pweb-npc-placements.json'),'utf8')) as {rows:{publicId:number;legacyNpcId:string|null}[]}).rows.find(row=>row.publicId===mentorId);
      const publicNpcId=`pweb-${mentorId}`;
      const allowed=npcId===publicNpcId||(row?.legacyNpcId!==null&&row?.legacyNpcId!==undefined&&npcId===row.legacyNpcId);
      if(!allowed)return {error:'Converse com o aventureiro da sua tribo.'};
      return {character:{...character,pwebWelcome:'READY'}};
    }
    if(action!=='claim'||character.pwebWelcome!=='READY')return {error:'Converse com o aventureiro antes de concluir.'};
    // A wiki declara 15% com teto no nível 1; nossa tabela inicial tem 1.000 EXP.
    const award=150;
    const applied=applySourceExperienceAward({level:character.level,experience:character.exp,award}) as {newLevel:number;newExperience:number};
    return {character:{...character,level:applied.newLevel,exp:applied.newExperience,statePoints:character.statePoints+(applied.newLevel-character.level)*5,pwebWelcome:'DONE'}};
  });
}

/** Registra eventos reais do jogador e conclui a missão atual pelo Guia de Missões. */
export function pwebTutorialAction(username:string,password:string,characterId:string,kind:string,value='',stageSlug='',itemCode='',instanceId='',targetMonsterId='',spawnInstanceId=''){
  return mutateCharacter(username,password,characterId,character=>{
    let state:NonNullable<LocalCharacter['pwebTutorial']>=character.pwebTutorial??createPwebTutorialState();
    if(kind==='repair-attempt'){
      const npcId=Number(value.replace(/^pweb-/,'')||0),mapId=publicPwebMapId(stageSlug);
      if(!((npcId===20993&&mapId===0&&character.tribe==='tempskron')||(npcId===21090&&mapId===18&&character.tribe==='morion')))return {error:'A tentativa de reparo só pode ser feita com Lynn ou Dela na região correta da sua tribo.'};
      const item=character.inventory.find(row=>row.equipped&&row.code===itemCode&&row.instanceId===instanceId),definition=getItem(itemCode);
      const itemPrice=definition?.pweb?.price;
      if(!item||!item.durability||!definition||!isEquippableCategory(definition.category))return {error:'Selecione um item equipado com durabilidade confirmada.'};
      if(!Number.isSafeInteger(itemPrice)||!item.durability.max)return {error:'Preço ou durabilidade do item sem dado de fonte.'};
      const repair=applySourceRepair({price:itemPrice as number,current:item.durability.current,max:item.durability.max,gold:character.gold}) as {status:string;cost?:number;currentAfter?:number;goldRemaining?:number};
      if(repair.status==='INSUFFICIENT_GOLD')return {error:`O reparo exige ${repair.cost} ouro e a fonte exige saldo restante maior que zero.`};
      if(repair.status!=='SOURCE_REPAIR_APPLIED'&&repair.status!=='ITEM_ALREADY_REPAIRED')return {error:'Não foi possível validar a tentativa de reparo deste item.'};
      const progress=advancePwebWorldQuests(character.pwebWorldQuests,{kind:'mechanic',questId:'journey.j020',action:'repair-attempt',npcId,mapId,race:character.tribe});
      if(!progress.changed)return {error:'Aceite Arma cega não corta e tente o reparo uma vez com este NPC.'};
      let inventory=character.inventory,gold=character.gold;
      if(repair.status==='SOURCE_REPAIR_APPLIED'){
        if(typeof repair.currentAfter!=='number'||typeof repair.goldRemaining!=='number')return {error:'Resultado de reparo incompleto.'};
        inventory=character.inventory.map(row=>row.instanceId===instanceId?{...row,durability:{current:repair.currentAfter!,max:row.durability!.max}}:row);
        gold=repair.goldRemaining!;
      }
      const attemptCharacter={...character,inventory,gold};
      const ready=progress.states['journey.j020']?.stage==='READY';
      if(ready){
        const completed=turnInPwebWorldQuest(progress.states,'journey.j020',{race:character.tribe,auto:true});
        if(!completed.ok)return {error:'A missão não pôde ser concluída pela regra pública.'};
        const granted=grantPwebWorldQuestRewards({...attemptCharacter,pwebWorldQuests:progress.states},completed.quest);
        if(!granted.ok)return {error:granted.error};
        return {character:{...granted.character,pwebWorldQuests:completed.states}};
      }
      return {character:{...attemptCharacter,pwebWorldQuests:progress.states}};
    }
    if(kind==='select'){const selected=selectTutorial(state,value,character.level);return selected.ok?{character:{...character,pwebTutorial:selected.state}}:{error:selected.error??'Missão indisponível.'};}
    if(currentPwebTutorial(state,character.level)?.id==='tutorial.09-habilidades'&&Object.values(character.skillLevels??{}).some(point=>point>0))state=advancePwebTutorial(state,{kind:'learn',tribe:character.tribe,level:character.level}).state;
    if(kind==='sync'){
      const current=currentPwebTutorial(state,character.level);
      if(current?.id==='tutorial.06-status'){
        const base=SOURCE_JOBS[character.classId].initialAttributes;
        const spent=LOCAL_STAT_KEYS.reduce((sum,key)=>sum+Math.max(0,character.attributes[key]-base[key]),0);
        for(let i=(state.byQuest?.[current.id]?.[0]??state.progress?.[0]??0);i<Math.min(5,spent);i++)state=advancePwebTutorial(state,{kind:'status-point',tribe:character.tribe,level:character.level}).state;
      }
      if(current?.id==='tutorial.05-equipamento'&&character.inventory.some(item=>item.code==='OA201'&&item.equipped))state=advancePwebTutorial(state,{kind:'equip',tribe:character.tribe,level:character.level}).state;
      return {character:{...character,pwebTutorial:state}};
    }
    if(['buy','sell','deposit','withdraw','learn','kill','pickup','use','equip','status-point'].includes(kind))return {error:'Esta etapa depende de uma ação válida no jogo.'};
    const skill=kind==='skill-use'||kind==='skill-hit'||kind==='skill-affect'||kind==='skill-convert'||kind==='skill-summon-kill'||kind==='skill-duration'||kind==='skill-mark'?findClassSkill(character.classId,value):null;
    if(kind==='skill-use'&&(!skill||skill.passive||(character.skillLevels?.[value]??0)<1||character.dead||Date.now()-(character.tutorialLastSkillUseAt??0)<1200))return {error:'Habilidade indisponível ou em recarga.'};
    if(kind==='skill-duration'&&(!skill||skill.passive||(character.skillLevels?.[value]??0)<1||character.dead||publicPwebMapId(stageSlug)===null))return {error:'Efeito de habilidade sem personagem, mapa ou skill aprendida válida.'};
    if(kind==='skill-mark'&&(!skill||skill.passive||(character.skillLevels?.[value]??0)<1||character.dead||publicPwebMapId(stageSlug)===null||!/^[a-z0-9][a-z0-9_-]{0,95}$/i.test(targetMonsterId)||!/^[a-z0-9][a-z0-9_-]{0,95}$/i.test(spawnInstanceId)))return {error:'Marca sem identidade de personagem, mapa ou monstro validada.'};
    if(['skill-hit','skill-affect','skill-convert','skill-summon-kill'].includes(kind)&&(!skill||skill.passive||(character.skillLevels?.[value]??0)<1||character.dead||publicPwebMapId(stageSlug)===null||!/^[a-z0-9][a-z0-9_-]{0,95}$/i.test(targetMonsterId)||!/^[a-z0-9][a-z0-9_-]{0,95}$/i.test(spawnInstanceId)))return {error:'Evento de habilidade sem identidade de personagem, mapa ou monstro validada.'};
    if(kind==='claim'){
      const current=currentPwebTutorial(state,character.level);
      if(!current?.ready)return {error:'Conclua os objetivos da missão antes de receber a recompensa.'};
      const completed=completePwebTutorial(state,character.level);if(!completed.ok)return {error:completed.error??'Não foi possível concluir a missão.'};
      const definition=PWEB_INITIAL_TUTORIAL[current.id as keyof typeof PWEB_INITIAL_TUTORIAL] as {rewards:{expPct:number;expCapLevel:number;gold?:number;items?:{code:string;qty:number}[]};onAccept?:{code:string;qty:number}[]};
      let level=character.level,exp=character.exp,statePoints=character.statePoints,skillPoints=character.skillPoints,skillPoints4=character.skillPoints4;
      const cap=definition.rewards.expCapLevel,threshold=SOURCE_EXP_LEVEL_THRESHOLDS[level]??0,previous=SOURCE_EXP_LEVEL_THRESHOLDS[level-1]??0;
      const capExclusive=SOURCE_EXP_LEVEL_THRESHOLDS[cap]??Number.MAX_SAFE_INTEGER;
      const award=level<=cap?Math.min(Math.floor((threshold-previous)*definition.rewards.expPct/100),Math.max(0,capExclusive-1-exp)):0;
      if(award>0){
        const applied=applySourceExperienceAward({level,experience:exp,award}) as {newLevel:number;newExperience:number};
        const grants=levelUpGrants(level,applied.newLevel) as {statePoints:number;skillPoints:number;skillPoints4:number};
        level=applied.newLevel;exp=applied.newExperience;statePoints+=grants.statePoints;skillPoints+=grants.skillPoints;skillPoints4+=grants.skillPoints4;
      }
      let inventory=[...character.inventory];
      for(const reward of definition.rewards.items??[])inventory=addItem(inventory,reward.code,reward.qty);
      const next=completed.next;
      if(next){const onAccept=(PWEB_INITIAL_TUTORIAL[next.id as keyof typeof PWEB_INITIAL_TUTORIAL] as {onAccept?:{code:string;qty:number}[]}).onAccept??[];for(const reward of onAccept)inventory=addItem(inventory,reward.code,reward.qty);}
      return {character:{...character,level,exp,statePoints,skillPoints,skillPoints4,gold:character.gold+(definition.rewards.gold??0),inventory,pwebTutorial:completed.state}};
    }
    if(kind==='use'&&!getItem(value)?.pweb?.restore&&!(value in POTION_RESTORE))return {error:'Use uma poção válida para avançar esta missão.'};
    if(kind==='belt'&&(getItem(value)?.category!=='POTION'||!character.inventory.some(item=>item.code===value&&item.qty>0)))return {error:'Coloque uma poção na barra de atalhos.'};
    const mapId=PWEB_TUTORIAL_MAP_BY_STAGE[stageSlug as keyof typeof PWEB_TUTORIAL_MAP_BY_STAGE]??null;
    const result=advancePwebTutorial(state,{kind,value,mapId,monsterId:value,tribe:character.tribe,level:character.level});
    const worldEvent=advancePwebWorldQuests(character.pwebWorldQuests,kind==='auto-hunt'?{kind:'mechanic',questId:'journey.j021',action:value==='start'?'auto-hunt-start':value}:kind==='inventory-page-switch'?{kind:'mechanic',questId:'journey.j050',action:'inventory-page-switch'}:kind==='skill-use'?{kind:'skill-use',skillCode:value,classId:character.classId,durationMs:skill?skillPlan(skill,character.skillLevels?.[value]??1).durationMs:0}:kind==='skill-duration'?{kind,skillCode:value,classId:character.classId,mapId:publicPwebMapId(stageSlug)}:kind==='skill-mark'?{kind,skillCode:value,classId:character.classId,mapId:publicPwebMapId(stageSlug),pwebMonsterId:targetMonsterId,spawnInstanceId,durationMs:skill?skillPlan(skill,character.skillLevels?.[value]??1).durationMs:0}:['skill-hit','skill-affect','skill-convert','skill-summon-kill'].includes(kind)?{kind,skillCode:value,classId:character.classId,mapId:publicPwebMapId(stageSlug),pwebMonsterId:targetMonsterId,spawnInstanceId}: {kind:kind==='talk'||kind==='reach'?kind:'unsupported',npcId:Number(value.replace(/^pweb-/,'')||0),mapId:publicPwebMapId(stageSlug),race:character.tribe});
    // Re-entering the same field after crediting its reach objective is an idempotent no-op.
    if(!result.changed&&!worldEvent.changed&&kind==='reach'){
      const current=currentPwebTutorial(state,character.level),progress=current?(state.byQuest?.[current.id]??state.progress??[]):[];
      const reachedMap=current?.id==='tutorial.03-primeira-cacada'?(character.tribe==='morion'?20:2):current?.id==='tutorial.06b-campo-de-caca'?(character.tribe==='morion'?19:1):null;
      if(current&&current.step>0&&mapId===reachedMap&&(progress[0]??0)>=1)return {character:{...character,pwebTutorial:state}};
    }
    if(!result.changed&&!worldEvent.changed&&kind!=='auto-hunt')return {error:'Esta ação não corresponde a um objetivo ativo.'};
    return {character:{...character,pwebTutorial:result.changed?result.state:state,pwebWorldQuests:worldEvent.changed?worldEvent.states:character.pwebWorldQuests,...(kind==='skill-use'?{tutorialLastSkillUseAt:Date.now()}: {})}};
  });
}

/** Missões públicas com giver, mapa e objetivos identificados; efeitos ainda sem regra ficam sem recompensa parcial. */
export function pwebWorldQuestAction(username:string,password:string,characterId:string,action:string,questId:string,npcId:number,stageSlug:string):Promise<EconomyResult>{
  if(action!=='accept'&&action!=='journal-accept'&&action!=='turnIn'&&action!=='complete')return Promise.resolve({ok:false,error:'Ação de missão desconhecida.'});
  const journalAccept=action==='journal-accept';
  if(!journalAccept&&action!=='complete'&&(!Number.isSafeInteger(npcId)||npcId<1))return Promise.resolve({ok:false,error:'NPC de missão inválido.'});
  const mapId=action==='complete'||journalAccept?null:publicPwebMapId(stageSlug);
  if(!journalAccept&&action!=='complete'&&mapId===null)return Promise.resolve({ok:false,error:'Mapa do NPC sem identidade PWeb confirmada.'});
  return mutateCharacter(username,password,characterId,character=>{
    const context={level:character.level,race:character.tribe,classId:character.classId,changeJob:character.changeJob??0,skillLevels:character.skillLevels??{},characterName:character.name,npcId:journalAccept?0:npcId,mapId:mapId??0,journal:journalAccept};
    if(action==='accept'||journalAccept){
      const accepted=acceptPwebWorldQuest(character.pwebWorldQuests,questId,context);
      if(!accepted.ok)return {error:accepted.error==='LEVEL_TOO_LOW'?`Missão exige nível ${accepted.requiredLevel}.`:accepted.error==='GIVER_NOT_CONFIRMED'?'Este NPC não está confirmado como emissor desta missão.':accepted.error==='ALREADY_DONE'?'Missão já concluída.':accepted.error==='ALREADY_ACCEPTED'?'Missão já aceita.':accepted.error==='WRONG_TRIBE'?'Missão destinada à outra tribo.':accepted.error==='WRONG_RANKUP_BRANCH'?'Este personagem deve cumprir o outro desafio de promoção Morion.':accepted.error==='RANKUP_CHARACTER_NAME_REQUIRED'?'O nome válido do personagem é necessário para selecionar o desafio de promoção.':accepted.error==='PREREQUISITE_NOT_COMPLETED'?'Conclua primeiro a missão anterior desta sequência.':accepted.error==='PREREQUISITE_DATA_UNAVAILABLE'?'Os pré-requisitos desta missão não estão completos no catálogo local.':accepted.error==='PROMOTION_SEQUENCE'?'Conclua primeiro a promoção de classe anterior.':accepted.error==='PROMOTION_SKILLS_REQUIRED'?'Aprenda todas as habilidades liberadas até este tier antes de iniciar o desafio.':accepted.error==='PROMOTION_QUEST_ALREADY_ACTIVE'?'Já existe um desafio de promoção deste tier em andamento.':accepted.error==='OBJECTIVE_UNSUPPORTED'||accepted.error==='ACCEPT_EFFECT_UNSUPPORTED'?'Esta missão depende de uma mecânica ainda não implementada; ela não foi iniciada.':'Missão indisponível.'};
      const initialItems=accepted.quest.onAccept??[];
      for(const item of initialItems)if(!getItem(item.code)||!Number.isSafeInteger(item.count)||item.count<1)return {error:`Item inicial sem validação local: ${item.code??'código ausente'}.`};
      const inventory=initialItems.reduce((items:LocalInventoryItem[],item:{code:string;count:number})=>addItem(items,item.code,item.count),[...character.inventory]);
      return {character:{...character,inventory,pwebWorldQuests:accepted.states}};
    }
    const current=character.pwebWorldQuests?.[questId],definition=loadPwebWorldQuest(questId);
    if(!definition||!current)return {error:'Missão não aceita por este personagem.'};
    const turned=turnInPwebWorldQuest(character.pwebWorldQuests,questId,{npcId,mapId,race:character.tribe,characterName:character.name,journal:action==='complete',changeJob:character.changeJob??0,classId:character.classId,skillLevels:character.skillLevels??{}});
    if(!turned.ok)return {error:turned.error==='OBJECTIVES_INCOMPLETE'?'Conclua os objetivos antes de entregar.':turned.error==='JOURNAL_COMPLETION_NOT_CONFIRMED'?'O Guia não pode concluir esta missão; ela exige entrega confirmada em NPC.':turned.error==='PREREQUISITE_NOT_COMPLETED'?'A sequência anterior da missão não está concluída.':turned.error==='RANKUP_CHARACTER_NAME_REQUIRED'?'O nome do personagem é necessário para validar a sequência da promoção.':turned.error==='PROMOTION_SEQUENCE'?'A promoção anterior do personagem não corresponde ao desafio.':turned.error==='PROMOTION_SKILLS_REQUIRED'?'Aprenda todas as habilidades liberadas até este tier antes de entregar.':'Este NPC não está confirmado para receber a missão.'};
    let turnInInventory=[...character.inventory];
    for(const item of pwebWorldQuestTurnInItems(definition)){
      const consumed=removeItem(turnInInventory,item.code,item.count);
      if(!consumed)return {error:'Conclua os objetivos antes de entregar.'};
      turnInInventory=consumed;
    }
    const granted=grantPwebWorldQuestRewards({...character,inventory:turnInInventory},definition);if(!granted.ok)return {error:granted.error};
    let nextCharacter:LocalCharacter={...granted.character,pwebWorldQuests:turned.states};
    if(pwebClassPromotionTarget(definition)===2){
      const promoted=advancePwebWorldQuests(turned.states,{kind:'mechanic',questId:'journey.j056',action:'class-promotion',changeJob:nextCharacter.changeJob,npcId,mapId,race:character.tribe});
      if(promoted.changed){
        const ready=promoted.states['journey.j056']?.stage==='READY';
        if(ready){
          const completed=turnInPwebWorldQuest(promoted.states,'journey.j056',{race:character.tribe,auto:true});
          if(!completed.ok)return {error:'A promoção foi validada, mas a jornada PWeb não conseguiu concluir pelo critério automático.'};
          const journeyReward=grantPwebWorldQuestRewards({...nextCharacter,pwebWorldQuests:promoted.states},completed.quest);
          if(!journeyReward.ok)return {error:journeyReward.error};
          nextCharacter={...journeyReward.character,pwebWorldQuests:completed.states};
        }else nextCharacter={...nextCharacter,pwebWorldQuests:promoted.states};
      }
    }
    return {character:nextCharacter};
  });
}

/** Força a equipar um item da bolsa, sem checar requisito, trocando o da mesma categoria. */
function forceEquip(inventory: readonly LocalInventoryItem[], code: string): LocalInventoryItem[] | null {
  const item = getItem(code);
  const entry = inventory.find(row => row.code === code && !row.equipped);
  if (!item || !entry) return null;
  return inventory.map(row => {
    if (row.equipped && getItem(row.code)?.category === item.category) return {...row, equipped: false};
    return row === entry ? {...row, equipped: true} : row;
  });
}

export type AdminCommandResult =
  | {ok: true; message: string; account: LocalAccountView}
  | {ok: false; error: string};

/** Aplica um comando admin ao personagem de qualquer conta. `account` devolvido é a conta de quem comandou. */
async function adminCommandUnlocked(
  username: string,
  password: string,
  target: {username: string; characterId: string},
  commandText: string,
): Promise<AdminCommandResult> {
  const store = await readStore();
  const admin = store.accounts[username.toLowerCase()];
  if (!isAdmin(admin, password)) return {ok: false, error: 'Sem permissão de administrador.'};
  const targetAccount = store.accounts[target.username.toLowerCase()];
  if (!targetAccount) return {ok: false, error: 'Conta alvo não encontrada.'};
  const stored = targetAccount.characters.find(entry => entry.id === target.characterId);
  if (!stored) return {ok: false, error: 'Personagem alvo não encontrado.'};
  const command = parseAdminCommand(commandText);
  const result = applyAdminCommand(normalizeCharacter(stored), command, {
    addItem,
    removeItem,
    equipItem: forceEquip,
    knownItem: (code: string) => !!getItem(code),
  }) as {character: LocalCharacter; message: string} | {error: string};
  if ('error' in result) return {ok: false, error: result.error};
  targetAccount.characters = targetAccount.characters.map(entry => entry.id === target.characterId ? result.character : entry);
  await writeStore(store);
  return {ok: true, message: result.message, account: view(username.toLowerCase(), admin)};
}
