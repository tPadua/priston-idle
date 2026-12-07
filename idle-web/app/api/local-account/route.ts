import {NextResponse} from 'next/server';
import {adminItems,pwebWelcome,pwebTutorialAction,pwebWorldQuestAction,useCrystal} from '../../../lib/local-accounts';
import {adminCommand, learnSkill, lowQuestAction, adminListAccounts, awardExperience, buyItem, createCharacter, equipItem, loginAccount, questAction, registerAccount, registerDeath, registerRespawn, repairInventoryItem, sellItem, spendStatPoint, unequipItem, usePotion,warehouseTransfer} from '../../../lib/local-accounts';

export const dynamic = 'force-dynamic';

type Body = {action?: unknown; username?: unknown; password?: unknown; name?: unknown; tribe?: unknown; classId?: unknown; face?: unknown; gender?: unknown; characterId?: unknown; monsterId?: unknown; pwebMonsterId?:unknown; stageSlug?:unknown; spawnInstanceId?:unknown;targetMonsterId?:unknown; fromHotbar?:unknown; stat?: unknown; code?: unknown; itemCode?:unknown;instanceId?:unknown;qty?: unknown; npcId?: unknown; questAction?: unknown; tutorialAction?:unknown;value?:unknown;questId?: unknown; skillCode?: unknown; target?: unknown; command?: unknown; respawnMode?: unknown;direction?:unknown;operationId?:unknown};

function text(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

export async function POST(request: Request) {
  let body: Body;
  try {
    body = (await request.json()) as Body;
  } catch {
    return NextResponse.json({ok: false, error: 'Requisição inválida.'}, {status: 400});
  }
  const username = text(body.username);
  const password = typeof body.password === 'string' ? body.password : '';

  if (body.action === 'register') return NextResponse.json(await registerAccount(username, password));
  if (body.action === 'login') return NextResponse.json(await loginAccount(username, password));
  if (body.action === 'createCharacter') {
    return NextResponse.json(await createCharacter(username, password, {
      name: text(body.name),
      tribe: text(body.tribe),
      classId: text(body.classId),
      face: Number(body.face),
      gender: text(body.gender) || undefined,
    }));
  }
  const characterId = text(body.characterId);
  const code = text(body.code);
  const qty = Number(body.qty ?? 1);
  if (body.action === 'usePotion') return NextResponse.json(await usePotion(username, password, characterId, code,body.fromHotbar===true));
  if (body.action === 'useCrystal') return NextResponse.json(await useCrystal(username,password,characterId,code));
  if (body.action === 'equipItem') return NextResponse.json(await equipItem(username, password, characterId, code,text(body.instanceId)));
  if (body.action === 'unequipItem') return NextResponse.json(await unequipItem(username, password, characterId, code,text(body.instanceId)));
  const npcId = text(body.npcId);
  if(body.action==='pwebWelcome')return NextResponse.json(await pwebWelcome(username,password,characterId,text(body.questAction),npcId));
  if(body.action==='pwebTutorial')return NextResponse.json(await pwebTutorialAction(username,password,characterId,text(body.tutorialAction),text(body.value),text(body.stageSlug),text(body.itemCode),text(body.instanceId),text(body.targetMonsterId),text(body.spawnInstanceId)));
  if(body.action==='pwebWorldQuest')return NextResponse.json(await pwebWorldQuestAction(username,password,characterId,text(body.questAction),text(body.questId),Number(body.npcId),text(body.stageSlug)));
  if(body.action==='warehouseTransfer')return NextResponse.json(await warehouseTransfer(username,password,characterId,npcId,text(body.direction),code,qty,text(body.operationId)));
  if (body.action === 'buyItem') return NextResponse.json(await buyItem(username, password, characterId, npcId, code, qty));
  if (body.action === 'repairEquipment') return NextResponse.json(await repairInventoryItem(username,password,characterId,npcId,code,text(body.instanceId)));
  if (body.action === 'sellItem') return NextResponse.json(await sellItem(username, password, characterId, npcId, code, qty,text(body.instanceId)));
  if (body.action === 'learnSkill') {
    return NextResponse.json(await learnSkill(username, password, text(body.characterId), text(body.skillCode)));
  }
  if (body.action === 'spendPoint') {
    return NextResponse.json(await spendStatPoint(username, password, text(body.characterId), text(body.stat)));
  }
  if (body.action === 'awardExp') {
    return NextResponse.json(await awardExperience(username, password, text(body.characterId), text(body.monsterId),text(body.stageSlug),text(body.pwebMonsterId),text(body.spawnInstanceId)));
  }
  if (body.action === 'lowQuest') {
    const action = text(body.questAction);
    if (action !== 'accept' && action !== 'turnIn') return NextResponse.json({ok: false, error: 'Ação de missão desconhecida.'}, {status: 400});
    return NextResponse.json(await lowQuestAction(username, password, characterId, action, text(body.questId)));
  }
  if (body.action === 'quest') {
    const action = text(body.questAction);
    if (action !== 'accept' && action !== 'talk' && action !== 'turnIn') return NextResponse.json({ok: false, error: 'Ação de missão desconhecida.'}, {status: 400});
    return NextResponse.json(await questAction(username, password, characterId, action, text(body.target) || undefined));
  }
  if (body.action === 'adminList') return NextResponse.json(await adminListAccounts(username, password));
  if (body.action === 'adminItems')return NextResponse.json(await adminItems(username,password));
  if (body.action === 'adminCommand') {
    const target = typeof body.target === 'object' && body.target !== null ? body.target as {username?: unknown; characterId?: unknown} : {};
    return NextResponse.json(await adminCommand(username, password, {username: text(target.username), characterId: text(target.characterId)}, text(body.command)));
  }
  if (body.action === 'death') return NextResponse.json(await registerDeath(username, password, characterId));
  if (body.action === 'respawn') {
    const mode = body.respawnMode ?? 'field';
    if (mode !== 'field' && mode !== 'town') return NextResponse.json({ok: false, error: 'Modo de retorno inválido.'}, {status: 400});
    return NextResponse.json(await registerRespawn(username, password, characterId, mode));
  }
  return NextResponse.json({ok: false, error: 'Ação desconhecida.'}, {status: 400});
}
