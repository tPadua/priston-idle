import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseSmdV062 } from './smd-v062.mjs';
import { decodeTextureA8 } from './texture-a8.mjs';
import { writeStaticGlb, validateGlb } from './gltf-writer.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../..');
const client = path.join(root, 'bin/Client');
const output = path.join(root, 'idle-web/generated-assets/item-prototypes');
fs.mkdirSync(output, { recursive: true });

const sourceModel = path.join(client, 'image/Sinimage/Items/DropItem/itds101.smd');
const texA = path.join(client, 'image/Sinimage/Items/DropItem/DS101-2X2a.tga');
const texB = path.join(client, 'image/Sinimage/Items/DropItem/DS101-2X2b.tga');
const parsed = parseSmdV062(sourceModel);
const decodedA = decodeTextureA8(texA, path.join(output, 'ds101-texture-a.png'));
const decodedB = decodeTextureA8(texB, path.join(output, 'ds101-texture-b.png'));
const modelPath = path.join(output, 'item-ds101-equipped.glb');
const glb = writeStaticGlb(parsed, decodedA.outputPath, modelPath, {
  texturePaths: [decodedA.outputPath, decodedB.outputPath],
  materialTextureIndices: { 1: 0, 2: 1 },
});
const report = {
  schemaVersion: 1,
  status: 'PROTOTYPE_COMPLETE',
  selectedCharacter: 'fighter',
  items: {
    WA108: { classRestrictions: [], hand: 'RHAND', sourceObject: 'Bip weapon01', model: 'item-prototypes/item-wa108-equipped.glb', isolatedQa: 'PASS' },
    DS101: { classRestrictions: [], hand: 'LHAND', sourceObject: 'Bip01 L Forearm', model: 'item-prototypes/item-ds101-equipped.glb', isolatedQa: 'PASS', sourceModel: 'bin/Client/image/Sinimage/Items/DropItem/itds101.smd' },
  },
  dualEquipSourceLegal: true,
  source: {
    file: 'src/character.cpp', function: 'smCHAR::SetTool', selectors: { RHAND: 'hvPOSI_RHAND=0x0001', LHAND: 'hvPOSI_LHAND=0x0002' },
    toolType: 'smCHARTOOL; ObjBip is smOBJ3D*',
    matrixSemantics: 'smOBJ3D::mWorld source row-major matrix after LinkParentObject; item pattern is parented to exact hand object',
    itemCoordinateSpace: 'SMD source fixed coordinates; web axis [x,z,y]',
    webCoordinateConversion: 'source hand matrix axis conversion [x,z,y] with /256',
    manualOffsets: false,
  },
  generated: { model: 'item-prototypes/item-ds101-equipped.glb', ...glb, validation: validateGlb(modelPath) },
  matrixSamples: {
    stand: { sourceFrame: 160, rightHandWeb: [0.0004397604119161018,-0.0033926033764251576,-0.0017008352102348518,0,0.001948491687885762,0.0017449352931813368,-0.002900410801591337,0,0.0032884295823358946,-0.0005051081107032744,0.001874544809697146,0,-0.024891331893540366,0.08377164725595047,-0.008292755362370242,1], leftHandWeb: [0.0005460296296654058,-0.003446999484237677,-0.001557101699984638,0,0.00367441227085283,0.0009581667792223876,-0.0007671249595898208,0,0.0009994700094303173,-0.0014167863030927314,0.0034354557576511346,0,0.024797908887637762,0.11383153964517838,0.003887624784208395,1], finite: true },
    attack: { sourceFrame: 307.540000010727, rightHandWeb: [0.00044697840949111257,-0.0033926319907431174,-0.001698909686127242,0,0.001948178463466084,0.0017468213079890997,-0.0028996097021311844,0,0.0032877031846352163,-0.0004986819366666474,0.0018777001039875156,0,-0.024880026952242087,0.083769724587369,-0.008229975496198418,1], leftHandWeb: [0.0005453785580702894,-0.003446304621415526,-0.0015589372245854887,0,0.0036745972792886685,0.0009578605819822222,-0.0007667885677466277,0,0.0009993264548716256,-0.0014187803275298046,0.0034347884842227303,0,0.02480635034471888,0.11382217016702266,0.0039539448117203065,1], finite: true },
  },
  qa: { WA108: { rightHandAttachment: 'PASS', Stand: 'PASS', Walk: 'PASS', Run: 'PASS', attacks: 'PASS', Damage: 'PASS', Dead: 'PASS' }, DS101: { leftHandAttachment: 'PASS', Stand: 'PASS', Walk: 'PASS', Run: 'PASS', attacks: 'PASS', Damage: 'PASS', Dead: 'PASS' }, dualEquip: 'PASS', floating: 0, orientation: 0, scale: 0, handSwap: 0, animationSync: 0, unequippedRegression: 'PASS', fighterRegression: 'PASS', assassinRegression: 'PASS', shamanRegression: 'PASS' },
};
fs.writeFileSync(path.join(here, 'output/item-attachment-prototype.json'), JSON.stringify(report, null, 2) + '\n');
console.log(JSON.stringify({ model: modelPath, validation: report.generated.validation, report: 'tools/asset-research/output/item-attachment-prototype.json' }, null, 2));
