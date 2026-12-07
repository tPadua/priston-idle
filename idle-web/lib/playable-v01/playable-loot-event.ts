/** Evento de loot que cai no chão do mundo local (V0.2). Só o tipo: a lógica mora em playable-v02-facade-item-replay. */
export type V02PlayableLootEvent = Readonly<{id: string; definitionCode: string; position: Readonly<{x: number; y: number; z: number}>}>;
