// Downloads CC-licensed product photos from Wikimedia Commons (via the Openverse API)
// into public/images/products and writes server/product-images.json with credits.
// Run: node scripts/fetch-product-images.mjs [--force] [id ...]
import { mkdirSync, writeFileSync, existsSync, readFileSync } from 'node:fs';
import { products } from '../server/catalog.js';

const OUT_DIR = 'public/images/products';
const MANIFEST = 'server/product-images.json';
const FORCE = process.argv.includes('--force');
const ONLY = process.argv.slice(2).filter((a) => !a.startsWith('--'));

const QUERIES = {
  'ramtons-toaster-2slice': ['toaster bread', 'toaster appliance'],
  'nunix-kettle-18': ['electric kettle stainless steel', 'electric kettle'],
  'sonifer-kettle-2l': ['electric kettle cordless', 'kettle'],
  'ramtons-gas-cooker-4b': ['gas stove cooker', 'gas cooker'],
  'bruhm-microwave-20l': ['microwave oven', 'microwave'],
  'mika-blender-3in1': ['kitchen blender jug', 'blender kitchen appliance'],
  'vonhotpoint-blender-2l': ['blender glass jar', 'blender'],
  'ramtons-sandwich-maker': ['sandwich toaster', 'sandwich maker'],
  'sonifer-airfryer-5l': ['air fryer', 'deep fryer appliance'],
  'vonhotpoint-fridge-90l': ['refrigerator kitchen', 'refrigerator'],
  'tefal-cookware-5pc': ['nonstick cookware set', 'cookware set'],
  'granite-cookware-5pc': ['cookware pots pans', 'cooking pots'],
  'sufuria-set-3': ['cooking pot aluminium', 'cooking pot'],
  'prestige-pressure-5l': ['pressure cooker', 'pressure cooking pot'],
  'cutlery-24pc': ['cutlery set', 'fork knife spoon'],
  'chopping-board-3': ['chopping board wooden', 'cutting board'],
  'dinner-set-12': ['dinner set plates', 'dinnerware plates'],
  'glass-jars-5': ['glass storage jars', 'glass jar kitchen'],
  'omo-4kg': ['washing powder detergent', 'laundry detergent'],
  'sunlight-dish-3pack': ['dishwashing liquid bottle', 'washing up liquid'],
  'dettol-disinfectant-5l': ['disinfectant bottle', 'Dettol'],
  'harpic-750': ['toilet cleaner bottle', 'toilet cleaner'],
  'domestos-15l': ['bleach bottle', 'Domestos'],
  'velvex-toilet-10': ['toilet paper rolls', 'toilet paper'],
  'microfiber-mop': ['mop bucket', 'floor mop'],
  'spin-mop-360': ['spin mop', 'mop bucket wringer'],
  'broom-dustpan': ['broom dustpan', 'broom'],
  'pedal-bin-20l': ['waste bin pedal', 'wastepaper basket'],
  'laundry-basket-40l': ['laundry basket', 'clothes basket'],
  'bedding-set-queen': ['bed linen', 'bedding bed'],
  'memory-pillow-2': ['pillow bed', 'pillows'],
  'fleece-blanket': ['blanket', 'fleece blanket'],
  'bath-towel-4': ['bath towels', 'towel'],
  'shower-curtain': ['shower curtain', 'shower curtain bathroom'],
  'storage-rack-5t': ['storage rack shelves', 'shelving unit'],
  'storage-box-3': ['storage box plastic', 'plastic box'],
  'wall-clock-12': ['wall clock', 'clock wall'],
  'ironing-board': ['ironing board', 'ironing'],
  'philips-steam-iron': ['steam iron', 'clothes iron'],
  'extension-4way': ['power strip', 'extension socket'],

  // electronics
  'samsung-galaxy-a16': ['Samsung Galaxy A16', 'Samsung Galaxy smartphone'],
  'tecno-spark-30c': ['Tecno Spark smartphone', 'Tecno smartphone'],
  'infinix-hot-50i': ['Infinix Hot smartphone', 'Infinix smartphone'],
  'itel-a70': ['itel smartphone', 'itel phone'],
  'redmi-14c': ['Xiaomi Redmi smartphone', 'Redmi phone'],
  'nokia-105': ['Nokia 105', 'Nokia feature phone'],
  'hisense-43a4k': ['Hisense television', 'flat screen television'],
  'tcl-32s5400': ['TCL television', 'television set'],
  'samsung-55cu8000': ['Samsung television', 'Samsung smart TV'],
  'lg-soundbar-s65t': ['soundbar', 'LG soundbar'],
  'jbl-go4': ['JBL portable speaker', 'Bluetooth speaker'],
  'oraimo-freepods-4': ['wireless earbuds', 'earbuds charging case'],
  'sony-wh-ch520': ['Sony headphones', 'wireless headphones'],
  'hp-250-g9': ['HP laptop', 'laptop computer'],
  'lenovo-ideapad-slim3': ['Lenovo laptop', 'Lenovo IdeaPad'],
  'asus-vivobook-15': ['Asus laptop', 'Asus Vivobook'],
  'canon-pixma-g3430': ['Canon printer', 'inkjet printer'],
  'epson-l3250': ['Epson printer', 'Epson EcoTank'],
  'logitech-mk240': ['wireless keyboard mouse', 'Logitech keyboard'],
  'wd-elements-1tb': ['external hard drive', 'portable hard disk'],
  'tplink-archer-c6': ['wifi router', 'TP-Link router'],
  'ramtons-standing-fan-16': ['pedestal fan', 'standing fan'],
  'sayona-rechargeable-fan': ['rechargeable fan', 'table fan'],
  'vonhotpoint-vacuum': ['vacuum cleaner', 'canister vacuum'],
  'nexus-water-dispenser': ['water dispenser', 'water cooler dispenser'],
  'hisense-split-ac-15': ['split air conditioner', 'air conditioner unit'],
  'ramtons-air-cooler': ['air cooler', 'evaporative cooler'],
  'oraimo-powerbank-20k': ['power bank', 'portable phone charger'],
  'anker-65w-charger': ['USB charger', 'GaN charger'],
  'apc-ups-650': ['uninterruptible power supply', 'UPS battery backup'],
  'voltage-stabilizer-1kva': ['voltage stabilizer', 'power stabilizer'],
  'solar-security-light': ['solar lamp', 'solar flood light'],
};

