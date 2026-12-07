import {SOURCE_GROUND_ITEM_LIFETIME_MS} from './monster-loot-source.mjs';

export const SOURCE_GOLD_CODE='GG101';
export const SOURCE_GOLD_CURRENCY_NAME='Ouro';
export const SOURCE_GOLD_MINIMUM=8;
export const SOURCE_GOLD_MAXIMUM=14;
// PRISONIDLE-only design reward for starter encounter kills; not a PristonTale source drop value.
export const PRISONIDLE_STARTER_GOLD_MINIMUM=2;
export const PRISONIDLE_STARTER_GOLD_MAXIMUM=5;
export const SOURCE_GOLD_LIFETIME_MS=SOURCE_GROUND_ITEM_LIFETIME_MS.low;

/** Source GetRandomPos(Min, Max): rand() % ((Max + 1) - Min) + Min. */
export function sourceGoldAmountFromRand(randValue,minimum=SOURCE_GOLD_MINIMUM,maximum=SOURCE_GOLD_MAXIMUM){
  if(!Number.isInteger(randValue)||randValue<0||randValue>32767)throw new RangeError('Source rand value must be an integer in 0..32767');
  if(!Number.isInteger(minimum)||!Number.isInteger(maximum)||minimum<0||maximum<minimum)throw new RangeError('Source gold range must be ordered non-negative integers');
  return randValue%((maximum+1)-minimum)+minimum;
}

/** cINVENTORY::CheckMoneyLimit from the original client. */
export function sourceGoldWalletLimit({level,changeJob=0}={}){
  if(!Number.isInteger(level)||level<1)return null;
  if(level<=10)return 200_000;
  if(!Number.isInteger(changeJob)||changeJob<0||changeJob>3)return null;
  if(changeJob===0)return Math.max(0,level*200_000-1_800_000);
  return [null,10_000_000,50_000_000,100_000_000][changeJob]??null;
}

export function canReceiveSourceGold({currentGold,amount,level,changeJob=0}={}){
  if(!Number.isSafeInteger(currentGold)||currentGold<0||!Number.isSafeInteger(amount)||amount<0)return false;
  const limit=sourceGoldWalletLimit({level,changeJob});
  return Number.isSafeInteger(limit)&&currentGold+amount<=limit;
}
