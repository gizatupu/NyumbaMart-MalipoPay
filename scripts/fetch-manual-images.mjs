// Curated overrides for products where keyword search picks a poor photo.
// Sources: Wikimedia Commons files (with attribution pulled from the API) and
// Open Food Facts packshots (ODbL / CC BY-SA contributor images).
// Run: node scripts/fetch-manual-images.mjs [id ...]
import { writeFileSync, readFileSync, existsSync, mkdirSync } from 'node:fs';

const MANIFEST = 'server/product-images.json';
const OUT_DIR = 'public/images/products';
const UA = { 'User-Agent': 'NyumbaMartDemo/1.0 (demo store)' };

const COMMONS = {
  'sonifer-kettle-2l': 'Electric-kettle.jpg',
  'vonhotpoint-blender-2l': 'Juice Blender.jpg',
  'mika-blender-3in1': 'Elektrische blender van het merk Princess - INDUS V09861.JPG',
  'ramtons-sandwich-maker': 'Sandwich toaster closed.jpg',
  'tefal-cookware-5pc': 'Frying Pan 1 2019-03-21.jpg',
  'cutlery-24pc': '001 Table Setting Close Up 2 0001.jpg',
  'dinner-set-12': 'Unglazed plates.jpg',
  'glass-jars-5': 'Hand pours grains from a wooden spoon into a glass storage jar in a kitchen.jpg',
  'fleece-blanket': 'Grey knitted blanket.jpg',
  'storage-box-3': 'Orange plastic storage container on top of a stack.jpg',
  'storage-rack-5t': 'EFTA00001716 - Tall gray shelving unit holds clear plastic bins filled with toiletries and cleaning supplies in a well-lit basement storage area.jpg',
  'ironing-board': 'Buegelbrett (fcm).jpg',
  'granite-cookware-5pc': 'Frying Pan (traditional).jpg',
  'pedal-bin-20l': 'Pedal bin closed.jpg',
  'microfiber-mop': 'Mop and bucket, 7-Eleven.jpg',
  'sufuria-set-3': 'Saucepan.jpg',
  'tecno-spark-30c': 'Tecno Spark 20.jpg',
  'infinix-hot-50i': 'Infinix HOT 50 4G.jpg',
  'itel-a70': 'Itel A50 rear.jpg',
  'redmi-14c': 'Xiaomi Redmi Note 7 4 GB Blue.jpg',
  'tcl-32s5400': 'TCL TVs (2023-06-22).jpg',
  'samsung-55cu8000': 'Samsung Smart TV 2012 (E-Series).jpg',
  'lg-soundbar-s65t': 'LG LAS260B Soundbar.jpg',
  'asus-vivobook-15': 'ASUS ZenBook Duo UX481FL.jpg',
  'epson-l3250': 'Epson ET-3760 Printer.jpg',
  'ramtons-standing-fan-16': 'AirKing pedestal fan.jpg',
  'sayona-rechargeable-fan': 'Electric fan.jpg',
  'vonhotpoint-vacuum': 'Aspirapolvere giallo.jpg',
  'ramtons-air-cooler': 'Hessaire MC92V Evaporative Cooler.jpg',
  'oraimo-usb-c-cable': 'USB-C cable 2017 A.jpg',
  'oraimo-freepods-4': 'ActiveSound wireless earbuds by Hykker (POJM200483).jpg',
  'apc-ups-650': 'UPS - uninterruptible power supply.JPG',
  'sunlight-dish-3pack': 'Dish-soap.jpg',
};

const OFF = {
  'omo-4kg': 'https://images.openfoodfacts.org/images/products/888/646/701/9166/front_en.3.full.jpg',
  'dettol-disinfectant-5l': 'https://images.openfoodfacts.org/images/products/930/063/101/6656/front_en.3.full.jpg',
  'harpic-750': 'https://images.openfoodfacts.org/images/products/600/110/622/4936/front_en.5.full.jpg',
  'domestos-15l': 'https://images.openfoodfacts.org/images/products/868/313/002/9039/front_uz.3.full.jpg',
};

const ONLY = process.argv.slice(2);

const commonsMeta = async (filename) => {
  const params = new URLSearchParams({
    action: 'query', format: 'json', titles: `File:${filename}`,
    prop: 'imageinfo', iiprop: 'extmetadata|url', iiurlwidth: '1000',
  });
  const res = await fetch(`https://commons.wikimedia.org/w/api.php?${params}`, { headers: UA });
  const data = await res.json();
  const page = Object.values(data.query?.pages || {})[0];
  const info = page?.imageinfo?.[0];
  if (!info) throw new Error('no imageinfo');
  const meta = info.extmetadata || {};
  const strip = (html = '') => html.replace(/<[^>]+>/g, '').trim();
  return {
    url: info.thumburl || info.url,
    credit: {
      title: filename.replace(/\.[a-z0-9]+$/i, ''),
      creator: strip(meta.Artist?.value) || 'Wikimedia Commons contributor',
      license: strip(meta.LicenseShortName?.value) || 'CC',
      license_url: meta.LicenseUrl?.value || 'https://commons.wikimedia.org/wiki/Commons:Licensing',
      source: info.descriptionurl || `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(filename)}`,
      provider: 'Wikimedia Commons',
    },
  };
};

const download = async (url) => {
  const res = await fetch(url, { headers: UA });
  if (!res.ok) throw new Error(`download ${res.status}`);
  const type = (res.headers.get('content-type') || '').split(';')[0].trim();
  const ext = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp' }[type];
  if (!ext) throw new Error(`unexpected content-type ${type}`);
  return { buf: Buffer.from(await res.arrayBuffer()), ext };
};

mkdirSync(OUT_DIR, { recursive: true });
const manifest = existsSync(MANIFEST) ? JSON.parse(readFileSync(MANIFEST, 'utf8')) : {};

for (const [id, filename] of Object.entries(COMMONS)) {
  if (ONLY.length && !ONLY.includes(id)) continue;
  try {
    const { url, credit } = await commonsMeta(filename);
    const { buf, ext } = await download(url);
    const file = `${id}${ext}`;
    writeFileSync(`${OUT_DIR}/${file}`, buf);
    manifest[id] = { image: `/images/products/${file}`, ...credit, curated: true };
    console.log(`ok   ${id} <- commons:${filename} (${Math.round(buf.length / 1024)}kb)`);
  } catch (error) {
    console.warn(`FAIL ${id}: ${error.message}`);
  }
  await new Promise((r) => setTimeout(r, 2500));
}

for (const [id, url] of Object.entries(OFF)) {
  if (ONLY.length && !ONLY.includes(id)) continue;
  try {
    const { buf, ext } = await download(url);
    const file = `${id}${ext}`;
    writeFileSync(`${OUT_DIR}/${file}`, buf);
    manifest[id] = {
      image: `/images/products/${file}`,
      title: `${id} packshot`,
      creator: 'Open Food Facts contributors',
      license: 'CC BY-SA 3.0',
      license_url: 'https://creativecommons.org/licenses/by-sa/3.0/',
      source: url,
      provider: 'Open Food Facts',
      curated: true,
    };
    console.log(`ok   ${id} <- openfoodfacts (${Math.round(buf.length / 1024)}kb)`);
  } catch (error) {
    console.warn(`FAIL ${id}: ${error.message}`);
  }
}

writeFileSync(MANIFEST, `${JSON.stringify(manifest, null, 2)}\n`);
console.log(`\n${Object.keys(manifest).length} images in manifest`);
