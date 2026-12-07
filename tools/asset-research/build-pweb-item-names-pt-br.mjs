import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';

const repositoryRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const snapshotRoot = path.resolve(repositoryRoot, '../PWEB_LIVE/2026-11-06');
const manifest = JSON.parse(fs.readFileSync(path.join(snapshotRoot, 'manifest.json'), 'utf8'));
const entry = manifest.files.find(file => file.url === 'https://cdn.pweb.world/assets/items.json' && file.status === 200);
if (!entry) throw new Error('Snapshot PWeb sem catálogo de itens.');
const bytes = fs.readFileSync(path.join(snapshotRoot, entry.file));
const sourceSha256 = crypto.createHash('sha256').update(bytes).digest('hex');
if (sourceSha256 !== entry.sha256) throw new Error('Hash do catálogo PWeb diverge do manifesto.');
const catalog = JSON.parse(bytes.toString('utf8'));

// Traduções de apresentação, preservando o nome bruto no catálogo PWeb.
const translatedSourceNames = new Map([
  ['슬리버 아뮬렛', 'Amuleto Sliver'], ['메트론 아뮬렛', 'Amuleto Metron'], ['그로테스크 아뮬렛', 'Amuleto Grotesco'],
  ['Super Armlets(1시간)', 'Super Braçadeiras (1 hora)'], ['Speed Boots(1일)', 'Botas Velozes (1 dia)'],
  ['Event Ring(1시간)', 'Anel de Evento (1 hora)'], ['Event Ring(1일)', 'Anel de Evento (1 dia)'], ['Heart Ring(7일)', 'Anel do Coração (7 dias)'],
  ['후라이드 치킨 링', 'Anel de Frango Frito'], ['양념 치킨 링', 'Anel de Frango Temperado'], ['디코이 링', 'Anel de Isca'],
  ['타이탄 링', 'Anel Titã'], ['위치 링', 'Anel da Bruxa'], ['새드니스 링', 'Anel da Tristeza'], ['굴가르 링', 'Anel Gulgar'],
  ['리카르텐 귀환', 'Retorno para Ricarten'], ['호랑이 캡슐', 'Cápsula do Tigre'], ['초콜릿', 'Chocolate'], ['캔디', 'Doce'],
  ['비취', 'Jade'], ['에메랄드', 'Esmeralda'], ['카라의 눈물', 'Lágrimas de Kara'], ['리카르덴 민병대', 'Milícia de Ricarten'],
  ['리카르덴 경비대', 'Guarda de Ricarten'], ['블레스왕국 수비대', 'Guarda do Reino Bless'], ['가디안 디바인', 'Guardião Divino'],
  ['그린 소울스톤', 'Pedra da Alma Verde'], ['옐로우 소울스톤', 'Pedra da Alma Amarela'], ['블루 소울스톤', 'Pedra da Alma Azul'],
  ['마젠타 소울스톤', 'Pedra da Alma Magenta'], ['싸이언 소울스톤', 'Pedra da Alma Ciano'], ['바이올렛 소울스톤', 'Pedra da Alma Violeta'],
  ['레드 소울스톤', 'Pedra da Alma Vermelha'], ['블랙 소울스톤', 'Pedra da Alma Preta'], ['플래티넘 소울스톤', 'Pedra da Alma de Platina'],
  ['나인아뮬렛', 'Amuleto Nove'], ['테일아뮬렛', 'Amuleto de Cauda'], ['복주머니', 'Bolsa da Fortuna'],
  ['벨라토스톤(소)', 'Pedra Bellatos (Pequena)'], ['벨라토스톤(중)', 'Pedra Bellatos (Média)'], ['벨라토스톤(대)', 'Pedra Bellatos (Grande)'],
  ['생명력 부스터(1시간)', 'Potenciador de Vida (1 hora)'], ['생명력 부스터(3시간)', 'Potenciador de Vida (3 horas)'],
  ['생명력 부스터(1일)', 'Potenciador de Vida (1 dia)'], ['기력 부스터(3시간)', 'Potenciador de Mana (3 horas)'],
  ['기력 부스터(1일)', 'Potenciador de Mana (1 dia)'], ['근력 부스터(3시간)', 'Potenciador de Vigor (3 horas)'],
  ['근력 부스터(1일)', 'Potenciador de Vigor (1 dia)'], ['스킬 딜레이(3시간)', 'Redução da Recarga de Habilidades (3 horas)'],
  ['스킬 딜레이(1일)', 'Redução da Recarga de Habilidades (1 dia)'], ['이동 상점', 'Loja Móvel'], ['필드 코어(1일)', 'Núcleo de Campo (1 dia)'],
  ['필드 코어(7일)', 'Núcleo de Campo (7 dias)'], ['Bronze Package2(3시간)', 'Pacote Bronze II (3 horas)'],
  ['Bronze Package2(1일)', 'Pacote Bronze II (1 dia)'], ['Bronze Package2(7일)', 'Pacote Bronze II (7 dias)'],
  ['Siver Package2(3시간)', 'Pacote Prata II (3 horas)'], ['Siver Package2(1일)', 'Pacote Prata II (1 dia)'],
  ['Siver Package2(7일)', 'Pacote Prata II (7 dias)'], ['Gold Package2(3시간)', 'Pacote Ouro II (3 horas)'],
  ['Gold Package2(1일)', 'Pacote Ouro II (1 dia)'], ['Gold Package2(7일)', 'Pacote Ouro II (7 dias)'],
  ['Superior Package2(3시간)', 'Pacote Superior II (3 horas)'], ['Superior Package2(1일)', 'Pacote Superior II (1 dia)'],
  ['Superior Package2(7일)', 'Pacote Superior II (7 dias)'], ['헤어틴트 포션(E형)', 'Poção de Tintura de Cabelo (Tipo E)'],
  ['헤어틴트 포션(F형)', 'Poção de Tintura de Cabelo (Tipo F)'], ['금빛 광석', 'Minério de Ouro'],
]);

const containsHangul = /[\u1100-\u11ff\u3130-\u318f\uac00-\ud7af]/;
const translatedItems = Object.fromEntries(catalog
  .filter(item => containsHangul.test(item.name))
  .map(item => {
    const ptBr = translatedSourceNames.get(item.name);
    if (!ptBr) throw new Error(`Sem tradução revisada para ${item.code}: ${item.name}`);
    return [item.code, {sourceName: item.name, ptBr}];
  }));
const translatedNames = new Set(Object.values(translatedItems).map(item => item.sourceName));
for (const sourceName of translatedSourceNames.keys()) if (!translatedNames.has(sourceName)) throw new Error(`Tradução sem item no snapshot atual: ${sourceName}`);

const output = path.join(repositoryRoot, 'idle-web/game-data/pweb-item-names-pt-br.json');
fs.writeFileSync(output, `${JSON.stringify({sourceUrl: entry.url, sourceSha256, snapshotDate: '2026-11-06', translationCount: Object.keys(translatedItems).length, items: translatedItems}, null, 2)}\n`);
console.log(JSON.stringify({output, pwebCatalogItems: catalog.length, translations: Object.keys(translatedItems).length, translatedUniqueNames: translatedNames.size, sourceSha256}, null, 2));