const BAD_TITLE = /icon|logo|diagram|drawing|clipart|clip art|sketch|map\b|chart|poster|cover|screenshot|render|3d|svg|flag|sign\b|stamp|museum|patent|advert|cartoon|illustration|plan\b|animation|font|text|book|magazine|newspaper|banknote|coin|corrosion|damaged|broken|rust|repair|inside|interior|wiring|vintage|antique|retro|painting|watercol|oil on|nga\b|collection|auction|replica|toy\b|miniature|doll|statue|monument|church|castle|building|street|shop|store front|supermarket shelf/i;
const NOUNS = {
  'ramtons-toaster-2slice': ['toast'], 'nunix-kettle-18': ['kettle'], 'sonifer-kettle-2l': ['kettle'],
  'ramtons-gas-cooker-4b': ['cooker', 'stove'], 'bruhm-microwave-20l': ['microwave'],
  'mika-blender-3in1': ['blender'], 'vonhotpoint-blender-2l': ['blender'],
  'ramtons-sandwich-maker': ['sandwich'], 'sonifer-airfryer-5l': ['fryer'],
  'vonhotpoint-fridge-90l': ['fridge', 'refrigerator'],
  'tefal-cookware-5pc': ['cookware', 'pan', 'pot'], 'granite-cookware-5pc': ['cookware', 'pan', 'pot'],
  'sufuria-set-3': ['pot', 'sufuria'], 'prestige-pressure-5l': ['pressure', 'cooker'],
  'cutlery-24pc': ['cutlery', 'fork', 'spoon'], 'chopping-board-3': ['board'],
  'dinner-set-12': ['plate', 'dinner'], 'glass-jars-5': ['jar'],
  'omo-4kg': ['detergent', 'washing'], 'sunlight-dish-3pack': ['dishwash', 'washing', 'liquid'],
  'dettol-disinfectant-5l': ['dettol', 'disinfect'], 'harpic-750': ['harpic', 'toilet', 'cleaner'],
  'domestos-15l': ['domestos', 'bleach'], 'velvex-toilet-10': ['toilet', 'paper'],
  'microfiber-mop': ['mop'], 'spin-mop-360': ['mop'], 'broom-dustpan': ['broom', 'dustpan'],
  'pedal-bin-20l': ['bin', 'waste'], 'laundry-basket-40l': ['basket', 'laundry'],
  'bedding-set-queen': ['bed', 'linen'], 'memory-pillow-2': ['pillow'],
  'fleece-blanket': ['blanket'], 'bath-towel-4': ['towel'],
  'shower-curtain': ['curtain'], 'storage-rack-5t': ['rack', 'shelf'],
  'storage-box-3': ['box'], 'wall-clock-12': ['clock'], 'ironing-board': ['ironing', 'board'],
  'philips-steam-iron': ['iron'], 'extension-4way': ['strip', 'socket', 'extension'],

  'samsung-galaxy-a16': ['galaxy', 'phone'], 'tecno-spark-30c': ['tecno', 'phone'],
  'infinix-hot-50i': ['infinix', 'phone'], 'itel-a70': ['itel', 'phone'],
  'redmi-14c': ['redmi', 'phone'], 'nokia-105': ['nokia', 'phone'],
  'hisense-43a4k': ['hisense', 'television', 'tv'], 'tcl-32s5400': ['tcl', 'television', 'tv'],
  'samsung-55cu8000': ['samsung', 'television', 'tv'], 'lg-soundbar-s65t': ['soundbar', 'speaker'],
  'jbl-go4': ['jbl', 'speaker'], 'oraimo-freepods-4': ['earbud', 'earphone', 'headphone'],
  'sony-wh-ch520': ['sony', 'headphone'],
  'hp-250-g9': ['hp', 'laptop'], 'lenovo-ideapad-slim3': ['lenovo', 'laptop'],
  'asus-vivobook-15': ['asus', 'laptop'], 'canon-pixma-g3430': ['canon', 'printer'],
  'epson-l3250': ['epson', 'printer'], 'logitech-mk240': ['keyboard', 'mouse'],
  'wd-elements-1tb': ['hard drive', 'hard disk', 'disk'], 'tplink-archer-c6': ['router', 'wi-fi', 'wifi'],
  'ramtons-standing-fan-16': ['fan'], 'sayona-rechargeable-fan': ['fan'],
  'vonhotpoint-vacuum': ['vacuum'], 'nexus-water-dispenser': ['dispenser', 'water cooler'],
  'hisense-split-ac-15': ['air conditioner', 'conditioner', 'aircon'],
  'ramtons-air-cooler': ['cooler'], 'oraimo-powerbank-20k': ['power bank', 'powerbank', 'charger'],
  'anker-65w-charger': ['charger'], 'apc-ups-650': ['ups', 'uninterruptible'],
  'voltage-stabilizer-1kva': ['stabilizer', 'voltage'], 'solar-security-light': ['solar'],
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const score = (item, product) => {
  const title = String(item.title || '');
  if (!title || BAD_TITLE.test(title)) return -1;
  const w = item.width || 0;
  const h = item.height || 0;
  if (w < 640 || h < 480) return -1;
  const ratio = w / h;
  if (ratio < 0.65 || ratio > 1.75) return -1;
  const lower = title.toLowerCase();
  const nouns = NOUNS[product.id] || [];
  const hits = nouns.filter((n) => lower.includes(n)).length;
  if (nouns.length && hits === 0) return -1;
  let s = hits * 4 + Math.min(4, w / 800);
  const clean = lower.replace(/^file:\s*/, '').replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
  if (nouns.some((n) => clean === n || clean === `${n}s`)) s += 3;
  if (nouns.some((n) => clean.startsWith(n))) s += 1.5;
  if (clean.split(' ').length <= 4) s += 1.5;
  if (title.length <= 48) s += 1;
  if (/white background|isolated|product photo/i.test(title)) s += 2;
  return s;
};

// Wikimedia's own thumbnailer is picky about direct /thumb/ URLs, so go through
// Special:FilePath which always redirects to a valid, width-limited render.
const sizedUrl = (url, width = 1000) => {
  const marker = '/commons/';
  if (!url.includes(marker)) return url;
  const name = decodeURIComponent(url.split('/').pop());
  return `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(name)}?width=${width}`;
};

const EXT_BY_TYPE = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp' };

const pick = async (query, product) => {
  const params = new URLSearchParams({
    q: query, source: 'wikimedia', license_type: 'commercial', page_size: '20', mature: 'false',
  });
  const res = await fetch(`https://api.openverse.org/v1/images/?${params}`, {
    headers: { 'User-Agent': 'NyumbaMartDemo/1.0 (demo store)' },
  });
  if (!res.ok) throw new Error(`Openverse ${res.status}`);
  const data = await res.json();
  return (data.results || [])
    .map((item) => ({ item, s: score(item, product) }))
    .filter((r) => r.s >= 0)
    .sort((a, b) => b.s - a.s)[0]?.item || null;
};

const download = async (url) => {
  const res = await fetch(url, { headers: { 'User-Agent': 'NyumbaMartDemo/1.0 (demo store)' } });
  if (!res.ok) throw new Error(`download ${res.status}`);
  const type = (res.headers.get('content-type') || '').split(';')[0].trim();
  const ext = EXT_BY_TYPE[type];
  if (!ext) throw new Error(`unexpected content-type ${type}`);
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length < 6000) throw new Error(`file too small (${buf.length} bytes)`);
  return { buf, ext };
};

