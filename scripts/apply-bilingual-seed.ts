/**
 * Merges extra English concepts into packs/en/concepts.json and adds
 * en-kn + en-ja entries (machine confidence, seed sources).
 * Run: npx tsx scripts/apply-bilingual-seed.ts
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { collides } from './lib/collisions.js';

interface SeedWord {
  id: string;
  forms: string[];
  pos: 'n' | 'adj' | 'adv';
  needsDet?: boolean;
  kn: { roman: string; native: string; collidesWithEnglish?: boolean; pronHint?: string };
  ja: { roman: string; native: string; collidesWithEnglish?: boolean; pronHint?: string };
}

const SEED: SeedWord[] = [
  { id: 'life.n', forms: ['life', 'lives'], pos: 'n', kn: { roman: 'jeeva', native: 'ಜೀವ' }, ja: { roman: 'jinsei', native: '人生' } },
  { id: 'people.n', forms: ['people'], pos: 'n', kn: { roman: 'janaru', native: 'ಜನರು' }, ja: { roman: 'hitobito', native: '人々' } },
  { id: 'music.n', forms: ['music'], pos: 'n', kn: { roman: 'sangeetha', native: 'ಸಂಗೀತ' }, ja: { roman: 'ongaku', native: '音楽' } },
  { id: 'movie.n', forms: ['movie', 'movies'], pos: 'n', kn: { roman: 'cinema', native: 'ಸಿನಿಮಾ', collidesWithEnglish: true, pronHint: 'CHI-nuh-mah' }, ja: { roman: 'eiga', native: '映画' } },
  { id: 'phone.n', forms: ['phone', 'phones'], pos: 'n', kn: { roman: 'duravaani', native: 'ದೂರವಾಣಿ' }, ja: { roman: 'denwa', native: '電話' } },
  { id: 'computer.n', forms: ['computer', 'computers'], pos: 'n', kn: { roman: 'ganaka', native: 'ಗಣಕ' }, ja: { roman: 'konpyuuta', native: 'コンピューター' } },
  { id: 'language.n', forms: ['language', 'languages'], pos: 'n', kn: { roman: 'bhaashe', native: 'ಭಾಷೆ' }, ja: { roman: 'gengo', native: '言語' } },
  { id: 'word.n', forms: ['word', 'words'], pos: 'n', kn: { roman: 'pada', native: 'ಪದ' }, ja: { roman: 'kotoba', native: '言葉' } },
  { id: 'story.n', forms: ['story', 'stories'], pos: 'n', kn: { roman: 'kathe', native: 'ಕಥೆ' }, ja: { roman: 'hanashi', native: '話' } },
  { id: 'game.n', forms: ['game', 'games'], pos: 'n', kn: { roman: 'aata', native: 'ಆಟ' }, ja: { roman: 'geemu', native: 'ゲーム' } },
  { id: 'idea.n', forms: ['idea', 'ideas'], pos: 'n', kn: { roman: 'vichaara', native: 'ವಿಚಾರ' }, ja: { roman: 'kangae', native: '考え' } },
  { id: 'problem.n', forms: ['problem', 'problems'], pos: 'n', kn: { roman: 'samasya', native: 'ಸಮಸ್ಯೆ' }, ja: { roman: 'mondai', native: '問題' } },
  { id: 'reason.n', forms: ['reason', 'reasons'], pos: 'n', kn: { roman: 'kaarana', native: 'ಕಾರಣ' }, ja: { roman: 'riyuu', native: '理由' } },
  { id: 'place.n', forms: ['place', 'places'], pos: 'n', kn: { roman: 'sthala', native: 'ಸ್ಥಳ' }, ja: { roman: 'basho', native: '場所' } },
  { id: 'home.n', forms: ['home', 'homes'], pos: 'n', kn: { roman: 'mana', native: 'ಮನ' }, ja: { roman: 'uchi', native: '家' } },
  { id: 'beautiful.adj', forms: ['beautiful'], pos: 'adj', kn: { roman: 'sundara', native: 'ಸುಂದರ' }, ja: { roman: 'utsukushii', native: '美しい' } },
  { id: 'happy.adj', forms: ['happy'], pos: 'adj', kn: { roman: 'santosha', native: 'ಸಂತೋಷ' }, ja: { roman: 'shiawase', native: '幸せ' } },
  { id: 'sad.adj', forms: ['sad'], pos: 'adj', kn: { roman: 'dukha', native: 'ದುಃಖ' }, ja: { roman: 'kanashii', native: '悲しい' } },
  { id: 'fast.adj', forms: ['fast'], pos: 'adj', kn: { roman: 'vega', native: 'ವೇಗ' }, ja: { roman: 'hayai', native: '速い' } },
  { id: 'slow.adj', forms: ['slow'], pos: 'adj', kn: { roman: 'nidhana', native: 'ನಿಧಾನ' }, ja: { roman: 'osoi', native: '遅い' } },
  { id: 'easy.adj', forms: ['easy'], pos: 'adj', kn: { roman: 'sahaja', native: 'ಸಹಜ' }, ja: { roman: 'kantan', native: '簡単' } },
  { id: 'hard.adj', forms: ['hard'], pos: 'adj', kn: { roman: 'kathina', native: 'ಕಠಿಣ' }, ja: { roman: 'muzukashii', native: '難しい' } },
  { id: 'coffee.n', forms: ['coffee'], pos: 'n', kn: { roman: 'kaapi', native: 'ಕಾಫಿ' }, ja: { roman: 'koohii', native: 'コーヒー' } },
  { id: 'tea.n', forms: ['tea'], pos: 'n', kn: { roman: 'caha', native: 'ಚಹಾ' }, ja: { roman: 'ocha', native: 'お茶' } },
  { id: 'bread.n', forms: ['bread'], pos: 'n', kn: { roman: 'rotti', native: 'ರೊಟ್ಟಿ' }, ja: { roman: 'pan', native: 'パン' } },
  { id: 'meat.n', forms: ['meat'], pos: 'n', kn: { roman: 'mamsa', native: 'ಮಾಂಸ' }, ja: { roman: 'niku', native: '肉' } },
  { id: 'breakfast.n', forms: ['breakfast'], pos: 'n', kn: { roman: 'tindi', native: 'ತಿಂಡಿ' }, ja: { roman: 'asagohan', native: '朝ご飯' } },
  { id: 'lunch.n', forms: ['lunch'], pos: 'n', kn: { roman: 'madhyahna', native: 'ಮಧ್ಯಾಹ್ನ' }, ja: { roman: 'hirugohan', native: '昼ご飯' } },
  { id: 'dinner.n', forms: ['dinner'], pos: 'n', kn: { roman: 'ratritindi', native: 'ರಾತ್ರಿ ತಿಂಡಿ' }, ja: { roman: 'bangohan', native: '晩ご飯' } },
  { id: 'restaurant.n', forms: ['restaurant', 'restaurants'], pos: 'n', kn: { roman: 'aharagruha', native: 'ಆಹಾರಗೃಹ' }, ja: { roman: 'resutoran', native: 'レストラン' } },
  { id: 'hotel.n', forms: ['hotel', 'hotels'], pos: 'n', kn: { roman: 'hotel', native: 'ಹೋಟೆಲ್', collidesWithEnglish: true, pronHint: 'ho-TEL' }, ja: { roman: 'hoteru', native: 'ホテル' } },
  { id: 'bridge.n', forms: ['bridge', 'bridges'], pos: 'n', kn: { roman: 'setuvey', native: 'ಸೇತುವೆ' }, ja: { roman: 'hashi', native: '橋' } },
  { id: 'boat.n', forms: ['boat', 'boats'], pos: 'n', kn: { roman: 'doni', native: 'ದೋಣಿ' }, ja: { roman: 'fune', native: '船' } },
  { id: 'plane.n', forms: ['plane', 'planes'], pos: 'n', kn: { roman: 'vimana', native: 'ವಿಮಾನ' }, ja: { roman: 'hikouki', native: '飛行機' } },
  { id: 'airport.n', forms: ['airport', 'airports'], pos: 'n', kn: { roman: 'vimanildana', native: 'ವಿಮಾನ ನಿಲ್ದಾಣ' }, ja: { roman: 'kuukou', native: '空港' } },
  { id: 'weather.n', forms: ['weather'], pos: 'n', kn: { roman: 'haavaamaana', native: 'ಹವಾಮಾನ' }, ja: { roman: 'tenki', native: '天気' } },
  { id: 'storm.n', forms: ['storm', 'storms'], pos: 'n', kn: { roman: 'galathe', native: 'ಗಲەتೆ' }, ja: { roman: 'arashi', native: '嵐' } },
  { id: 'season.n', forms: ['season', 'seasons'], pos: 'n', kn: { roman: 'rutu', native: 'ಋತು' }, ja: { roman: 'kisetsu', native: '季節' } },
  { id: 'spring.n', forms: ['spring'], pos: 'n', kn: { roman: 'vasanta', native: 'ವಸಂತ' }, ja: { roman: 'haru', native: '春' } },
  { id: 'summer.n', forms: ['summer'], pos: 'n', kn: { roman: 'greeshma', native: 'ಗ್ರೀಷ್ಮ' }, ja: { roman: 'natsu', native: '夏' } },
  { id: 'winter.n', forms: ['winter'], pos: 'n', kn: { roman: 'shishira', native: 'ಶಿಶಿರ' }, ja: { roman: 'fuyu', native: '冬' } },
  { id: 'autumn.n', forms: ['autumn'], pos: 'n', kn: { roman: 'sharad', native: 'ಶರದ್' }, ja: { roman: 'aki', native: '秋' } },
  { id: 'gold.n', forms: ['gold'], pos: 'n', kn: { roman: 'bangara', native: 'ಬಂಗಾರ' }, ja: { roman: 'kin', native: '金' } },
  { id: 'silver.n', forms: ['silver'], pos: 'n', kn: { roman: 'vendi', native: 'ವೆಂಡಿ' }, ja: { roman: 'gin', native: '銀' } },
  { id: 'wood.n', forms: ['wood'], pos: 'n', kn: { roman: 'marada', native: 'ಮರದ' }, ja: { roman: 'ki', native: '木' } },
  { id: 'glass.n', forms: ['glass'], pos: 'n', kn: { roman: 'kannadi', native: 'ಕನ್ನಡಿ' }, ja: { roman: 'garasu', native: 'ガラス' } },
  { id: 'letter.n', forms: ['letter', 'letters'], pos: 'n', kn: { roman: 'patra', native: 'ಪತ್ರ' }, ja: { roman: 'tegami', native: '手紙' } },
  { id: 'picture.n', forms: ['picture', 'pictures'], pos: 'n', kn: { roman: 'citra', native: 'ಚಿತ್ರ' }, ja: { roman: 'e', native: '絵' } },
  { id: 'camera.n', forms: ['camera', 'cameras'], pos: 'n', kn: { roman: 'camera', native: 'ಕ್ಯಾಮೆರಾ', collidesWithEnglish: true, pronHint: 'CAM-uh-ruh' }, ja: { roman: 'kamera', native: 'カメラ' } },
  { id: 'medicine.n', forms: ['medicine'], pos: 'n', kn: { roman: 'aushadhi', native: 'ಔಷಧಿ' }, ja: { roman: 'kusuri', native: '薬' } },
  { id: 'health.n', forms: ['health'], pos: 'n', kn: { roman: 'aaraogya', native: 'ಆರೋಗ್ಯ' }, ja: { roman: 'kenkou', native: '健康' } },
  { id: 'pain.n', forms: ['pain'], pos: 'n', kn: { roman: 'noppi', native: 'ನೋವು' }, ja: { roman: 'itami', native: '痛み' } },
  { id: 'death.n', forms: ['death'], pos: 'n', kn: { roman: 'mrutyu', native: 'ಮೃತ್ಯು' }, ja: { roman: 'shi', native: '死' } },
  { id: 'birth.n', forms: ['birth'], pos: 'n', kn: { roman: 'janana', native: 'ಜನನ' }, ja: { roman: 'umare', native: '生まれ' } },
  { id: 'church.n', forms: ['church', 'churches'], pos: 'n', kn: { roman: 'devaalaya', native: 'ದೇವಾಲಯ' }, ja: { roman: 'kyoukai', native: '教会' } },
  { id: 'north.n', forms: ['north'], pos: 'n', kn: { roman: 'uttara', native: 'ಉತ್ತರ' }, ja: { roman: 'kita', native: '北' } },
  { id: 'south.n', forms: ['south'], pos: 'n', kn: { roman: 'dakshina', native: 'ದಕ್ಷಿಣ' }, ja: { roman: 'minami', native: '南' } },
  { id: 'east.n', forms: ['east'], pos: 'n', kn: { roman: 'poorva', native: 'ಪೂರ್ವ' }, ja: { roman: 'higashi', native: '東' } },
  { id: 'west.n', forms: ['west'], pos: 'n', kn: { roman: 'paschima', native: 'ಪಶ್ಚಿಮ' }, ja: { roman: 'nishi', native: '西' } },
];

/** Japanese glosses for high-frequency existing concepts (en-ja only). */
const JA_BOOTSTRAP: Record<string, SeedWord['ja']> = {
  'water.n': { roman: 'mizu', native: '水' },
  'time.n': { roman: 'jikan', native: '時間' },
  'day.n': { roman: 'hi', native: '日' },
  'night.n': { roman: 'yoru', native: '夜' },
  'morning.n': { roman: 'asa', native: '朝' },
  'friend.n': { roman: 'tomodachi', native: '友達' },
  'world.n': { roman: 'sekai', native: '世界' },
  'work.n': { roman: 'shigoto', native: '仕事' },
  'money.n': { roman: 'okane', native: 'お金' },
  'food.n': { roman: 'tabemono', native: '食べ物' },
  'house.n': { roman: 'ie', native: '家' },
  'hand.n': { roman: 'te', native: '手' },
  'person.n': { roman: 'hito', native: '人' },
  'road.n': { roman: 'michi', native: '道' },
  'market.n': { roman: 'ichi', native: '市' },
  'shop.n': { roman: 'mise', native: '店' },
  'big.adj': { roman: 'ookii', native: '大きい' },
  'small.adj': { roman: 'chiisai', native: '小さい' },
  'child.n': { roman: 'kodomo', native: '子供' },
  'woman.n': { roman: 'onna', native: '女' },
  'man.n': { roman: 'otoko', native: '男' },
  'love.n': { roman: 'ai', native: '愛' },
  'help.n': { roman: 'tasuke', native: '助け' },
  'school.n': { roman: 'gakkou', native: '学校' },
  'book.n': { roman: 'hon', native: '本' },
  'city.n': { roman: 'machi', native: '町' },
  'country.n': { roman: 'kuni', native: '国' },
  'sun.n': { roman: 'taiyou', native: '太陽' },
  'moon.n': { roman: 'tsuki', native: '月' },
  'star.n': { roman: 'hoshi', native: '星' },
  'fire.n': { roman: 'hi', native: '火' },
  'wind.n': { roman: 'kaze', native: '風' },
  'tree.n': { roman: 'ki', native: '木' },
  'flower.n': { roman: 'hana', native: '花' },
  'dog.n': { roman: 'inu', native: '犬' },
  'cat.n': { roman: 'neko', native: '猫' },
  'fish.n': { roman: 'sakana', native: '魚' },
  'bird.n': { roman: 'tori', native: '鳥' },
  'red.adj': { roman: 'akai', native: '赤い' },
  'black.adj': { roman: 'kuroi', native: '黒い' },
  'white.adj': { roman: 'shiroi', native: '白い' },
  'year.n': { roman: 'toshi', native: '年' },
  'week.n': { roman: 'shuu', native: '週' },
  'hour.n': { roman: 'jikan', native: '時間' },
  'tomorrow.adv': { roman: 'ashita', native: '明日' },
  'yesterday.adv': { roman: 'kinou', native: '昨日' },
};

