export const PRISONIDLE_MOVEMENT_INTENT_OWNERS = Object.freeze([
  'NONE','KEYBOARD','CLICK_MOVE','MONSTER_APPROACH','ITEM_APPROACH','MONEY_APPROACH','AUTO_HUNT','RETURN_HOME'
]);

/** Explicit owner for movement commands. Manual input cannot be pre-empted by a late automatic intent. */
export function createPrisonIdleMovementIntentOwner() {
  let owner='NONE';
  let revision=0;
  let movementIntentGeneration=0;
  const changed=()=>{revision+=1;movementIntentGeneration+=1;};
  return Object.freeze({
    getSnapshot:()=>Object.freeze({owner,revision,movementIntentGeneration}),
    claimKeyboard:()=>{if(owner!=='KEYBOARD'){owner='KEYBOARD';changed();}return true;},
    issueKeyboardIntent:()=>{owner='KEYBOARD';changed();return movementIntentGeneration;},
    releaseKeyboard:held=>{
      if(!held&&owner==='KEYBOARD'){owner='NONE';changed();}
      return owner;
    },
    claimAutomatic:(nextOwner,keyboardHeld=false)=>{
      if(!PRISONIDLE_MOVEMENT_INTENT_OWNERS.includes(nextOwner)||nextOwner==='NONE'||nextOwner==='KEYBOARD')throw new TypeError(`Invalid automatic movement owner: ${nextOwner}`);
      if(keyboardHeld||owner==='KEYBOARD')return false;
      owner=nextOwner;changed();return true;
    },
    captureGeneration:()=>movementIntentGeneration,
    isCurrent:generation=>Number.isSafeInteger(generation)&&generation===movementIntentGeneration,
    isCurrentOwner:(expectedOwner,generation)=>owner===expectedOwner&&Number.isSafeInteger(generation)&&generation===movementIntentGeneration,
    release:(expectedOwner,expectedGeneration)=>{
      if(owner===expectedOwner&&(expectedGeneration===undefined||expectedGeneration===movementIntentGeneration)){owner='NONE';changed();return true;}
      return false;
    },
    reset:()=>{if(owner!=='NONE'){owner='NONE';changed();}return owner;}
  });
}
