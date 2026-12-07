import originalTraits from '../../game-data/monster-affinities.json' with {type:'json'};
import pwebTraits from '../../game-data/pweb-monster-combat-traits.json' with {type:'json'};

/** Prefer exact Original server data; use captured PWeb fields only for PWeb-only identities. */
export function getMonsterCombatTraits(monsterId,pwebMonsterId=monsterId){
  const original=originalTraits[monsterId];
  const pweb=pwebTraits.monsters[pwebMonsterId];
  return {
    kind:original?.kind??(pweb?.undead===true?'undead':undefined),
    resistances:original?.resistances??pweb?.resist??{},
    source:original?'ORIGINAL_INF':pweb?'PWEB_WIKI':'UNKNOWN',
  };
}
