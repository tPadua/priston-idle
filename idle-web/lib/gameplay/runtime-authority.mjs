import {createAuthorityStoreWithAdapters} from './runtime-authority-core.mjs';
import {createProductionAuthorityRng} from './runtime-authority-rng.mjs';

let runtimeIdSequence=0;
function createRuntimeIdFactory() {
  const cryptoApi=globalThis.crypto;
  const nonce=cryptoApi?.randomUUID?.()??`${Date.now().toString(36)}-${(++runtimeIdSequence).toString(36)}`;
  let localSequence=0;
  return kind=>`${kind}:${nonce}:${++localSequence}`;
}

// This is the only runtime store constructor imported by normal UI flow.
// It accepts session and the trusted, bundled catalog only. RNG and identity
// sources are created within the authority module.
export function createRuntimeAuthorityStore({session,itemCatalog}) {
  return createAuthorityStoreWithAdapters({session,itemCatalog,rng:createProductionAuthorityRng(),idFactory:createRuntimeIdFactory()});
}

/** DEV manual hover QA keeps normal production entropy and adds only the canonical mob-position fixture capability. */
export function createHoverQaRuntimeAuthorityStore({session,itemCatalog}) {
  if(process.env.NODE_ENV!=='development')return createRuntimeAuthorityStore({session,itemCatalog});
  return createAuthorityStoreWithAdapters({session,itemCatalog,rng:createProductionAuthorityRng(),idFactory:createRuntimeIdFactory(),hoverQaFixture:true});
}

export {SOURCE_CLASS_BASE_STATS,createCharacterRuntimeState,MONSTER_TEMPLATE_MONSEN} from './runtime-authority-core.mjs';
