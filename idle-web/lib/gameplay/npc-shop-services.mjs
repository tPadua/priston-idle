/** The Original client exposes the repair controls for equipment NPCs, not SIN_ETC shops. */
export function supportsOriginalEquipmentRepair(sourceFile,kind){
  return kind==='blacksmith'||(typeof sourceFile==='string'&&/(?:^|[\\/])[^\\/]*-equip\d*\.npc$/i.test(sourceFile));
}