type Entry = {
  roman: string;
  native: string;
  confidence: 'machine';
  sources: string[];
  collidesWithEnglish?: boolean;
  pronHint?: string;
};

type Report = {
  generatedAt: string;
  entries: Record<string, { checks: { name: string; pass: boolean; detail?: string }[] }>;
};

function toEntry(side: SeedWord['kn'], source: string): Entry {
  const entry: Entry = {
    roman: side.roman,
    native: side.native,
    confidence: 'machine',
    sources: [source],
  };
  const hits = collides(side.roman.replace(/·/g, ''));
  if (side.collidesWithEnglish || hits) {
    entry.collidesWithEnglish = true;
    entry.pronHint = side.pronHint ?? side.roman.toUpperCase();
  }
  return entry;
}

const root = process.cwd();

const conceptsPath = join(root, 'packs/en/concepts.json');
const concepts = JSON.parse(readFileSync(conceptsPath, 'utf8')) as Record<
  string,
  { forms: string[]; pos: string; needsDet?: boolean }
>;

const knEntriesPath = join(root, 'packs/en-kn/entries.json');
const knReportPath = join(root, 'packs/en-kn/validation-report.json');
const knEntries = JSON.parse(readFileSync(knEntriesPath, 'utf8')) as Record<string, Entry>;
const knReport = JSON.parse(readFileSync(knReportPath, 'utf8')) as Report;

