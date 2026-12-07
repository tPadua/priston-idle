export const armBeetleDescriptor = {
  id: 'arm-beetle',
  name: 'ArmBeetle',
  sourceDir: 'bin/Client/char/monster/ArmBeetle',
  smdPath: 'bin/Client/char/monster/ArmBeetle/ArmBeetle.smd',
  smbPath: 'bin/Client/char/monster/ArmBeetle/ArmBeetle.smb',
  inxPath: 'bin/Client/char/monster/ArmBeetle/ArmBeetle.inx',
  texturePaths: ['bin/Client/char/monster/ArmBeetle/ArmBeetle.bmp'],
  outputSlug: 'ArmBeetle'
};

export const hopyDescriptor = {
  id: 'hopy',
  name: 'HOPY',
  sourceDir: 'bin/Client/char/monster/hopy',
  smdPath: 'bin/Client/char/monster/hopy/hopy.smd',
  smbPath: 'bin/Client/char/monster/hopy/hopy.smb',
  inxPath: 'bin/Client/char/monster/hopy/hopy.inx',
  texturePaths: ['bin/Client/char/monster/hopy/Monhobi.bmp'],
  outputSlug: 'Hopy'
};

export const evilPlantDescriptor = {
  id: 'bin-client-char-monster-evilplant-evilplant',
  name: 'EvilPlant',
  sourceDir: 'bin/Client/char/monster/EvilPlant',
  smdPath: 'bin/Client/char/monster/EvilPlant/EvilPlant.smd',
  smbPath: 'bin/Client/char/monster/EvilPlant/EvilPlant.smb',
  inxPath: 'bin/Client/char/monster/EvilPlant/EvilPlant.inx',
  texturePaths: [
    'bin/Client/char/monster/EvilPlant/evilmaple.bmp',
    'bin/Client/char/monster/EvilPlant/mapleleaf.tga',
    'bin/Client/char/monster/EvilPlant/EvilPlant.BMP',
    'bin/Client/char/monster/EvilPlant/EvilLeaf.TGA'
  ],
  materialTextureIndices: { 1: 0, 2: 1, 3: 2, 4: 3 },
  materialStates: [
    { doubleSided: true },
    { alphaMode: 'BLEND', alphaCutoff: 0.5, doubleSided: true },
    { doubleSided: true },
    { alphaMode: 'BLEND', alphaCutoff: 0.5, doubleSided: true }
  ],
  outputSlug: 'EvilPlant'
};