mkdirSync(OUT_DIR, { recursive: true });
const manifest = existsSync(MANIFEST) ? JSON.parse(readFileSync(MANIFEST, 'utf8')) : {};

for (const product of products) {
  if (ONLY.length && !ONLY.includes(product.id)) continue;
  const existing = manifest[product.id];
  if (existing && existsSync(`public${existing.image}`) && !FORCE) {
    console.log(`skip ${product.id}`);
    continue;
  }
  let chosen = null;
  let usedQuery = '';
  for (const query of QUERIES[product.id] || [product.name]) {
    try {
      chosen = await pick(query, product);
    } catch (error) {
      console.warn(`  ! ${product.id} "${query}": ${error.message}`);
    }
    if (chosen) { usedQuery = query; break; }
    await sleep(400);
  }
  if (!chosen) {
    console.warn(`MISS ${product.id} (${product.name})`);
    continue;
  }
  try {
    const { buf, ext } = await download(sizedUrl(chosen.url));
    const filename = `${product.id}${ext}`;
    writeFileSync(`${OUT_DIR}/${filename}`, buf);
    const bytes = buf.length;
    manifest[product.id] = {
      image: `/images/products/${filename}`,
      title: chosen.title,
      creator: chosen.creator || 'Unknown',
      license: chosen.license,
      license_url: chosen.license_url,
      source: chosen.foreign_landing_url || chosen.url,
      query: usedQuery,
      width: chosen.width,
      height: chosen.height,
    };
    console.log(`ok   ${product.id} <- "${chosen.title}" (${chosen.width}x${chosen.height}, ${Math.round(bytes / 1024)}kb, ${chosen.license})`);
  } catch (error) {
    console.warn(`FAIL ${product.id}: ${error.message}`);
  }
  await sleep(450);
}

writeFileSync(MANIFEST, `${JSON.stringify(manifest, null, 2)}\n`);
console.log(`\nWrote ${MANIFEST} with ${Object.keys(manifest).length} images`);