const jaDir = join(root, 'packs/en-ja');
const jaEntriesPath = join(jaDir, 'entries.json');
let jaEntries: Record<string, Entry> = {};
try {
  jaEntries = JSON.parse(readFileSync(jaEntriesPath, 'utf8'));
} catch {
  jaEntries = {};
}
let jaReport: Report = { generatedAt: new Date().toISOString(), entries: {} };
try {
  jaReport = JSON.parse(readFileSync(join(jaDir, 'validation-report.json'), 'utf8'));
} catch {
  /* new pack */
}

for (const word of SEED) {
  if (!concepts[word.id]) {
    concepts[word.id] = {
      forms: word.forms,
      pos: word.pos,
      ...(word.needsDet ? { needsDet: true } : {}),
    };
  }
  knEntries[word.id] = toEntry(word.kn, 'seed:kn-extra');
  knReport.entries[word.id] = knReport.entries[word.id] ?? { checks: [] };
  jaEntries[word.id] = toEntry(word.ja, 'seed:ja-extra');
  jaReport.entries[word.id] = jaReport.entries[word.id] ?? { checks: [] };
}

for (const [id, ja] of Object.entries(JA_BOOTSTRAP)) {
  if (!concepts[id]) {
    console.warn(`bootstrap skip missing concept ${id}`);
    continue;
  }
  jaEntries[id] = toEntry(ja, 'seed:ja-bootstrap');
  jaReport.entries[id] = jaReport.entries[id] ?? { checks: [] };
}

for (const [id, entry] of Object.entries(jaEntries)) {
  const fixed = toEntry(
    {
      roman: entry.roman,
      native: entry.native,
      collidesWithEnglish: entry.collidesWithEnglish,
      pronHint: entry.pronHint,
    },
    entry.sources[0] ?? 'seed:ja',
  );
  jaEntries[id] = fixed;
}

knReport.generatedAt = new Date().toISOString();
jaReport.generatedAt = new Date().toISOString();

writeFileSync(conceptsPath, `${JSON.stringify(concepts, null, 2)}\n`);
writeFileSync(knEntriesPath, `${JSON.stringify(knEntries, null, 2)}\n`);
writeFileSync(knReportPath, `${JSON.stringify(knReport, null, 2)}\n`);

mkdirSync(jaDir, { recursive: true });

writeFileSync(
  join(jaDir, 'pack.json'),
  `${JSON.stringify(
    {
      id: 'en-ja',
      name: 'English → Japanese',
      source: 'en',
      target: 'ja',
      version: '0.1.0',
      schemaVersion: 1,
      license: 'ODbL-1.0',
      romanization: 'romaji',
      sourceAdapter: 'en',
      targetAdapter: 'ja',
    },
    null,
    2,
  )}\n`,
);

writeFileSync(jaEntriesPath, `${JSON.stringify(jaEntries, null, 2)}\n`);
writeFileSync(join(jaDir, 'validation-report.json'), `${JSON.stringify(jaReport, null, 2)}\n`);

console.log(
  `concepts ${Object.keys(concepts).length}, en-kn ${Object.keys(knEntries).length}, en-ja ${Object.keys(jaEntries).length}`,
);